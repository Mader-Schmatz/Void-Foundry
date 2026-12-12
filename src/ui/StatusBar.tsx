import { useEffect, useState } from "react";
import { t } from "../content/i18n";
import { useGame } from "./store";

function waited(since: number, now: number): string {
  const min = Math.floor((now - since) / 60_000);
  if (min < 1) return t("status.since.now");
  if (min < 60) return t("status.since.min", { min });
  return t("status.since.h", { h: Math.floor(min / 60), min: min % 60 });
}

/** Permanent Claude tab: which project waits for you (on top, highlighted) and which ones are working. */
export function StatusBar() {
  const projects = useGame((s) => s.projects);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const waiting = projects.filter((p) => p.status === "waiting");
  const working = projects.filter((p) => p.status === "working");
  const status = waiting.length ? "waiting" : working.length ? "working" : "idle";
  return (
    <section className={`status claude-tab status-${status}`} role="status" aria-label={t("status.title")}>
      <div className="status-head">
        <span className="dot" />
        <strong>{t("status.title")}</strong>
        <span className="hint">{t("status.counts", { waiting: waiting.length, working: working.length })}</span>
      </div>
      {projects.length === 0 ? (
        <div className="status-empty hint">{t("status.none")}</div>
      ) : (
        <ul className="status-list">
          {waiting.map((p) => (
            <li key={p.project} className="status-waiting">
              <span className="dot" />
              <span className="project">{p.project}</span>
              <span className="state">{t("status.list.waiting")}{p.waitingSince ? ` · ${waited(p.waitingSince, now)}` : ""}</span>
            </li>
          ))}
          {working.map((p) => (
            <li key={p.project} className="status-working">
              <span className="dot pulse" />
              <span className="project">{p.project}</span>
              <span className="state">{t("status.list.working")}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
