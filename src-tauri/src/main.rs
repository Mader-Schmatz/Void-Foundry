// Prevents an additional console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // Called by Claude Code as a hook: record the event and exit, no window.
    if std::env::args().any(|a| a == void_foundry_lib::hooks::HOOK_FLAG) {
        void_foundry_lib::hooks::run_hook_mode();
        return;
    }
    void_foundry_lib::run()
}
