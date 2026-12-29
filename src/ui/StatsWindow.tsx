import { useEffect, useState, type ReactNode } from "react";
import {
  achievementBonus,
  achievementProgress,
  codingSummary,
  formatDuration,
  formatNumber,
  generateSystem,
  lifetimeTotals,
  monthDays,
  systemCounts,
  totalCounts,
  type AchievementBonus,
  type AchievementDef,
  type CodingDay,
  type CodingRange,
  type GameState,
} from "../core";
import { t } from "../content/i18n";
import { rules } from "../content/rules";
import { localDay } from "../bridge/claude";
import { useGame } from "./store";

type Tab = "game" | "coding" | "achievements";
type Metric = "workingMs" | "sessions" | "toolCalls" | "output";
type Tone = "ore" | "metal" | "crystals" | "credits" | "time" | "claude" | "stardust" | "neutral";

const value = (d: CodingDay, m: Metric): number => (m === "output" ? d.tokens.output : d[m]);

/** Statistics: the game, coding with Claude, and achievements (M11; redesigned after Julian's feedback, 2026-12-29). */
export function StatsWindow({ state, onClose }: { state: GameState; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("game");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="modal" role="dialog" onClick={onClose}>
      <div className="settings-window skilltree-window stats-window" onClick={(e) => e.stopPropagation()}>
        <header className="settings-title">
          <span>{t("stats.title")}</span>
          <div className="segmented">
            {(["game", "coding", "achievements"] as const).map((x) => (
              <button key={x} className={tab === x ? "active" : ""} onClick={() => setTab(x)}>
                {t(`stats.tab.${x}`)}
              </button>
            ))}
          </div>
          <button className="link" onClick={onClose} aria-label={t("menu.close")}>
            ×
          </button>
        </header>
        <div className="stats-body">{tab === "game" ? <GameStats state={state} /> : tab === "coding" ? <CodingStats state={state} /> : <Achievements state={state} />}</div>
      </div>
    </div>
  );
}

// ---------- building blocks ----------

/** Small line icons, drawn in the tone's colour. */
function Icon({ name }: { name: string }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  const shapes: Record<string, ReactNode> = {
    ore: <path {...p} d="M5 15l3-8 6-2 5 5-2 7-8 1z M8 7l3 5 6-2 M11 12l-3 6" />,
    metal: <path {...p} d="M3 16l3-6h12l3 6z M6 10l2-4h8l2 4" />,
    crystals: <path {...p} d="M12 3l6 6-6 12-6-12z M6 9h12 M12 3v18" />,
    credits: (
      <g {...p}>
        <circle cx="12" cy="12" r="8" />
        <path d="M14.5 9.5a3 3 0 1 0 0 5" />
      </g>
    ),
    time: (
      <g {...p}>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 7v5l3 2" />
      </g>
    ),
    wait: (
      <g {...p}>
        <path d="M7 4h10 M7 20h10 M8 4c0 5 8 5 8 8s-8 3-8 8 M16 4c0 5-8 5-8 8s8 3 8 8" />
      </g>
    ),
    session: (
      <g {...p}>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M7 10l3 2-3 2 M12 15h5" />
      </g>
    ),
    tool: <path {...p} d="M14 6a4 4 0 0 0 4 6l-8 8-3-3 8-8a4 4 0 0 0-1-3z" />,
    gate: (
      <g {...p}>
        <circle cx="12" cy="12" r="8" />
        <circle cx="12" cy="12" r="4" />
      </g>
    ),
    station: <path {...p} d="M12 4v16 M4 12h16 M8 8h8v8H8z" />,
    ship: <path {...p} d="M12 3l5 12-5 3-5-3z M9 18l-2 3 M15 18l2 3" />,
    star: <path {...p} d="M12 3l2.6 5.6 6 .7-4.5 4 1.3 6-5.4-3.1-5.4 3.1 1.3-6-4.5-4 6-.7z" />,
    medal: (
      <g {...p}>
        <circle cx="12" cy="14" r="6" />
        <path d="M8 3l4 5 4-5 M12 11v6 M10 13l2-2" />
      </g>
    ),
    next: <path {...p} d="M5 12h12 M13 7l5 5-5 5" />,
  };
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      {shapes[name] ?? shapes.star}
    </svg>
  );
}

function Tile({ icon, tone, label, value, sub }: { icon: string; tone: Tone; label: string; value: string; sub?: string }) {
  return (
    <div className={`stat-tile tone-${tone}`}>
      <div className="stat-tile-icon">
        <Icon name={icon} />
      </div>
      <div className="stat-tile-text">
        <span className="stat-tile-label">{label}</span>
        <strong className="stat-tile-value">{value}</strong>
        {sub && <span className="stat-tile-sub">{sub}</span>}
      </div>
    </div>
  );
}

function Group({ icon, tone, title, children }: { icon: string; tone: Tone; title: string; children: ReactNode }) {
  return (
    <section className={`stat-group tone-${tone}`}>
      <h3>
        <Icon name={icon} /> {title}
      </h3>
      <dl>{children}</dl>
    </section>
  );
}

/** One value; after the first jump also the sum of all systems below it. */
function Row({ label, here, all }: { label: string; here: string; all?: string }) {
  return (
    <div className="stat-row">
      <dt>{label}</dt>
      <dd>
        {here}
        {all !== undefined && <small>{t("stats.allShort", { value: all })}</small>}
      </dd>
    </div>
  );
}

// ---------- game ----------

function GameStats({ state }: { state: GameState }) {
  const life = lifetimeTotals(state);
  const here = systemCounts(state);
  const all = totalCounts(state);
  const s = state.stats;
  const jumped = state.meta.jumps > 0;
  const both = (b: string) => (jumped ? b : undefined);
  return (
    <>
      <div className="stat-tiles">
        <Tile icon="ore" tone="ore" label={t("stats.ore")} value={formatNumber(s.producedOre)} sub={jumped ? t("stats.allShort", { value: formatNumber(life.ore) }) : undefined} />
        <Tile icon="credits" tone="credits" label={t("stats.credits")} value={formatNumber(s.earnedCredits)} sub={jumped ? t("stats.allShort", { value: formatNumber(life.credits) }) : undefined} />
        <Tile icon="time" tone="time" label={t("stats.playTime")} value={formatDuration(s.playMs)} sub={jumped ? t("stats.allShort", { value: formatDuration(life.playMs) }) : undefined} />
        <Tile icon="gate" tone="stardust" label={t("stats.jumps")} value={String(state.meta.jumps)} sub={t("stats.stardustSub", { value: formatNumber(state.meta.stardustTotal) })} />
      </div>
      <div className="stat-groups">
        <Group icon="ore" tone="ore" title={t("stats.group.mining")}>
          <Row label={t("stats.ore")} here={formatNumber(s.producedOre)} all={both(formatNumber(life.ore))} />
          <Row label={t("stats.metal")} here={formatNumber(s.producedMetal)} all={both(formatNumber(life.metal))} />
          <Row label={t("stats.crystals")} here={formatNumber(s.minedCrystals)} all={both(formatNumber(life.crystals))} />
          <Row label={t("stats.energy")} here={formatDuration(state.counters.bestEnergyOkMs)} />
        </Group>
        <Group icon="credits" tone="credits" title={t("stats.group.trade")}>
          <Row label={t("stats.credits")} here={formatNumber(s.earnedCredits)} all={both(formatNumber(life.credits))} />
          <Row label={t("stats.exported")} here={formatNumber(s.exported)} all={both(formatNumber(life.exported))} />
          <Row label={t("stats.contracts")} here={String(here.contracts)} all={both(String(all.contracts))} />
          <Row label={t("stats.visitors")} here={String(here.visitors)} all={both(String(all.visitors))} />
        </Group>
        <Group icon="ship" tone="crystals" title={t("stats.group.expeditions")}>
          <Row label={t("stats.expeditions")} here={String(here.expeditions)} all={both(String(all.expeditions))} />
          <Row label={t("stats.events")} here={String(here.events)} all={both(String(all.events))} />
        </Group>
      </div>
      <SystemList state={state} />
    </>
  );
}

/** The systems played so far, oldest first, and the current one. */
function SystemList({ state }: { state: GameState }) {
  const mod = (id: string | undefined) => (id ? t(rules.systems.find((m) => m.id === id)?.nameKey ?? "system.calm") : "–");
  const rows = state.meta.systems.map((r, i) => ({
    key: `${i}`,
    n: i + 1,
    name: generateSystem(r.seed).name,
    modifier: mod(r.modifier),
    difficulty: r.difficulty ? t(`difficulty.${r.difficulty}`) : "–",
    time: r.playMs !== undefined ? formatDuration(r.playMs) : "–",
    stardust: `+${formatNumber(r.stardust)}`,
    current: false,
  }));
  rows.push({
    key: "now",
    n: rows.length + 1,
    name: generateSystem(state.systemSeed).name,
    modifier: mod(state.modifier),
    difficulty: t(`difficulty.${state.difficulty}`),
    time: formatDuration(state.stats.playMs),
    stardust: t("stats.systemNow"),
    current: true,
  });
  return (
    <section className="stat-systems">
      <h3>
        <Icon name="star" /> {t("stats.systems")}
      </h3>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>{t("stats.systemName")}</th>
            <th>{t("stats.systemModifier")}</th>
            <th>{t("stats.systemDifficulty")}</th>
            <th>{t("stats.playTime")}</th>
            <th>{t("stats.systemStardust")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className={r.current ? "current" : ""}>
              <td>{r.n}</td>
              <td>{r.name}</td>
              <td>{r.modifier}</td>
              <td>{r.difficulty}</td>
              <td>{r.time}</td>
              <td>{r.stardust}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

// ---------- coding ----------

function CodingStats({ state }: { state: GameState }) {
  const [range, setRange] = useState<CodingRange>("week");
  const [metric, setMetric] = useState<Metric>("workingMs");
  const [today] = useState(() => localDay(Date.now()));
  const [picked, setPicked] = useState<CodingDay | null>(null);
  const sum = codingSummary(state.claude, today, range);
  const thisMonth = today.slice(0, 7);
  const months = [2, 1, 0].map((back) => new Date(Date.UTC(Number(thisMonth.slice(0, 4)), Number(thisMonth.slice(5, 7)) - 1 - back, 1)).toISOString().slice(0, 7));
  const all = months.flatMap((m) => monthDays(state.claude, m));
  const max = Math.max(0, ...all.map((d) => value(d, metric)));
  const fmt = (d: CodingDay) => (metric === "workingMs" ? formatDuration(d.workingMs) : formatNumber(value(d, metric)));
  return (
    <>
      <div className="stats-toolbar">
        <div className="segmented">
          {(["day", "week", "month", "total"] as const).map((r) => (
            <button key={r} className={range === r ? "active" : ""} onClick={() => setRange(r)}>
              {t(`stats.range.${r}`)}
            </button>
          ))}
        </div>
        <span className="hint">{t("stats.codingHelp", { days: state.claude.activeDays })}</span>
      </div>
      <div className="stat-tiles">
        <Tile icon="time" tone="claude" label={t("stats.working")} value={formatDuration(sum.workingMs)} />
        <Tile icon="wait" tone="time" label={t("stats.waiting")} value={formatDuration(sum.waitingMs)} />
        <Tile icon="session" tone="neutral" label={t("stats.sessions")} value={formatNumber(sum.sessions)} />
        <Tile icon="tool" tone="metal" label={t("stats.toolCalls")} value={formatNumber(sum.toolCalls)} />
      </div>
      <details className="stat-details">
        <summary>{t("stats.tokenDetails")}</summary>
        <dl>
          <Row label={t("stats.tokens.output")} here={formatNumber(sum.tokens.output)} />
          <Row label={t("stats.tokens.input")} here={formatNumber(sum.tokens.input)} />
          <Row label={t("stats.tokens.cacheCreation")} here={formatNumber(sum.tokens.cacheCreation)} />
          <Row label={t("stats.tokens.cacheRead")} here={formatNumber(sum.tokens.cacheRead)} />
          <Row label={t("stats.actions")} here={String(totalCounts(state).actions)} />
        </dl>
      </details>
      <section className="stat-calendar">
        <div className="stats-toolbar">
          <h3>{t("stats.calendar")}</h3>
          <div className="segmented">
            {(["workingMs", "sessions", "toolCalls", "output"] as const).map((m) => (
              <button key={m} className={metric === m ? "active" : ""} onClick={() => setMetric(m)}>
                {t(`stats.metric.${m}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="cal-months">
          {months.map((m) => (
            <Month key={m} days={monthDays(state.claude, m)} month={m} level={(d) => level(value(d, metric), max)} today={today} picked={picked?.day} onPick={setPicked} label={(d) => `${d.day}: ${fmt(d)}`} />
          ))}
        </div>
        <div className="cal-foot">
          <span className="hint">{picked ? t("stats.calendarDay", { day: formatDay(picked.day), value: fmt(picked) }) : t("stats.calendarHelp")}</span>
          <span className="cal-legend hint">
            {t("stats.less")}
            {[0, 1, 2, 3, 4].map((l) => (
              <i key={l} className={`cal-cell l${l}`} />
            ))}
            {t("stats.more")}
          </span>
        </div>
      </section>
    </>
  );
}

/** 0 for nothing, else 1 to 4 by the share of the busiest day shown. */
const level = (v: number, max: number): number => (v <= 0 || max <= 0 ? 0 : Math.max(1, Math.ceil((v / max) * 4)));

const formatDay = (day: string): string => `${Number(day.slice(8, 10))}.${Number(day.slice(5, 7))}.`;

function Month(props: { days: CodingDay[]; month: string; level: (d: CodingDay) => number; today: string; picked?: string; onPick: (d: CodingDay) => void; label: (d: CodingDay) => string }) {
  const { days, month, today } = props;
  // Monday first: how many empty cells come before the 1st.
  const lead = (new Date(`${month}-01T00:00:00Z`).getUTCDay() + 6) % 7;
  const name = t(`stats.monthName.${Number(month.slice(5, 7))}`);
  return (
    <div className="cal-month">
      <div className="cal-title">
        {name} {month.slice(0, 4)}
      </div>
      <div className="cal-grid">
        {["mo", "tu", "we", "th", "fr", "sa", "su"].map((d) => (
          <span key={d} className="cal-wd">
            {t(`stats.weekday.${d}`)}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`e${i}`} />
        ))}
        {days.map((d) => (
          <button
            key={d.day}
            className={`cal-cell l${props.level(d)}${d.day === today ? " today" : ""}${d.day === props.picked ? " picked" : ""}${d.day > today ? " future" : ""}`}
            title={props.label(d)}
            aria-label={props.label(d)}
            onClick={() => props.onPick(d)}
          />
        ))}
      </div>
    </div>
  );
}

// ---------- achievements ----------

const GROUP_ICON: Record<AchievementDef["group"], [string, Tone]> = {
  mining: ["ore", "ore"],
  processing: ["metal", "metal"],
  expansion: ["station", "neutral"],
  trade: ["credits", "credits"],
  expeditions: ["ship", "crystals"],
  prestige: ["gate", "stardust"],
  coding: ["session", "claude"],
};
const BONI: AchievementBonus[] = ["production", "ore", "metal", "crystals", "credits", "solar", "fees", "stardust"];
const pct = (v: number) => String(Math.round(v * 100));
type Filter = "all" | "done" | "open";

/** Badges with progress; opening the tab marks the new ones as seen. */
function Achievements({ state }: { state: GameState }) {
  const see = useGame((s) => s.seeAchievements);
  const [filter, setFilter] = useState<Filter>("all");
  const have = state.meta.achievements;
  // Which ones were new when the tab opened; they keep their mark while it stays open.
  const [fresh] = useState(() => new Set(have.slice(state.meta.achievementsSeen).map((a) => a.id)));
  useEffect(() => {
    see();
  }, [see, have.length]);
  const done = (a: AchievementDef) => have.some((x) => x.id === a.id);
  const progress = (a: AchievementDef) => achievementProgress(state, rules, a.check);
  const ratio = (a: AchievementDef) => {
    const p = progress(a);
    return p && p.target > 0 ? p.value / p.target : 0;
  };
  const open = rules.achievements.filter((a) => !done(a));
  const next = [...open].sort((a, b) => ratio(b) - ratio(a))[0];
  const total = BONI.map((k) => [k, achievementBonus(state, rules, k)] as const).filter(([, v]) => v > 0);
  const sum = total.reduce((a, [, v]) => a + v, 0);
  const shown = rules.achievements.filter((a) => (filter === "all" ? true : filter === "done" ? done(a) : !done(a)));
  return (
    <>
      <div className="stat-tiles">
        <Tile icon="medal" tone="stardust" label={t("stats.achReached")} value={`${have.length} / ${rules.achievements.length}`} />
        <Tile icon="star" tone="credits" label={t("stats.achNewTile")} value={String(fresh.size)} />
        <Tile icon="ore" tone="ore" label={t("stats.achTotal")} value={`+${pct(sum)} %`} sub={total.map(([k, v]) => t(`ach.bonus.${k}`, { value: pct(v) })).join(" · ") || undefined} />
        <Tile icon="next" tone="claude" label={t("stats.achNext")} value={next ? t(next.nameKey) : "–"} sub={next ? progressText(next, progress(next)) : undefined} />
      </div>
      <div className="stats-toolbar">
        <div className="segmented">
          {(["all", "done", "open"] as const).map((f) => (
            <button key={f} className={filter === f ? "active" : ""} onClick={() => setFilter(f)}>
              {t(`stats.achFilter.${f}`)}
            </button>
          ))}
        </div>
        <span className="hint">{t("stats.achHelp", { have: have.length, all: rules.achievements.length })}</span>
      </div>
      <div className="badges">
        {shown.map((a) => {
          const [icon, tone] = GROUP_ICON[a.group];
          const isDone = done(a);
          const p = isDone ? null : progress(a);
          return (
            <article key={a.id} className={`badge tone-${tone}${isDone ? " done" : ""}`}>
              <div className="badge-icon">
                <Icon name={icon} />
              </div>
              <div className="badge-text">
                <strong>
                  {t(a.nameKey)}
                  {fresh.has(a.id) && <span className="badge-new">{t("stats.achNew")}</span>}
                </strong>
                <span className="hint">{t(a.descKey)}</span>
                {p && (
                  <div className="badge-progress">
                    <div className="bar">
                      <div style={{ width: `${Math.round((p.value / p.target) * 100)}%` }} />
                    </div>
                    <span>{progressText(a, p)}</span>
                  </div>
                )}
              </div>
              <span className="badge-bonus">{t(`ach.bonus.${a.bonus.kind}`, { value: pct(a.bonus.value) })}</span>
            </article>
          );
        })}
      </div>
    </>
  );
}

function progressText(a: AchievementDef, p: { value: number; target: number } | null): string | undefined {
  if (!p) return undefined;
  if (a.check.kind === "energyStreak") return `${formatDuration(p.value)} / ${formatDuration(p.target)}`;
  if (a.check.kind === "generation") return `Mk ${p.value} / Mk ${p.target}`;
  return `${formatNumber(Math.floor(p.value))} / ${formatNumber(p.target)}`;
}
