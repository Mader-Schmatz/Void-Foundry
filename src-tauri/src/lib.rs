mod save;
mod window;

use tauri::Manager;

fn save_dir(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    app.path().app_data_dir().map_err(|e| e.to_string())
}

#[tauri::command]
fn save_game(app: tauri::AppHandle, json: String) -> Result<(), String> {
    save::write_save(&save_dir(&app)?, &json).map_err(|e| e.to_string())
}

#[tauri::command]
fn load_game_candidates(app: tauri::AppHandle) -> Result<Vec<String>, String> {
    Ok(save::read_candidates(&save_dir(&app)?))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .invoke_handler(tauri::generate_handler![save_game, load_game_candidates])
        .setup(|app| {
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
