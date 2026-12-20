import { useEffect, useState } from "react";
import {
  FEES, STORAGE_KINDS, addContainer, baySlots, bayKeys, baysUsed, buildStation, canAddContainer, canBuildStructure, canFulfil, canRelocateTrade, canUpgradeContainer,
  containerMaxLevel, containersTotal, dockedAt, dockedAtTrade, formatDuration, formatNumber, fulfilContract, acceptContract, canAccept, canCancel, cancelContract, cancelCost, marketPrice, placePriceFactor, relocateTrade, sellAtMarket,
  sellAtStation, serviceRates, setStation, stationAt, stationBlock, stationById, stationCost, stationLimit, stationPrice, storageCost, stationFill, stationProduces, storageFull, storageSlots, stationStacks,
  storageUnlocked, structureCost, buildShuttle, canBuildShuttle, sunFactor, takeFromStation, tradeBuilt, tradeLevel, upgradeContainer, type Contract, type GameState, type ShipLocation, type StationState, type StructureDef,
} from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { FlyButton } from "./ShipPanels";
import { HangarControl, baseName } from "./Hangars";
import { Interior, Solar } from "./ShipWindow";
import { locationName } from "./travel";
import { useGame } from "./store";

const update = (fn: (s: GameState) => GameState) => {
  const s = useGame.getState().state;
  if (s) useGame.setState({ state: fn(s) });
};

const close = () => useGame.getState().setStationWindow(null);

function useEscape() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

function Frame<T extends string>({ title, tabs, tab, setTab, prefix, children }: { title: string; tabs: readonly T[]; tab: T; setTab: (t: T) => void; prefix: string; children: React.ReactNode }) {
  useEscape();
  return (
    <div className="modal" role="dialog" onClick={close}>
      <div className="settings-window nexus-window" onClick={(e) => e.stopPropagation()}>
        <header className="settings-title">
          <span>{title}</span>
          <button className="link" onClick={close} aria-label={t("menu.close")}>
            ×
          </button>
        </header>
        <div className="settings-body">
          <nav className="settings-nav">
            {tabs.map((c) => (
              <button key={c} className={tab === c ? "active" : ""} onClick={() => setTab(c)}>
                {t(`${prefix}.${c}`)}
              </button>
            ))}
          </nav>
          <div className="settings-content">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** The open station window: a space station by id, or the trade station. */
export function StationWindows({ state }: { state: GameState }) {
  const id = useGame((s) => s.stationWindow);
  if (!id) return null;
  if (id === "trade") return tradeBuilt(state) ? <TradeWindow state={state} /> : null;
  return stationById(state, id) ? <SpaceStationWindow key={id} state={state} id={id} /> : null;
}

// ---------- space station ----------

const STATION_TABS = ["overview", "interior", "solar", "storage"] as const;
type StationTab = (typeof STATION_TABS)[number];

function SpaceStationWindow({ state, id }: { state: GameState; id: string }) {
  const [tab, setTab] = useState<StationTab>("overview");
  return (
    <Frame title={baseName(state, id)} tabs={STATION_TABS} tab={tab} setTab={setTab} prefix="station.tab">
      {tab === "overview" && <StationOverview state={state} id={id} />}
      {tab === "interior" && <Interior state={state} base={id} />}
      {tab === "solar" && <Solar state={state} base={id} />}
      {tab === "storage" && <Storage state={state} id={id} />}
    </Frame>
  );
}

/** Fill level of a station's storage ("340 / 1.000" with a bar) and what lies in it, per resource it can produce. */
function StationFillView({ state, id }: { state: GameState; id: string }) {
  const st = stationById(state, id)!;
  const fill = stationFill(st, stationStacks(state, rules, id));
  const items = stationProduces(state, rules, id);
  const full = storageFull(st, stationStacks(state, rules, id));
  const level = full ? "full" : fill.ratio >= 0.9 ? "high" : "";
  return (
    <div className="station-fill">
      <div className="fill-head">
        <span>{t("station.fill")}</span>
        <strong>
          {formatNumber(Math.floor(fill.used))} / {formatNumber(fill.capacity)}
        </strong>
      </div>
      <div className={`fill-bar ${level}`}>
        <span style={{ width: `${Math.round(fill.ratio * 100)}%` }} />
      </div>
      {full ? <p className="hint warn">{t("station.full")}</p> : <p className="hint">{t("station.fillHelp")}</p>}
      {items.length > 0 ? (
        <dl className="fill-items">
          {items.map((i) => (
            <div key={i}>
              <dt>{t(`resource.${i}`)}</dt>
              <dd>{formatNumber(Math.floor(containersTotal(st.containers, i)))}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="hint">{t("station.fillNothing")}</p>
      )}
    </div>
  );
}

function StationOverview({ state, id }: { state: GameState; id: string }) {
  const st = stationById(state, id)!;
  const drones = bayKeys(state, rules, id, "slot").filter((k) => state.bays[k]).length;
  const solar = bayKeys(state, rules, id, "solar").filter((k) => state.bays[k]).length;
  return (
    <>
      <h3>{locationName(state, st.at)}</h3>
      <FlyButton state={state} to={st.at} />
      <button onClick={() => useGame.getState().setCloseUp({ kind: "station", id })}>{t("close.open")}</button>
      <p>{t("bays.slot.slots", { used: drones, total: baySlots(state, rules, id, "slot") })}</p>
      <p>{t("bays.solar.slots", { used: solar, total: baySlots(state, rules, id, "solar") })} · {t("station.sun", { value: sunFactor(state, rules, id).toFixed(2) })}</p>
      <StationFillView state={state} id={id} />
      <p className="hint">{t("station.help")}</p>
      <HangarControl state={state} base={id} />
    </>
  );
}

function Storage({ state, id }: { state: GameState; id: string }) {
  const st = stationById(state, id)!;
  const docked = dockedAt(state, id);
  const ore = containersTotal(st.containers, "ore");
  const crystals = containersTotal(st.containers, "crystals");
  return (
    <>
      <h3>{t("station.tab.storage")}</h3>
      {!docked && <p className="notice">{t("station.dockFirst")}</p>}
      <StationFillView state={state} id={id} />
      <p>
        <button className="primary" disabled={!docked || ore + crystals < 1} onClick={() => update((s) => takeFromStation(s, rules, id))}>
          {t("storage.takeAll")}
        </button>
      </p>
      <p className="hint">{t("station.storageHelp")}</p>
      <div className="containers">
        {st.containers.map((c, i) => {
          const cols = rules.storage.kinds[c.kind].columns;
          const maxed = c.level >= containerMaxLevel(rules, c.kind);
          const cost = storageCost(rules, c.kind, c.level);
          return (
            <div key={i} className={`container container-${c.kind}`}>
              <header>
                <strong>{t(`nexus.container.${c.kind}`, { n: i + 1 })}</strong>
                <span className="hint">{t("nexus.containerSlots", { used: c.slots.filter((s) => s).length, total: c.slots.length })}</span>
                <button disabled={!docked} onClick={() => update((s) => takeFromStation(s, rules, id, i))}>
                  {t("storage.takeAll")}
                </button>
                {!maxed && (
                  <button disabled={!canUpgradeContainer(state, rules, id, i)} onClick={() => update((s) => upgradeContainer(s, rules, id, i))}>
                    {t("storage.upgrade", { slots: storageSlots(rules, c.kind, c.level + 1), cost: `${formatNumber(cost.amount)} ${t(`resource.${cost.resource}`)}` })}
                  </button>
                )}
              </header>
              <div className="storage-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
                {c.slots.map((s, si) => (
                  <button
                    key={si}
                    className={`storage-slot ${s ? `item-${s.item}` : "empty"}`}
                    disabled={!s || !docked || s.amount < 1}
                    title={s ? `${t(`storage.item.${s.item}`)}: ${Math.floor(s.amount)} / ${rules.storage.kinds[c.kind].stack}` : t("storage.empty")}
                    onClick={() => update((g) => takeFromStation(g, rules, id, i, si))}
                  >
                    {s && <span className="amount">{formatNumber(Math.floor(s.amount))}</span>}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <h3>{t("nexus.addContainer")}</h3>
      <p className="hint">{t("nexus.containerHelp", { total: rules.station.containerBays, used: baysUsed(st, rules) })}</p>
      <div className="sell-row">
        {STORAGE_KINDS.map((k) => {
          const cost = storageCost(rules, k, 0);
          return (
            <button key={k} disabled={!canAddContainer(state, rules, id, k)} onClick={() => update((s) => addContainer(s, rules, id, k))} title={storageUnlocked(state, rules, k) ? "" : t("nexus.containerLocked")}>
              {t(`nexus.add.${k}`, { bays: rules.station.containerSize[k] })} · {formatNumber(cost.amount)} {t(`resource.${cost.resource}`)}
            </button>
          );
        })}
      </div>
      <h3>{t("shuttle.title")}</h3>
      <p className="hint">{t("shuttle.help", { minutes: rules.shuttle.minutes, share: Math.round(rules.shuttle.loadShare * 100) })}</p>
      {st.shuttle ? (
        <p>{t("shuttle.next", { minutes: Math.max(0, Math.ceil((st.shuttle.nextAt - state.lastTickAt) / 60_000)) })}</p>
      ) : (
        <button disabled={!canBuildShuttle(state, rules, id)} onClick={() => update((s) => buildShuttle(s, rules, id, s.lastTickAt))}>
          {t("shuttle.build", { metal: formatNumber(rules.shuttle.cost.metal), credits: formatNumber(rules.shuttle.cost.credits) })}
        </button>
      )}
    </>
  );
}

// ---------- building at the ship's place ----------

/**
 * Where the ship is parked: open the station there, or build a space station / the trade station.
 * Used in the ship window and in field and planet panels (`at` = that place).
 */
export function StationBuild({ state, at }: { state: GameState; at?: ShipLocation }) {
  const place = at ?? (state.ship.travel ? null : state.ship.at);
  if (!place) return null;
  const here = !state.ship.travel && state.ship.at === place;
  const st = stationAt(state, place);
  const limit = stationLimit(state, rules);
  const block = stationBlock(state, rules);
  const cost = stationCost(state, rules);
  const trade = rules.structures.find((s) => s.id === "tradeMetal")!;
  const tradeHere = tradeBuilt(state) && state.trade.at === place;
  const showStation = limit > 0 || st;
  const showTrade = tradeHere || (!tradeBuilt(state) && canSeeTrade(state, trade));
  if (!showStation && !showTrade) return null;
  return (
    <div className="station-build">
      {st ? (
        <button onClick={() => useGame.getState().setStationWindow(st.id)}>{t("station.open", { name: baseName(state, st.id) })}</button>
      ) : (
        showStation &&
        here && (
          <div>
            <button className="primary" disabled={block !== null} onClick={() => update((s) => buildStation(s, rules))}>
              {cost.metal === 0 ? t("station.buildFree") : t("station.build", { metal: formatNumber(cost.metal), credits: formatNumber(cost.credits) })}
            </button>
            <div className="hint">{block === "limit" ? t("station.limit", { n: limit }) : t("station.count", { n: state.stations.length, limit })}</div>
          </div>
        )
      )}
      {tradeHere && <button onClick={() => useGame.getState().setStationWindow("trade")}>{t("trade.open")}</button>}
      {!tradeBuilt(state) && here && canSeeTrade(state, trade) && (
        <div>
          <button disabled={!canBuildStructure(state, trade, rules)} onClick={() => useGame.getState().build(trade)}>
            {t("trade.build", { cost: `${formatNumber(structureCost(trade, 0))} ${t(`resource.${trade.cost.resource}`)}` })}
          </button>
          <div className="hint">{t("trade.buildHint")}</div>
        </div>
      )}
    </div>
  );
}

const canSeeTrade = (state: GameState, def: StructureDef) => rules.tech.some((n) => n.unlocks.kind === "structure" && n.unlocks.id === def.id && state.tech.unlocked.includes(n.id));

// ---------- trade station ----------

const TRADE_TABS = ["overview", "services", "market", "contracts"] as const;
type TradeTab = (typeof TRADE_TABS)[number];

function TradeWindow({ state }: { state: GameState }) {
  const [tab, setTab] = useState<TradeTab>("overview");
  const docked = dockedAtTrade(state);
  return (
    <Frame title={`${t("trade.title")} · ${t("structure.level", { level: tradeLevel(state), max: rules.structures.find((s) => s.id === "tradeMetal")?.maxLevel ?? 10 })}`} tabs={TRADE_TABS} tab={tab} setTab={setTab} prefix="nexus.tab">
      {!docked && tab !== "overview" && tab !== "services" && <p className="notice">{t("trade.dockFirst")}</p>}
      {tab === "overview" && <TradeOverview state={state} />}
      {tab === "services" && <Services state={state} />}
      {tab === "market" && <Market state={state} />}
      {tab === "contracts" && <Contracts state={state} />}
    </Frame>
  );
}

function TradeOverview({ state }: { state: GameState }) {
  const at = state.trade.at!;
  const docked = dockedAtTrade(state);
  const parts = rules.structures.filter((s) => s.site === "trade" && (canSeeTrade(state, s) || (state.structures[s.id] ?? 0) > 0));
  const svc = serviceRates(state, rules);
  const pct = (f: number) => `${f >= 1 ? "+" : ""}${Math.round((f - 1) * 100)} %`;
  return (
    <>
      <h3>{locationName(state, at)}</h3>
      <FlyButton state={state} to={at} />
      <button onClick={() => useGame.getState().setCloseUp({ kind: "station", id: "trade" })}>{t("close.open")}</button>
      <p>{t("trade.prices", { metal: pct(placePriceFactor(state, rules, "metal")), crystals: pct(placePriceFactor(state, rules, "crystals")) })}</p>
      <p className="hint">{t("trade.pricesHelp")}</p>
      <p>{t("nexus.visitors", { count: svc.visitorsPerHour.toLocaleString("de-DE", { maximumFractionDigits: 1 }), credits: formatNumber(svc.total) })}</p>
      {parts.map((def) => {
        const level = state.structures[def.id] ?? 0;
        const res = def.effect.kind === "trade" ? def.effect.resource : null;
        return (
          <div key={def.id} className="generator">
            <div>
              <div>
                <strong>{t(def.nameKey)}</strong>
                {level > 0 && <span className="owned">{t("structure.level", { level, max: def.maxLevel })}</span>}
              </div>
              <div className="hint">{t(def.descKey)}</div>
              {res && level > 0 && <div className="hint">{t("station.price", { price: formatNumber(stationPrice(state, rules, def)), resource: t(`resource.${res}`) })}</div>}
              {res && level > 0 && docked && (
                <div className="sell-row">
                  {[0.25, 0.5].map((share) => (
                    <button key={share} disabled={state.resources[res].lt(1)} onClick={() => update((s) => sellAtStation(s, rules, def, share))}>
                      {t("station.sell", { share: `${share * 100} %` })}
                    </button>
                  ))}
                  <button disabled={state.resources[res].lt(1)} onClick={() => update((s) => sellAtStation(s, rules, def, 1))}>
                    {t("station.all")}
                  </button>
                </div>
              )}
            </div>
            {level < def.maxLevel && (
              <button disabled={!canBuildStructure(state, def, rules)} title={docked ? "" : t("trade.dockFirst")} onClick={() => useGame.getState().build(def)}>
                {level === 0 ? t("trade.addPart") : t("trade.upgrade")} · {formatNumber(structureCost(def, level))} {t(`resource.${def.cost.resource}`)}
              </button>
            )}
          </div>
        );
      })}
      <h3>{t("trade.relocateTitle")}</h3>
      <p className="hint">{t("trade.relocateHelp", { credits: formatNumber(rules.station.relocate) })}</p>
      <button disabled={!canRelocateTrade(state, rules)} onClick={() => update((s) => relocateTrade(s, rules))}>
        {state.ship.at && !state.ship.travel ? t("trade.relocateHere", { place: locationName(state, state.ship.at) }) : t("trade.relocate")}
      </button>
    </>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return <button role="switch" aria-checked={on} className={`toggle ${on ? "on" : ""}`} onClick={() => onChange(!on)} />;
}

function Services({ state }: { state: GameState }) {
  const svc = serviceRates(state, rules);
  const set = (patch: Partial<StationState>) => update((s) => setStation(s, patch));
  const s = rules.station;
  const row = (key: string, value: number, control: React.ReactNode, desc: string) => (
    <div className="settings-row">
      <div>
        <div>{t(`nexus.service.${key}`)}</div>
        <div className="hint">{desc}</div>
      </div>
      <div className="service-control">
        <span className="rate">{t("nexus.perHour", { value: formatNumber(value * 3600) })}</span>
        {control}
      </div>
    </div>
  );
  return (
    <>
      <h3>{t("nexus.tab.services")}</h3>
      <p className="hint">{t("nexus.visitors", { count: svc.visitorsPerHour.toLocaleString("de-DE", { maximumFractionDigits: 1 }), credits: formatNumber(svc.total) })}</p>
      {row(
        "fees",
        svc.fees,
        <div className="segmented">
          {FEES.map((f) => (
            <button key={f} className={state.station.fee === f ? "active" : ""} onClick={() => set({ fee: f })}>
              {t(`nexus.fee.${f}`)}
            </button>
          ))}
        </div>,
        t("nexus.service.fees.desc", { credits: s.fees[state.station.fee].credits, traffic: Math.round(s.fees[state.station.fee].traffic * 100) }),
      )}
      {row("fuel", svc.fuel, <Toggle on={state.station.fuelSales} onChange={(on) => set({ fuelSales: on })} />, t("nexus.service.fuel.desc", { amount: s.fuel.amount, price: s.fuel.price }))}
      {row("repairs", svc.repairs, <Toggle on={state.station.repairs} onChange={(on) => set({ repairs: on })} />, t("nexus.service.repairs.desc", { metal: s.repair.metal, credits: s.repair.credits }))}
      {row("rent", svc.rent, <Toggle on={state.station.rent} onChange={(on) => set({ rent: on })} />, t("nexus.service.rent.desc"))}
      <p className="hint">{t("nexus.ownFuel")}</p>
    </>
  );
}

function Market({ state }: { state: GameState }) {
  const now = state.lastTickAt;
  const docked = dockedAtTrade(state);
  return (
    <>
      <h3>{t("nexus.tab.market")}</h3>
      <p className="hint">{t("nexus.market.help")}</p>
      {(["metal", "crystals"] as const).map((item) => {
        const price = marketPrice(state, rules, item, now);
        const ref = rules.station.market[item];
        const diff = Math.round((price / ref - 1) * 100);
        return (
          <div key={item} className="settings-row">
            <div>
              <div>
                {t(`resource.${item}`)} · {t("nexus.market.price", { price: formatNumber(price) })}{" "}
                <span className={diff >= 0 ? "rate" : "rate warn"}>{(diff >= 0 ? "+" : "") + diff} %</span>
              </div>
              <div className="hint">{t("nexus.market.stock", { value: formatNumber(state.resources[item]) })}</div>
            </div>
            <div className="sell-row">
              {[0.25, 1].map((share) => (
                <button key={share} disabled={!docked || state.resources[item].lt(1)} onClick={() => update((s) => sellAtMarket(s, rules, item, share, Date.now()))}>
                  {share === 1 ? t("station.all") : t("station.sell", { share: "25 %" })}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}

function Contracts({ state }: { state: GameState }) {
  const now = state.lastTickAt;
  const k = rules.station.contracts;
  const line = (c: Contract) => (
    <div>
      <div>
        {t(`nexus.contract.${c.from}`)}: {formatNumber(c.amount)} {t(`resource.${c.resource}`)}
      </div>
      <div className="hint">{t("nexus.contract.reward", { amount: formatNumber(c.reward.amount), resource: t(`resource.${c.reward.resource}`) })}</div>
    </div>
  );
  return (
    <>
      <h3>{t("nexus.contracts.accepted", { n: state.station.accepted.length, max: k.maxAccepted })}</h3>
      <p className="hint">{t("nexus.contracts.acceptedHelp")}</p>
      {state.station.accepted.length === 0 && <p className="hint">{t("nexus.contracts.noneAccepted")}</p>}
      {state.station.accepted.map((c) => (
        <div key={c.id} className="settings-row">
          {line(c)}
          <div className="row-buttons">
            <button className="primary" disabled={!canFulfil(state, c.id)} onClick={() => update((s) => fulfilContract(s, c.id))}>
              {t("nexus.contract.deliver")}
            </button>
            <button disabled={!canCancel(state, rules, c.id)} onClick={() => update((s) => cancelContract(s, rules, c.id))}>
              {t("nexus.contract.cancel", { cost: formatNumber(cancelCost(rules, c)) })}
            </button>
          </div>
        </div>
      ))}
      <h3>{t("nexus.contracts.offers")}</h3>
      <p className="hint">{t("nexus.contracts.help")}</p>
      {state.station.contracts.length === 0 && <p className="hint">{t("nexus.contracts.none")}</p>}
      {state.station.contracts.map((c) => (
        <div key={c.id} className="settings-row">
          <div>
            {line(c)}
            <div className="hint">{t("nexus.contract.left", { time: formatDuration(c.expiresAt - now) })}</div>
          </div>
          <div className="row-buttons">
            <button className="primary" disabled={!canAccept(state, rules, c.id)} onClick={() => update((s) => acceptContract(s, rules, c.id))}>
              {t("nexus.contract.accept")}
            </button>
            {canFulfil(state, c.id) && <button onClick={() => update((s) => fulfilContract(s, c.id))}>{t("nexus.contract.deliverNow")}</button>}
          </div>
        </div>
      ))}
    </>
  );
}
