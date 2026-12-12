import {
  canBuildStructure, canBuy, canBuyUpgrade, formatNumber, generatorCost, isUnlocked, meetsRequirement, structureCost,
  type GameState, type Requirement,
} from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";

function requirementText(req: Requirement): string {
  switch (req.kind) {
    case "structure":
      return t("requires.structure", { name: t(rules.structures.find((s) => s.id === req.structure)?.nameKey ?? req.structure), level: req.level });
    case "produced":
      return t("requires.produced", { amount: formatNumber(req.amount), resource: t(`resource.${req.resource}`) });
    case "generator":
      return t("requires.generator", { count: req.count, name: t(rules.generators.find((g) => g.id === req.generator)?.nameKey ?? req.generator) });
  }
}

export function BuildPanel({ state }: { state: GameState }) {
  const buy = useGame((s) => s.buy);
  const build = useGame((s) => s.build);
  const license = useGame((s) => s.license);
  const stationsVisible = rules.structures.some((d) => meetsRequirement(state, d.requires) || (state.structures[d.id] ?? 0) > 0);
  const licencesVisible = rules.upgrades.some((u) => meetsRequirement(state, u.requires));

  return (
    <>
      <h2>{t("build.industry")}</h2>
      {rules.generators.map((def) => {
        const owned = state.generators[def.id] ?? 0;
        if (!isUnlocked(state, def)) {
          const req = def.requires!;
          return (
            <div key={def.id} className="generator locked">
              <span className="hint">{requirementText({ kind: "generator", generator: req.generator, count: req.count })}</span>
            </div>
          );
        }
        return (
          <div key={def.id} className="generator">
            <div>
              <div>
                <strong>{t(def.nameKey)}</strong>
                <span className="owned">{t("generator.owned", { count: owned })}</span>
              </div>
              <div className="hint">{t(def.descKey)}</div>
            </div>
            <button disabled={!canBuy(state, def)} onClick={() => buy(def)}>
              {formatNumber(generatorCost(def, owned))} {t(`resource.${def.cost.resource}`)}
            </button>
          </div>
        );
      })}

      {stationsVisible && <h2 className="section">{t("build.stations")}</h2>}
      {stationsVisible &&
        rules.structures.map((def) => {
          const level = state.structures[def.id] ?? 0;
          if (!meetsRequirement(state, def.requires) && level === 0) {
            return (
              <div key={def.id} className="generator locked">
                <span className="hint">
                  {t(def.nameKey)}: {def.requires ? requirementText(def.requires) : ""}
                </span>
              </div>
            );
          }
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
                <button disabled={!canBuildStructure(state, def)} onClick={() => build(def)}>
                  {formatNumber(structureCost(def, level))} {t(`resource.${def.cost.resource}`)}
                </button>
              )}
            </div>
          );
        })}

      {licencesVisible && <h2 className="section">{t("build.licences")}</h2>}
      {licencesVisible &&
        rules.upgrades.map((u) => {
          if (!meetsRequirement(state, u.requires)) return null;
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
                <button disabled={!canBuyUpgrade(state, u)} onClick={() => license(u)}>
                  {formatNumber(u.cost.amount)} {t(`resource.${u.cost.resource}`)}
                </button>
              )}
            </div>
          );
        })}
    </>
  );
}
