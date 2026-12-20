import {
  canDeploy, droneRange, fieldLocation, fieldRing, homeOf, inReach, isHangar, parseBayKey, parseLocation, planetMiningAllowed, recall, deploy, stationById,
  type BaseId, type Bay, type GameState,
} from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { locationName } from "./travel";
import { useGame } from "./store";

const update = (fn: (s: GameState) => GameState) => {
  const s = useGame.getState().state;
  if (s) useGame.setState({ state: fn(s) });
};

/** "Schiff" or the station's name ("Station 1"). */
export function baseName(state: GameState, base: BaseId): string {
  if (base === "ship") return t("bays.base.ship");
  const st = stationById(state, base);
  return st ? t("station.name", { n: base.slice(1), place: locationName(state, st.at) }) : base;
}

export function hangarName(_state: GameState, key: string): string {
  const k = parseBayKey(key);
  if (!k) return key;
  return k.base === "ship" ? t("hangar.ship", { n: k.index + 1 }) : t("hangar.station", { station: k.base.slice(1), n: k.index + 1 });
}

const droneName = (bay: Bay) => t(rules.generators.find((g) => g.id === bay.kind)?.nameKey ?? bay.kind);

const hangars = (state: GameState, base?: BaseId) =>
  Object.entries(state.bays)
    .filter(([k, b]) => isHangar(rules, k, b) && (base === undefined || parseBayKey(k)?.base === base))
    .sort(([a], [b]) => a.localeCompare(b));

/** Places a base's drones can mine: its own place first, then fields along the belt within range. */
export function reachableTargets(state: GameState, base: BaseId): string[] {
  const home = homeOf(state, base);
  if (!home) return [];
  const fields =
    droneRange(state, rules) > 0
      ? fieldRing(rules)
          .filter((id) => state.fields.scouted.includes(id))
          .map(fieldLocation)
          .filter((f) => f !== home && inReach(state, rules, base, f))
      : [];
  return [home, ...fields];
}

/**
 * Drone control of one base (ship window, station window): the drones mine only on site, i.e. where the base is,
 * or with range research on neighbouring fields.
 */
export function HangarControl({ state, base }: { state: GameState; base: BaseId }) {
  const list = hangars(state, base);
  const targets = reachableTargets(state, base);
  return (
    <>
      <h3>{t("hangar.title")}</h3>
      <p className="hint">{base === "ship" ? t("hangar.helpShip") : t("hangar.helpStation")}</p>
      {droneRange(state, rules) > 0 && <p className="hint">{t("hangar.range", { n: droneRange(state, rules) })}</p>}
      {list.length === 0 && <p className="hint">{t("hangar.none")}</p>}
      {base === "ship" && !homeOf(state, "ship") && list.length > 0 && <p className="hint warn">{t("hangar.shipMoving")}</p>}
      {list.map(([key, bay]) => (
        <div key={key} className="generator">
          <div>
            <div>
              <strong>{hangarName(state, key)}</strong>
              <span className="owned">
                {bay.level} {droneName(bay)}
              </span>
            </div>
            <div className={`hint ${bay.target ? "" : "warn"}`}>{bay.target ? t("hangar.at", { place: locationName(state, bay.target) }) : t("hangar.idle")}</div>
          </div>
          <div className="row">
            {targets.map((target) => {
              const planet = parseLocation(target)?.kind === "planet";
              const blocked = planet && !planetMiningAllowed(state, rules);
              return bay.target === target ? null : (
                <button key={target} disabled={!canDeploy(state, rules, key, target)} title={blocked ? t("hangar.needCertificate") : ""} onClick={() => update((s) => deploy(s, rules, key, target))}>
                  {t("hangar.mineAt", { place: locationName(state, target) })}
                </button>
              );
            })}
            {bay.target && <button onClick={() => update((s) => recall(s, key))}>{t("hangar.recall")}</button>}
          </div>
        </div>
      ))}
    </>
  );
}

/** Read-only: who mines at a place (field or planet panel). */
export function MiningOverview({ state, target }: { state: GameState; target: string }) {
  const list = hangars(state).filter(([, b]) => b.target === target);
  if (list.length === 0) return null;
  return (
    <div className="deploy">
      <div className="deploy-title">{t("hangar.minedHere")}</div>
      {list.map(([key, bay]) => (
        <div key={key} className="deploy-row">
          <span>
            {hangarName(state, key)} · {bay.level} {droneName(bay)}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Overview of all drones: where they work. Control is in the ship and station windows (mining only on site). */
export function HangarList({ state }: { state: GameState }) {
  const list = hangars(state);
  if (list.length === 0) return null;
  return (
    <>
      <h2 className="section">{t("hangar.overview")}</h2>
      <p className="hint">{t("hangar.overviewHelp")}</p>
      {list.map(([key, bay]) => (
        <div key={key} className="generator">
          <div>
            <div>
              <strong>{hangarName(state, key)}</strong>
              <span className="owned">
                {bay.level} {droneName(bay)}
              </span>
            </div>
            <div className={`hint ${bay.target ? "" : "warn"}`}>{bay.target ? t("hangar.at", { place: locationName(state, bay.target) }) : t("hangar.idle")}</div>
          </div>
        </div>
      ))}
    </>
  );
}
