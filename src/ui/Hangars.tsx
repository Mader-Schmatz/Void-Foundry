import {
  canDeploy, canStay, deploy, isHangar, parseBayKey, parseLocation, planetMiningAllowed, planetPosition, recall, setStay, type Bay, type GameState,
} from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { geometryFor, locationName } from "./travel";
import { useGame } from "./store";

const update = (fn: (s: GameState) => GameState) => {
  const s = useGame.getState().state;
  if (s) useGame.setState({ state: fn(s) });
};

/** Flight seconds from a hangar's base (parked ship or the Nexus) to a target, by the map geometry. */
export function hangarDistance(state: GameState, key: string, target: string, now = Date.now()): number | null {
  const geo = geometryFor(state.systemSeed);
  const k = parseBayKey(key);
  if (!k) return null;
  let from;
  if (k.base === "ship") {
    if (state.ship.travel || !state.ship.at) return null;
    from = geo.shipPosition(state, now).pos;
  } else {
    const def = rules.structures.find((s) => s.id === "nexus");
    from = def && geo.stationSite(def, now);
  }
  const p = parseLocation(target);
  if (!from || !p) return null;
  let to;
  if (p.kind === "field") {
    const f = rules.fields.find((x) => x.id === p.id);
    to = f && geo.fieldPosition(f, now);
  } else if (p.kind === "planet") {
    const planet = geo.system.planets.find((x) => x.id === p.id);
    to = planet && planetPosition(planet, now);
  }
  if (!to) return null;
  return Math.hypot(to.x - from.x, to.y - from.y) / rules.storage.shipSpeed;
}

export const inRange = (state: GameState, key: string, target: string): boolean => {
  const s = hangarDistance(state, key, target);
  return s !== null && s <= rules.bays.rangeSeconds;
};

export function hangarName(key: string): string {
  const k = parseBayKey(key);
  return k ? t(k.base === "ship" ? "hangar.ship" : "hangar.nexus", { n: k.index + 1 }) : key;
}

const droneName = (bay: Bay) => t(rules.generators.find((g) => g.id === bay.kind)?.nameKey ?? bay.kind);

const hangars = (state: GameState) => Object.entries(state.bays).filter(([k, b]) => isHangar(rules, k, b)).sort(([a], [b]) => a.localeCompare(b));

/** In a field's or planet's panel: send drones there, or call them back. */
export function DeployPanel({ state, target }: { state: GameState; target: string }) {
  const list = hangars(state);
  if (list.length === 0) return null;
  const planet = parseLocation(target)?.kind === "planet";
  if (planet && !planetMiningAllowed(state, rules)) return <div className="hint">{t("hangar.needCertificate")}</div>;
  return (
    <div className="deploy">
      <div className="deploy-title">{t("hangar.deployTitle")}</div>
      {list.map(([key, bay]) => {
        const here = bay.target === target;
        const secs = hangarDistance(state, key, target);
        const ok = secs !== null && secs <= rules.bays.rangeSeconds;
        return (
          <div key={key} className="deploy-row">
            <span>
              {hangarName(key)} · {bay.level} {droneName(bay)}
            </span>
            {here ? (
              <button onClick={() => update((s) => recall(s, key))}>{t("hangar.recall")}</button>
            ) : (
              <button
                disabled={!canDeploy(state, rules, key, target, ok)}
                title={secs === null ? t("hangar.shipMoving") : ok ? "" : t("hangar.outOfRange", { seconds: Math.ceil(secs), range: rules.bays.rangeSeconds })}
                onClick={() => update((s) => deploy(s, rules, key, target, inRange(s, key, target)))}
              >
                {secs !== null && !ok ? t("hangar.tooFar", { seconds: Math.ceil(secs) }) : t("hangar.deploy")}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Overview of all hangars: where they work, recall, leave behind at a field with storage. */
export function HangarList({ state }: { state: GameState }) {
  const list = hangars(state);
  if (list.length === 0) return null;
  return (
    <>
      <h2 className="section">{t("hangar.title")}</h2>
      <p className="hint">{t("hangar.help", { range: rules.bays.rangeSeconds })}</p>
      {list.map(([key, bay]) => (
        <div key={key} className="generator">
          <div>
            <div>
              <strong>{hangarName(key)}</strong>
              <span className="owned">
                {bay.level} {droneName(bay)}
              </span>
            </div>
            <div className={`hint ${bay.target ? "" : "warn"}`}>{bay.target ? t("hangar.at", { place: locationName(state, bay.target) }) : t("hangar.idle")}</div>
            {key.startsWith("ship:") && bay.target && (canStay(state, key) || bay.stay) && (
              <label className="hint stay">
                <input type="checkbox" checked={bay.stay} onChange={(e) => update((s) => setStay(s, key, e.target.checked))} /> {t("hangar.stay")}
              </label>
            )}
          </div>
          {bay.target && <button onClick={() => update((s) => recall(s, key))}>{t("hangar.recall")}</button>}
        </div>
      ))}
    </>
  );
}
