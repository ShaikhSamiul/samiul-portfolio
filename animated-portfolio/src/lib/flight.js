// The way a paper plane flies: it can't turn on the spot, so every turn is a part of a circle.
// Headings are angles from "up", turning left. Distances have no unit. This is only geometry, so it can be tested without a browser.

const FULL = Math.PI * 2;
const around = (angle) => ((angle % FULL) + FULL) % FULL;

/** Which way something moves, as a heading. */
export const headingOf = (x, y) => Math.atan2(-x, y);
/** The direction of a heading as [right, up]. */
export const directionOf = (heading) => [-Math.sin(heading), Math.cos(heading)];
/** The heading nearest to `from` that means the same as `to`, so that turning there takes the short way round. */
export const nearest = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * The shortest way from one place and heading to another: part of a circle, a straight line and part of a second circle.
 * Each end is { x, y, heading }. Returns points that are about `step` apart, from the first to the last place.
 */
export function turningPath(from, to, radius, step = 0.25) {
  let best = null;
  for (const first of [1, -1]) for (const second of [1, -1]) {
    // 1 is a circle to the left, -1 one to the right.
    const centre = ({ x, y, heading }, side) => { const [u, v] = directionOf(heading); return [x - v * side * radius, y + u * side * radius]; };
    const a = centre(from, first), b = centre(to, second), apart = Math.hypot(b[0] - a[0], b[1] - a[1]), same = first === second;
    if (!same && apart < radius * 2) continue;
    const straight = same ? apart : Math.sqrt(apart ** 2 - 4 * radius ** 2);
    const line = (apart < 1e-9 ? from.heading : headingOf(b[0] - a[0], b[1] - a[1])) + (same ? 0 : first * Math.asin((2 * radius) / apart));
    const turnOut = around(first * (line - from.heading)), turnIn = around(second * (to.heading - line)), length = (turnOut + turnIn) * radius + straight;
    if (!best || length < best.length) best = { length, first, second, a, b, line, straight, turnOut, turnIn };
  }
  const { first, second, a, b, line, straight, turnOut, turnIn } = best, points = [];
  /** A point on a circle, where you are heading this way. */
  const on = ([x, y], side, heading) => { const [u, v] = directionOf(heading); return [x + v * side * radius, y - u * side * radius]; };
  const split = (length) => Math.max(1, Math.ceil(length / step));
  for (let i = 0, n = split(turnOut * radius); i <= n; i += 1) points.push(on(a, first, from.heading + (first * turnOut * i) / n));
  const [x, y] = points.at(-1), [u, v] = directionOf(line);
  for (let i = 1, n = split(straight); i <= n; i += 1) points.push([x + (u * straight * i) / n, y + (v * straight * i) / n]);
  for (let i = 1, n = split(turnIn * radius); i <= n; i += 1) points.push(on(b, second, line + (second * turnIn * i) / n));
  // Two points in the same place would stop a curve that runs through them.
  return points.filter(([px, py], i) => !i || Math.hypot(px - points[i - 1][0], py - points[i - 1][1]) > 1e-4);
}
