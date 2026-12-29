import { useEffect, useState } from "react";
import { FPS_OPTIONS, RESERVE_OPTIONS, generateSystem, type GameState, type TextureQuality } from "../core";
import { hookStatus, installHooks, removeHooks, type HookStatus } from "../bridge/claude";
import { isTauri } from "../bridge/tauri";
import { t } from "../content/i18n";
import { exitToMenu, useGame } from "./store";

type Category = "performance" | "graphics" | "notifications" | "game";
const CATEGORIES: readonly Category[] = ["performance", "graphics", "notifications", "game"];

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
            {CATEGORIES.map((c) => (
              <button key={c} className={category === c ? "active" : ""} onClick={() => setCategory(c)}>
                <span className="icon">{c === "performance" ? <GaugeIcon /> : c === "graphics" ? <ImageIcon /> : c === "notifications" ? <BellIcon /> : <FlagIcon />}</span>
                {t(`settings.cat.${c}`)}
              </button>
            ))}
          </nav>
          <section className="settings-content">
            {category === "performance" && <Performance state={state} />}
            {category === "graphics" && <Graphics state={state} />}
            {category === "notifications" && <Notifications state={state} />}
            {category === "game" && <Game state={state} />}
          </section>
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
          <div className="segmented">
            {FPS_OPTIONS.map((f) => (
              <button key={f} className={fps === f ? "active" : ""} onClick={() => update({ maxFps: f })}>
                {f}
              </button>
            ))}
          </div>
        </div>
      </Row>
      <Row title={t("settings.throttle")} desc={t("settings.throttle.desc")}>
        <Toggle on={state.settings.throttleBackground} onChange={(on) => update({ throttleBackground: on })} />
      </Row>
      <Row title={t("settings.animations")} desc={t("settings.animations.desc")}>
        <Toggle on={state.settings.animations} onChange={(on) => update({ animations: on })} />
      </Row>
    </>
  );
}

const QUALITIES: readonly TextureQuality[] = ["low", "medium", "high"];

function Graphics({ state }: { state: GameState }) {
  const update = useGame((s) => s.updateSettings);
  return (
    <>
      <h3>{t("settings.cat.graphics")}</h3>
      <Row title={t("settings.textures")} desc={t(`settings.textures.${state.settings.textureQuality}`)}>
        <div className="segmented">
          {QUALITIES.map((q) => (
            <button key={q} className={state.settings.textureQuality === q ? "active" : ""} onClick={() => update({ textureQuality: q })}>
              {t(`settings.quality.${q}`)}
            </button>
          ))}
        </div>
      </Row>
    </>
  );
}

function Game({ state }: { state: GameState }) {
  const update = useGame((s) => s.updateSettings);
  const name = generateSystem(state.systemSeed).name;
  return (
    <>
      <h3>{t("settings.cat.game")}</h3>
      <Row title={t("settings.game.world")} desc={t("settings.game.worldDesc", { name, seed: state.systemSeed, difficulty: t(`difficulty.${state.difficulty}`) })}>
        <span />
      </Row>
      <Row title={t("settings.game.menu")} desc={t("settings.game.menuDesc")}>
        <button onClick={() => void exitToMenu()}>{t("settings.game.menuButton")}</button>
      </Row>
      <Row title={t("settings.reserve")} desc={t("settings.reserve.desc")}>
        <div className="segmented">
          {RESERVE_OPTIONS.map((r) => (
            <button key={r} className={state.settings.autoReserve === r ? "active" : ""} onClick={() => update({ autoReserve: r })}>
              {Math.round(r * 100)} %
            </button>
          ))}
        </div>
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

function ImageIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 16l5-5 4 4 3-3 6 6" />
    </svg>
  );
}

function FlagIcon() {
  return (
    <svg {...iconProps}>
      <path d="M5 21V4h11l-2 4 2 4H5" />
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
