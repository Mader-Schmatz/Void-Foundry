import { t } from "../content/i18n";
import { useGame } from "./store";

/** Quiet status line: no animation, nothing shown while Claude is idle. */
export function StatusBar() {
  const status = useGame((s) => s.status);
  if (status === "idle") return null;
  return (
    <div className={`status status-${status}`} role="status">
      <span className="dot" />
      {t(status === "waiting" ? "status.waiting" : "status.working")}
    </div>
  );
}
