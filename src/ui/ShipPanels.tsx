import { useState } from "react";
import { createPortal } from "react-dom";
import {
  STORAGE_KINDS, canTravel, canUpgradeStorage, fieldLocation, formatNumber, parseLocation, sellAtStation, shipAt, shipAtActiveField,
  stationLocation, stationPrice, storageCost, storageFree, storageMaxLevel, storageSlots, storageStacks, storageUnlocked, takeAll, takeSlot, upgradeStorage,
  type FieldDef, type GameState, type ShipLocation, type StorageKind, type StructureDef,
} from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";
import { locationName, travelPlan, travelTo } from "./travel";

const update = (fn: (s: GameState) => GameState) => {
  const s = useGame.getState().state;
  if (s) useGame.setState({ state: fn(s) });
};

/** "Fly there" button, or a note that the ship is already there. */
export function FlyButton({ state, to }: { state: GameState; to: ShipLocation }) {
  if (shipAt(state, to)) return <div className="hint ship-here">{t("ship.here")}</div>;
  if (state.ship.travel?.to === to) return <div className="hint">{t("ship.travel", { place: locationName(state, to), seconds: Math.ceil((state.ship.travel.arriveAt - state.lastTickAt) / 1000) })}</div>;
  const plan = travelPlan(state, to);
  const seconds = Math.ceil(plan.durationMs / 1000);
  return (
    <button disabled={!canTravel(state, to)} onClick={() => travelTo(to)} title={plan.emergency ? t("ship.emergency.hint") : t("ship.fuel.hint")}>
      {plan.emergency ? t("ship.flyEmergency", { seconds }) : t("ship.flyTo", { seconds, fuel: plan.fuel })}
    </button>
  );
}

/** One line in the HUD: where the ship is and where the drones deliver. */
export function ShipStatus({ state }: { state: GameState }) {
  const tr = state.ship.travel;
  const field = rules.fields.find((f) => f.id === state.fields.active);
  const fieldName = field ? t(field.nameKey) : "";
  const store = state.storages[state.fields.active];
  const drones = (state.generators.miningDrone ?? 0) + (state.generators.heavyDrone ?? 0);
  let droneText = "";
  if (drones > 0) {
    if (!field) droneText = t("ship.dronesNoField");
    else if (shipAtActiveField(state)) droneText = t("ship.dronesToShip");
    else if (!store) droneText = t("ship.dronesIdle", { field: fieldName });
    else if (storageFree(store, storageStacks(rules), "ore") <= 0) droneText = t("ship.dronesStorageFull", { field: fieldName });
    else droneText = t("ship.dronesToStorage", { field: fieldName });
  }
  return (
    <div className="ship-status">
      <div>{tr ? t("ship.travel", { place: locationName(state, tr.to), seconds: Math.max(0, Math.ceil((tr.arriveAt - state.lastTickAt) / 1000)) }) : t("ship.at", { place: state.ship.at ? locationName(state, state.ship.at) : "" })}</div>
      {droneText && <div className={`hint ${!shipAtActiveField(state) && (!field || !store || droneText.includes("voll")) ? "warn" : ""}`}>{droneText}</div>}
    </div>
  );
}

/** Storage stations of a field inside the field panel. */
export function FieldStorages({ state, field }: { state: GameState; field: FieldDef }) {
  const [open, setOpen] = useState<StorageKind | null>(null);
  const docked = shipAt(state, fieldLocation(field.id));
  const kinds = STORAGE_KINDS.filter((k) => storageUnlocked(state, rules, k) || state.storages[field.id]?.[k]);
  if (kinds.length === 0) return null;
  return (
    <div className="field-storages">
      {kinds.map((kind) => {
        const st = state.storages[field.id]?.[kind];
        const level = st?.level ?? 0;
        const max = level >= storageMaxLevel(rules, kind);
        const cost = storageCost(rules, kind, level);
        const costText = `${formatNumber(cost.amount)} ${t(`resource.${cost.resource}`)}`;
        return (
          <div key={kind} className="storage-row">
            <div>
              <strong>{t(`storage.${kind}`)}</strong>
              {st && <div className="hint">{t("storage.slots", { used: st.slots.filter(Boolean).length, total: st.slots.length })}</div>}
            </div>
            <div className="storage-actions">
              {st && <button onClick={() => setOpen(kind)}>{t("storage.open")}</button>}
              {!max && (
                <button disabled={!canUpgradeStorage(state, rules, field.id, kind)} title={docked ? undefined : t("ship.needDock")} onClick={() => update((s) => upgradeStorage(s, rules, field.id, kind))}>
                  {level === 0 ? t("storage.build", { cost: costText }) : t("storage.upgrade", { slots: storageSlots(rules, kind, level + 1), cost: costText })}
                </button>
              )}
            </div>
          </div>
        );
      })}
      {!docked && <div className="hint">{t("storage.dockToTake")}</div>}
      {open && <StorageWindow state={state} field={field} kind={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

/** Grid of slots: 4 wide for the simple storage, 12 for the complex one. */
function StorageWindow({ state, field, kind, onClose }: { state: GameState; field: FieldDef; kind: StorageKind; onClose: () => void }) {
  const st = state.storages[field.id]?.[kind];
  const docked = shipAt(state, fieldLocation(field.id));
  if (!st) return null;
  const columns = rules.storage.kinds[kind].columns;
  // Rendered at the app root: the field panel is transformed, which would trap a fixed overlay.
  return createPortal(
    <div className="modal" role="dialog" onClick={onClose}>
      <div className="settings-window storage-window" onClick={(e) => e.stopPropagation()} style={{ width: columns === 4 ? 420 : "min(980px, 96vw)" }}>
        <header className="settings-title">
          <span>
            {t(`storage.${kind}`)} · {t("storage.title", { field: t(field.nameKey) })}
          </span>
          <button className="link" onClick={onClose} aria-label={t("menu.close")}>
            ×
          </button>
        </header>
        <div className="storage-grid" style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}>
          {st.slots.map((s, i) => (
            <button
              key={i}
              className={`storage-slot ${s ? `item-${s.item}` : "empty"}`}
              disabled={!s || !docked || s.amount < 1}
              title={s ? `${t(`storage.item.${s.item}`)}: ${Math.floor(s.amount)} / ${rules.storage.kinds[kind].stack}` : t("storage.empty")}
              onClick={() => update((g) => takeSlot(g, field.id, kind, i))}
            >
              {s && (
                <>
                  <span className="item-icon" />
                  <span className="item-count">{Math.floor(s.amount)}</span>
                </>
              )}
            </button>
          ))}
        </div>
        <footer className="world-footer storage-footer">
          <span className="hint">{docked ? t("storage.takeHint") : t("storage.dockToTake")}</span>
          <button className="primary" disabled={!docked || !st.slots.some((s) => s && s.amount >= 1)} onClick={() => update((g) => takeAll(g, field.id, kind))}>
            {t("storage.takeAll")}
          </button>
        </footer>
      </div>
    </div>,
    document.querySelector(".app") ?? document.body,
  );
}

/** Panel for a trade station: fly there, then sell by hand. Automatic trade runs anyway. */
export function StationInfo({ state, def, onClose }: { state: GameState; def: StructureDef; onClose: () => void }) {
  const loc = stationLocation(def.id);
  const docked = shipAt(state, loc);
  const level = state.structures[def.id] ?? 0;
  const res = def.effect.kind === "trade" ? def.effect.resource : null;
  return (
    <section className="planet-info">
      <div className="planet-head">
        <strong>{t(def.nameKey)}</strong>
        <button className="link" onClick={onClose} aria-label={t("menu.close")}>
          ×
        </button>
      </div>
      <div className="hint">{t("structure.level", { level, max: def.maxLevel })}</div>
      <FlyButton state={state} to={loc} />
      <button onClick={() => useGame.getState().setCloseUp({ kind: "station", id: def.id })}>{t("close.open")}</button>
      {res && (
        <>
          <div className="hint">{t("station.price", { price: formatNumber(stationPrice(state, rules, def)), resource: t(`resource.${res}`) })}</div>
          {docked ? (
            <div className="sell-row">
              {[0.25, 0.5].map((share) => (
                <button key={share} disabled={state.resources[res].lt(1)} onClick={() => update((s) => sellAtStation(s, rules, def, share))}>
                  {t("station.sell", { share: `${share * 100} %` })}
                </button>
              ))}
              <button className="primary" disabled={state.resources[res].lt(1)} onClick={() => update((s) => sellAtStation(s, rules, def, 1))}>
                {t("station.all")}
              </button>
            </div>
          ) : (
            <div className="hint">{t("station.dock")}</div>
          )}
          <div className="hint">{t("station.visitors")}</div>
        </>
      )}
    </section>
  );
}

export function isStationSelection(id: string | null): StructureDef | undefined {
  const p = id ? parseLocation(id) : null;
  return p?.kind === "station" ? rules.structures.find((s) => s.id === p.id) : undefined;
}
