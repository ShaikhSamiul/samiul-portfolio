// Folds a sheet of paper into a plane. This is only geometry, so it can be tested without a browser.
// The sheet lies around the origin, its middle line is x = 0 and the nose is at the top. The left half mirrors the right one.

const EDGE = 1e-6;
/** How thick the paper is, so that layers never lie in the same place. */
export const THICKNESS = 0.0018;

/**
 * The creases of the right half in the order they are folded. `at` is a point on the crease, `out` points to the side that moves,
 * and `level` says between which layers of paper the crease lies.
 */
const creasesOf = (height, keel) => ({
  corner: { at: [0, height / 2], out: [Math.SQRT1_2, Math.SQRT1_2], level: 0.5 },
  side: { at: [0, height / 2], out: [Math.cos(Math.PI / 8), Math.sin(Math.PI / 8)], level: 1.5 },
  wing: { at: [keel, 0], out: [1, 0], level: 1.5 },
  half: { at: [0, 0], out: [1, 0], level: 3 },
});

const beyond = ([x, y], { at, out }) => (x - at[0]) * out[0] + (y - at[1]) * out[1];
const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const area = (points) => Math.abs(points.reduce((sum, { flat: [x, y] }, i) => {
  const [nextX, nextY] = points[(i + 1) % points.length].flat;
  return sum + x * nextY - nextX * y;
}, 0)) / 2;

/** Cuts a piece along a crease. Points know where they are on the flat sheet and where folding has taken them. */
function cut({ points, folds }, crease, name) {
  const stays = [], moves = [];
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length], from = beyond(a.now, crease), to = beyond(b.now, crease);
    if (from <= EDGE) stays.push(a);
    if (from >= -EDGE) moves.push(a);
    if (from * to < 0 && Math.abs(from) > EDGE && Math.abs(to) > EDGE) {
      const t = from / (from - to), point = { flat: between(a.flat, b.flat, t), now: between(a.now, b.now, t) };
      stays.push(point);
      moves.push(point);
    }
  });
  const over = moves.map(({ flat, now }) => {
    const distance = beyond(now, crease);
    return { flat, now: name === 'wing' ? now : [now[0] - 2 * distance * crease.out[0], now[1] - 2 * distance * crease.out[1]] };
  });
  return [{ points: stays, folds }, { points: over, folds: [...folds, name] }].filter((piece) => piece.points.length > 2 && area(piece.points) > EDGE);
}

/** Turns a point, or a direction if `free`, around a crease. */
function turn(point, { at, out, level }, angle, free) {
  const height = free ? 0 : level * THICKNESS;
  const distance = free ? point[0] * out[0] + point[1] * out[1] : beyond(point, { at, out }), up = point[2] - height;
  const next = distance * Math.cos(angle) - up * Math.sin(angle), step = next - distance;
  return [point[0] + step * out[0], point[1] + step * out[1], height + distance * Math.sin(angle) + up * Math.cos(angle)];
}

/**
 * Returns the triangles of the sheet, the creases that each fold makes and `fold(angles)`, which puts everything in place. Angles are in radians and given
 * as [right, left] for `corner`, `side` and `wing`, and as one number for `half`.
 */
export function createSheet(width, height, keel) {
  const creases = creasesOf(height, keel), w = width / 2, h = height / 2;
  let pieces = [{ folds: [], points: [[0, -h], [w, -h], [w, h], [0, h]].map((flat) => ({ flat, now: flat })) }];
  // Where a fold cuts a piece, the sheet gets a crease on both halves. Given as [x, y, x, y] on the flat sheet.
  const lines = { corner: [], side: [], wing: [], half: [[0, -h, 0, h]] };
  for (const name of ['corner', 'side', 'wing']) {
    pieces = pieces.flatMap((piece) => {
      const parts = cut(piece, creases[name], name);
      if (parts.length > 1) {
        const [[x, y], [u, v]] = parts[0].points.filter(({ now }) => Math.abs(beyond(now, creases[name])) <= EDGE).map(({ flat }) => flat);
        lines[name].push([x, y, u, v], [-x, y, -u, v]);
      }
      return parts;
    });
  }

  const corners = [], index = [];
  for (const [side, sign] of [1, -1].entries()) {
    for (const piece of pieces) {
      const first = corners.length;
      piece.points.forEach(({ flat }) => corners.push({ flat, folds: piece.folds, side, sign }));
      for (let i = 1; i < piece.points.length - 1; i += 1) index.push(first, first + (sign > 0 ? i : i + 1), first + (sign > 0 ? i + 1 : i));
    }
  }
  const position = new Float32Array(corners.length * 3), normal = new Float32Array(corners.length * 3), uv = new Float32Array(corners.length * 2);
  corners.forEach(({ flat: [x, y], sign }, i) => uv.set([(x * sign) / width + 0.5, y / height + 0.5], i * 2));

  const fold = (angles) => {
    corners.forEach(({ flat, folds, side, sign }, i) => {
      let point = [...flat, 0], direction = [0, 0, 1];
      for (const name of folds) {
        const angle = angles[name][side] * (name === 'wing' ? -1 : 1);
        point = turn(point, creases[name], angle);
        direction = turn(direction, creases[name], angle, true);
      }
      point = turn(point, creases.half, angles.half);
      direction = turn(direction, creases.half, angles.half, true);
      position.set([point[0] * sign, point[1], point[2]], i * 3);
      normal.set([direction[0] * sign, direction[1], direction[2]], i * 3);
    });
  };
  fold({ corner: [0, 0], side: [0, 0], wing: [0, 0], half: 0 });
  /** Corners of the flaps. Their print ends up inside the plane. */
  const flaps = corners.flatMap(({ folds }, i) => (folds.includes('corner') || folds.includes('side') ? [i] : []));
  return { position, normal, uv, index, flaps, creases: lines, fold };
}
