import type { GameState, SystemDef } from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";

/** New logbook entries open large, one after another. */
export function StoryPopup({ state, system }: { state: GameState; system: SystemDef }) {
  const readNext = useGame((s) => s.readNext);
  const next = state.story.log[state.story.read];
  const entry = next && rules.story.find((e) => e.id === next.id);
  if (!entry) return null;
  const remaining = state.story.log.length - state.story.read - 1;
  return (
    <div className="modal" role="dialog">
      <div className={`modal-box story from-${entry.from}`}>
        <div className="hint">{entry.from === "contact" && entry.character ? t(`char.${entry.character}`) : t(`log.from.${entry.from}`)}</div>
        <h2>{t(entry.titleKey)}</h2>
        <p>{t(entry.bodyKey, { system: system.name })}</p>
        <button onClick={readNext}>{remaining > 0 ? t("story.next", { count: remaining }) : t("story.close")}</button>
      </div>
    </div>
  );
}
