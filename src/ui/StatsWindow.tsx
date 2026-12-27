import { useEffect, useState } from "react";
import { achievementBonus, codingSummary, formatDuration, formatNumber, monthDays, systemCounts, totalCounts, lifetimeTotals, type AchievementBonus, type AchievementDef, type CodingDay, type CodingRange, type GameState } from "../core";
import { t } from "../content/i18n";
import { rules } from "../content/rules";
import { useGame } from "./store";
import { localDay } from "../bridge/claude";

type Tab = "game" | "coding" | "achievements";
type Metric = "workingMs" | "sessions" | "toolCalls" | "output";

const value = (d: CodingDay, m: Metric): number => (m === "output" ? d.tokens.output : d[m]);

/** Statistics: the game (this system / all systems) and coding with Claude (today, 7 days, month, total). */
export function StatsWindow({ state, onClose }: { state: GameState; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("game");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal" role="dialog" onClick={onClose}>
      <div className="settings-window jump-window stats-window" onClick={(e) => e.stopPropagation()}>
        <header className="settings-title">
          <span>{t("stats.title")}</span>
          <button className="link" onClick={onClose} aria-label={t("menu.close")}>
            ×
          </button>
        </header>
        <div className="jump-body">
          <div className="segmented">
            {(["game", "coding", "achievements"] as const).map((x) => (
              <button key={x} className={tab === x ? "active" : ""} onClick={() => setTab(x)}>
                {t(`stats.tab.${x}`)}
              </button>
            ))}
          </div>
          {tab === "game" ? <GameStats state={state} /> : tab === "coding" ? <CodingStats state={state} /> : <Achievements state={state} />}
        </div>
      </div>
    </div>
  );
}

function GameStats({ state }: { state: GameState }) {
  const life = lifetimeTotals(state);
  const here = systemCounts(state);
  const all = totalCounts(state);
  const s = state.stats;
  const rows: [string, string, string][] = [
    ["stats.ore", formatNumber(s.producedOre), formatNumber(life.ore)],
    ["stats.metal", formatNumber(s.producedMetal), formatNumber(life.metal)],
    ["stats.crystals", formatNumber(s.minedCrystals), formatNumber(life.crystals)],
    ["stats.credits", formatNumber(s.earnedCredits), formatNumber(life.credits)],
    ["stats.exported", formatNumber(s.exported), formatNumber(life.exported)],
    ["stats.playTime", formatDuration(s.playMs), formatDuration(life.playMs)],
    ["stats.expeditions", String(here.expeditions), String(all.expeditions)],
    ["stats.events", String(here.events), String(all.events)],
    ["stats.contracts", String(here.contracts), String(all.contracts)],
    ["stats.visitors", String(here.visitors), String(all.visitors)],
    ["stats.actions", String(here.actions), String(all.actions)],
    ["stats.energy", formatDuration(state.counters.bestEnergyOkMs), "–"],
  ];
  return (
    <>
      <p className="hint">{t("stats.gameHelp", { jumps: state.meta.jumps, stardust: formatNumber(state.meta.stardustTotal) })}</p>
      <table className="stats-table">
        <thead>
          <tr>
            <th />
            <th>{t("stats.thisSystem")}</th>
            <th>{t("stats.allSystems")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, a, b]) => (
            <tr key={k}>
              <td>{t(k)}</td>
              <td>{a}</td>
              <td>{b}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function CodingStats({ state }: { state: GameState }) {
  const [range, setRange] = useState<CodingRange>("week");
  const [metric, setMetric] = useState<Metric>("workingMs");
  const [today] = useState(() => localDay(Date.now()));
  const sum = codingSummary(state.claude, today, range);
  const thisMonth = today.slice(0, 7);
  const months = [0, 1, 2].map((back) => {
    const d = new Date(Date.UTC(Number(thisMonth.slice(0, 4)), Number(thisMonth.slice(5, 7)) - 1 - back, 1));
    return d.toISOString().slice(0, 7);
  });
  const [month, setMonth] = useState(thisMonth);
  const days = monthDays(state.claude, month);
  const max = Math.max(1, ...days.map((d) => value(d, metric)));
  const rows: [string, string][] = [
    ["stats.tokens.output", formatNumber(sum.tokens.output)],
    ["stats.tokens.input", formatNumber(sum.tokens.input)],
    ["stats.tokens.cacheCreation", formatNumber(sum.tokens.cacheCreation)],
    ["stats.tokens.cacheRead", formatNumber(sum.tokens.cacheRead)],
    ["stats.toolCalls", formatNumber(sum.toolCalls)],
    ["stats.sessions", formatNumber(sum.sessions)],
    ["stats.working", formatDuration(sum.workingMs)],
    ["stats.waiting", formatDuration(sum.waitingMs)],
  ];
  return (
    <>
      <p className="hint">{t("stats.codingHelp", { days: state.claude.activeDays })}</p>
      <div className="segmented">
        {(["day", "week", "month", "total"] as const).map((r) => (
          <button key={r} className={range === r ? "active" : ""} onClick={() => setRange(r)}>
            {t(`stats.range.${r}`)}
          </button>
        ))}
      </div>
      <table className="stats-table">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <td>{t(k)}</td>
              <td>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>{t("stats.month")}</h3>
      <div className="stats-controls">
        <div className="segmented">
          {months.map((m) => (
            <button key={m} className={month === m ? "active" : ""} onClick={() => setMonth(m)}>
              {m.slice(5, 7)}/{m.slice(0, 4)}
            </button>
          ))}
        </div>
        <div className="segmented">
          {(["workingMs", "sessions", "toolCalls", "output"] as const).map((m) => (
            <button key={m} className={metric === m ? "active" : ""} onClick={() => setMetric(m)}>
              {t(`stats.metric.${m}`)}
            </button>
          ))}
        </div>
      </div>
      <svg className="stats-chart" viewBox={`0 0 ${days.length * 10} 64`} width="100%" height="96" preserveAspectRatio="none" role="img" aria-label={t("stats.month")}>
        {days.map((d, i) => {
          const h = (value(d, metric) / max) * 60;
          const label = `${d.day}: ${metric === "workingMs" ? formatDuration(d.workingMs) : formatNumber(value(d, metric))}`;
          return (
            <rect key={d.day} x={i * 10 + 1} y={62 - h} width={8} height={Math.max(h, 0.5)} rx={1} className={d.day === today ? "bar today" : "bar"}>
              <title>{label}</title>
            </rect>
          );
        })}
      </svg>
      <div className="stats-axis hint">
        <span>1.</span>
        <span>15.</span>
        <span>{days.length}.</span>
      </div>
      <p className="hint">{t("stats.chartHelp")}</p>
    </>
  );
}

const GROUPS: AchievementDef["group"][] = ["mining", "processing", "expansion", "trade", "expeditions", "prestige", "coding"];
const BONI: AchievementBonus[] = ["production", "ore", "metal", "crystals", "credits", "solar", "fees", "stardust"];
const pct = (v: number) => String(Math.round(v * 100));

/** Earned and open achievements by group; opening the tab marks the new ones as seen. */
function Achievements({ state }: { state: GameState }) {
  const see = useGame((s) => s.seeAchievements);
  const have = state.meta.achievements;
  // Which ones were new when the tab opened; they keep their mark while it stays open.
  const [fresh] = useState(() => new Set(have.slice(state.meta.achievementsSeen).map((a) => a.id)));
  useEffect(() => {
    see();
  }, [see, have.length]);
  const total = BONI.map((k) => [k, achievementBonus(state, rules, k)] as const).filter(([, v]) => v > 0);
  return (
    <>
      <p className="hint">{t("stats.achHelp", { have: have.length, all: rules.achievements.length })}</p>
      {total.length > 0 && (
        <p>
          {t("stats.achTotal")}: {total.map(([k, v]) => t(`ach.bonus.${k}`, { value: pct(v) })).join(" · ")}
        </p>
      )}
      {GROUPS.map((g) => (
        <section key={g}>
          <h3>{t(`stats.achGroup.${g}`)}</h3>
          <ul className="ach-list">
            {rules.achievements
              .filter((a) => a.group === g)
              .map((a) => {
                const done = have.some((x) => x.id === a.id);
                return (
                  <li key={a.id} className={done ? "ach done" : "ach"}>
                    <strong>{t(a.nameKey)}</strong>
                    {fresh.has(a.id) && <span className="ach-new"> {t("stats.achNew")}</span>}
                    <span className="hint"> {t(a.descKey)}</span>
                    <span className="ach-bonus">{t(`ach.bonus.${a.bonus.kind}`, { value: pct(a.bonus.value) })}</span>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </>
  );
}
