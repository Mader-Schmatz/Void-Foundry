import { BASES, bayKeys, baySlots, bayType, canBuildStructure, canBuy, canBuyUpgrade, formatNumber, freePlots, layoutShare, generatorAvailable, generatorCost, structureCost, techAllows, type GameState } from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";
import { HangarList } from "./Hangars";

/** Only what the skill tree has unlocked shows up here; the first unit always comes from the tree. */
export function BuildPanel({ state }: { state: GameState }) {
  const buy = useGame((s) => s.buy);
  const build = useGame((s) => s.build);
  const license = useGame((s) => s.license);
  const licences = rules.upgrades.filter((u) => techAllows(state, rules, (x) => x.kind === "upgrade" && x.id === u.id) && rules.tech.some((n) => n.unlocks.kind === "upgrade" && n.unlocks.id === u.id && state.tech.unlocked.includes(n.id)));
  const generators = rules.generators.filter((def) => generatorAvailable(state, rules, def));
  const stations = rules.structures.filter(
    (def) => techAllows(state, rules, (u) => u.kind === "structure" && u.id === def.id) || (state.structures[def.id] ?? 0) > 0,
  );

  return (
    <>
      <h2>{t("build.industry")}</h2>
      {generators.length === 0 && <p className="hint">{t("build.emptyHint")}</p>}
      {generators.length > 0 && (
        <div className="platform-hint">
          <span className="hint">{freePlots(state, rules).length === 0 ? t("platform.full") : t("platform.where")}</span>
          <button onClick={() => useGame.getState().setPlatformOpen(true)}>{t("platform.button")}</button>
        </div>
      )}
      {generators.map((def) => {
        const owned = state.generators[def.id] ?? 0;
        return (
          <div key={def.id} className="generator">
            <div>
              <div>
                <strong>{t(def.nameKey)}</strong>
                <span className="owned">{t("generator.owned", { count: owned })}</span>
                {layoutShare(state, rules, def.id) > 0 && <span className="owned layout">{t("platform.bonus", { value: Math.round(layoutShare(state, rules, def.id) * 100) })}</span>}
              </div>
              <div className="hint">{t(def.descKey)}</div>
            </div>
            {bayType(def) ? (
              <div className="buy-bases">
                {BASES.filter((b) => baySlots(state, rules, b, bayType(def)!) > 0).map((b) => {
                  const type = bayType(def)!;
                  const used = bayKeys(state, rules, b, type).filter((k) => state.bays[k]).length;
                  return (
                    <button key={b} disabled={!canBuy(state, def, rules, b)} onClick={() => buy(def, undefined, b)} title={t(`bays.${type}.slots`, { used, total: baySlots(state, rules, b, type) })}>
                      {t(`bays.base.${b}`)} · {formatNumber(generatorCost(def, owned))} {t(`resource.${def.cost.resource}`)}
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
