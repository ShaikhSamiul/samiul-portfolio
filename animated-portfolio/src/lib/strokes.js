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
