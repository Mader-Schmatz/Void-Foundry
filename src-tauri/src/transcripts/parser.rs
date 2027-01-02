//! Defensive parser for Claude Code transcript lines (JSONL).
//! The format is not officially specified: unknown fields are ignored, broken lines skipped,
//! and format versions are handled by adapters. Errors never reach the game.

use serde::Serialize;
use serde_json::Value;
use std::collections::{HashSet, VecDeque};

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum ClaudeEvent {
    #[serde(rename_all = "camelCase")]
    Usage {
        session_id: String,
        message_id: String,
        timestamp: i64,
        input_tokens: u64,
        output_tokens: u64,
        cache_read_tokens: u64,
        cache_creation_tokens: u64,
        stop_reason: Option<String>,
    },
    /// Every assistant/user line, not deduplicated: drives the "arbeitet/wartet" status.
    #[serde(rename_all = "camelCase")]
    Activity {
        session_id: String,
        timestamp: i64,
        role: String,
        stop_reason: Option<String>,
        /// Folder name of the working directory, e.g. "Void-Foundry".
        project: Option<String>,
    },
    /// A line from the hook inbox (Stop / Notification).
    #[serde(rename_all = "camelCase")]
    Hook {
        event: String,
        session_id: Option<String>,
        notification_type: Option<String>,
        project: Option<String>,
        timestamp: i64,
    },
    #[serde(rename_all = "camelCase")]
    ToolUse {
        session_id: String,
        tool_use_id: String,
        name: String,
        timestamp: i64,
    },
}

/// Remembers recently seen ids. One API response is logged as several lines
/// (one per content block) that all repeat the same message id and usage.
pub struct Seen {
    order: VecDeque<String>,
    set: HashSet<String>,
    cap: usize,
}

impl Seen {
    pub fn new(cap: usize) -> Self {
        Self { order: VecDeque::new(), set: HashSet::new(), cap }
    }

    pub fn from_ids(ids: impl IntoIterator<Item = String>, cap: usize) -> Self {
        let mut s = Self::new(cap);
        for id in ids {
            s.insert(id);
        }
        s
    }

    /// Returns true if the id is new.
    pub fn insert(&mut self, id: String) -> bool {
        if self.set.contains(&id) {
            return false;
        }
        if self.order.len() >= self.cap {
            if let Some(old) = self.order.pop_front() {
                self.set.remove(&old);
            }
        }
        self.set.insert(id.clone());
        self.order.push_back(id);
        true
    }

    pub fn ids(&self) -> Vec<String> {
        self.order.iter().cloned().collect()
    }
}

/// One transcript format generation.
pub trait TranscriptAdapter: Send + Sync {
    fn accepts(&self, line: &Value) -> bool;
    fn parse(&self, line: &Value, seen: &mut Seen, out: &mut Vec<ClaudeEvent>);
}

/// Claude Code 2.x: `type: "assistant"` lines with `message.id`, `message.usage` and
/// one content block per line (see docs/transcript-format.md).
pub struct V2Adapter;

fn u64_at(v: &Value, key: &str) -> u64 {
    v.get(key).and_then(Value::as_u64).unwrap_or(0)
}

fn str_at<'a>(v: &'a Value, key: &str) -> Option<&'a str> {
    v.get(key).and_then(Value::as_str)
}

fn parse_timestamp(v: &Value, fallback: i64) -> i64 {
    str_at(v, "timestamp")
        .and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
        .map(|d| d.timestamp_millis())
        .unwrap_or(fallback)
}

impl TranscriptAdapter for V2Adapter {
    fn accepts(&self, line: &Value) -> bool {
        // Lenient: lines without a version are tried too.
        str_at(line, "version").is_none_or(|v| v.starts_with("2."))
    }

    fn parse(&self, line: &Value, seen: &mut Seen, out: &mut Vec<ClaudeEvent>) {
        let kind = str_at(line, "type");
        if kind != Some("assistant") && kind != Some("user") {
            return;
        }
        let Some(message) = line.get("message") else { return };
        let session_id = str_at(line, "sessionId").unwrap_or("unknown").to_string();
        let timestamp = parse_timestamp(line, now_ms());
        out.push(ClaudeEvent::Activity {
            session_id: session_id.clone(),
            timestamp,
            role: kind.unwrap_or_default().to_string(),
            stop_reason: str_at(message, "stop_reason").map(str::to_string),
            project: str_at(line, "cwd").and_then(project_name),
        });
        if kind != Some("assistant") {
            return;
        }

        if let (Some(id), Some(usage)) = (str_at(message, "id"), message.get("usage")) {
            if seen.insert(format!("msg:{id}")) {
                out.push(ClaudeEvent::Usage {
                    session_id: session_id.clone(),
                    message_id: id.to_string(),
                    timestamp,
                    input_tokens: u64_at(usage, "input_tokens"),
                    output_tokens: u64_at(usage, "output_tokens"),
                    cache_read_tokens: u64_at(usage, "cache_read_input_tokens"),
                    cache_creation_tokens: u64_at(usage, "cache_creation_input_tokens"),
                    stop_reason: str_at(message, "stop_reason").map(str::to_string),
                });
            }
        }

        if let Some(blocks) = message.get("content").and_then(Value::as_array) {
            for block in blocks {
                if str_at(block, "type") != Some("tool_use") {
                    continue;
                }
                let Some(id) = str_at(block, "id") else { continue };
                if seen.insert(format!("tool:{id}")) {
                    out.push(ClaudeEvent::ToolUse {
                        session_id: session_id.clone(),
                        tool_use_id: id.to_string(),
                        name: str_at(block, "name").unwrap_or("unknown").to_string(),
                        timestamp,
                    });
                }
            }
        }
    }
}

/// Last path component of a working directory (Windows or Unix separators).
pub fn project_name(cwd: &str) -> Option<String> {
    cwd.trim_end_matches(['\\', '/']).rsplit(['\\', '/']).next().filter(|s| !s.is_empty()).map(str::to_string)
}

pub fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

pub struct Parser {
    adapters: Vec<Box<dyn TranscriptAdapter>>,
    pub seen: Seen,
    pub skipped_lines: u64,
}

impl Parser {
    pub fn new(seen: Seen) -> Self {
        Self { adapters: vec![Box::new(V2Adapter)], seen, skipped_lines: 0 }
    }

    /// Parses one line. Broken or unknown lines are counted and skipped.
    pub fn parse_line(&mut self, line: &str, out: &mut Vec<ClaudeEvent>) {
        let line = line.trim();
        if line.is_empty() {
            return;
        }
        let Ok(value) = serde_json::from_str::<Value>(line) else {
            self.skipped_lines += 1;
            return;
        };
        match self.adapters.iter().find(|a| a.accepts(&value)) {
            Some(adapter) => adapter.parse(&value, &mut self.seen, out),
            None => self.skipped_lines += 1,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const FIXTURE: &str = include_str!("../../../tests/fixtures/transcript-sample.jsonl");

    fn parse_all(text: &str) -> (Vec<ClaudeEvent>, Parser) {
        let mut p = Parser::new(Seen::new(1000));
        let mut out = Vec::new();
        for line in text.lines() {
            p.parse_line(line, &mut out);
        }
        (out, p)
    }

    #[test]
    fn counts_usage_once_per_message_id() {
        let (events, _) = parse_all(FIXTURE);
        let usages: Vec<_> = events.iter().filter(|e| matches!(e, ClaudeEvent::Usage { .. })).collect();
        // The fixture holds 2 distinct message ids across 4 assistant lines.
        assert_eq!(usages.len(), 2);
        match usages[0] {
            ClaudeEvent::Usage { output_tokens, cache_read_tokens, cache_creation_tokens, input_tokens, .. } => {
                assert_eq!((*input_tokens, *output_tokens, *cache_read_tokens, *cache_creation_tokens), (2, 588, 40440, 40032));
            }
            _ => unreachable!(),
        }
    }

    #[test]
    fn counts_each_tool_use_once() {
        let (events, _) = parse_all(&format!("{FIXTURE}\n{FIXTURE}"));
        let tools: Vec<_> = events
            .iter()
            .filter_map(|e| match e {
                ClaudeEvent::ToolUse { name, .. } => Some(name.as_str()),
                _ => None,
            })
            .collect();
        assert_eq!(tools, vec!["mcp__server__tool", "Bash", "Bash"]);
    }

    #[test]
    fn reports_activity_for_every_conversation_line() {
        let (events, _) = parse_all(FIXTURE);
        let roles: Vec<_> = events
            .iter()
            .filter_map(|e| match e {
                ClaudeEvent::Activity { role, .. } => Some(role.as_str()),
                _ => None,
            })
            .collect();
        assert_eq!(roles, vec!["assistant", "assistant", "user", "assistant", "user", "assistant"]);
    }

    #[test]
    fn skips_broken_and_half_written_lines() {
        let (events, p) = parse_all("{\"type\":\"assistant\",\"mess\nnot json\n\n{}\n");
        assert!(events.is_empty());
        assert_eq!(p.skipped_lines, 2);
    }

    #[test]
    fn ignores_unknown_versions() {
        let line = r#"{"type":"assistant","version":"3.0.0","message":{"id":"m","usage":{"output_tokens":5}}}"#;
        let (events, p) = parse_all(line);
        assert!(events.is_empty());
        assert_eq!(p.skipped_lines, 1);
    }

    #[test]
    fn parses_timestamps() {
        let (events, _) = parse_all(FIXTURE);
        match events.iter().find(|e| matches!(e, ClaudeEvent::Usage { .. })).unwrap() {
            ClaudeEvent::Usage { timestamp, .. } => assert_eq!(*timestamp, 1_797_034_906_659),
            _ => unreachable!(),
        }
    }

    #[test]
    fn serializes_camel_case_for_the_frontend() {
        let e = ClaudeEvent::ToolUse { session_id: "s".into(), tool_use_id: "t".into(), name: "Bash".into(), timestamp: 1 };
        assert_eq!(
            serde_json::to_string(&e).unwrap(),
            r#"{"kind":"toolUse","sessionId":"s","toolUseId":"t","name":"Bash","timestamp":1}"#
        );
    }

    #[test]
    fn project_name_from_cwd() {
        assert_eq!(project_name("C:\\Users\\x\\Void-Foundry").as_deref(), Some("Void-Foundry"));
        assert_eq!(project_name("/home/x/fire-tv/").as_deref(), Some("fire-tv"));
        assert_eq!(project_name(""), None);
    }

    #[test]
    fn seen_forgets_oldest_ids() {
        let mut s = Seen::new(2);
        assert!(s.insert("a".into()));
        assert!(s.insert("b".into()));
        assert!(s.insert("c".into()));
        assert!(s.insert("a".into()));
        assert!(!s.insert("c".into()));
    }
}
