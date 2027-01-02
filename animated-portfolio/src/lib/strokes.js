// Pen strokes over lines of text, drawn by hand in SVG.

/** The lines an element covers, relative to `frame`. Pieces on the same line become one. */
export function linesOf(elements, frame) {
  const base = frame.getBoundingClientRect(), lines = [];
  // Large lettering has its own lines. Everything else is plain text.
  const pieces = [elements].flat().flatMap((element) => { const rows = [...element.querySelectorAll('.name-line')]; return rows.length ? rows : [element]; });
  for (const element of pieces) {
    for (const rect of element.getClientRects()) {
      if (rect.width < 2) continue;
      const line = { left: rect.left - base.left, right: rect.right - base.left, top: rect.top - base.top, height: rect.height };
      const last = lines.at(-1);
      if (last && Math.abs(last.top - line.top) < rect.height * 0.5) {
        last.right = Math.max(last.right, line.right);
        last.left = Math.min(last.left, line.left);
      } else lines.push(line);
    }
  }
  return lines;
}

/** Small, repeatable wobbles, so that no two strokes look the same. */
const wobble = (seed) => {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value) - 0.5;
};

/** The smallest outline around some points, always in the same direction. */
function around(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => {
    const line = [];
    for (const point of list) {
      while (line.length > 1) {
        const [ax, ay] = line.at(-2), [bx, by] = line.at(-1);
        if ((bx - ax) * (point[1] - ay) - (by - ay) * (point[0] - ax) > 0) break;
        line.pop();
      }
      line.push(point);
    }
    return line.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/**
 * A line of points drawn with the broad tip of the pen: a slanted rectangle, `long` by `thick`, is dragged along it.
 * So the line is wide in one direction and narrow in the other, like real handwriting with a marker.
 */
export function penPath(points, { long, thick, angle = -0.85 }) {
  const [u, v] = [Math.cos(angle), Math.sin(angle)], corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [(a * long * u - b * thick * v) / 2, (a * long * v + b * thick * u) / 2]);
  const tipAt = ([x, y]) => corners.map(([cx, cy]) => [x + cx, y + cy]);
  return points.slice(1).map((point, i) => `M${around([...tipAt(points[i]), ...tipAt(point)]).map((corner) => corner.map((n) => n.toFixed(1)).join(' ')).join('L')}Z`).join('');
}

/** Points along a chain of curves. Each curve is [control, control, end]. */
function along(start, curves, steps = 18) {
  const points = [start];
  for (const [b, c, d] of curves) {
    const a = points.at(-1);
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps, s = 1 - t;
      points.push([0, 1].map((k) => s ** 3 * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t ** 3 * d[k]));
    }
  }
  return points;
}

/** A question mark as two lines of the pen, in a box from 0 to 1. */
export const QUESTION_MARK = [
  along([0.13, 0.3], [[[0.1, 0.1], [0.4, 0.02], [0.63, 0.08]], [[0.96, 0.17], [0.94, 0.38], [0.7, 0.47]], [[0.53, 0.54], [0.47, 0.6], [0.48, 0.75]]]),
  along([0.45, 0.945], [[[0.47, 0.94], [0.5, 0.935], [0.53, 0.93]]], 3),
];

/** One pass of the pen as a filled outline: slanted ends and slightly uneven edges. */
export function strokePath({ left, right, top, height }, seed) {
  const over = height * 0.14, x0 = left - over, x1 = right + over, lean = height * 0.1;
  const y0 = top + height * 0.06, y1 = top + height * 0.95, wave = height * 0.075;
  const steps = Math.max(2, Math.round((x1 - x0) / 110)), upper = [], lower = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = x0 + ((x1 - x0) * i) / steps;
    upper.push([x + lean * (1 - 2 * (i === 0 ? 0.5 : 0)), y0 + wobble(seed + i) * wave]);
    lower.push([x - lean, y1 + wobble(seed + i + 40) * wave]);
  }
  const curve = (points) => points.slice(1).map(([x, y], i) => {
    const [px, py] = points[i], middle = (px + x) / 2;
    return `C${middle.toFixed(1)} ${py.toFixed(1)} ${middle.toFixed(1)} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join('');
  const back = [...lower].reverse();
  return `M${upper[0].map((n) => n.toFixed(1)).join(' ')}${curve(upper)}L${back[0].map((n) => n.toFixed(1)).join(' ')}${curve(back)}Z`;
}
