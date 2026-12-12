import { useState } from "react";
import { canLaunchProbe, formatNumber, isTechUnlocked, meetsRequirement, probeSeconds, techReachable, type GameState, type Requirement, type TechNode } from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";

type NodeState = "unlocked" | "flying" | "open" | "next";

const COL = 128;
const ROW = 64;
const W = 112;
const H = 44;

function requirementText(req: Requirement): string {
  switch (req.kind) {
    case "structure":
      return t("requires.structure", { name: t(rules.structures.find((s) => s.id === req.structure)?.nameKey ?? req.structure), level: req.level });
    case "produced":
      return t("requires.produced", { amount: formatNumber(req.amount), resource: t(`resource.${req.resource}`) });
    case "generator":
      return t("requires.generator", { count: req.count, name: t(rules.generators.find((g) => g.id === req.generator)?.nameKey ?? req.generator) });
  }
}

/** Unlocked and directly reachable nodes are shown; one layer beyond as "?"; the rest stays hidden. */
function nodeStates(state: GameState): Map<string, NodeState> {
  const out = new Map<string, NodeState>();
  for (const n of rules.tech) {
    if (isTechUnlocked(state, n.id)) out.set(n.id, "unlocked");
    else if (state.tech.probe?.node === n.id) out.set(n.id, "flying");
    else if (techReachable(state, n)) out.set(n.id, "open");
  }
  const known = new Set(out.keys());
  for (const n of rules.tech) {
    if (!known.has(n.id) && n.prerequisites.every((p) => known.has(p))) out.set(n.id, "next");
  }
  return out;
}

export function SkillTree({ state }: { state: GameState }) {
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState<TechNode | null>(null);
  const launch = useGame((s) => s.launch);
  const states = nodeStates(state);
  const visible = rules.tech.filter((n) => states.has(n.id));
  const probe = state.tech.probe;
  const remaining = probe ? Math.max(0, Math.ceil((probe.returnAt - state.lastTickAt) / 1000)) : 0;
  const anyOpen = rules.tech.some((n) => canLaunchProbe(state, n));

  const tiers = Math.max(...visible.map((n) => n.tier));
  const width = (tiers - 1) * COL + W;
  const minRow = Math.min(...visible.map((n) => n.row));
  const height = (Math.max(...visible.map((n) => n.row)) - minRow) * ROW + H;
  const pos = (n: TechNode) => ({ x: (n.tier - 1) * COL, y: (n.row - minRow) * ROW });

  return (
    <div className="skilltree">
      {open && (
        <div className="skilltree-panel">
          <div className="skilltree-head">
            <strong>{t("tech.title")}</strong>
            <span className="hint">{probe ? t("tech.inFlight", { seconds: remaining }) : t("tech.hint")}</span>
          </div>
          <div className="skilltree-scroll">
            <div className="skilltree-grid" style={{ width, height }}>
              <svg width={width} height={height} className="skilltree-lines">
                {visible.flatMap((n) =>
                  n.prerequisites.map((p) => {
                    const from = rules.tech.find((x) => x.id === p);
                    if (!from || !states.has(p)) return null;
                    const a = pos(from);
                    const b = pos(n);
                    const done = states.get(n.id) === "unlocked";
                    return (
                      <path
                        key={`${p}-${n.id}`}
                        d={`M${a.x + W} ${a.y + H / 2} C${a.x + W + 12} ${a.y + H / 2}, ${b.x - 12} ${b.y + H / 2}, ${b.x} ${b.y + H / 2}`}
                        className={done ? "done" : ""}
                      />
                    );
                  }),
                )}
              </svg>
              {visible.map((n) => {
                const st = states.get(n.id)!;
                const { x, y } = pos(n);
                const can = st === "open" && canLaunchProbe(state, n);
                return (
                  <button
                    key={n.id}
                    className={`tech-node tech-${st} ${can ? "affordable" : ""}`}
                    style={{ left: x, top: y, width: W, height: H }}
                    aria-disabled={!can}
                    onClick={() => can && launch(n)}
                    onMouseEnter={() => setHover(n)}
                    onMouseLeave={() => setHover((h) => (h === n ? null : h))}
                    onFocus={() => setHover(n)}
                    onBlur={() => setHover(null)}
                  >
                    {st === "next" ? "?" : t(n.nameKey)}
                    {st === "open" && (
                      <small>
                        {formatNumber(n.cost.amount)} {t(`resource.${n.cost.resource}`)}
                      </small>
                    )}
                    {st === "flying" && <small>{t("tech.arrives")}</small>}
                  </button>
                );
              })}
            </div>
          </div>
          {hover && <Tooltip node={hover} st={states.get(hover.id)!} state={state} />}
        </div>
      )}
      <button className={`skilltree-button ${anyOpen ? "has-unread" : ""}`} onClick={() => setOpen(!open)} aria-pressed={open}>
        {t("tech.open")}
        {probe && <span className="probe-chip">{remaining} s</span>}
      </button>
    </div>
  );
}

function Tooltip({ node, st, state }: { node: TechNode; st: NodeState; state: GameState }) {
  if (st === "next") {
    return (
      <div className="tech-tooltip">
        <strong>{t("tech.unknown")}</strong>
      </div>
    );
  }
  const reqMissing = node.requires && !meetsRequirement(state, node.requires);
  return (
    <div className="tech-tooltip">
      <strong>{t(node.nameKey)}</strong>
      <p>{t(node.descKey)}</p>
      {st === "unlocked" ? (
        <p className="hint">{t("tech.unlocked")}</p>
      ) : (
        <>
          <p className="hint">{t("tech.cost", { amount: formatNumber(node.cost.amount), resource: t(`resource.${node.cost.resource}`) })}</p>
          <p className="hint">{t("tech.probe", { seconds: probeSeconds(rules, node) })}</p>
          {node.requires && <p className={reqMissing ? "warn" : "hint"}>{t("tech.requires", { text: requirementText(node.requires) })}</p>}
          {state.tech.probe && st === "open" && <p className="warn">{t("tech.busy")}</p>}
        </>
      )}
    </div>
  );
}
