import { useEffect, useState } from "react";
import { boostProbe, canLaunchProbe, formatDuration, formatNumber, probeBoostRoom, techCost, techCrystals, isTechUnlocked, meetsRequirement, probeSeconds, techReachable, type GameState, type Requirement, type TechNode } from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { useGame } from "./store";

type NodeState = "unlocked" | "flying" | "open" | "next";

const COL = 190;
const ROW = 96;
const W = 150;
const H = 60;

function requirementText(req: Requirement): string {
  switch (req.kind) {
    case "structure":
      return t("requires.structure", { name: t(rules.structures.find((s) => s.id === req.structure)?.nameKey ?? req.structure), level: req.level });
    case "produced":
      return t("requires.produced", { amount: formatNumber(req.amount), resource: t(`resource.${req.resource}`) });
    case "generator":
      return t("requires.generator", { count: req.count, name: t(rules.generators.find((g) => g.id === req.generator)?.nameKey ?? req.generator) });
    case "stations":
      return t("requires.stations", { count: req.count });
    case "deals":
      return t("requires.deals", { count: req.count, name: t(`char.${req.character}`) });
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
  const remainingMs = probe ? Math.max(0, probe.returnAt - state.lastTickAt) : 0;
  const boostCores = probe ? Math.min(probeBoostRoom(state, rules, state.lastTickAt), Math.floor(state.resources.computeCores.toNumber())) : 0;
  const boost = () => {
    const s = useGame.getState().state;
    if (s) useGame.setState({ state: boostProbe(s, rules, boostCores, Date.now()) });
  };
  const anyOpen = rules.tech.some((n) => canLaunchProbe(state, rules, n));

  const tiers = Math.max(...visible.map((n) => n.tier));
  const width = (tiers - 1) * COL + W;
  const minRow = Math.min(...visible.map((n) => n.row));
  const height = (Math.max(...visible.map((n) => n.row)) - minRow) * ROW + H;
  const pos = (n: TechNode) => ({ x: (n.tier - 1) * COL, y: (n.row - minRow) * ROW });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {open && (
        <div className="modal" role="dialog" onClick={() => setOpen(false)}>
          <div className="settings-window skilltree-window" onClick={(e) => e.stopPropagation()}>
            <header className="settings-title">
              <span>{t("tech.title")}</span>
              <button className="link" onClick={() => setOpen(false)} aria-label={t("menu.close")}>
                ×
              </button>
            </header>
            <p className={`skilltree-status ${probe ? "flying" : ""}`}>
              {probe ? t("tech.inFlight", { time: formatDuration(remainingMs) }) : t("tech.hint")}
              {probe && boostCores > 0 && (
                <button className="link" onClick={boost} title={t("tech.boostHelp")}>
                  {t("tech.boost", { cores: boostCores, time: formatDuration(Math.min(remainingMs, boostCores * rules.probeBoost.msPerCore)) })}
                </button>
              )}
            </p>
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
                          d={`M${a.x + W} ${a.y + H / 2} C${a.x + W + 20} ${a.y + H / 2}, ${b.x - 20} ${b.y + H / 2}, ${b.x} ${b.y + H / 2}`}
                          className={done ? "done" : ""}
                        />
                      );
                    }),
                  )}
                </svg>
                {visible.map((n) => {
                  const st = states.get(n.id)!;
                  const { x, y } = pos(n);
                  const can = st === "open" && canLaunchProbe(state, rules, n);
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
                          {formatNumber(techCost(state, rules, n))} {t(`resource.${n.cost.resource}`)}
                          {techCrystals(state, rules, n) > 0 && ` + ${formatNumber(techCrystals(state, rules, n))} ${t("resource.crystals")}`}
                        </small>
                      )}
                      {st === "flying" && <small>{t("tech.arrives")}</small>}
                    </button>
                  );
                })}
                {hover && (
                  <div className="tech-tooltip" style={tooltipPos(pos(hover), width)}>
                    <Tooltip node={hover} st={states.get(hover.id)!} state={state} />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      <button className={`skilltree-button ${anyOpen ? "has-unread" : ""}`} onClick={() => setOpen(!open)} aria-pressed={open}>
        {t("tech.open")}
        {probe && <span className="probe-chip">{formatDuration(remainingMs)}</span>}
      </button>
    </>
  );
}

/** Next to the node, flipped to the left near the right edge. */
function tooltipPos(p: { x: number; y: number }, width: number): React.CSSProperties {
  const right = p.x + W + 12 + 280 > width;
  return { top: p.y, left: right ? p.x - 292 : p.x + W + 12 };
}

function Tooltip({ node, st, state }: { node: TechNode; st: NodeState; state: GameState }) {
  if (st === "next") {
    return (
      <strong>{t("tech.unknown")}</strong>
    );
  }
  const reqMissing = node.requires && !meetsRequirement(state, node.requires);
  return (
    <>
      <strong>{t(node.nameKey)}</strong>
      <p>{t(node.descKey)}</p>
      {st === "unlocked" ? (
        <p className="hint">{t("tech.unlocked")}</p>
      ) : (
        <>
          <p className="hint">{t("tech.cost", { amount: formatNumber(techCost(state, rules, node)), resource: t(`resource.${node.cost.resource}`) })}</p>
          {techCrystals(state, rules, node) > 0 && <p className="hint">{t("tech.crystals", { amount: formatNumber(techCrystals(state, rules, node)) })}</p>}
          <p className="hint">{t("tech.probe", { time: formatDuration(probeSeconds(rules, node) * 1000) })}</p>
          {node.requires && <p className={reqMissing ? "warn" : "hint"}>{t("tech.requires", { text: requirementText(node.requires) })}</p>}
          {state.tech.probe && st === "open" && <p className="warn">{t("tech.busy")}</p>}
        </>
      )}
    </>
  );
}
