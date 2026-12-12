import { useEffect, useState } from "react";
import { FPS_MAX, FPS_MIN, type GameState } from "../core";
import { hookStatus, installHooks, removeHooks, type HookStatus } from "../bridge/claude";
import { isTauri } from "../bridge/tauri";
import { t } from "../content/i18n";
import { useGame } from "./store";

type Category = "performance" | "notifications";

/** Settings window: categories on the left, rows with label, description and control on the right. */
export function SettingsModal({ state, onClose }: { state: GameState; onClose: () => void }) {
  const [category, setCategory] = useState<Category>("performance");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal" role="dialog" onClick={onClose}>
      <div className="settings-window" onClick={(e) => e.stopPropagation()}>
        <header className="settings-title">
          <span>{t("settings.window")}</span>
          <button className="link" onClick={onClose} aria-label={t("menu.close")}>
            ×
          </button>
        </header>
        <div className="settings-body">
          <nav className="settings-nav">
            {(["performance", "notifications"] as const).map((c) => (
              <button key={c} className={category === c ? "active" : ""} onClick={() => setCategory(c)}>
                <span className="icon">{c === "performance" ? <GaugeIcon /> : <BellIcon />}</span>
                {t(`settings.cat.${c}`)}
              </button>
            ))}
          </nav>
          <section className="settings-content">{category === "performance" ? <Performance state={state} /> : <Notifications state={state} />}</section>
        </div>
      </div>
    </div>
  );
}

function Row({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="settings-row">
      <div>
        <div className="row-title">{title}</div>
        <div className="hint">{desc}</div>
      </div>
      <div className="row-control">{children}</div>
    </div>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return <button role="switch" aria-checked={on} className={`toggle ${on ? "on" : ""}`} onClick={() => onChange(!on)} />;
}

function Performance({ state }: { state: GameState }) {
  const update = useGame((s) => s.updateSettings);
  const fps = state.settings.maxFps;
  return (
    <>
      <h3>{t("settings.cat.performance")}</h3>
      <Row title={t("settings.fps")} desc={t("settings.fps.desc")}>
        <div className="fps">
          <input type="range" min={FPS_MIN} max={FPS_MAX} step={5} value={fps} onChange={(e) => update({ maxFps: Number(e.target.value) })} />
          <span className="fps-value">{fps} fps</span>
        </div>
      </Row>
      <Row title={t("settings.throttle")} desc={t("settings.throttle.desc")}>
        <Toggle on={state.settings.throttleBackground} onChange={(on) => update({ throttleBackground: on })} />
      </Row>
    </>
  );
}

function Notifications({ state }: { state: GameState }) {
  const update = useGame((s) => s.updateSettings);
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
    <>
      <h3>{t("settings.cat.notifications")}</h3>
      <Row
        title={t("settings.hooks")}
        desc={hooks ? `${t(hooks.installed ? "settings.hooks.installed" : "settings.hooks.missing")}. ${t("settings.hooks.note", { path: hooks.settingsPath })}` : t("settings.hooks.unavailable")}
      >
        {hooks && <button onClick={() => run(hooks.installed ? removeHooks : installHooks)}>{t(hooks.installed ? "settings.hooks.remove" : "settings.hooks.install")}</button>}
      </Row>
      <Row title={t("settings.notify")} desc={t("settings.notify.desc")}>
        <Toggle on={state.settings.notifyWhenWaiting} onChange={(on) => update({ notifyWhenWaiting: on })} />
      </Row>
      {error && <div className="notice">{t("settings.error", { message: error })}</div>}
    </>
  );
}

const iconProps = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

function GaugeIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 18a9 9 0 1 1 16 0" />
      <path d="M12 14l4-5" />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg {...iconProps}>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </svg>
  );
}
