import { useEffect, useState } from "react";
import { DIFFICULTIES, parseSeedInput, hashSeed, type Difficulty } from "../core";
import { t } from "../content/i18n";
import { createSlot, playSlot, removeSlot, useGame, type SlotSummary } from "./store";

/** Start screen: three portrait save slots. Empty slots show a plus and open the world settings. */
export function SlotScreen() {
  const slots = useGame((s) => s.slots);
  const [creating, setCreating] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  return (
    <main className="app slot-screen">
      <div className="slot-stars" />
      <h1 className="slot-title">
        VOID FOUNDRY
        <span>{t("slots.subtitle")}</span>
      </h1>
      <div className="slot-row">
        {(slots ?? [null, null, null]).map((s, i) => {
          const slot = i + 1;
          if (!slots) return <div key={slot} className="slot-card loading" />;
          if (!s)
            return (
              <button key={slot} className="slot-card empty" onClick={() => setCreating(slot)} aria-label={t("slots.new")}>
                <span className="plus">+</span>
                <span className="slot-label">{t("slots.new")}</span>
              </button>
            );
          return <FilledSlot key={slot} s={s} confirming={confirmDelete === slot} onConfirm={setConfirmDelete} />;
        })}
      </div>
      {creating !== null && <WorldSettings slot={creating} onClose={() => setCreating(null)} />}
    </main>
  );
}

function FilledSlot({ s, confirming, onConfirm }: { s: SlotSummary; confirming: boolean; onConfirm: (slot: number | null) => void }) {
  const date = s.savedAt ? new Date(s.savedAt).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) : "";
  return (
    <div className="slot-card filled">
      <button className="slot-main" disabled={s.broken} onClick={() => void playSlot(s.slot)}>
        <span className="slot-system">{t("slots.system", { name: s.systemName })}</span>
        {s.broken ? (
          <span className="warn">{t("slots.broken")}</span>
        ) : (
          <>
            <span className={`slot-difficulty d-${s.difficulty}`}>{t(`difficulty.${s.difficulty}`)}</span>
            <span className="hint">{t("slots.seed", { seed: s.seed })}</span>
            <span className="hint">{t("slots.progress", { count: s.unlocked })}</span>
            <span className="hint">{t("slots.saved", { date })}</span>
            <span className="slot-play">{t("slots.play")}</span>
          </>
        )}
      </button>
      {confirming ? (
        <div className="slot-confirm">
          <span>{t("slots.deleteConfirm")}</span>
          <button onClick={() => void removeSlot(s.slot).then(() => onConfirm(null))}>{t("slots.deleteYes")}</button>
          <button onClick={() => onConfirm(null)}>{t("slots.deleteNo")}</button>
        </div>
      ) : (
        <button className="link slot-delete" onClick={() => onConfirm(s.slot)}>
          {t("slots.delete")}
        </button>
      )}
    </div>
  );
}

function WorldSettings({ slot, onClose }: { slot: number; onClose: () => void }) {
  const [mode, setMode] = useState<"random" | "custom">("random");
  const [seedText, setSeedText] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("normal");
  const [hover, setHover] = useState<Difficulty | null>(null);
  const custom = parseSeedInput(seedText);
  const valid = mode === "random" || custom !== null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const start = () => {
    if (!valid) return;
    const seed = mode === "custom" && custom !== null ? custom : hashSeed(Date.now() ^ Math.floor(Math.random() * 0xffffffff));
    void createSlot(slot, seed, difficulty);
  };
  const shown = hover ?? difficulty;

  return (
    <div className="modal" role="dialog" onClick={onClose}>
      <div className="settings-window world-window" onClick={(e) => e.stopPropagation()}>
        <header className="settings-title">
          <span>{t("world.title")}</span>
          <button className="link" onClick={onClose} aria-label={t("menu.close")}>
            ×
          </button>
        </header>
        <div className="world-body">
          <h3>{t("world.seed")}</h3>
          <div className="segmented">
            <button className={mode === "random" ? "active" : ""} onClick={() => setMode("random")}>
              {t("world.seedRandom")}
            </button>
            <button className={mode === "custom" ? "active" : ""} onClick={() => setMode("custom")}>
              {t("world.seedCustom")}
            </button>
          </div>
          {mode === "custom" && (
            <div className="seed-input">
              <input autoFocus value={seedText} maxLength={40} placeholder={t("world.seedPlaceholder")} onChange={(e) => setSeedText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && start()} />
              <span className="hint">{custom !== null ? t("world.seedValue", { seed: custom }) : t("world.seedHint")}</span>
            </div>
          )}

          <h3>{t("world.difficulty")}</h3>
          <div className="difficulty-row" onMouseLeave={() => setHover(null)}>
            {DIFFICULTIES.map((d, i) => (
              <button
                key={d}
                className={`difficulty-card d-${d} ${difficulty === d ? "selected" : ""}`}
                onClick={() => setDifficulty(d)}
                onMouseEnter={() => setHover(d)}
                onFocus={() => setHover(d)}
              >
                <span className="chevrons">{"▲".repeat(i + 1)}</span>
                <span className="difficulty-name">{t(`difficulty.${d}`)}</span>
              </button>
            ))}
          </div>
          <p className="difficulty-quote">({t(`difficulty.${shown}.quote`)})</p>
          <p className="hint difficulty-effect">{t(`difficulty.${shown}.effect`)}</p>
        </div>
        <footer className="world-footer">
          <button onClick={onClose}>{t("world.cancel")}</button>
          <button className="primary" disabled={!valid} onClick={start}>
            {t("world.start")}
          </button>
        </footer>
      </div>
    </div>
  );
}
