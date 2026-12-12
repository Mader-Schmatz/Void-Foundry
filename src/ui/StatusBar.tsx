import { useState } from "react";
import { t } from "../content/i18n";
import { useGame } from "./store";

/** Quiet status line; click to see which project is working and which one waits for you. */
export function StatusBar() {
  const status = useGame((s) => s.status);
  const projects = useGame((s) => s.projects);
  const [open, setOpen] = useState(false);
  if (status === "idle") return null;
  return (
    <div className={`status status-${status}`} role="status">
      <button className="status-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="dot" />
        {t(status === "waiting" ? "status.waiting" : "status.working")}
        {projects.length > 1 && <span className="hint"> · {t("status.projects", { count: projects.length })}</span>}
        <span className="chevron">{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <ul className="status-list">
          {projects.map((p) => (
            <li key={p.project} className={`status-${p.status}`}>
              <span className="dot" />
              <span className="project">{p.project}</span>
              <span className="hint">{t(p.status === "waiting" ? "status.list.waiting" : "status.list.working")}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
