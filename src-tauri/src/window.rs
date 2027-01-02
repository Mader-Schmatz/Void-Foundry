//! Window placement for a second monitor: the window-state plugin restores the last position;
//! if that monitor is gone, the window is moved back onto the primary monitor.

use tauri::{PhysicalPosition, WebviewWindow};

pub fn ensure_on_screen(window: &WebviewWindow) -> tauri::Result<()> {
    let pos = window.outer_position()?;
    let size = window.outer_size()?;
    let (cx, cy) = (pos.x + size.width as i32 / 2, pos.y + size.height as i32 / 2);
    let visible = window.available_monitors()?.iter().any(|m| {
        let (mp, ms) = (m.position(), m.size());
        cx >= mp.x && cx < mp.x + ms.width as i32 && cy >= mp.y && cy < mp.y + ms.height as i32
    });
    if !visible {
        if let Some(primary) = window.primary_monitor()? {
            let p = primary.position();
            window.set_position(PhysicalPosition::new(p.x + 40, p.y + 40))?;
        } else {
            window.center()?;
        }
    }
    Ok(())
}
