/**
 * The star bar at the bottom: one star for every `perStar` balls found.
 * DOM-free so it can be unit tested.
 *
 * Returns how much of the bar to fill (0 to 1) and how many stars are earned.
 * When `celebrate` is set and a set was just finished, the bar shows full
 * so the child sees it complete before it empties for the next star.
 */
export function progressFor(score, perStar, { celebrate = false } = {}) {
  const inSet = score % perStar;
  const full = celebrate && score > 0 && inSet === 0;
  return {
    fill: full ? 1 : inSet / perStar,
    stars: Math.floor(score / perStar),
    full,
  };
}
