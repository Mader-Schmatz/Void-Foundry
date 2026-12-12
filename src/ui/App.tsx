import { useEffect } from "react";
import { canBuy, claudeBoost, formatNumber, generatorCost, ratePerSecond } from "../core";
import { generators } from "../content/generators";
import { rules } from "../content/rules";
import { formatDuration, t } from "../content/i18n";
import { ClaudeSettings } from "./ClaudeSettings";
import { StatusBar } from "./StatusBar";
import { startGame, useGame } from "./store";
import "./app.css";

export function App() {
  const state = useGame((s) => s.state);
  const offline = useGame((s) => s.offline);
  const restoredBackup = useGame((s) => s.restoredBackup);
  const buy = useGame((s) => s.buy);
  const dismissOffline = useGame((s) => s.dismissOffline);

  useEffect(() => {
    void startGame();
  }, []);

  if (!state) return <main className="app" />;

  return (
    <main className="app">
      <h1>{t("app.title")}</h1>
      <StatusBar />
      {restoredBackup && <p className="notice">{t("save.restoredBackup")}</p>}

      <section className="resources">
        <div>
          <span className="label">{t("resource.ore")}</span>
          <span className="value">{formatNumber(state.resources.ore)}</span>
          <span className="rate">{t("rate.perSecond", { value: formatNumber(ratePerSecond(state, rules, "ore")) })}</span>
        </div>
        <div>
          <span className="label">{t("resource.computeCores")}</span>
          <span className="value">{formatNumber(state.resources.computeCores)}</span>
          <span className="rate">{t("claude.boost", { value: Math.round(claudeBoost(state.claude, rules.claude) * 100) })}</span>
        </div>
      </section>

      <section className="generators">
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
      </section>

      <ClaudeSettings />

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
