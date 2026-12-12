import { useEffect, useState } from "react";
import { hookStatus, installHooks, removeHooks, type HookStatus } from "../bridge/claude";
import { isTauri } from "../bridge/tauri";
import { t } from "../content/i18n";
import { useGame } from "./store";

export function ClaudeSettings() {
  const notifyOn = useGame((s) => s.state?.settings.notifyWhenWaiting ?? false);
  const setNotify = useGame((s) => s.setNotifyWhenWaiting);
  const [hooks, setHooks] = useState<HookStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isTauri()) hookStatus().then(setHooks, (e: unknown) => setError(String(e)));
  }, []);

  const run = (action: () => Promise<HookStatus>) => {
    setError(null);
    action().then(setHooks, (e: unknown) => setError(String(e)));
  };

  return (
    <details className="settings">
      <summary>{t("settings.title")}</summary>
      {hooks && (
        <div className="setting">
          <div>
            {t("settings.hooks")}: {t(hooks.installed ? "settings.hooks.installed" : "settings.hooks.missing")}
          </div>
          <button onClick={() => run(hooks.installed ? removeHooks : installHooks)}>
            {t(hooks.installed ? "settings.hooks.remove" : "settings.hooks.install")}
          </button>
          <div className="hint">{t("settings.hooks.note", { path: hooks.settingsPath })}</div>
        </div>
      )}
      <label className="setting">
        <input type="checkbox" checked={notifyOn} onChange={(e) => setNotify(e.target.checked)} />
        {t("settings.notify")}
      </label>
      {error && <div className="notice">{t("settings.error", { message: error })}</div>}
    </details>
  );
}
