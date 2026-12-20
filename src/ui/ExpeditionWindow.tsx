import { useEffect } from "react";
import {
  buildExpedition, canBuildExpedition, canLaunchMission, expeditionDefense, expeditionHull, formatNumber, installExpeditionModule, launchMission, missionNeedsMet,
  removeExpeditionModule, wellEquipped, type GameState, type MissionDef,
} from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";

const update = (fn: (s: GameState) => GameState) => {
  const s = useGame.getState().state;
  if (s) useGame.setState({ state: fn(s) });
};

export const duration = (minutes: number): string => (minutes < 60 ? `${minutes} min` : `${minutes / 60} h`);

function needs(def: MissionDef): string {
  const n = def.needs;
  return [
    n.hull && t("expedition.need.hull", { value: n.hull }),
    n.defense && t("expedition.need.defense", { value: n.defense }),
    n.gate && t("expedition.need.gate", { value: Math.round(n.gate * 100) }),
  ].filter(Boolean).join(", ");
}

/** The expedition ship: build it, give it modules, send it on one mission at a time. */
export function ExpeditionWindow({ state, onClose }: { state: GameState; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const e = state.expedition;
  const c = rules.expedition.cost;
  const running = e.mission && rules.missions.find((m) => m.id === e.mission!.id);
  return (
    <div className="modal" role="dialog" onClick={onClose}>
      <div className="settings-window jump-window" onClick={(ev) => ev.stopPropagation()}>
        <header className="settings-title">
          <span>{t("expedition.title")}</span>
          <button className="link" onClick={onClose} aria-label={t("menu.close")}>
            ×
          </button>
        </header>
        <div className="jump-body">
          {!e.built ? (
            <>
              <p>{t("expedition.notBuilt")}</p>
              <button disabled={!canBuildExpedition(state, rules)} onClick={() => update((s) => buildExpedition(s, rules))}>
                {t("expedition.build", { metal: formatNumber(c.metal), credits: formatNumber(c.credits) })}
              </button>
            </>
          ) : (
            <>
              <p>{t("expedition.stats", { hull: expeditionHull(state, rules), defense: expeditionDefense(state, rules) })}</p>
              <h3>{t("expedition.modules", { used: e.modules.length, max: rules.expedition.moduleSlots })}</h3>
              {e.modules.map((m) => (
                <div key={m.id} className="settings-row">
                  <span>
                    {t(`module.${m.category}`)} · {t(`rarity.${m.rarity}`)}
                  </span>
                  <button disabled={!!e.mission} onClick={() => update((s) => removeExpeditionModule(s, m.id))}>
                    {t("expedition.remove")}
                  </button>
                </div>
              ))}
              {e.modules.length < rules.expedition.moduleSlots &&
                (state.vessel.cargo.length === 0 ? (
                  <p className="hint">{t("expedition.noCargo")}</p>
                ) : (
                  state.vessel.cargo.map((m) => (
                    <div key={m.id} className="settings-row hint">
                      <span>
                        {t(`module.${m.category}`)} · {t(`rarity.${m.rarity}`)}
                      </span>
                      <button disabled={!!e.mission} onClick={() => update((s) => installExpeditionModule(s, rules, m.id))}>
                        {t("expedition.install")}
                      </button>
                    </div>
                  ))
                ))}
              <h3>{t("expedition.missions")}</h3>
              <p className="hint">{t("expedition.help")}</p>
              {running && e.mission && (
                <p className="notice">{t("expedition.away", { name: t(running.nameKey), minutes: Math.max(0, Math.ceil((e.mission.endAt - state.lastTickAt) / 60_000)) })}</p>
              )}
              {rules.missions.map((m) => (
                <div key={m.id} className={`settings-row ${missionNeedsMet(state, rules, m) ? "" : "hint"}`}>
                  <div>
                    <div>
                      {t(m.nameKey)} · {duration(m.minutes)}
                    </div>
                    <div className="hint">{t(m.descKey)}</div>
                    {needs(m) && <div className="hint">{t("expedition.needs", { needs: needs(m) })}</div>}
                    {wellEquipped(state, rules, m) && <div className="hint">{t("expedition.good")}</div>}
                  </div>
                  <button disabled={!canLaunchMission(state, rules, m.id)} onClick={() => update((s) => launchMission(s, rules, m.id, s.lastTickAt))}>
                    {t("expedition.start")}
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
