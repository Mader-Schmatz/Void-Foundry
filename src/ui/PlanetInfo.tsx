import {
  canBuildOutpost, canBuildTradePost, formatNumber, outpostCost, planetLocation, planetsReachable, shipAt, tradePostCost,
  type GameState, type PlanetDef, type PlanetRef,
} from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";
import { FlyButton } from "./ShipPanels";
import { MiningOverview } from "./Hangars";
import { StationBuild } from "./StationWindow";

export function PlanetInfo({ planet, index, state, onClose }: { planet: PlanetDef; index: number; state: GameState; onClose: () => void }) {
  const outpost = useGame((s) => s.outpost);
  const tradePost = useGame((s) => s.tradePost);
  const setCloseUp = useGame((s) => s.setCloseUp);
  const ref: PlanetRef = { id: planet.id, kind: planet.kind, index };
  const colony = state.planets[planet.id];
  const level = colony?.outpost ?? 0;
  const max = rules.colonies.outpostMaxLevel;
  const kind = rules.colonies.kinds[planet.kind];
  const costRes = t(`resource.${rules.colonies.outpostCost.resource}`);
  const hours = planet.periodMin / 60;

  return (
    <section className="planet-info">
      <div className="planet-head">
        <strong>{planet.name}</strong>
        <button className="link" onClick={onClose} aria-label={t("menu.close")}>
          ×
        </button>
      </div>
      <div>{t(`planet.kind.${planet.kind}`)}</div>
      <div className="hint">{t("planet.orbit", { value: hours >= 1 ? `${hours.toFixed(1).replace(".", ",")} h` : `${Math.round(planet.periodMin)} min` })}</div>
      {planet.moons > 0 && <div className="hint">{t("planet.moons", { count: planet.moons })}</div>}
      <FlyButton state={state} to={planetLocation(planet.id)} />
      <button onClick={() => setCloseUp({ kind: "planet", id: planet.id })}>{t("close.open")}</button>
      <StationBuild state={state} at={planetLocation(planet.id)} />
      <MiningOverview state={state} target={planetLocation(planet.id)} />

      {!planetsReachable(state, rules) ? (
        <p className="hint">{t("planet.locked")}</p>
      ) : (
        <>
          <div className="hint">{t(kind.descKey, { rate: kind.output.rate.toLocaleString("de-DE") })}</div>
          {level > 0 && <div>{t("planet.outpost.level", { level, max })}</div>}
          {!shipAt(state, planetLocation(planet.id)) && <div className="hint">{t("ship.needDock")}</div>}
          {level < max && (
            <button disabled={!canBuildOutpost(state, rules, ref)} onClick={() => outpost(ref)}>
              {level === 0 ? t("planet.outpost.found") : t("planet.outpost.expand", { level: level + 1 })} · {formatNumber(outpostCost(rules, ref, level))} {costRes}
            </button>
          )}
          {level > 0 &&
            (colony?.tradePost ? (
              <div className="hint">{t("planet.tradePost.built")}</div>
            ) : (
              <button disabled={!canBuildTradePost(state, rules, ref)} onClick={() => tradePost(ref)}>
                {t("planet.tradePost.build")} · {formatNumber(tradePostCost(rules, ref))} {t(`resource.${rules.colonies.tradePostCost.resource}`)}
              </button>
            ))}
        </>
      )}
    </section>
  );
}
