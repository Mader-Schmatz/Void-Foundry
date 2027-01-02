import { useGame } from "./store";

/**
 * The gate jump (M13): one slow wash of light from the middle of the screen, about 2.6 s, then gone. No flicker,
 * no sound; it never blocks a click. Plays only after the player jumped and only with animations on.
 */
export function JumpFx() {
  const at = useGame((s) => s.jumpFxAt);
  if (at === null) return null;
  return <div key={at} className="jump-fx" aria-hidden="true" onAnimationEnd={() => useGame.setState({ jumpFxAt: null })} />;
}
