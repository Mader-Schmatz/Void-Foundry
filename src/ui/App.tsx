import { useEffect, useMemo, useState } from "react";
import { canBuy, claudeBoost, formatNumber, generateSystem, generatorCost, ratePerSecond } from "../core";
import { generators } from "../content/generators";
import { rules } from "../content/rules";
import { formatDuration, t } from "../content/i18n";
import { ClaudeSettings } from "./ClaudeSettings";
import { MapView } from "./map/MapView";
import { PlanetInfo } from "./PlanetInfo";
import { StatusBar } from "./StatusBar";
import { startGame, useGame } from "./store";
import "./app.css";

export function App() {
  const state = useGame((s) => s.state);
  const offline = useGame((s) => s.offline);
  const restoredBackup = useGame((s) => s.restoredBackup);
  const buy = useGame((s) => s.buy);
  const dismissOffline = useGame((s) => s.dismissOffline);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    void startGame();
  }, []);

  const seed = state?.systemSeed;
  const system = useMemo(() => (seed === undefined ? null : generateSystem(seed)), [seed]);

  if (!state || !system) return <main className="app" />;
  const planet = system.planets.find((p) => p.id === selected) ?? null;

  return (
    <main className="app">
      <MapView system={system} selectedId={selected} onSelect={setSelected} />

      <header className="hud">
        <div className="hud-block">
          <div className="system-name">{t("map.system", { name: system.name })}</div>
          <div className="res">
            <span className="label">{t("resource.ore")}</span>
            <span className="value">{formatNumber(state.resources.ore)}</span>
            <span className="rate">{t("rate.perSecond", { value: formatNumber(ratePerSecond(state, rules, "ore")) })}</span>
          </div>
          <div className="res">
            <span className="label">{t("resource.computeCores")}</span>
            <span className="value">{formatNumber(state.resources.computeCores)}</span>
            <span className="rate">{t("claude.boost", { value: Math.round(claudeBoost(state.claude, rules.claude) * 100) })}</span>
          </div>
        </div>
        <StatusBar />
        <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen}>
          {t(menuOpen ? "menu.close" : "menu.open")}
        </button>
      </header>

      {restoredBackup && <p className="notice floating">{t("save.restoredBackup")}</p>}

      {menuOpen && (
        <aside className="panel">
          <h2>{t("menu.build")}</h2>
          {generators.map((def) => {
            const owned = state.generators[def.id] ?? 0;
            return (
              <div key={def.id} className="generator">
                <div>
                  <strong>{t(def.nameKey)}</strong>
                  <span className="owned">{t("generator.owned", { count: owned })}</span>
                </div>
                <button disabled={!canBuy(state, def)} onClick={() => buy(def)}>
                  {t("generator.buy", { cost: formatNumber(generatorCost(def, owned)) })}
                </button>
              </div>
            );
          })}
          <ClaudeSettings />
        </aside>
      )}

      {planet && <PlanetInfo planet={planet} onClose={() => setSelected(null)} />}

      {offline && (
        <div className="modal" role="dialog">
          <div className="modal-box">
            <h2>{t("offline.title")}</h2>
            <p>{t("offline.body", { duration: formatDuration(offline.elapsedMs), ore: formatNumber(offline.oreGained) })}</p>
            <button onClick={dismissOffline}>{t("offline.ok")}</button>
          </div>
        </div>
      )}
    </main>
  );
}
