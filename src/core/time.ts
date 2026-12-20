/**
 * Returns the simulated time span between two timestamps.
 * Negative spans (clock set back) become 0, implausibly large spans are capped.
 */
export function clampElapsed(fromMs: number, toMs: number, capMs: number): number {
  const elapsed = toMs - fromMs;
  if (!Number.isFinite(elapsed) || elapsed <= 0) return 0;
  return Math.min(elapsed, capMs);
}
