import { useEffect, useState } from "react";
import { DIFFICULTIES, formatNumber, generateSystem, jumpStardust, jumpTargets, leftoverBonus, type Difficulty, type GameState, type JumpTarget } from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { jumpGate } from "./store";

/** Big window with X: pick the target system and the difficulty, see what comes along, then jump. */
export function JumpDialog({ state, onClose }: { state: GameState; onClose: () => void }) {
  const targets = jumpTargets(state, rules);
  const [pick, setPick] = useState<JumpTarget>(targets[0]!);
  const [difficulty, setDifficulty] = useState<Difficulty>(state.difficulty);
  const underway = [state.tech.probe && t("jump.underway.probe"), state.fields.scouting && t("jump.underway.survey"), state.ship.travel && t("jump.underway.flight"), state.expedition.mission && t("jump.underway.expedition"), state.inbox.items.some((i) => i.loot) && t("jump.underway.loot")].filter(Boolean);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal" role="dialog" onClick={onClose}>
      <div className="settings-window jump-window" onClick={(e) => e.stopPropagation()}>
        <header className="settings-title">
          <span>{t("jump.title")}</span>
          <button className="link" onClick={onClose} aria-label={t("menu.close")}>
            ×
          </button>
        </header>
        <div className="jump-body">
          <p>{t("jump.stardust", { value: formatNumber(jumpStardust(state, rules)), bonus: Math.round((state.meta.stardustTotal + jumpStardust(state, rules)) * rules.prestige.bonusPerStardust * 100) })}</p>
          {leftoverBonus(state, rules) >= 0.01 && <p className="hint">{t("jump.leftover", { credits: formatNumber(state.resources.credits), value: Math.round(leftoverBonus(state, rules) * 100) })}</p>}
          <h3>{t("jump.target")}</h3>
          <div className="difficulty-row">
            {targets.map((tg) => {
              const m = rules.systems.find((x) => x.id === tg.modifier)!;
              return (
                <button key={tg.seed} className={`difficulty-card jump-card ${pick.seed === tg.seed ? "selected d-normal" : ""}`} onClick={() => setPick(tg)}>
                  <span className="difficulty-name">{generateSystem(tg.seed).name}</span>
                  <strong>{t(m.nameKey)}</strong>
                  <span className="hint">{t(m.descKey)}</span>
                </button>
              );
            })}
          </div>
          <h3>{t("world.difficulty")}</h3>
          <div className="jump-difficulty">
            {DIFFICULTIES.map((d) => (
              <button key={d} className={difficulty === d ? "active" : ""} onClick={() => setDifficulty(d)} title={t(`difficulty.${d}.effect`)}>
                {t(`difficulty.${d}`)}
              </button>
            ))}
          </div>
          <div className="jump-lists">
            <div>
              <h3>{t("jump.keep")}</h3>
              <p className="hint">{t("jump.keep.list")}</p>
            </div>
            <div>
              <h3>{t("jump.leave")}</h3>
              <p className="hint">{t("jump.leave.list")}</p>
              {underway.length > 0 && <p className="hint warn">{t("jump.underway", { list: underway.join(", ") })}</p>}
            </div>
          </div>
          <button
            className="primary"
            onClick={() => {
              void jumpGate(pick, difficulty);
              onClose();
            }}
          >
            {t("jump.go")}
          </button>
        </div>
      </div>
    </div>
  );
}
