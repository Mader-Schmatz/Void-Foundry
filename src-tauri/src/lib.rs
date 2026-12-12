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
fn drain_claude_events(watcher: tauri::State<Shared>) -> Result<Vec<ClaudeEvent>, String> {
    Ok(watcher.lock().map_err(|e| e.to_string())?.drain())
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
        .invoke_handler(tauri::generate_handler![save_game, load_game_candidates, drain_claude_events])
        .setup(|app| {
            let handle = app.handle();
            let checkpoint = save_dir(handle).ok().and_then(|d| watcher::load_checkpoint(&d.join(CHECKPOINT_FILE)));
            let shared: Shared = Arc::new(Mutex::new(watcher::Inner::new(transcript_root(handle), checkpoint)));
            app.manage(shared.clone());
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
