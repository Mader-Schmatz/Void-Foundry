import { useState } from "react";
import { createPortal } from "react-dom";
import {
  STORAGE_KINDS, canTravel, canUpgradeStorage, fieldLocation, formatNumber, parseBayKey, shipAt, stationById, storageCost, storageFull, storageMaxLevel,
  storageSlots, stationStacks, takeAll, takeSlot, upgradeStorage, type FieldDef, type GameState, type ShipLocation, type StorageKind,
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
    <button disabled={!canTravel(state, to, rules)} onClick={() => travelTo(to)} title={plan.emergency ? t("ship.emergency.hint") : t("ship.fuel.hint")}>
      {plan.emergency ? t("ship.flyEmergency", { seconds }) : t("ship.flyTo", { seconds, fuel: plan.fuel })}
    </button>
  );
}

/** One line in the HUD: where the ship is and where the drones deliver. */
export function ShipStatus({ state }: { state: GameState }) {
  const tr = state.ship.travel;
  const drones = (state.generators.miningDrone ?? 0) + (state.generators.heavyDrone ?? 0);
  const deployed = Object.values(state.bays).filter((b) => b.target).reduce((a, b) => a + b.level, 0);
  let droneText = "";
  let warn = false;
  if (drones > 0) {
    if (deployed === 0) {
      droneText = t("ship.dronesNone");
      warn = true;
    } else {
      droneText = t("ship.dronesDeployed", { deployed, total: drones });
      // A station whose containers are full: its drones pause until the ship collects.
      const full = Object.entries(state.bays).some(([k, b]) => {
        const base = parseBayKey(k)?.base;
        const st = b.target && base && base !== "ship" ? stationById(state, base) : undefined;
        return !!st && storageFull(st, stationStacks(state, rules, st.id)) && !(state.ship.at === st.at && !state.ship.travel);
      });
      if (full) {
        droneText += ` · ${t("ship.storageFull")}`;
        warn = true;
      }
    }
  }
  return (
    <div className="ship-status">
      <div>{tr ? t("ship.travel", { place: locationName(state, tr.to), seconds: Math.max(0, Math.ceil((tr.arriveAt - state.lastTickAt) / 1000)) }) : t("ship.at", { place: state.ship.at ? locationName(state, state.ship.at) : "" })}</div>
      {droneText && <div className={`hint ${warn ? "warn" : ""}`}>{droneText}</div>}
    </div>
  );
}

/** Old storage stations of a field (before space stations): can still be emptied and upgraded. */
export function FieldStorages({ state, field }: { state: GameState; field: FieldDef }) {
  const [open, setOpen] = useState<StorageKind | null>(null);
  const docked = shipAt(state, fieldLocation(field.id));
  const kinds = STORAGE_KINDS.filter((k) => state.storages[field.id]?.[k]);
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
              onClick={() => update((g) => takeSlot(g, field.id, kind, i, rules))}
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
          <button className="primary" disabled={!docked || !st.slots.some((s) => s && s.amount >= 1)} onClick={() => update((g) => takeAll(g, field.id, kind, rules))}>
            {t("storage.takeAll")}
          </button>
        </footer>
      </div>
    </div>,
    document.querySelector(".app") ?? document.body,
  );
}
