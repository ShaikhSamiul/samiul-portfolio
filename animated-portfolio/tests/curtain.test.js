import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { closedAt, isWaiting, STAND, swing } from '../src/lib/curtain.js';

/** From below the window to far above it, in hundredths of a window. */
const places = Array.from({ length: 240 }, (_, i) => 1.1 - i / 100);

test('it closes once and opens once', () => {
  const closed = places.map((place) => closedAt(place)), first = closed.indexOf(1), last = closed.lastIndexOf(1);
  assert.ok(first > 0 && last > first, 'it stays closed for a moment');
  closed.forEach((value, i) => {
    assert.ok(value >= 0 && value <= 1);
    if (!i) return;
    if (i <= first) assert.ok(value >= closed[i - 1], `closing at ${places[i]}`);
    if (i > last) assert.ok(value <= closed[i - 1], `opening at ${places[i]}`);
  });
});

test('nobody sees how the stage changes', () => {
  const change = places.findIndex((place) => !isWaiting(place));
  for (const i of [change - 5, change, change + 5]) assert.equal(closedAt(places[i]), 1);
});

test('links lead to where it is open', () => {
  assert.equal(closedAt(-STAND), 0);
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  assert.equal(Number(css.match(/--stand: ([\d.]+)svh/)[1]) / 100, STAND);
});

test('it can start later, and is closed in time all the same', () => {
  assert.equal(closedAt(0.3, 0.2), 0);
  assert.ok(closedAt(0.1, 0.2) > 0);
  assert.equal(closedAt(-0.2, 0.05), 1);
});

test('the hem comes after the rail, swings on and comes to rest', () => {
  const most = 2;
  let hem = { at: 0, speed: 0 };
  for (let i = 0; i < 30; i += 1) hem = swing(hem, 8, 1 / 60, most);
  assert.ok(hem.at < -0.5, 'it hangs behind while the rail moves to the right');
  let farthest = 0;
  for (let i = 0; i < 400; i += 1) { hem = swing(hem, 0, 1 / 60, most); farthest = Math.max(farthest, hem.at); }
  assert.ok(farthest > 0.05, 'it swings past its place');
  assert.ok(Math.abs(hem.at) + Math.abs(hem.speed) < 0.01, 'and then it hangs still');
});

test('the hem stays near the rail, no matter how fast that is or how slow the computer', () => {
  for (const seconds of [1 / 240, 1 / 60, 1 / 20, 1 / 3, 1]) for (const pull of [30, -400]) {
    let hem = { at: 0, speed: 0 };
    for (let i = 0; i < 200; i += 1) { hem = swing(hem, pull, seconds, 2); assert.ok(Math.abs(hem.at) < 3.5, `${hem.at} with steps of ${seconds}`); }
  }
});

test('on a slow computer, the hem comes to rest just as soon', () => {
  const restsAfter = (seconds) => {
    let hem = { at: 1.8, speed: 0 }, time = 0, last = 0;
    for (; time < 6; time += seconds) { hem = swing(hem, 0, seconds, 2); if (Math.abs(hem.at) + Math.abs(hem.speed) > 0.1) last = time; }
    return last;
  };
  const usual = restsAfter(1 / 60);
  assert.ok(usual > 1, 'it swings for a while');
  for (const seconds of [1 / 20, 1 / 5, 1 / 2, 1]) assert.ok(restsAfter(seconds) < usual + seconds + 0.4, `after ${restsAfter(seconds)} s with ${seconds} s from picture to picture, and usually after ${usual} s`);
});
