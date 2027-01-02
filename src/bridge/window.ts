import { isTauri } from "./tauri";

export type WindowMode = "focused" | "background" | "hidden";

/**
 * Reports whether the window is focused, visible in the background (e.g. on the second monitor)
 * or hidden/minimized. WebView2 does not reliably fire visibilitychange on minimize, so the
 * Tauri window is asked directly.
 */
export async function watchWindowMode(onChange: (mode: WindowMode) => void): Promise<void> {
  let last: WindowMode | null = null;
  const emit = (mode: WindowMode) => {
    if (mode !== last) {
      last = mode;
      onChange(mode);
    }
  };

  if (!isTauri()) {
    const update = () => emit(document.hidden ? "hidden" : document.hasFocus() ? "focused" : "background");
    document.addEventListener("visibilitychange", update);
    window.addEventListener("focus", update);
    window.addEventListener("blur", update);
    update();
    return;
  }

  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const win = getCurrentWindow();
  const update = async () => {
    const [minimized, visible, focused] = await Promise.all([win.isMinimized(), win.isVisible(), win.isFocused()]);
    emit(minimized || !visible || document.hidden ? "hidden" : focused ? "focused" : "background");
  };
  await win.onFocusChanged(() => void update());
  await win.onResized(() => void update());
  document.addEventListener("visibilitychange", () => void update());
  // Safety net: some state changes (restore from taskbar) come without an event.
  setInterval(() => void update(), 2000);
  await update();
}
