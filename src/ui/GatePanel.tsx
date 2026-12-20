import { ACCESS_LOCATION, GATE_GOODS, canDeliverGate, deliverGate, formatNumber, gateComplete, gateProgress, gateUnlocked, type GameState } from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { FlyButton } from "./ShipPanels";
import { useGame } from "./store";
import { JumpDialog } from "./JumpDialog";
import { useState } from "react";

const update = (fn: (s: GameState) => GameState) => {
  const s = useGame.getState().state;
  if (s) useGame.setState({ state: fn(s) });
};

/** The access point: the jump gate construction site. */
export function GatePanel({ state, onClose }: { state: GameState; onClose: () => void }) {
  const [jumping, setJumping] = useState(false);
  const unlocked = gateUnlocked(state, rules);
  const done = gateComplete(state, rules);
  const seg = rules.gate[state.gate.segment];
  const here = !state.ship.travel && state.ship.at === ACCESS_LOCATION;
  return (
    <section className="planet-info">
      <div className="planet-head">
        <strong>{t("map.accessPoint")}</strong>
        <button className="link" onClick={onClose} aria-label={t("menu.close")}>
          ×
        </button>
      </div>
      {!unlocked ? (
        <p className="hint">{t("gate.locked")}</p>
      ) : (
        <>
          <h3>{t("gate.title")}</h3>
          <div className="fill-bar">
            <span style={{ width: `${Math.round(gateProgress(state, rules) * 100)}%` }} />
          </div>
          <p className="hint">{t("gate.progress", { pct: Math.floor(gateProgress(state, rules) * 100) })}</p>
          {done || !seg ? (
            <>
              <p>{t("gate.done")}</p>
              <button className="primary" onClick={() => setJumping(true)}>
                {t("jump.open")}
              </button>
              {jumping && <JumpDialog state={state} onClose={() => setJumping(false)} />}
            </>
          ) : (
            <>
              <div>{t("gate.segment", { n: state.gate.segment + 1, count: rules.gate.length, name: t(seg.nameKey) })}</div>
              {GATE_GOODS.filter((g) => seg.need[g] > 0).map((g) => (
                <div key={g} className="hint">
                  {t("gate.need", { good: t(`resource.${g}`), have: formatNumber(state.gate.delivered[g]), need: formatNumber(seg.need[g]) })}
                </div>
              ))}
              <p className="hint">{t("gate.help")}</p>
              {here ? (
                <button className="primary" disabled={!canDeliverGate(state, rules)} onClick={() => update((s) => deliverGate(s, rules))}>
                  {t("gate.deliver")}
                </button>
              ) : (
                <>
                  <p className="hint">{t("gate.notHere")}</p>
                  <FlyButton state={state} to={ACCESS_LOCATION} />
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
