import assert from 'node:assert/strict';
import test from 'node:test';
import { createSheet, THICKNESS } from '../src/lib/fold.js';

const WIDTH = 2.1, HEIGHT = 2.97, KEEL = 0.27, HALF_TURN = Math.PI;
const make = () => createSheet(WIDTH, HEIGHT, KEEL);
const at = (list, i) => [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]];
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const triangles = ({ position, index }) => {
  const list = [];
  for (let i = 0; i < index.length; i += 3) list.push([0, 1, 2].map((k) => at(position, index[i + k])));
  return list;
};
const areaOf = ([a, b, c]) => {
  const u = b.map((n, i) => n - a[i]), v = c.map((n, i) => n - a[i]);
  return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
};
const PLANE = { corner: [HALF_TURN, HALF_TURN], side: [HALF_TURN, HALF_TURN], wing: [1.34, 1.34], half: 1.47 };

test('the flat sheet covers the whole page once', () => {
  const total = triangles(make()).reduce((sum, triangle) => sum + areaOf(triangle), 0);
  assert.ok(Math.abs(total - WIDTH * HEIGHT) < 1e-4);
});

test('paper never stretches while it is folded', () => {
  const sheet = make(), flat = triangles(sheet).map((t) => [apart(t[0], t[1]), apart(t[1], t[2]), apart(t[2], t[0])]);
  for (const angles of [
    { corner: [0.7, 0], side: [0, 0], wing: [0, 0], half: 0 },
    { corner: [HALF_TURN, HALF_TURN], side: [1.2, 0.4], wing: [0, 0], half: 0 },
    { corner: [HALF_TURN, HALF_TURN], side: [HALF_TURN, HALF_TURN], wing: [0.5, 0.5], half: 0.9 },
    PLANE,
  ]) {
    sheet.fold(angles);
    triangles(sheet).forEach((t, i) => [apart(t[0], t[1]), apart(t[1], t[2]), apart(t[2], t[0])].forEach((length, k) => assert.ok(Math.abs(length - flat[i][k]) < 1e-4)));
  }
});

test('the sheet does not tear along its creases', () => {
  const sheet = make(), { uv, position } = sheet, same = [];
  for (let i = 0; i < uv.length / 2; i += 1) for (let k = i + 1; k < uv.length / 2; k += 1) if (Math.hypot(uv[i * 2] - uv[k * 2], uv[i * 2 + 1] - uv[k * 2 + 1]) < 1e-5) same.push([i, k]);
  assert.ok(same.length > 20);
  sheet.fold(PLANE);
  for (const [i, k] of same) assert.ok(apart(at(position, i), at(position, k)) < THICKNESS * 8, `points ${i} and ${k} are ${apart(at(position, i), at(position, k))} apart`);
});

test('creases stay inside the sheet and come in pairs', () => {
  const { creases } = make();
  for (const lines of Object.values(creases)) {
    assert.ok(lines.length > 0);
    for (const [x, y, u, v] of lines) {
      assert.ok([x, u].every((n) => Math.abs(n) <= WIDTH / 2 + 1e-6) && [y, v].every((n) => Math.abs(n) <= HEIGHT / 2 + 1e-6));
      assert.ok(lines.some((other) => Math.abs(other[0] + x) < 1e-9 && Math.abs(other[1] - y) < 1e-9 && Math.abs(other[2] + u) < 1e-9 && Math.abs(other[3] - v) < 1e-9));
    }
  }
});

test('pieces of the sheet only meet on creases', () => {
  const sheet = make(), lines = Object.values(sheet.creases).flat();
  const flat = (i) => [(sheet.uv[i * 2] - 0.5) * WIDTH, (sheet.uv[i * 2 + 1] - 0.5) * HEIGHT];
  const onBorder = ([x, y]) => Math.abs(Math.abs(x) - WIDTH / 2) < 1e-5 || Math.abs(Math.abs(y) - HEIGHT / 2) < 1e-5;
  const near = ([x, y], [a, b, c, d]) => {
    const t = Math.min(1, Math.max(0, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2)));
    return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)) < 1e-5;
  };
  let checked = 0;
  // A point inside the sheet where pieces meet has to be on a crease.
  for (let i = 0; i < sheet.uv.length / 2; i += 1) {
    if (onBorder(flat(i))) continue;
    assert.ok(lines.some((line) => near(flat(i), line)), `no crease at ${flat(i)}`);
    checked += 1;
  }
  assert.ok(checked > 10);
});

test('both corners meet at the middle line', () => {
  const sheet = make();
  sheet.fold({ corner: [HALF_TURN, HALF_TURN], side: [0, 0], wing: [0, 0], half: 0 });
  const reach = Math.max(...Array.from({ length: sheet.uv.length / 2 }, (_, i) => (sheet.uv[i * 2 + 1] > 1 - 1e-6 ? Math.abs(sheet.position[i * 3]) : 0)));
  assert.ok(reach < 1e-4, `the top edge should end on the middle line, but reaches ${reach}`);
});

test('the finished plane is long, narrow and the same on both sides', () => {
  const sheet = make();
  sheet.fold(PLANE);
  const xs = [], ys = [], zs = [];
  for (let i = 0; i < sheet.position.length / 3; i += 1) { const [x, y, z] = at(sheet.position, i); xs.push(x); ys.push(y); zs.push(z); }
  assert.ok(Math.abs(Math.max(...xs) + Math.min(...xs)) < 1e-6);
  assert.ok(Math.max(...ys) - Math.min(...ys) > HEIGHT - 0.01);
  const span = Math.max(...xs) - Math.min(...xs);
  assert.ok(span > 1.4 && span < 1.8, `span ${span}`);
  assert.ok(Math.min(...zs) > -0.03 && Math.max(...zs) < 0.55, `height ${Math.min(...zs)} to ${Math.max(...zs)}`);
});
