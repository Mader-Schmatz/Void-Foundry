import { canSurvey, dangerAllowed, defense, fieldLocation, fieldOreMultiplier, formatDuration, surveyCost, surveyMs, yieldFactor, type FieldDef, type GameState } from "../core";
import { FieldStorages, FlyButton } from "./ShipPanels";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";
import { MiningOverview } from "./Hangars";
import { StationBuild } from "./StationWindow";

export function FieldInfo({ field, state, onClose }: { field: FieldDef; state: GameState; onClose: () => void }) {
  const survey = useGame((s) => s.survey);
  const setCloseUp = useGame((s) => s.setCloseUp);
  const scouted = state.fields.scouted.includes(field.id);
  const scouting = state.fields.scouting?.id === field.id ? state.fields.scouting : null;

  return (
    <section className="planet-info">
      <div className="planet-head">
        <strong>{t(field.nameKey)}</strong>
        <button className="link" onClick={onClose} aria-label={t("menu.close")}>
          ×
        </button>
      </div>
      {field.danger && (
        <div className={`hint ${dangerAllowed(state, rules, field) ? "" : "warn"}`}>
          {t("field.danger", { defense: field.danger.defense, have: defense(state, rules), bonus: Math.round((field.danger.bonus - 1) * 100) })}
        </div>
      )}
      {scouted ? (
        <>
          <div>{t("field.yield", { value: fieldOreMultiplier(state, rules, field).toLocaleString("de-DE") })}</div>
          {!state.fields.fixedYield && <div className="hint">{t("field.yieldFactor", { pct: Math.round(yieldFactor(state.systemSeed, field.id, rules) * 100) })}</div>}
          {field.crystalRate > 0 && <div className="hint">{t("field.crystals")}</div>}
          <FlyButton state={state} to={fieldLocation(field.id)} />
          <button onClick={() => setCloseUp({ kind: "field", id: field.id })}>{t("close.open")}</button>
          <StationBuild state={state} at={fieldLocation(field.id)} />
          <MiningOverview state={state} target={fieldLocation(field.id)} />
          <FieldStorages state={state} field={field} />
        </>
      ) : scouting ? (
        <div className="hint">{t("field.surveying", { time: formatDuration(scouting.doneAt - state.lastTickAt) })}</div>
      ) : (
        <>
          <div className="hint">{t("field.unknown")}</div>
          <button disabled={!canSurvey(state, field, rules)} onClick={() => survey(field)}>
            {t("field.survey", { cost: surveyCost(state, rules).amount.toLocaleString("de-DE"), resource: t(`resource.${surveyCost(state, rules).resource}`), time: formatDuration(surveyMs(state, rules)) })}
          </button>
          <div className="hint">{t("field.surveyHint")}</div>
        </>
      )}
    </section>
  );
}
