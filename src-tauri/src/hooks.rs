//! Claude Code hooks: "Claude wartet auf dich" without guessing.
//!
//! The game registers its own executable as a `Stop` and `Notification` hook in
//! `~/.claude/settings.json` (exec form, no shell quoting). Claude Code then runs
//! `void-foundry.exe --void-foundry-hook`, which appends one line to
//! `~/.void-foundry/inbox.jsonl` and exits without opening a window.

use serde::Serialize;
use serde_json::{json, Map, Value};
use std::fs;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};

pub const HOOK_FLAG: &str = "--void-foundry-hook";
const EVENTS: [&str; 2] = ["Stop", "Notification"];

pub fn home_dir() -> Option<PathBuf> {
    std::env::var_os("USERPROFILE").or_else(|| std::env::var_os("HOME")).map(PathBuf::from)
}

pub fn inbox_path(home: &Path) -> PathBuf {
    home.join(".void-foundry").join("inbox.jsonl")
}

pub fn settings_path(home: &Path) -> PathBuf {
    home.join(".claude").join("settings.json")
}

// ---------- hook mode (runs inside Claude Code's hook call) ----------

/// Reduces the hook payload to what the game needs. Message texts are never stored.
pub fn inbox_line(payload: &str, now_ms: i64) -> String {
    let v: Value = serde_json::from_str(payload).unwrap_or(Value::Null);
    let s = |k: &str| v.get(k).and_then(Value::as_str).map(str::to_string);
    json!({
        "event": s("hook_event_name").unwrap_or_else(|| "unknown".into()),
        "sessionId": s("session_id"),
        "notificationType": s("notification_type"),
        "project": s("cwd").and_then(|c| crate::transcripts::parser::project_name(&c)),
        "timestamp": now_ms,
    })
    .to_string()
}

/// Entry point for `--void-foundry-hook`. Never fails loudly: a hook must not disturb Claude Code.
pub fn run_hook_mode() {
    let mut payload = String::new();
    let _ = std::io::stdin().take(1 << 20).read_to_string(&mut payload);
    let Some(home) = home_dir() else { return };
    let path = inbox_path(&home);
    if let Some(dir) = path.parent() {
        let _ = fs::create_dir_all(dir);
    }
    let line = inbox_line(&payload, crate::transcripts::parser::now_ms());
    if let Ok(mut f) = fs::OpenOptions::new().create(true).append(true).open(&path) {
        let _ = writeln!(f, "{line}");
    }
}

// ---------- settings.json merge ----------

fn is_ours(group: &Value) -> bool {
    group
        .get("hooks")
        .and_then(Value::as_array)
        .is_some_and(|hs| hs.iter().any(|h| h.get("args").and_then(Value::as_array).is_some_and(|a| a.iter().any(|x| x == HOOK_FLAG))))
}

fn our_group(exe: &str) -> Value {
    json!({ "hooks": [{ "type": "command", "command": exe, "args": [HOOK_FLAG] }] })
}

/// Adds (or refreshes) our hook groups; everything else in the settings stays untouched.
pub fn merge_hooks(settings: &mut Map<String, Value>, exe: &str) -> Result<(), String> {
    let hooks = settings.entry("hooks").or_insert_with(|| Value::Object(Map::new()));
    let hooks = hooks.as_object_mut().ok_or("\"hooks\" in settings.json is not an object")?;
    for event in EVENTS {
        let list = hooks.entry(event).or_insert_with(|| Value::Array(Vec::new()));
        let list = list.as_array_mut().ok_or_else(|| format!("\"hooks.{event}\" is not a list"))?;
        list.retain(|g| !is_ours(g));
        list.push(our_group(exe));
    }
    Ok(())
}

/// Removes only our hook groups and cleans up containers we emptied.
pub fn remove_hooks(settings: &mut Map<String, Value>) {
    let Some(hooks) = settings.get_mut("hooks").and_then(Value::as_object_mut) else { return };
    for event in EVENTS {
        if let Some(list) = hooks.get_mut(event).and_then(Value::as_array_mut) {
            list.retain(|g| !is_ours(g));
            if list.is_empty() {
                hooks.remove(event);
            }
        }
    }
    if hooks.is_empty() {
        settings.remove("hooks");
    }
}

pub fn has_hooks(settings: &Map<String, Value>) -> bool {
    let Some(hooks) = settings.get("hooks").and_then(Value::as_object) else { return false };
    EVENTS.iter().all(|e| hooks.get(*e).and_then(Value::as_array).is_some_and(|l| l.iter().any(is_ours)))
}

fn read_settings(path: &Path) -> Result<Map<String, Value>, String> {
    match fs::read_to_string(path) {
        Ok(text) if text.trim().is_empty() => Ok(Map::new()),
        Ok(text) => match serde_json::from_str::<Value>(&text) {
            Ok(Value::Object(m)) => Ok(m),
            // Never overwrite a file we cannot understand.
            _ => Err("settings.json is not valid JSON; nothing was changed".into()),
        },
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(Map::new()),
        Err(e) => Err(e.to_string()),
    }
}

fn write_settings(path: &Path, settings: &Map<String, Value>) -> Result<(), String> {
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    if path.exists() {
        let stamp = crate::transcripts::parser::now_ms();
        let backup = path.with_file_name(format!("settings.json.void-foundry-{stamp}.bak"));
        fs::copy(path, backup).map_err(|e| format!("backup failed, nothing was changed: {e}"))?;
    }
    let tmp = path.with_extension("json.void-foundry.tmp");
    let text = serde_json::to_string_pretty(&Value::Object(settings.clone())).map_err(|e| e.to_string())?;
    fs::write(&tmp, text + "\n").map_err(|e| e.to_string())?;
    fs::rename(&tmp, path).map_err(|e| e.to_string())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HookStatus {
    pub installed: bool,
    pub settings_path: String,
}

pub fn status(home: &Path) -> HookStatus {
    let path = settings_path(home);
    HookStatus {
        installed: read_settings(&path).map(|s| has_hooks(&s)).unwrap_or(false),
        settings_path: path.to_string_lossy().into(),
    }
}

pub fn install(home: &Path, exe: &Path) -> Result<HookStatus, String> {
    let path = settings_path(home);
    let mut settings = read_settings(&path)?;
    merge_hooks(&mut settings, &exe.to_string_lossy())?;
    write_settings(&path, &settings)?;
    Ok(status(home))
}

pub fn uninstall(home: &Path) -> Result<HookStatus, String> {
    let path = settings_path(home);
    let mut settings = read_settings(&path)?;
    if has_hooks(&settings) || settings.get("hooks").is_some() {
        remove_hooks(&mut settings);
        write_settings(&path, &settings)?;
    }
    Ok(status(home))
}

// ---------- inbox reader (game side) ----------

/// Reads new inbox lines. Starts at the end of the file: old hook calls say nothing about now.
pub struct Inbox {
    path: PathBuf,
    offset: Option<u64>,
}

impl Inbox {
    pub fn new(path: PathBuf) -> Self {
        Self { path, offset: None }
    }

    pub fn read_new(&mut self) -> Vec<Value> {
        let Ok(meta) = fs::metadata(&self.path) else {
            self.offset.get_or_insert(0);
            return Vec::new();
        };
        let len = meta.len();
        let offset = match self.offset {
            None => {
                self.offset = Some(len);
                return Vec::new();
            }
            Some(o) if o > len => 0,
            Some(o) => o,
        };
        if offset == len {
            return Vec::new();
        }
        let mut bytes = Vec::new();
        let ok = fs::File::open(&self.path)
            .and_then(|mut f| f.seek(SeekFrom::Start(offset)).and_then(|_| f.take(len - offset).read_to_end(&mut bytes)));
        if ok.is_err() {
            return Vec::new();
        }
        let Some(end) = bytes.iter().rposition(|&b| b == b'\n') else { return Vec::new() };
        self.offset = Some(offset + end as u64 + 1);
        String::from_utf8_lossy(&bytes[..=end]).lines().filter_map(|l| serde_json::from_str(l).ok()).collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn settings(v: Value) -> Map<String, Value> {
        v.as_object().unwrap().clone()
    }

    #[test]
    fn merge_keeps_foreign_settings_and_hooks() {
        let mut s = settings(json!({
            "theme": "dark",
            "hooks": { "Stop": [{ "hooks": [{ "type": "command", "command": "other.exe" }] }] }
        }));
        merge_hooks(&mut s, "C:\\vf.exe").unwrap();
        merge_hooks(&mut s, "C:\\vf.exe").unwrap(); // idempotent
        assert_eq!(s["theme"], "dark");
        assert_eq!(s["hooks"]["Stop"].as_array().unwrap().len(), 2);
        assert_eq!(s["hooks"]["Notification"].as_array().unwrap().len(), 1);
        assert!(has_hooks(&s));

        remove_hooks(&mut s);
        assert!(!has_hooks(&s));
        assert_eq!(s["hooks"]["Stop"][0]["hooks"][0]["command"], "other.exe");
        assert!(s["hooks"].get("Notification").is_none());
    }

    #[test]
    fn remove_cleans_up_empty_containers() {
        let mut s = settings(json!({ "theme": "dark" }));
        merge_hooks(&mut s, "vf.exe").unwrap();
        remove_hooks(&mut s);
        assert_eq!(Value::Object(s), json!({ "theme": "dark" }));
    }

    #[test]
    fn refuses_unexpected_shapes() {
        let mut s = settings(json!({ "hooks": [] }));
        assert!(merge_hooks(&mut s, "vf.exe").is_err());
    }

    #[test]
    fn install_backs_up_and_never_touches_invalid_files() {
        let home = tempfile::tempdir().unwrap();
        let path = settings_path(home.path());
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(&path, "{ not json").unwrap();
        assert!(install(home.path(), Path::new("vf.exe")).is_err());
        assert_eq!(fs::read_to_string(&path).unwrap(), "{ not json");

        fs::write(&path, r#"{"effortLevel":"high"}"#).unwrap();
        assert!(install(home.path(), Path::new("vf.exe")).unwrap().installed);
        let backups = fs::read_dir(path.parent().unwrap()).unwrap().filter(|e| e.as_ref().unwrap().file_name().to_string_lossy().ends_with(".bak")).count();
        assert_eq!(backups, 1);
        assert!(!uninstall(home.path()).unwrap().installed);
        let back: Value = serde_json::from_str(&fs::read_to_string(&path).unwrap()).unwrap();
        assert_eq!(back, json!({ "effortLevel": "high" }));
    }

    #[test]
    fn inbox_line_drops_message_text() {
        let line = inbox_line(r#"{"hook_event_name":"Notification","session_id":"s","notification_type":"permission_prompt","message":"secret"}"#, 5);
        let v: Value = serde_json::from_str(&line).unwrap();
        assert_eq!(v, json!({ "event": "Notification", "sessionId": "s", "notificationType": "permission_prompt", "project": null, "timestamp": 5 }));
        assert!(!inbox_line("garbage", 1).contains("garbage"));
    }

    #[test]
    fn inbox_reads_only_new_complete_lines() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("inbox.jsonl");
        fs::write(&path, "{\"event\":\"Stop\"}\n").unwrap();
        let mut inbox = Inbox::new(path.clone());
        assert!(inbox.read_new().is_empty()); // old entries skipped
        let mut f = fs::OpenOptions::new().append(true).open(&path).unwrap();
        write!(f, "{{\"event\":\"Notification\"}}\n{{\"event\":").unwrap();
        assert_eq!(inbox.read_new().len(), 1);
        writeln!(f, "\"Stop\"}}").unwrap();
        assert_eq!(inbox.read_new()[0]["event"], "Stop");
    }
}
