import { canBuy, formatNumber, generatorCost, isUnlocked, type GameState } from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";

export function BuildPanel({ state }: { state: GameState }) {
  const buy = useGame((s) => s.buy);
  return (
    <>
      <h2>{t("menu.build")}</h2>
      {rules.generators.map((def) => {
        const owned = state.generators[def.id] ?? 0;
        if (!isUnlocked(state, def)) {
          const req = def.requires!;
          const reqDef = rules.generators.find((g) => g.id === req.generator);
          return (
            <div key={def.id} className="generator locked">
              <span className="hint">{t("generator.locked", { count: req.count, name: t(reqDef?.nameKey ?? req.generator) })}</span>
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
    </>
  );
}
