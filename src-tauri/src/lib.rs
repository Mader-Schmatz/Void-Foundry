pub mod hooks;
mod save;
mod transcripts;
mod window;

use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use tauri::Manager;
use transcripts::parser::ClaudeEvent;
use transcripts::watcher::{self, Shared};

const CHECKPOINT_FILE: &str = "transcript-watcher.json";

fn save_dir(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    app.path().app_data_dir().map_err(|e| e.to_string())
}

#[tauri::command]
fn save_game(app: tauri::AppHandle, watcher: tauri::State<Shared>, json: String) -> Result<(), String> {
    let dir = save_dir(&app)?;
    save::write_save(&dir, &json).map_err(|e| e.to_string())?;
    // Stored together with the save, so transcript progress and game state never diverge.
    let cp = watcher.lock().map_err(|e| e.to_string())?.checkpoint();
    watcher::store_checkpoint(&dir.join(CHECKPOINT_FILE), &cp).map_err(|e| e.to_string())
}

#[tauri::command]
fn drain_claude_events(watcher: tauri::State<Shared>, inbox: tauri::State<Mutex<hooks::Inbox>>) -> Result<Vec<ClaudeEvent>, String> {
    let mut events = watcher.lock().map_err(|e| e.to_string())?.drain();
    for v in inbox.lock().map_err(|e| e.to_string())?.read_new() {
        let s = |k: &str| v.get(k).and_then(|x| x.as_str()).map(str::to_string);
        events.push(ClaudeEvent::Hook {
            event: s("event").unwrap_or_default(),
            session_id: s("sessionId"),
            notification_type: s("notificationType"),
            project: s("project"),
            timestamp: v.get("timestamp").and_then(|x| x.as_i64()).unwrap_or_else(transcripts::parser::now_ms),
        });
    }
    Ok(events)
}

fn home() -> Result<PathBuf, String> {
    hooks::home_dir().ok_or_else(|| "home folder not found".to_string())
}

#[tauri::command]
fn hook_status() -> Result<hooks::HookStatus, String> {
    Ok(hooks::status(&home()?))
}

#[tauri::command]
fn install_hooks() -> Result<hooks::HookStatus, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    hooks::install(&home()?, &exe)
}

#[tauri::command]
fn remove_hooks() -> Result<hooks::HookStatus, String> {
    hooks::uninstall(&home()?)
}

/// `VOID_FOUNDRY_TRANSCRIPTS` overrides the default `~/.claude/projects`.
fn transcript_root(app: &tauri::AppHandle) -> PathBuf {
    if let Some(p) = std::env::var_os("VOID_FOUNDRY_TRANSCRIPTS") {
        return PathBuf::from(p);
    }
    app.path().home_dir().unwrap_or_default().join(".claude").join("projects")
}

#[tauri::command]
fn load_game_candidates(app: tauri::AppHandle) -> Result<Vec<String>, String> {
    Ok(save::read_candidates(&save_dir(&app)?))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            save_game,
            load_game_candidates,
            drain_claude_events,
            hook_status,
            install_hooks,
            remove_hooks
        ])
        .setup(|app| {
            let handle = app.handle();
            let checkpoint = save_dir(handle).ok().and_then(|d| watcher::load_checkpoint(&d.join(CHECKPOINT_FILE)));
            let shared: Shared = Arc::new(Mutex::new(watcher::Inner::new(transcript_root(handle), checkpoint)));
            app.manage(shared.clone());
            app.manage(Mutex::new(hooks::Inbox::new(hooks::inbox_path(&hooks::home_dir().unwrap_or_default()))));
            watcher::spawn(shared);

            if let Some(win) = app.get_webview_window("main") {
                if let Err(e) = window::ensure_on_screen(&win) {
                    eprintln!("window placement check failed: {e}");
                }
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Void Foundry");
}
