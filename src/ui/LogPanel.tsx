import { useEffect } from "react";
import type { GameState, SystemDef } from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";

/** Logbook: messages from Aurex, intercepted Helion signals and the ship computer. Newest first. */
export function LogPanel({ state, system }: { state: GameState; system: SystemDef }) {
  const readStory = useGame((s) => s.readStory);
  useEffect(() => {
    readStory();
  }, [readStory, state.story.log.length]);

  // Achievements appear here quietly (M11): a short line in the logbook, never a popup.
  const entries = [...state.story.log.map((l) => ({ ...l, ach: false })), ...state.meta.achievements.map((a) => ({ ...a, ach: true }))].sort((a, b) => b.at - a.at);
  return (
    <>
      <h2>{t("menu.log")}</h2>
      {entries.map((l) => {
        if (l.ach) {
          const a = rules.achievements.find((x) => x.id === l.id);
          if (!a) return null;
          return (
            <article key={`ach:${l.id}`} className="log-entry log-achievement">
              <div className="hint">{t("log.achievement")}</div>
              <strong>{t(a.nameKey)}</strong> <span className="hint">{t(`ach.bonus.${a.bonus.kind}`, { value: String(Math.round(a.bonus.value * 100)) })}</span>
            </article>
          );
        }
        const e = rules.story.find((s) => s.id === l.id);
        if (!e) return null;
        return (
          <article key={l.id} className={`log-entry from-${e.from}`}>
            <div className="hint">{e.from === "contact" && e.character ? t(`char.${e.character}`) : t(`log.from.${e.from}`)}</div>
            <strong>{t(e.titleKey)}</strong>
            <p>{t(e.bodyKey, { system: system.name })}</p>
          </article>
        );
      })}
    </>
  );
}
