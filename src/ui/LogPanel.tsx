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

  const entries = [...state.story.log].reverse();
  return (
    <>
      <h2>{t("menu.log")}</h2>
      {entries.map((l) => {
        const e = rules.story.find((s) => s.id === l.id);
        if (!e) return null;
        return (
          <article key={l.id} className={`log-entry from-${e.from}`}>
            <div className="hint">{t(`log.from.${e.from}`)}</div>
            <strong>{t(e.titleKey)}</strong>
            <p>{t(e.bodyKey, { system: system.name })}</p>
          </article>
        );
      })}
    </>
  );
}
