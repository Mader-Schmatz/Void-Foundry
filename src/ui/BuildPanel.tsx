import { basesOf, bayKeys, baySlots, canBuildStructure, canBuy, canBuyUpgrade, formatNumber, generatorAvailable, generatorCost, hasBayRoom, layoutShare, slotTypeAt, structureCost, techAllows, type GameState } from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";
import { HangarList, baseName } from "./Hangars";

/** Only what the skill tree has unlocked shows up here; the first unit always comes from the tree. */
export function BuildPanel({ state }: { state: GameState }) {
  const buy = useGame((s) => s.buy);
  const build = useGame((s) => s.build);
  const license = useGame((s) => s.license);
  const licences = rules.upgrades.filter((u) => techAllows(state, rules, (x) => x.kind === "upgrade" && x.id === u.id) && rules.tech.some((n) => n.unlocks.kind === "upgrade" && n.unlocks.id === u.id && state.tech.unlocked.includes(n.id)));
  const generators = rules.generators.filter((def) => generatorAvailable(state, rules, def));
  // Trade station parts are built in its window; here only the ship's extensions.
  const stations = rules.structures.filter(
    (def) => def.site !== "trade" && (techAllows(state, rules, (u) => u.kind === "structure" && u.id === def.id) || (state.structures[def.id] ?? 0) > 0),
  );

  return (
    <>
      <h2>{t("build.industry")}</h2>
      {generators.length === 0 && <p className="hint">{t("build.emptyHint")}</p>}
      {generators.length > 0 && (
        <div className="platform-hint">
          <span className="hint">{t("interior.where")}</span>
          <button onClick={() => useGame.getState().setShipWindow("interior")}>{t("interior.button")}</button>
        </div>
      )}
      {generators.map((def) => {
        const owned = state.generators[def.id] ?? 0;
        // Solar panels and drones can also go to a space station; everything else lives in the ship's interior.
        const bases = basesOf(state).filter((b) => {
          const type = slotTypeAt(rules, b, def.id);
          return type !== null && baySlots(state, rules, b, type) > 0;
        });
        const full = bases.every((b) => !hasBayRoom(state, rules, def.id, b));
        return (
          <div key={def.id} className="generator">
            <div>
              <div>
                <strong>{t(def.nameKey)}</strong>
                <span className="owned">{t("generator.owned", { count: owned })}</span>
                {(state.depot[def.id] ?? 0) > 0 && <span className="owned">{t("depot.count", { n: state.depot[def.id] ?? 0 })}</span>}
                {layoutShare(state, rules, def.id) > 0 && <span className="owned layout">{t("interior.bonus", { value: Math.round(layoutShare(state, rules, def.id) * 100) })}</span>}
              </div>
              <div className="hint">{t(def.descKey)}</div>
              {full && <div className="hint warn">{t("interior.full")}</div>}
            </div>
            {bases.length > 1 ? (
              <div className="buy-bases">
                {bases.map((b) => {
                  const type = slotTypeAt(rules, b, def.id)!;
                  const used = bayKeys(state, rules, b, type).filter((k) => state.bays[k]).length;
                  return (
                    <button key={b} disabled={!canBuy(state, def, rules, b)} onClick={() => buy(def, undefined, b)} title={t(`bays.${type}.slots`, { used, total: baySlots(state, rules, b, type) })}>
                      {baseName(state, b)} · {formatNumber(generatorCost(def, owned))} {t(`resource.${def.cost.resource}`)}
                    </button>
                  );
                })}
              </div>
            ) : (
              <button disabled={!canBuy(state, def, rules)} onClick={() => buy(def)}>
                {formatNumber(generatorCost(def, owned))} {t(`resource.${def.cost.resource}`)}
              </button>
            )}
          </div>
        );
      })}
      <HangarList state={state} />

      {stations.length > 0 && <h2 className="section">{t("build.stations")}</h2>}
      {stations.map((def) => {
        const level = state.structures[def.id] ?? 0;
        const maxed = level >= def.maxLevel;
        return (
          <div key={def.id} className="generator">
            <div>
              <div>
                <strong>{t(def.nameKey)}</strong>
                {level > 0 && <span className="owned">{t("structure.level", { level, max: def.maxLevel })}</span>}
              </div>
              <div className="hint">{t(def.descKey)}</div>
            </div>
            {maxed ? (
              <span className="hint">{t("structure.max")}</span>
            ) : (
              <button disabled={!canBuildStructure(state, def, rules)} onClick={() => build(def)}>
                {formatNumber(structureCost(def, level))} {t(`resource.${def.cost.resource}`)}
              </button>
            )}
          </div>
        );
      })}

      {licences.length > 0 && <h2 className="section">{t("build.licences")}</h2>}
      {licences.map((u) => {
        const owned = state.upgrades.includes(u.id);
        return (
          <div key={u.id} className="generator">
            <div>
              <strong>{t(u.nameKey)}</strong>
              <div className="hint">{t(u.descKey)}</div>
            </div>
            {owned ? (
              <span className="hint">{t("upgrade.bought")}</span>
            ) : (
              <button disabled={!canBuyUpgrade(state, u, rules)} onClick={() => license(u)}>
                {formatNumber(u.cost.amount)} {t(`resource.${u.cost.resource}`)}
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}
