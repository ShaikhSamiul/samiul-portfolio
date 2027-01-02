import assert from 'node:assert/strict';
import test from 'node:test';
import { directionOf, headingOf, nearest, turningPath } from '../src/lib/flight.js';

const RAD = Math.PI / 180;
const turns = [0, 45, 90, 135, 180, 225, 270, 315].map((angle) => angle * RAD);
const close = (a, b, within = 1e-6) => Math.hypot(a[0] - b[0], a[1] - b[1]) < within;

test('a heading and its direction belong together', () => {
  for (const heading of turns) {
    const [x, y] = directionOf(heading);
    assert.ok(Math.abs(Math.sin(headingOf(x, y) - heading)) < 1e-9);
  }
  assert.ok(close(directionOf(90 * RAD), [-1, 0]), 'turning left from "up" leads to the left');
});

test('turning takes the short way round', () => {
  assert.ok(Math.abs(nearest(350 * RAD, 10 * RAD) - 370 * RAD) < 1e-9);
  assert.ok(Math.abs(nearest(10 * RAD, 350 * RAD) + 10 * RAD) < 1e-9);
});

test('from every heading to every other one, the way starts and ends where it should', () => {
  for (const out of turns) for (const arrive of turns) for (const [x, y] of [[4, 1], [-3, -2], [0.3, 0.2], [0, -5]]) {
    const path = turningPath({ x: 0, y: 0, heading: out }, { x, y, heading: arrive }, 1);
    assert.ok(close(path[0], [0, 0]) && close(path.at(-1), [x, y]), `${out} to ${arrive} at ${x}, ${y}`);
    const along = (a, b) => headingOf(b[0] - a[0], b[1] - a[1]);
    assert.ok(Math.abs(Math.sin((along(path[0], path[1]) - out) / 2)) < 0.14, 'it leaves in the direction it was thrown');
    assert.ok(Math.abs(Math.sin((along(path.at(-2), path.at(-1)) - arrive) / 2)) < 0.14, 'it arrives in the right direction');
  }
});

test('nothing turns more sharply than the circle allows', () => {
  const radius = 1.2, path = turningPath({ x: 0, y: 0, heading: 2 }, { x: -4, y: 3, heading: -2.6 }, radius);
  for (let i = 2; i < path.length; i += 1) {
    const [a, b, c] = path.slice(i - 2, i + 1), before = headingOf(b[0] - a[0], b[1] - a[1]), after = headingOf(c[0] - b[0], c[1] - b[1]);
    const turn = Math.abs(nearest(before, after) - before), length = (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2;
    assert.ok(turn <= length / radius + 0.02, `a turn of ${turn} on ${length}`);
  }
});
