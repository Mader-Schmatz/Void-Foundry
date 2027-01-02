//! Watches the transcript folder and reads new lines incrementally from a byte offset per file.
//!
//! Exactly-once bookkeeping: events are buffered until the game drains them. The offsets as of
//! the last drain are written to disk together with the savegame, so a crash re-reads (and
//! re-counts) only what the saved game had not received yet.

use super::parser::{ClaudeEvent, Parser, Seen};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::io::{Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::Duration;

const SEEN_CAP: usize = 5000;
/// Upper bound for buffered events if the game does not drain (e.g. while loading).
const BUFFER_CAP: usize = 50_000;
const POLL_INTERVAL: Duration = Duration::from_secs(15);

#[derive(Serialize, Deserialize, Default, Clone)]
pub struct Checkpoint {
    pub offsets: HashMap<String, u64>,
    pub seen: Vec<String>,
}

pub struct Inner {
    root: PathBuf,
    offsets: HashMap<String, u64>,
    parser: Parser,
    buffer: Vec<ClaudeEvent>,
    /// Without a checkpoint (first start), existing history is skipped: no retroactive windfall.
    skip_existing: bool,
    drained: Checkpoint,
}

impl Inner {
    pub fn new(root: PathBuf, checkpoint: Option<Checkpoint>) -> Self {
        let skip_existing = checkpoint.is_none();
        let cp = checkpoint.unwrap_or_default();
        Self {
            root,
            offsets: cp.offsets.clone(),
            parser: Parser::new(Seen::from_ids(cp.seen.clone(), SEEN_CAP)),
            buffer: Vec::new(),
            skip_existing,
            drained: cp,
        }
    }

    /// Reads all transcript files below the root.
    pub fn scan_all(&mut self) {
        let mut files = Vec::new();
        collect_jsonl(&self.root, 0, &mut files);
        for f in files {
            self.scan_file(&f);
        }
        self.skip_existing = false;
    }

    pub fn scan_file(&mut self, path: &Path) {
        if path.extension().and_then(|e| e.to_str()) != Some("jsonl") {
            return;
        }
        let key = path.to_string_lossy().to_string();
        let Ok(meta) = fs::metadata(path) else { return };
        let len = meta.len();
        let offset = match self.offsets.get(&key) {
            Some(&o) if o <= len => o,
            Some(_) => 0, // file was truncated or replaced
            None if self.skip_existing => {
                self.offsets.insert(key, len);
                return;
            }
            None => 0,
        };
        if offset == len {
            return;
        }
        let Ok(mut file) = fs::File::open(path) else { return };
        if file.seek(SeekFrom::Start(offset)).is_err() {
            return;
        }
        let mut bytes = Vec::with_capacity((len - offset) as usize);
        if file.take(len - offset).read_to_end(&mut bytes).is_err() {
            return;
        }
        // Only complete lines: the file may be read while Claude Code is still writing it.
        let Some(end) = bytes.iter().rposition(|&b| b == b'\n') else { return };
        let text = String::from_utf8_lossy(&bytes[..=end]);
        let mut out = Vec::new();
        for line in text.lines() {
            self.parser.parse_line(line, &mut out);
        }
        self.offsets.insert(key, offset + end as u64 + 1);
        let room = BUFFER_CAP.saturating_sub(self.buffer.len());
        self.buffer.extend(out.into_iter().take(room));
    }

    /// Hands buffered events to the game and remembers the matching checkpoint.
    pub fn drain(&mut self) -> Vec<ClaudeEvent> {
        self.drained = Checkpoint { offsets: self.offsets.clone(), seen: self.parser.seen.ids() };
        std::mem::take(&mut self.buffer)
    }

    pub fn checkpoint(&self) -> Checkpoint {
        self.drained.clone()
    }
}

fn collect_jsonl(dir: &Path, depth: usize, out: &mut Vec<PathBuf>) {
    if depth > 4 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else { return };
    for entry in entries.flatten() {
        let path = entry.path();
        match entry.file_type() {
            Ok(t) if t.is_dir() => collect_jsonl(&path, depth + 1, out),
            Ok(t) if t.is_file() && path.extension().and_then(|e| e.to_str()) == Some("jsonl") => out.push(path),
            _ => {}
        }
    }
}

pub type Shared = Arc<Mutex<Inner>>;

/// Starts file watching plus a slow polling fallback. Missing folders are retried by the poll.
pub fn spawn(shared: Shared) {
    let root = shared.lock().map(|i| i.root.clone()).unwrap_or_default();
    if let Ok(mut inner) = shared.lock() {
        inner.scan_all();
    }

    let for_events = shared.clone();
    std::thread::spawn(move || {
        use notify::{RecursiveMode, Watcher};
        let (tx, rx) = std::sync::mpsc::channel();
        let mut watcher = match notify::recommended_watcher(tx) {
            Ok(w) => w,
            Err(e) => {
                eprintln!("transcript watcher unavailable: {e}");
                return;
            }
        };
        // The folder may not exist yet (Claude Code never used); retry until it does.
        while watcher.watch(&root, RecursiveMode::Recursive).is_err() {
            std::thread::sleep(POLL_INTERVAL);
        }
        for res in rx {
            let Ok(event) = res else { continue };
            if let Ok(mut inner) = for_events.lock() {
                for path in event.paths {
                    inner.scan_file(&path);
                }
            }
        }
    });

    std::thread::spawn(move || loop {
        std::thread::sleep(POLL_INTERVAL);
        if let Ok(mut inner) = shared.lock() {
            inner.scan_all();
        }
    });
}

pub fn load_checkpoint(path: &Path) -> Option<Checkpoint> {
    let text = fs::read_to_string(path).ok()?;
    serde_json::from_str(&text).ok()
}

pub fn store_checkpoint(path: &Path, cp: &Checkpoint) -> std::io::Result<()> {
    let tmp = path.with_extension("json.tmp");
    fs::write(&tmp, serde_json::to_vec(cp)?)?;
    fs::rename(tmp, path)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    const FIXTURE: &str = include_str!("../../../tests/fixtures/transcript-sample.jsonl");

    /// Usage and tool events (the ones that earn cores).
    fn counted(events: Vec<ClaudeEvent>) -> usize {
        events.iter().filter(|e| matches!(e, ClaudeEvent::Usage { .. } | ClaudeEvent::ToolUse { .. })).count()
    }

    fn setup() -> (tempfile::TempDir, PathBuf) {
        let dir = tempfile::tempdir().unwrap();
        let proj = dir.path().join("C--proj");
        fs::create_dir_all(&proj).unwrap();
        (dir, proj.join("session.jsonl"))
    }

    #[test]
    fn first_start_skips_history_then_reads_new_lines() {
        let (dir, file) = setup();
        fs::write(&file, FIXTURE).unwrap();
        let mut w = Inner::new(dir.path().to_path_buf(), None);
        w.scan_all();
        assert!(w.drain().is_empty());

        let line = r#"{"type":"assistant","sessionId":"s","message":{"id":"new","usage":{"output_tokens":7}}}"#;
        writeln!(fs::OpenOptions::new().append(true).open(&file).unwrap(), "{line}").unwrap();
        w.scan_all();
        assert_eq!(counted(w.drain()), 1);
    }

    #[test]
    fn reads_whole_new_files_and_waits_for_complete_lines() {
        let (dir, file) = setup();
        let mut w = Inner::new(dir.path().to_path_buf(), Some(Checkpoint::default()));
        let (head, tail) = FIXTURE.split_at(FIXTURE.len() / 2);
        fs::write(&file, head).unwrap();
        w.scan_all();
        let first = w.drain();
        writeln!(fs::OpenOptions::new().append(true).open(&file).unwrap(), "{}", tail.trim_end()).unwrap();
        w.scan_all();
        let second = w.drain();
        // Same result as reading the whole fixture in one go: 2 usage + 3 tool events.
        assert_eq!(counted(first) + counted(second), 5);
    }

    #[test]
    fn checkpoint_resumes_without_double_counting() {
        let (dir, file) = setup();
        fs::write(&file, FIXTURE).unwrap();
        let mut w = Inner::new(dir.path().to_path_buf(), Some(Checkpoint::default()));
        w.scan_all();
        assert_eq!(counted(w.drain()), 5);
        let cp_path = dir.path().join("cp.json");
        store_checkpoint(&cp_path, &w.checkpoint()).unwrap();

        let mut again = Inner::new(dir.path().to_path_buf(), load_checkpoint(&cp_path));
        again.scan_all();
        assert!(again.drain().is_empty());
    }

    #[test]
    fn undrained_events_are_read_again_after_a_crash() {
        let (dir, file) = setup();
        fs::write(&file, FIXTURE).unwrap();
        let mut w = Inner::new(dir.path().to_path_buf(), Some(Checkpoint::default()));
        w.scan_all(); // read but never drained
        let mut again = Inner::new(dir.path().to_path_buf(), Some(w.checkpoint()));
        again.scan_all();
        assert_eq!(counted(again.drain()), 5);
    }
}
