import { useEffect, useMemo, useState } from "react";
import { claudeBoost, expeditionUnlocked, currentGoal, formatNumber, generateSystem, rates, unreadCount, unseenAchievements, type GameState } from "../core";
import { rules } from "../content/rules";
import { GatePanel } from "./GatePanel";
import { JumpFx } from "./JumpFx";
import { StardustWindow } from "./StardustWindow";
import { InboxWindow } from "./InboxWindow";
import { ExpeditionWindow } from "./ExpeditionWindow";
import { StatsWindow } from "./StatsWindow";
import { formatDuration, t } from "../content/i18n";
import { BuildPanel } from "./BuildPanel";
import { CloseView } from "./close/CloseView";
import { FieldInfo } from "./FieldInfo";
import { LogPanel } from "./LogPanel";
import { MapView } from "./map/MapView";
import { PlanetInfo } from "./PlanetInfo";
import { ShipStatus } from "./ShipPanels";
import { SettingsModal } from "./SettingsModal";
import { SkillTree } from "./SkillTree";
import { ShipWindow } from "./ShipWindow";
import { StationWindows } from "./StationWindow";
import { StatusBar } from "./StatusBar";
import { StoryPopup } from "./StoryPopup";
import { SlotScreen } from "./SlotScreen";
import { startApp, useGame } from "./store";
import "./app.css";

type Panel = "build" | "log" | null;

export function App() {
  const state = useGame((s) => s.state);
  const offline = useGame((s) => s.offline);
  const restoredBackup = useGame((s) => s.restoredBackup);
  const dismissOffline = useGame((s) => s.dismissOffline);
  const closeUp = useGame((s) => s.closeUp);
  const screen = useGame((s) => s.screen);
  const [panel, setPanel] = useState<Panel>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [stardustOpen, setStardustOpen] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(false);
  const [expeditionOpen, setExpeditionOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);

  useEffect(() => {
    void startApp();
  }, []);

  const seed = state?.systemSeed;
  const system = useMemo(() => (seed === undefined ? null : generateSystem(seed)), [seed]);

  if (screen === "menu") return <SlotScreen />;
  if (!state || !system) return <main className="app" />;
  const planet = system.planets.find((p) => p.id === selected) ?? null;
  const field = selected?.startsWith("field:") ? rules.fields.find((f) => `field:${f.id}` === selected) : undefined;
  const r = rates(state, rules);
  const unread = unreadCount(state);
  const storyPending = state.story.read < state.story.log.length;
  const toggle = (p: Panel) => setPanel(panel === p ? null : p);

  return (
    <main className="app">
      <MapView
        system={system}
        selectedId={selected}
        onSelect={(id) => {
          // A click on a station opens its window ("station:s1", "station:trade").
          if (id?.startsWith("station:")) useGame.getState().setStationWindow(id.slice("station:".length));
          else if (id === "ship") useGame.getState().setShipWindow("overview");
          else setSelected(id);
        }}
      />
      {closeUp && <CloseView target={closeUp} system={system} />}

      <header className="hud">
        <div className="hud-block">
          <div className="system-name">
            {t("map.system", { name: system.name })}
            {state.modifier !== "calm" && <span className="hint"> · {t(rules.systems.find((m) => m.id === state.modifier)?.nameKey ?? "system.calm")}</span>}
          </div>
          <Res
            label={t("resource.ore")}
            value={formatNumber(state.resources.ore)}
            rate={r.ore - r.oreUse - (r.trade.find((x) => x.resource === "ore")?.rate ?? 0)}
            title={t("ore.breakdown", {
              mined: formatNumber(r.mined.ore),
              away: r.away.length === 0 ? "" : t("ore.breakdown.away", { value: formatNumber(r.away.reduce((a, x) => a + x.ore, 0)) }),
              refine: formatNumber(r.oreUse),
              trade: formatNumber(r.trade.find((x) => x.resource === "ore")?.rate ?? 0),
            })}
          />
          {state.stats.producedMetal.gt(0) || r.metal > 0 ? <Res label={t("resource.metal")} value={formatNumber(state.resources.metal)} rate={r.metal - (r.trade.find((x) => x.resource === "metal")?.rate ?? 0)} /> : null}
          {state.resources.alloy.gt(0) || r.alloy > 0 ? <Res label={t("resource.alloy")} value={formatNumber(state.resources.alloy)} rate={r.alloy} /> : null}
          {state.resources.crystals.gt(0) ? <Res label={t("resource.crystals")} value={formatNumber(state.resources.crystals)} rate={r.crystals - (r.trade.find((x) => x.resource === "crystals")?.rate ?? 0)} /> : null}
          {r.trade.length > 0 || r.credits > 0 || state.resources.credits.gt(0) ? (
            <Res label={t("resource.credits")} value={formatNumber(state.resources.credits)} rate={r.credits + r.trade.reduce((sum, x) => sum + x.rate * x.price, 0)} />
          ) : null}
          {r.energy.supply > 0 || r.energy.demand > 0 ? (
            <div className="res">
              <span className="label">{t("resource.energy")}</span>
              <span className={`value ${r.energy.efficiency < 1 ? "warn" : ""}`}>
                {t("energy.value", { supply: formatNumber(r.energy.supply), demand: formatNumber(r.energy.demand) })}
              </span>
            </div>
          ) : null}
          <div className="res">
            <span className="label">{t("resource.computeCores")}</span>
            <span className="value">{formatNumber(state.resources.computeCores)}</span>
            <span className="rate">{t("claude.boost", { value: Math.round(claudeBoost(state.claude, rules.claude) * 100) })}</span>
          </div>
          <ShipStatus state={state} />
          {r.energy.efficiency < 1 && <div className="hint warn">{t("energy.short", { value: Math.round(r.energy.efficiency * 100) })}</div>}
        </div>
        <StatusBar />
        <GoalBar state={state} />
        <div className="menu-buttons">
          {state.vessel.trader && (
            <button className="has-unread" onClick={() => useGame.getState().setShipWindow("modules")}>
              {t("trader.waiting")}
            </button>
          )}
          {(state.inbox.items.length > 0 || state.stations.length > 0) && (
            <button onClick={() => setInboxOpen(true)} className={state.inbox.items.length > 0 ? "has-unread" : ""}>
              {state.inbox.items.length > 0 ? t("inbox.buttonCount", { count: state.inbox.items.length }) : t("inbox.button")}
            </button>
          )}
          {expeditionUnlocked(state, rules) && <button onClick={() => setExpeditionOpen(true)}>{t("expedition.button")}</button>}
          <button onClick={() => toggle("log")} aria-pressed={panel === "log"} className={unread > 0 ? "has-unread" : ""}>
            {unread > 0 ? t("menu.logUnread", { count: unread }) : t("menu.log")}
          </button>
          <button onClick={() => toggle("build")} aria-pressed={panel === "build"}>
            {t("menu.build")}
          </button>
          <button onClick={() => useGame.getState().setShipWindow("overview")}>{t("ship.button")}</button>
          <button onClick={() => setStatsOpen(true)} className={unseenAchievements(state) > 0 ? "has-unread" : ""}>
            {unseenAchievements(state) > 0 ? t("stats.buttonCount", { count: unseenAchievements(state) }) : t("stats.button")}
          </button>
          {state.meta.stardustTotal > 0 && <button onClick={() => setStardustOpen(true)}>{t("stardust.button", { value: formatNumber(state.meta.stardust) })}</button>}
          <button onClick={() => setSettingsOpen(true)} aria-label={t("settings.window")} title={t("settings.window")}>
            ⚙
          </button>
        </div>
      </header>

      {restoredBackup && <p className="notice floating">{t("save.restoredBackup")}</p>}

      {panel && (
        <aside className="panel">
          {panel === "build" ? <BuildPanel state={state} /> : <LogPanel state={state} system={system} />}
        </aside>
      )}

      {planet && <PlanetInfo planet={planet} index={system.planets.indexOf(planet)} state={state} onClose={() => setSelected(null)} />}
      {field && <FieldInfo field={field} state={state} onClose={() => setSelected(null)} />}
      {selected === "access" && <GatePanel state={state} onClose={() => setSelected(null)} />}
      <StationWindows state={state} />

      <SkillTree state={state} />
      <ShipWindow state={state} />
      <StoryPopup state={state} system={system} />
      {settingsOpen && <SettingsModal state={state} onClose={() => setSettingsOpen(false)} />}
      {statsOpen && <StatsWindow state={state} onClose={() => setStatsOpen(false)} />}
      {expeditionOpen && <ExpeditionWindow state={state} onClose={() => setExpeditionOpen(false)} />}
      {inboxOpen && <InboxWindow state={state} onClose={() => setInboxOpen(false)} />}
      {stardustOpen && <StardustWindow state={state} onClose={() => setStardustOpen(false)} />}
      <JumpFx />

      {offline && !storyPending && (
        <div className="modal" role="dialog">
          <div className="modal-box">
            <h2>{t("offline.title")}</h2>
            <p>{t("offline.body", { duration: formatDuration(offline.elapsedMs), ore: formatNumber(offline.oreGained) })}</p>
            {offline.metalGained.gt(0) && <p>{t("offline.metal", { value: formatNumber(offline.metalGained) })}</p>}
            {offline.crystalsGained.gt(0) && <p>{t("offline.crystals", { value: formatNumber(offline.crystalsGained) })}</p>}
            {offline.creditsGained.gt(0) && <p>{t("offline.credits", { value: formatNumber(offline.creditsGained) })}</p>}
            {offline.exportCredits.gt(0) && <p className="hint">{t("offline.export", { value: formatNumber(offline.exportCredits) })}</p>}
            <button onClick={dismissOffline}>{t("offline.ok")}</button>
          </div>
        </div>
      )}
    </main>
  );
}

function Res({ label, value, rate, title }: { label: string; value: string; rate: number; title?: string }) {
  return (
    <div className="res" title={title}>
      <span className="label">{label}</span>
      <span className="value">{value}</span>
      <span className={`rate ${rate < 0 ? "warn" : ""}`}>{t("rate.perSecond", { value: (rate < 0 ? "-" : "") + formatNumber(Math.abs(rate)) })}</span>
    </div>
  );
}

/** One next step at a time; calm, no timer, no animation. */
function GoalBar({ state }: { state: GameState }) {
  const goal = currentGoal(state, rules);
  return (
    <div className="goal-bar" title={goal?.reward ? t("goal.reward", { amount: formatNumber(goal.reward.amount), resource: t(`resource.${goal.reward.resource}`) }) : undefined}>
      <span className="label">{t("goal.label")}</span>
      <span>{goal ? t(goal.textKey) : t("goal.allDone")}</span>
    </div>
  );
}
