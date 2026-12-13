import { useEffect, useState } from "react";
import {
  bayKeys, bayType, canBuy, depotCount, formatNumber, generatorAvailable, generatorCost, layoutStrength, maxLevel, moveBay, panelEnergy, parseBayKey, slotBonus,
  slotFromDepot, slotTypeAt, sunFactor, unslot, type GameState, type GeneratorDef,
} from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { HangarList } from "./Hangars";
import { locationName } from "./travel";
import { useGame, type ShipTab } from "./store";

const update = (fn: (s: GameState) => GameState) => {
  const s = useGame.getState().state;
  if (s) useGame.setState({ state: fn(s) });
};

/** Colours and short marks per generator kind, shared by the interior view and the build menu. */
export const LOOK: Record<string, { color: string; mark: string }> = {
  miningDrone: { color: "#8a7a62", mark: "⛏" },
  heavyDrone: { color: "#a06b3c", mark: "⚒" },
  solarArray: { color: "#3f6fb5", mark: "☀" },
  refinery: { color: "#c9a24a", mark: "♨" },
  powerNode: { color: "#5b8fd9", mark: "ϟ" },
};

const TABS: readonly ShipTab[] = ["overview", "interior", "hangar", "solar"];
const genName = (kind: string) => t(rules.generators.find((g) => g.id === kind)?.nameKey ?? kind);

/** The ship's window (click on the ship): overview, interior slots, hangars and solar arms. */
export function ShipWindow({ state }: { state: GameState }) {
  const tab = useGame((s) => s.shipWindow);
  const setTab = useGame((s) => s.setShipWindow);
  useEffect(() => {
    if (!tab) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTab(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, setTab]);
  if (!tab) return null;
  return (
    <div className="modal" role="dialog" onClick={() => setTab(null)}>
      <div className="settings-window ship-window" onClick={(e) => e.stopPropagation()}>
        <header className="settings-title">
          <span>{t("ship.window.title")}</span>
          <button className="link" onClick={() => setTab(null)} aria-label={t("menu.close")}>
            ×
          </button>
        </header>
        <div className="settings-body">
          <nav className="settings-nav">
            {TABS.map((c) => (
              <button key={c} className={tab === c ? "active" : ""} onClick={() => setTab(c)}>
                {t(`ship.tab.${c}`)}
              </button>
            ))}
          </nav>
          <div className="settings-content">
            {tab === "overview" && <Overview state={state} />}
            {tab === "interior" && <Interior state={state} />}
            {tab === "hangar" && <HangarList state={state} />}
            {tab === "solar" && <Solar state={state} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function Overview({ state }: { state: GameState }) {
  const slots = bayKeys(state, rules, "ship", "slot");
  const solar = bayKeys(state, rules, "ship", "solar");
  const depot = Object.entries(state.depot).filter(([, n]) => n > 0);
  return (
    <>
      <h3>{t("ship.tab.overview")}</h3>
      <p>{state.ship.at ? t("ship.window.at", { place: locationName(state, state.ship.at) }) : t("ship.window.travelling")}</p>
      <div className="ship-stats">
        <div>
          <span className="hint">{t("ship.stat.slots")}</span>
          <strong>
            {slots.filter((k) => state.bays[k]).length} / {slots.length}
          </strong>
        </div>
        <div>
          <span className="hint">{t("ship.stat.solar")}</span>
          <strong>
            {solar.filter((k) => state.bays[k]).length} / {solar.length}
          </strong>
        </div>
        <div>
          <span className="hint">{t("ship.stat.sun")}</span>
          <strong>×{sunFactor(state, rules, "ship").toFixed(2)}</strong>
        </div>
      </div>
      <p className="hint">{t("ship.sunHelp")}</p>
      {depot.length > 0 && (
        <>
          <h3>{t("depot.title")}</h3>
          <p className="hint">{t("depot.help")}</p>
          {depot.map(([kind, n]) => (
            <div key={kind}>
              {n} × {genName(kind)}
            </div>
          ))}
        </>
      )}
    </>
  );
}

/**
 * Cut through the ship: the interior slots stand in a row along the truss, from the habitat at the front
 * to the drive section at the back. Click a slot, then another to move or swap it (free).
 */
function Interior({ state }: { state: GameState }) {
  const [selected, setSelected] = useState<string | null>(null);
  const buy = useGame((s) => s.buy);
  const keys = bayKeys(state, rules, "ship", "slot");
  const strength = layoutStrength(state, rules);
  const sel = selected ? state.bays[selected] : undefined;
  const placeable = rules.generators.filter((g) => slotTypeAt(rules, "ship", g.id) === "slot" && (generatorAvailable(state, rules, g) || depotCount(state, g.id) > 0));
  const W = 128;
  const width = keys.length * W + 230;
  const H = 240;

  const click = (key: string) => {
    if (selected && sel && key !== selected) {
      update((s) => moveBay(s, rules, selected, key));
      setSelected(null);
      return;
    }
    setSelected(key === selected ? null : key);
  };

  return (
    <div className="interior">
      <p className="hint">{t("interior.help")}</p>
      <div className="interior-scroll">
        <svg viewBox={`0 0 ${width} ${H}`} width="100%" style={{ maxWidth: width * 1.2 }} className="interior-svg">
          {/* Hull outline in the proportions of the 3D model: drive at the back (left), truss, habitat at the front (right). */}
          <path d={`M24,78 L92,64 L112,36 L${width - 150},36 L${width - 62},52 L${width - 18},120 L${width - 62},188 L${width - 150},204 L112,204 L92,176 L24,162 Z`} className="hull" />
          <rect x={6} y={86} width={24} height={68} rx={6} className="engine" />
          <text x={62} y={124} className="hull-label">
            {t("interior.drive")}
          </text>
          <text x={width - 72} y={124} className="hull-label">
            {t("interior.habitat")}
          </text>
          {keys.map((key, i) => {
            const x = 116 + i * W;
            const bay = state.bays[key];
            const look = bay ? (LOOK[bay.kind] ?? { color: "#666", mark: "?" }) : null;
            const max = maxLevel(rules, key);
            const bonus = bay ? slotBonus(state, rules, key) * strength : 0;
            const isSel = key === selected;
            const target = selected && sel && key !== selected;
            const cx = x + (W - 12) / 2;
            return (
              <g key={key} className={`slot ${isSel ? "selected" : ""} ${target ? "target" : ""}`} onClick={() => click(key)}>
                <rect x={x} y={52} width={W - 12} height={136} rx={8} className="slot-base" />
                {bay && look && (
                  <>
                    <text x={cx} y={72} className="slot-level">
                      {bay.level} / {max}
                    </text>
                    <text x={cx} y={110} className="slot-mark">
                      {look.mark}
                    </text>
                    {/* Stacked units: the slot fills up with its level. */}
                    {Array.from({ length: Math.min(bay.level, max) }, (_, n) => (
                      <rect key={n} x={x + 7 + (n % 5) * 21} y={162 - Math.floor(n / 5) * 22} width={17} height={18} rx={3} fill={look.color} opacity={0.55 + 0.045 * n} />
                    ))}
                  </>
                )}
                {!bay && (
                  <text x={cx} y={124} className="slot-empty">
                    {t("interior.free")}
                  </text>
                )}
                {bonus > 0 && (
                  <text x={cx} y={46} className="slot-bonus">
                    +{Math.round(bonus * 100)} %
                  </text>
                )}
                {i < keys.length - 1 && <line x1={x + W - 12} y1={120} x2={x + W} y2={120} className="slot-link" />}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="interior-side">
        {!selected ? (
          <p className="hint">{t("interior.rules")}</p>
        ) : sel ? (
          <>
            <strong>{genName(sel.kind)}</strong>
            <div>
              {t("interior.level", { level: sel.level, max: maxLevel(rules, selected) })}
              {slotBonus(state, rules, selected) > 0 && ` · ${t("interior.bonus", { value: Math.round(slotBonus(state, rules, selected) * strength * 100) })}`}
            </div>
            {sel.target && <div className="hint">{t("hangar.at", { place: locationName(state, sel.target) })}</div>}
            <p className="hint">{t("interior.selected")}</p>
            <div className="row">
              {depotCount(state, sel.kind) > 0 && sel.level < maxLevel(rules, selected) && (
                <button onClick={() => update((s) => slotFromDepot(s, rules, sel.kind, selected))}>{t("interior.fromDepot", { n: depotCount(state, sel.kind) })}</button>
              )}
              <BuyButton def={rules.generators.find((g) => g.id === sel.kind)!} at={selected} state={state} onBuy={buy} />
              <button
                onClick={() => {
                  update((s) => unslot(s, selected));
                  setSelected(null);
                }}
              >
                {t("interior.toDepot")}
              </button>
              <button className="link" onClick={() => setSelected(null)}>
                {t("platform.cancel")}
              </button>
            </div>
          </>
        ) : (
          <>
            <strong>{t("interior.free")}</strong>
            {placeable.length === 0 && <p className="hint">{t("build.emptyHint")}</p>}
            {placeable.map((g) => {
              const bonus = slotBonus(state, rules, selected, { kind: g.id }) * strength;
              return (
                <div key={g.id} className="generator">
                  <div>
                    <strong>{t(g.nameKey)}</strong>
                    {bonus > 0 && <span className="owned">{t("interior.bonus", { value: Math.round(bonus * 100) })}</span>}
                  </div>
                  <div className="row">
                    {depotCount(state, g.id) > 0 && (
                      <button
                        onClick={() => {
                          update((s) => slotFromDepot(s, rules, g.id, selected));
                          setSelected(null);
                        }}
                      >
                        {t("interior.fromDepot", { n: depotCount(state, g.id) })}
                      </button>
                    )}
                    {generatorAvailable(state, rules, g) && <BuyButton def={g} at={selected} state={state} onBuy={buy} />}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

function BuyButton({ def, at, state, onBuy }: { def: GeneratorDef; at: string; state: GameState; onBuy: (def: GeneratorDef, at?: string) => void }) {
  const bay = state.bays[at];
  const full = bay ? bay.level >= maxLevel(rules, at) : false;
  if (full) return null;
  return (
    <button disabled={!canBuy(state, def, rules, parseBayKey(at)?.base)} onClick={() => onBuy(def, at)}>
      {t("interior.buyHere")} · {formatNumber(generatorCost(def, state.generators[def.id] ?? 0))} {t(`resource.${def.cost.resource}`)}
    </button>
  );
}

/** Solar panels on their arms: few places, so each panel grows by levels. */
function Solar({ state }: { state: GameState }) {
  const buy = useGame((s) => s.buy);
  const keys = bayKeys(state, rules, "ship", "solar");
  const sun = sunFactor(state, rules, "ship");
  const def = rules.generators.find((g) => bayType(g) === "solar" && generatorAvailable(state, rules, g)) ?? rules.generators.find((g) => bayType(g) === "solar")!;
  return (
    <>
      <h3>{t("ship.tab.solar")}</h3>
      <p className="hint">{t("solar.help", { sun: sun.toFixed(2) })}</p>
      {keys.map((key, i) => {
        const bay = state.bays[key];
        const energy = bay ? panelEnergy(rules, def.energy ?? 0, bay.level) * sun : 0;
        return (
          <div key={key} className="generator">
            <div>
              <strong>{t("solar.panel", { n: i + 1 })}</strong>
              <span className="owned">{bay ? t("interior.level", { level: bay.level, max: maxLevel(rules, key) }) : t("interior.free")}</span>
              {bay && <div className="hint">{t("solar.energy", { value: formatNumber(energy) })}</div>}
            </div>
            {(!bay || bay.level < maxLevel(rules, key)) && generatorAvailable(state, rules, def) && (
              <button disabled={!canBuy(state, def, rules, "ship")} onClick={() => buy(def, key, "ship")}>
                {bay ? t("solar.upgrade") : t("solar.mount")} · {formatNumber(generatorCost(def, state.generators[def.id] ?? 0))} {t(`resource.${def.cost.resource}`)}
              </button>
            )}
          </div>
        );
      })}
      {depotCount(state, def.id) > 0 && (
        <p className="hint">
          {t("solar.inDepot", { n: depotCount(state, def.id) })}{" "}
          <button
            onClick={() => {
              const free = keys.find((k) => !state.bays[k] || (state.bays[k]!.kind === def.id && state.bays[k]!.level < maxLevel(rules, k)));
              if (free) update((s) => slotFromDepot(s, rules, def.id, free));
            }}
          >
            {t("solar.mountFromDepot")}
          </button>
        </p>
      )}
    </>
  );
}
