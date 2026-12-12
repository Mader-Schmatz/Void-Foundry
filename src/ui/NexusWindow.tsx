import { useEffect, useState } from "react";
import {
  FEES, NEXUS, STORAGE_KINDS, addContainer, baySlots, bayKeys, baysUsed, canAddContainer, canFulfil, canUpgradeContainer, containerMaxLevel, dockedAtNexus,
  formatDuration, formatNumber, fulfilContract, marketPrice, nexusLevel, nexusTotal, sellAtMarket, serviceRates, setStation, storageCost, storageUnlocked,
  storageSlots, takeFromNexus, upgradeContainer, type GameState, type StationState,
} from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { FlyButton } from "./ShipPanels";
import { HangarList } from "./Hangars";
import { useGame } from "./store";

const update = (fn: (s: GameState) => GameState) => {
  const s = useGame.getState().state;
  if (s) useGame.setState({ state: fn(s) });
};

const TABS = ["overview", "storage", "services", "market", "contracts"] as const;
type Tab = (typeof TABS)[number];

/** Big window of the Nexus: overview, all containers, services for visitors, market and contracts. */
export function NexusWindow({ state, onClose }: { state: GameState; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("overview");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const level = nexusLevel(state);
  return (
    <div className="modal" role="dialog" onClick={onClose}>
      <div className="settings-window nexus-window" onClick={(e) => e.stopPropagation()}>
        <header className="settings-title">
          <span>
            {t("structure.nexus")} · {t("structure.level", { level, max: rules.structures.find((s) => s.id === "nexus")?.maxLevel ?? 5 })}
          </span>
          <button className="link" onClick={onClose} aria-label={t("menu.close")}>
            ×
          </button>
        </header>
        <div className="settings-body">
          <nav className="settings-nav">
            {TABS.map((c) => (
              <button key={c} className={tab === c ? "active" : ""} onClick={() => setTab(c)}>
                {t(`nexus.tab.${c}`)}
              </button>
            ))}
          </nav>
          <div className="settings-content">
            {!dockedAtNexus(state) && tab !== "overview" && tab !== "services" && <p className="notice">{t("nexus.dockFirst")}</p>}
            {tab === "overview" && <Overview state={state} />}
            {tab === "storage" && <Storage state={state} />}
            {tab === "services" && <Services state={state} />}
            {tab === "market" && <Market state={state} />}
            {tab === "contracts" && <Contracts state={state} />}
          </div>
        </div>
      </div>
    </div>
  );
}

function Overview({ state }: { state: GameState }) {
  const solar = bayKeys(state, rules, "nexus", "solar").filter((k) => state.bays[k]).length;
  const hangars = bayKeys(state, rules, "nexus", "hangar").filter((k) => state.bays[k]).length;
  const svc = serviceRates(state, rules);
  return (
    <>
      <h3>{t("nexus.tab.overview")}</h3>
      <FlyButton state={state} to={NEXUS} />
      <button onClick={() => useGame.getState().setCloseUp({ kind: "station", id: "nexus" })}>{t("close.open")}</button>
      <p>{t("bays.solar.slots", { used: solar, total: baySlots(state, rules, "nexus", "solar") })}</p>
      <p>{t("bays.hangar.slots", { used: hangars, total: baySlots(state, rules, "nexus", "hangar") })}</p>
      <p>{t("nexus.containers", { used: baysUsed(state, rules), total: rules.station.containerBays })}</p>
      <p>{t("nexus.visitors", { count: svc.visitorsPerHour.toLocaleString("de-DE", { maximumFractionDigits: 1 }), credits: formatNumber(svc.total) })}</p>
      <p className="hint">{t("nexus.buyHint")}</p>
      <HangarList state={state} />
    </>
  );
}

function Storage({ state }: { state: GameState }) {
  const docked = dockedAtNexus(state);
  const ore = nexusTotal(state, "ore");
  const crystals = nexusTotal(state, "crystals");
  return (
    <>
      <h3>{t("nexus.tab.storage")}</h3>
      <p>
        {t("nexus.total", { ore: formatNumber(ore), crystals: formatNumber(crystals) })}{" "}
        <button className="primary" disabled={!docked || ore + crystals < 1} onClick={() => update((s) => takeFromNexus(s))}>
          {t("storage.takeAll")}
        </button>
      </p>
      <div className="containers">
        {state.nexusStorage.map((c, i) => {
          const cols = rules.storage.kinds[c.kind].columns;
          const maxed = c.level >= containerMaxLevel(rules, c.kind);
          const cost = storageCost(rules, c.kind, c.level);
          return (
            <div key={i} className={`container container-${c.kind}`}>
              <header>
                <strong>{t(`nexus.container.${c.kind}`, { n: i + 1 })}</strong>
                <span className="hint">{t("nexus.containerSlots", { used: c.slots.filter((s) => s).length, total: c.slots.length })}</span>
                <button disabled={!docked} onClick={() => update((s) => takeFromNexus(s, i))}>
                  {t("storage.takeAll")}
                </button>
                {!maxed && (
                  <button disabled={!canUpgradeContainer(state, rules, i)} onClick={() => update((s) => upgradeContainer(s, rules, i))}>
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
                    onClick={() => update((g) => takeFromNexus(g, i, si))}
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
      <p className="hint">{t("nexus.containerHelp", { total: rules.station.containerBays })}</p>
      <div className="sell-row">
        {STORAGE_KINDS.map((k) => {
          const cost = storageCost(rules, k, 0);
          return (
            <button key={k} disabled={!canAddContainer(state, rules, k)} onClick={() => update((s) => addContainer(s, rules, k))} title={storageUnlocked(state, rules, k) ? "" : t("nexus.containerLocked")}>
              {t(`nexus.add.${k}`, { bays: rules.station.containerSize[k] })} · {formatNumber(cost.amount)} {t(`resource.${cost.resource}`)}
            </button>
          );
        })}
      </div>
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
  const docked = dockedAtNexus(state);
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
  return (
    <>
      <h3>{t("nexus.tab.contracts")}</h3>
      <p className="hint">{t("nexus.contracts.help")}</p>
      {state.station.contracts.length === 0 && <p className="hint">{t("nexus.contracts.none")}</p>}
      {state.station.contracts.map((c) => (
        <div key={c.id} className="settings-row">
          <div>
            <div>
              {t(`nexus.contract.${c.from}`)}: {formatNumber(c.amount)} {t(`resource.${c.resource}`)}
            </div>
            <div className="hint">
              {t("nexus.contract.reward", { amount: formatNumber(c.reward.amount), resource: t(`resource.${c.reward.resource}`) })} · {t("nexus.contract.left", { time: formatDuration(c.expiresAt - now) })}
            </div>
          </div>
          <button className="primary" disabled={!canFulfil(state, c.id)} onClick={() => update((s) => fulfilContract(s, c.id))}>
            {t("nexus.contract.deliver")}
          </button>
        </div>
      ))}
    </>
  );
}
