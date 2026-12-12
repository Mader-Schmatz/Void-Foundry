import { useEffect, useState } from "react";
import {
  bayType, canBuy, formatNumber, generatorAvailable, generatorCost, layoutShare, layoutStrength, parseHex, plotBonus, plots, terrainAt, type GameState,
} from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";

const SIZE = 44;
const SQ3 = Math.sqrt(3);

/** Colors and short marks per module kind. */
const LOOK: Record<string, { color: string; mark: string }> = {
  miningDrone: { color: "#8a7a62", mark: "⛏" },
  heavyDrone: { color: "#a06b3c", mark: "⚒" },
  solarArray: { color: "#3f6fb5", mark: "☀" },
  refinery: { color: "#c9a24a", mark: "♨" },
  powerNode: { color: "#5b8fd9", mark: "ϟ" },
};

function center(key: string): { x: number; y: number } {
  const h = parseHex(key);
  return { x: SIZE * SQ3 * (h.q + h.r / 2), y: SIZE * 1.5 * h.r };
}

function hexPath(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join("L")}Z`;
}

/** Big window: the hex build platform. Click a module, then another plot to move it (free). */
export function PlatformWindow({ state }: { state: GameState }) {
  const open = useGame((s) => s.platformOpen);
  const setOpen = useGame((s) => s.setPlatformOpen);
  const buy = useGame((s) => s.buy);
  const move = useGame((s) => s.move);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  if (!open) return null;
  const keys = plots(state, rules);
  const modules = state.platform.modules;
  const strength = layoutStrength(state, rules);
  const centers = keys.map(center);
  const pad = SIZE + 12;
  const minX = Math.min(...centers.map((c) => c.x)) - pad;
  const maxX = Math.max(...centers.map((c) => c.x)) + pad;
  const minY = Math.min(...centers.map((c) => c.y)) - pad;
  const maxY = Math.max(...centers.map((c) => c.y)) + pad;
  const sel = selected ? modules[selected] : undefined;
  const buildable = rules.generators.filter((g) => generatorAvailable(state, rules, g) && !bayType(g));

  const click = (key: string) => {
    if (selected && sel && key !== selected) {
      move(selected, key);
      setSelected(null);
      return;
    }
    setSelected(key === selected ? null : key);
  };

  return (
    <div className="modal" role="dialog" onClick={() => setOpen(false)}>
      <div className="settings-window platform-window" onClick={(e) => e.stopPropagation()}>
        <header className="settings-title">
          <span>{t("platform.title")}</span>
          <button className="link" onClick={() => setOpen(false)} aria-label={t("menu.close")}>
            ×
          </button>
        </header>
        <p className="skilltree-status">
          {t("platform.plots", { used: keys.filter((k) => modules[k]).length, total: keys.length })} · {t("platform.help")}
        </p>
        <div className="platform-body">
          <div className="platform-grid">
            <svg viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} width={(maxX - minX) * 1.6} height={(maxY - minY) * 1.6}>
              {keys.map((key) => {
                const { x, y } = center(key);
                const m = modules[key];
                const terrain = terrainAt(state.systemSeed, key, rules);
                const bonus = m ? plotBonus(state, rules, key) * strength : 0;
                const look = m ? (LOOK[m.kind] ?? { color: "#666", mark: "?" }) : null;
                // The module grows with its level (small panel -> large solar field), without clutter.
                const grow = m ? Math.min(1, 0.45 + Math.log10(m.level + 1) * 0.35) : 0;
                const isSel = key === selected;
                const target = selected && sel && key !== selected;
                return (
                  <g key={key} className={`plot ${terrain ?? ""} ${isSel ? "selected" : ""} ${target ? "target" : ""}`} onClick={() => click(key)}>
                    <path d={hexPath(x, y, SIZE - 2)} className="plot-base" />
                    {terrain === "sunward" && <path d={hexPath(x, y, SIZE - 6)} className="plot-sun" />}
                    {terrain === "crystal" && <circle cx={x + SIZE * 0.45} cy={y - SIZE * 0.35} r={4} className="plot-crystal" />}
                    {m && look && (
                      <>
                        <path d={hexPath(x, y, (SIZE - 8) * grow)} fill={look.color} className="plot-module" />
                        <text x={x} y={y + 2} className="plot-mark">
                          {look.mark}
                        </text>
                        <text x={x} y={y + SIZE * 0.58} className="plot-level">
                          {m.level}
                        </text>
                        {bonus > 0 && (
                          <text x={x} y={y - SIZE * 0.68} className="plot-bonus">
                            +{Math.round(bonus * 100)}%
                          </text>
                        )}
                      </>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
          <aside className="platform-side">
            {selected === null ? (
              <>
                <p className="hint">{t("platform.rules")}</p>
                {rules.generators
                  .filter((g) => (state.generators[g.id] ?? 0) > 0 && !bayType(g) && !g.support)
                  .map((g) => (
                    <div key={g.id} className="hint">
                      {t("platform.total", { name: t(g.nameKey), value: Math.round(layoutShare(state, rules, g.id) * 100) })}
                    </div>
                  ))}
              </>
            ) : sel ? (
              <>
                <strong>{t(rules.generators.find((g) => g.id === sel.kind)?.nameKey ?? sel.kind)}</strong>
                <div>{t("platform.level", { level: sel.level })}</div>
                <div>{t("platform.bonus", { value: Math.round(plotBonus(state, rules, selected) * strength * 100) })}</div>
                <Terrain state={state} plot={selected} />
                <p className="hint">{t("platform.selected", { name: t(rules.generators.find((g) => g.id === sel.kind)?.nameKey ?? sel.kind) })}</p>
                <button onClick={() => setSelected(null)}>{t("platform.cancel")}</button>
              </>
            ) : (
              <>
                <strong>{t("platform.empty")}</strong>
                <Terrain state={state} plot={selected} />
                {buildable.map((g) => {
                  const bonus = plotBonus(state, rules, selected, { kind: g.id, level: 1 }) * strength;
                  return (
                    <div key={g.id} className="generator">
                      <div>
                        <strong>{t(g.nameKey)}</strong>
                        {bonus > 0 && <span className="owned">{t("platform.bonus", { value: Math.round(bonus * 100) })}</span>}
                      </div>
                      <button
                        disabled={!canBuy(state, g, rules)}
                        onClick={() => {
                          buy(g, selected);
                          setSelected(null);
                        }}
                      >
                        {t("platform.buildHere")} · {formatNumber(generatorCost(g, state.generators[g.id] ?? 0))} {t(`resource.${g.cost.resource}`)}
                      </button>
                    </div>
                  );
                })}
              </>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}

function Terrain({ state, plot }: { state: GameState; plot: string }) {
  const terrain = terrainAt(state.systemSeed, plot, rules);
  return terrain ? <div className={`hint terrain-${terrain}`}>{t(`platform.terrain.${terrain}`)}</div> : null;
}
