import { useEffect } from "react";
import { buyPaint, buyShop, canBuyPaint, canBuyShop, formatNumber, ownsPaint, selectPaint, type GameState, type PaintDef } from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";

/** Stardust: automatic perks by all stardust earned, and the shop that spends the balance. */
export function StardustWindow({ state, onClose }: { state: GameState; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const m = state.meta;
  const buy = (id: string) => {
    const s = useGame.getState().state;
    if (s) useGame.setState({ state: buyShop(s, rules, id) });
  };
  const paint = (id: string) => {
    const s = useGame.getState().state;
    if (s) useGame.setState({ state: ownsPaint(s, rules, id) ? selectPaint(s, rules, id) : buyPaint(s, rules, id) });
  };
  return (
    <div className="modal" role="dialog" onClick={onClose}>
      <div className="settings-window jump-window" onClick={(e) => e.stopPropagation()}>
        <header className="settings-title">
          <span>{t("stardust.title")}</span>
          <button className="link" onClick={onClose} aria-label={t("menu.close")}>
            ×
          </button>
        </header>
        <div className="jump-body">
          <p>{t("stardust.summary", { balance: formatNumber(m.stardust), total: formatNumber(m.stardustTotal), bonus: Math.round(m.stardustTotal * rules.prestige.bonusPerStardust * 100), jumps: m.jumps })}</p>
          <h3>{t("stardust.perks")}</h3>
          {rules.perks.map((p) => (
            <div key={p.at} className={`settings-row ${m.stardustTotal >= p.at ? "" : "hint"}`}>
              <span>{t(`perk.${p.kind}`, { value: p.kind === "probeTime" ? Math.round(p.value * 100) : p.value })}</span>
              <span>{m.stardustTotal >= p.at ? t("stardust.reached") : t("stardust.at", { at: p.at })}</span>
            </div>
          ))}
          <h3>{t("stardust.shop")}</h3>
          <p className="hint">{t("stardust.shopHelp")}</p>
          {rules.shop.map((item) => {
            const lvl = m.shop[item.id] ?? 0;
            return (
              <div key={item.id} className="settings-row">
                <div>
                  <div>
                    {t(item.nameKey)} ({lvl}/{item.max})
                  </div>
                  <div className="hint">{t(item.descKey)}</div>
                </div>
                <button disabled={!canBuyShop(state, rules, item.id)} onClick={() => buy(item.id)}>
                  {lvl >= item.max ? t("storage.max") : t("stardust.buy", { cost: item.cost })}
                </button>
              </div>
            );
          })}
          <h3>{t("stardust.paints")}</h3>
          <p className="hint">{t("stardust.paintsHelp")}</p>
          <div className="paint-grid">
            {rules.paints.map((p) => {
              const owned = ownsPaint(state, rules, p.id);
              const on = m.paint === p.id;
              return (
                <button key={p.id} className={`paint-card ${on ? "on" : ""}`} disabled={!owned && !canBuyPaint(state, rules, p.id)} onClick={() => paint(p.id)}>
                  <Swatch paint={p} />
                  <span>{t(p.nameKey)}</span>
                  <span className="hint">{on ? t("stardust.paintOn") : owned ? t("stardust.paintUse") : t("stardust.buy", { cost: p.cost })}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A small side view of the ship's habitat in the paint: hull, stripe band and trim lines. */
function Swatch({ paint }: { paint: PaintDef }) {
  return (
    <svg viewBox="0 0 120 44" width="120" height="44" aria-hidden="true">
      <path d="M8 22 L20 8 H104 Q114 8 114 22 Q114 36 104 36 H20 Z" fill={paint.hull} stroke="#0008" strokeWidth="1" />
      <rect x="18" y="24" width="92" height="7" fill={paint.stripe} />
      <rect x="18" y="22" width="92" height="1.5" fill={paint.trim} />
      <rect x="18" y="32" width="92" height="1" fill={paint.trim} />
      <circle cx="30" cy="15" r="3" fill={paint.trim} />
    </svg>
  );
}
