import { useEffect, useState } from "react";
import {
  buyModule, defense, dismissTrader, installModule, maxHull, miningBonus, moduleSlots, moduleValue, removeModule, stationOffers,
  type ModuleOffer, type ShipModule,
  bayKeys, bayType, canBuy, depotCount, formatNumber, generatorAvailable, generatorCost, layoutStrength, maxLevel, moveBay, panelEnergy, parseBayKey, slotBonus,
  slotFromDepot, slotTypeAt, sunFactor, unslot, slotMk, genFactor, generationBlock, generationCost, upgradeGeneration, buyMax, maxAffordable, automationOwned, setAuto, cargoCap, dockedAtTrade, shipMass, travelFuel, type BaseId, type GameState, type GeneratorDef,
} from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { HangarControl } from "./Hangars";
import { StationBuild } from "./StationWindow";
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

const TABS: readonly ShipTab[] = ["overview", "interior", "modules", "hangar", "solar"];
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
            {tab === "interior" && <Interior state={state} base="ship" />}
            {tab === "hangar" && <HangarControl state={state} base="ship" />}
            {tab === "solar" && <Solar state={state} base="ship" />}
            {tab === "modules" && <Modules state={state} />}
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
      <div className="ship-stats ship-stats-main">
        <div>
          <span className="hint">{t("ship.stat.hull")}</span>
          <strong>
            {formatNumber(state.vessel.hull * maxHull(state, rules))} / {formatNumber(maxHull(state, rules))}
          </strong>
          <div className="bar">
            <span style={{ width: `${Math.round(state.vessel.hull * 100)}%` }} className={state.vessel.hull < rules.vessel.bonusHullShare ? "low" : ""} />
          </div>
        </div>
        <div>
          <span className="hint">{t("ship.stat.defense")}</span>
          <strong>{formatNumber(defense(state, rules))}</strong>
        </div>
        <div>
          <span className="hint">{t("ship.stat.modules")}</span>
          <strong>
            {state.vessel.modules.length} / {moduleSlots(state, rules)}
          </strong>
          {miningBonus(state, rules) > 1 && <span className="hint">{t("module.miningTotal", { value: ((miningBonus(state, rules) - 1) * 100).toFixed(1) })}</span>}
        </div>
      </div>
      <p className="hint">{t("ship.hullHelp")}</p>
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
      <div className="ship-stats">
        <div>
          <span className="hint">{t("ship.stat.mass")}</span>
          <strong>{t("ship.mass.value", { value: formatNumber(shipMass(state, rules)) })}</strong>
        </div>
        <div>
          <span className="hint">{t("ship.stat.fuel")}</span>
          <strong>{t("ship.fuel.value", { value: formatNumber(travelFuel(state, rules, 1000)) })}</strong>
        </div>
      </div>
      <p className="hint">{t("ship.massHelp")}</p>
      <h3>{t("cargo.title")}</h3>
      <div className="ship-stats">
        {(["ore", "metal", "crystals"] as const).map((r) => {
          const cap = cargoCap(state, rules);
          const have = state.resources[r].toNumber();
          return (
            <div key={r}>
              <span className="hint">{t(`resource.${r}`)}</span>
              <strong>
                {formatNumber(have)} / {formatNumber(cap)}
              </strong>
              <div className="bar">
                <span style={{ width: `${Math.min(100, Math.round((have / cap) * 100))}%` }} className={have >= cap ? "low" : ""} />
              </div>
            </div>
          );
        })}
      </div>
      <p className="hint">{t("cargo.help")}</p>
      <StationBuild state={state} />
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
 * Cut through a space station, like the 3D model (M13): a row of round pressure modules on a long truss, the
 * docking port with its light ring at the back (left), the core node at the front (right), wings at the truss ends.
 * Each slot sits in a module of its own; ribs mark the joints.
 */
function StationHull({ width, slots, slotWidth }: { width: number; slots: number; slotWidth: number }) {
  const x0 = 100;
  const x1 = width - 120;
  const ribs = Array.from({ length: slots + 1 }, (_, i) => x0 + 10 + i * slotWidth);
  return (
    <g className="station-hull">
      {/* Truss above the modules, with diagonal struts. */}
      <rect x={40} y={16} width={width - 80} height={14} className="truss" />
      <path d={Array.from({ length: Math.floor((width - 80) / 28) }, (_, i) => `M${40 + i * 28},30 L${54 + i * 28},16 L${68 + i * 28},30`).join(" ")} className="truss-lines" />
      {/* Solar wings at both ends of the truss, edge on. */}
      <rect x={14} y={2} width={26} height={42} rx={2} className="wing" />
      <rect x={width - 40} y={2} width={26} height={42} rx={2} className="wing" />
      {/* Pressure modules in a row. */}
      <rect x={x0} y={40} width={x1 - x0} height={160} rx={30} className="hull" />
      {ribs.map((x) => (
        <line key={x} x1={x - 4} y1={42} x2={x - 4} y2={198} className="rib" />
      ))}
      {/* Docking port: the light ring the ship docks at. */}
      <rect x={52} y={92} width={50} height={56} rx={10} className="hull" />
      <ellipse cx={44} cy={120} rx={9} ry={30} className="port-ring" />
      {/* Core node at the front. */}
      <circle cx={width - 72} cy={120} r={56} className="hull" />
      <circle cx={width - 72} cy={120} r={40} className="core-inner" />
      {/* Hazard stripes along the keel, like on the model. */}
      <path d={Array.from({ length: Math.floor((x1 - x0 - 40) / 16) }, (_, i) => `M${x0 + 20 + i * 16},200 l8,0 l-6,8 l-8,0 Z`).join(" ")} className="hazard" />
    </g>
  );
}

/**
 * Cut through the ship: the interior slots stand in a row along the truss, from the habitat at the front
 * to the drive section at the back. Click a slot, then another to move or swap it (free).
 */
export function Interior({ state, base }: { state: GameState; base: BaseId }) {
  const [selected, setSelected] = useState<string | null>(null);
  const buy = useGame((s) => s.buy);
  const keys = bayKeys(state, rules, base, "slot");
  const ship = base === "ship";
  const strength = layoutStrength(state, rules);
  const sel = selected ? state.bays[selected] : undefined;
  const placeable = rules.generators.filter((g) => slotTypeAt(rules, base, g.id) === "slot" && (generatorAvailable(state, rules, g) || depotCount(state, g.id) > 0));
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
      <p className="hint">{t(ship ? "interior.help" : "interior.helpStation")}</p>
      <div className="interior-scroll">
        <svg viewBox={`0 0 ${width} ${H}`} width="100%" style={{ maxWidth: width * 1.2 }} className="interior-svg">
          {ship ? (
            <>
              {/* Hull outline in the proportions of the 3D model: drive at the back (left), truss, habitat at the front (right). */}
              <path d={`M24,78 L92,64 L112,36 L${width - 150},36 L${width - 62},52 L${width - 18},120 L${width - 62},188 L${width - 150},204 L112,204 L92,176 L24,162 Z`} className="hull" />
              <rect x={6} y={86} width={24} height={68} rx={6} className="engine" />
            </>
          ) : (
            <StationHull width={width} slots={keys.length} slotWidth={W} />
          )}
          <text x={ship ? 62 : 78} y={124} className="hull-label">
            {t(ship ? "interior.drive" : "interior.dock")}
          </text>
          <text x={width - 72} y={124} className="hull-label">
            {t(ship ? "interior.habitat" : "interior.core")}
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
                      {slotMk(state, key) > 1 && ` · ${t(`mk.${slotMk(state, key)}`)}`}
                    </text>
                    <text x={cx} y={110} className="slot-mark">
                      {look.mark}
                    </text>
                    {bay.auto && (
                      <text x={cx} y={88} className="slot-level">
                        {t("auto.on")}
                      </text>
                    )}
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
              <MkButton at={selected} state={state} />
              {automationOwned(state, rules) && (
                <label className="hint" title={t("auto.help")}>
                  <input type="checkbox" checked={sel.auto === true} onChange={(e) => update((s) => setAuto(s, rules, selected, e.target.checked))} /> {t("auto.toggle")}
                </label>
              )}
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
  const n = maxAffordable(state, def, rules, at);
  return (
    <>
      <button disabled={!canBuy(state, def, rules, parseBayKey(at)?.base)} onClick={() => onBuy(def, at)}>
        {t("interior.buyHere")} · {formatNumber(generatorCost(def, state.generators[def.id] ?? 0))} {t(`resource.${def.cost.resource}`)}
      </button>
      {n > 1 && <button onClick={() => update((s) => buyMax(s, def, rules, at))}>{t("interior.buyMax", { n })}</button>}
    </>
  );
}

/** Raises a full slot to the next generation (Mk II, Mk III); explains why not when it cannot. */
function MkButton({ at, state }: { at: string; state: GameState }) {
  const cost = generationCost(state, rules, at);
  const block = generationBlock(state, rules, at);
  if (!cost || block === "locked" || (block === "notFull" && slotMk(state, at) === 1 && !state.bays[at])) return null;
  const next = slotMk(state, at) + 1;
  const price = [
    cost.metal > 0 && `${formatNumber(cost.metal)} ${t("resource.metal")}`,
    cost.crystals > 0 && `${formatNumber(cost.crystals)} ${t("resource.crystals")}`,
    cost.credits > 0 && `${formatNumber(cost.credits)} ${t("resource.credits")}`,
    cost.alloy > 0 && `${formatNumber(cost.alloy)} ${t("resource.alloy")}`,
  ].filter(Boolean).join(" · ");
  return (
    <button disabled={block !== "none"} title={block === "none" ? t("mk.help") : t(`mk.block.${block}`)} onClick={() => update((s) => upgradeGeneration(s, rules, at))}>
      {t("mk.upgrade", { mk: t(`mk.${next}`) })} · {price}
    </button>
  );
}

/** Solar panels on their arms: few places, so each panel grows by levels. */
export function Solar({ state, base }: { state: GameState; base: BaseId }) {
  const buy = useGame((s) => s.buy);
  const keys = bayKeys(state, rules, base, "solar");
  const sun = sunFactor(state, rules, base);
  const def = rules.generators.find((g) => bayType(g) === "solar" && generatorAvailable(state, rules, g)) ?? rules.generators.find((g) => bayType(g) === "solar")!;
  return (
    <>
      <h3>{t("ship.tab.solar")}</h3>
      <p className="hint">{t("solar.help", { sun: sun.toFixed(2) })}</p>
      {keys.map((key, i) => {
        const bay = state.bays[key];
        const energy = bay ? panelEnergy(rules, def.energy ?? 0, bay.level) * genFactor(state, rules, key) * sun : 0;
        return (
          <div key={key} className="generator">
            <div>
              <strong>{t("solar.panel", { n: i + 1 })}</strong>
              <span className="owned">
                {bay ? t("interior.level", { level: bay.level, max: maxLevel(rules, key) }) : t("interior.free")}
                {slotMk(state, key) > 1 && ` · ${t(`mk.${slotMk(state, key)}`)}`}
              </span>
              {bay && <div className="hint">{t("solar.energy", { value: formatNumber(energy) })}</div>}
            </div>
            {(!bay || bay.level < maxLevel(rules, key)) && generatorAvailable(state, rules, def) && (
              <button disabled={!canBuy(state, def, rules, base)} onClick={() => buy(def, key, base)}>
                {bay ? t("solar.upgrade") : t("solar.mount")} · {formatNumber(generatorCost(def, state.generators[def.id] ?? 0))} {t(`resource.${def.cost.resource}`)}
              </button>
            )}
            <MkButton at={key} state={state} />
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

const moduleText = (m: Pick<ShipModule, "category" | "rarity">) =>
  t(`module.effect.${m.category}`, { value: m.category === "mining" ? (moduleValue(rules, m) * 100).toFixed(1) : formatNumber(moduleValue(rules, m)) });

function ModuleCard({ m, children }: { m: Pick<ShipModule, "category" | "rarity">; children?: React.ReactNode }) {
  return (
    <div className={`module-card rarity-${m.rarity}`}>
      <div>
        <strong>{t(`module.${m.category}`)}</strong> <span className={`rarity rarity-${m.rarity}`}>{t(`rarity.${m.rarity}`)}</span>
        <div className="hint">{moduleText(m)}</div>
      </div>
      <div className="row">{children}</div>
    </div>
  );
}

/** Installed modules, the cargo hold, the shop of the station the ship is docked at, and a waiting trader. */
function Modules({ state }: { state: GameState }) {
  const slots = moduleSlots(state, rules);
  const full = state.vessel.modules.length >= slots;
  const shopStation = dockedAtTrade(state);
  const offers = shopStation ? stationOffers(state, rules, "trade", state.lastTickAt).filter((o) => !state.vessel.bought.includes(o.key)) : [];
  const trader = state.vessel.trader;
  const offerButton = (o: ModuleOffer) => (
    <button disabled={state.resources.credits.lt(o.price)} onClick={() => update((s) => buyModule(s, o, rules, s.lastTickAt))}>
      {t("module.buy")} · {formatNumber(o.price)} {t("resource.credits")}
    </button>
  );
  return (
    <>
      <h3>{t("module.installed", { used: state.vessel.modules.length, total: slots })}</h3>
      <p className="hint">{t("module.help")}</p>
      {state.vessel.modules.length === 0 && <p className="hint">{t("module.none")}</p>}
      {state.vessel.modules.map((m) => (
        <ModuleCard key={m.id} m={m}>
          <button onClick={() => update((s) => removeModule(s, m.id))}>{t("module.remove")}</button>
        </ModuleCard>
      ))}
      {state.vessel.cargo.length > 0 && <h3>{t("module.cargo")}</h3>}
      {state.vessel.cargo.map((m) => (
        <ModuleCard key={m.id} m={m}>
          <button disabled={full} title={full ? t("module.full") : ""} onClick={() => update((s) => installModule(s, rules, m.id))}>
            {t("module.install")}
          </button>
        </ModuleCard>
      ))}
      {trader && (
        <>
          <h3>{t("trader.title")}</h3>
          <p className="hint">{t("trader.help")}</p>
          {trader.offers.map((o) => (
            <ModuleCard key={o.key} m={o}>
              {offerButton(o)}
            </ModuleCard>
          ))}
          <button onClick={() => update((s) => dismissTrader(s, rules, Date.now()))}>
            {t("trader.dismiss")}
          </button>
        </>
      )}
      <h3>{t("module.shop")}</h3>
      {shopStation ? (
        offers.length > 0 ? (
          offers.map((o) => (
            <ModuleCard key={o.key} m={o}>
              {offerButton(o)}
            </ModuleCard>
          ))
        ) : (
          <p className="hint">{t("module.soldOut")}</p>
        )
      ) : (
        <p className="hint">{t("module.shopWhere")}</p>
      )}
    </>
  );
}
