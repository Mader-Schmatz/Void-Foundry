import type { CharacterDef } from "../core";

const FACTION_BG: Record<CharacterDef["faction"], [string, string]> = {
  aurex: ["#1f2f5a", "#33477d"],
  helion: ["#3a1c1f", "#5a2a2c"],
  free: ["#1d2a2a", "#2e4140"],
};

/** A calm, stylised bust of a person, drawn from the parameters in content (M12). */
export function Portrait({ def, size = 64 }: { def: CharacterDef; size?: number }) {
  const p = def.portrait;
  const [bg1, bg2] = FACTION_BG[def.faction];
  const id = `pg-${def.id}`;
  const shade = "rgba(0,0,0,0.18)";
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="portrait" role="img" aria-label={def.id}>
      <defs>
        <radialGradient id={id} cx="50%" cy="35%" r="75%">
          <stop offset="0%" stopColor={bg2} />
          <stop offset="100%" stopColor={bg1} />
        </radialGradient>
        <clipPath id={`${id}-c`}>
          <circle cx="50" cy="50" r="48" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="48" fill={`url(#${id})`} />
      <g clipPath={`url(#${id}-c)`}>
        {/* Long hair falls behind the shoulders. */}
        {p.hairStyle === "long" && <path d="M27 42 Q26 78 34 92 L66 92 Q74 78 73 42 Z" fill={p.hair} />}
        {/* Shoulders and suit with a collar in the accent colour. */}
        <path d="M14 100 Q16 76 36 71 L64 71 Q84 76 86 100 Z" fill={p.suit} />
        <path d="M40 71 L50 84 L60 71 Z" fill={p.accent} opacity="0.9" />
        <path d="M36 71 L44 90 M64 71 L56 90" stroke={shade} strokeWidth="2" fill="none" />
        {/* Neck and head. */}
        <rect x="43" y="58" width="14" height="16" rx="5" fill={p.skin} />
        <rect x="43" y="64" width="14" height="5" fill={shade} />
        <ellipse cx="50" cy="44" rx="17" ry="20" fill={p.skin} />
        <ellipse cx="33.5" cy="46" rx="3" ry="4.5" fill={p.skin} />
        <ellipse cx="66.5" cy="46" rx="3" ry="4.5" fill={p.skin} />
        <Hair style={p.hairStyle} color={p.hair} />
        {p.extra === "beard" && <path d="M34 48 Q35 66 50 68 Q65 66 66 48 Q60 58 50 58 Q40 58 34 48 Z" fill={p.hair} />}
        {/* Face: calm eyes, brows, a small mouth. */}
        <ellipse cx="43" cy="45" rx="1.8" ry="2.1" fill="#1b1f27" />
        <ellipse cx="57" cy="45" rx="1.8" ry="2.1" fill="#1b1f27" />
        <path d="M39.5 40.5 Q43 39 46 40.5 M54 40.5 Q57 39 60.5 40.5" stroke={p.hair === "#d7d7d7" ? "#9a9a9a" : p.hair} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <path d="M50 46 L48.5 52 L51 52.5" stroke={shade} strokeWidth="1.3" fill="none" strokeLinecap="round" />
        {p.extra !== "beard" && <path d="M45.5 56.5 Q50 59 54.5 56.5" stroke="#7a3f36" strokeWidth="1.6" fill="none" strokeLinecap="round" />}
        {p.extra === "glasses" && (
          <g stroke="#cfd6e2" strokeWidth="1.3" fill="rgba(200,220,255,0.12)">
            <rect x="37.5" y="41" width="10.5" height="8" rx="2.5" />
            <rect x="52" y="41" width="10.5" height="8" rx="2.5" />
            <path d="M48 44.5 L52 44.5" fill="none" />
          </g>
        )}
        {p.extra === "visor" && <path d="M33 41 Q50 36 67 41 L66 46 Q50 42 34 46 Z" fill={p.accent} opacity="0.75" />}
        {p.extra === "earring" && <circle cx="33.5" cy="52" r="1.6" fill={p.accent} />}
        {p.extra === "scar" && <path d="M58 49 L62 55" stroke="#8a4a42" strokeWidth="1.2" />}
      </g>
      <circle cx="50" cy="50" r="48" fill="none" stroke={p.accent} strokeOpacity="0.55" strokeWidth="2" />
    </svg>
  );
}

function Hair({ style, color }: { style: CharacterDef["portrait"]["hairStyle"]; color: string }) {
  switch (style) {
    case "short":
      return <path d="M32 42 Q31 22 50 22 Q69 22 68 42 Q66 31 58 29 Q50 33 40 29 Q34 32 32 42 Z" fill={color} />;
    case "long":
      return <path d="M31 46 Q29 21 50 21 Q71 21 69 46 Q67 32 60 28 Q50 34 38 29 Q33 34 31 46 Z" fill={color} />;
    case "bun":
      return (
        <g fill={color}>
          <circle cx="50" cy="19" r="7" />
          <path d="M32 42 Q31 23 50 23 Q69 23 68 42 Q65 30 50 29 Q35 30 32 42 Z" />
        </g>
      );
    case "curly":
      return (
        <g fill={color}>
          {[
            [36, 30],
            [43, 25],
            [50, 23],
            [57, 25],
            [64, 30],
            [33, 37],
            [67, 37],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r="7" />
          ))}
        </g>
      );
    case "mohawk":
      return <path d="M46 24 Q50 14 54 24 L54 36 L46 36 Z" fill={color} />;
    case "bald":
      return <path d="M34 36 Q38 26 50 25 Q62 26 66 36 Q58 31 50 31 Q42 31 34 36 Z" fill="rgba(255,255,255,0.08)" />;
  }
}
