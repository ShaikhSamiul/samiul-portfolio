import assert from 'node:assert/strict';
import { test } from 'node:test';
import { breakLines, fillLine, roundWidth, sizeFor, widthAt } from '../src/lib/letters.js';

const sizes = [[0.4, 0.5, 0.62], [0.42, 0.52, 0.66], [0.2, 0.24, 0.3], [0.44, 0.55, 0.7]];
const reach = (settings, heights) => settings.reduce((sum, setting, i) => sum + widthAt(sizes[i], setting) * heights[i], 0);

test('a line always fills its width while letters grow one after the other', () => {
  const flat = sizeFor(sizes, 900, 125), tall = sizeFor(sizes, 900, 82);
  for (const rise of [[0, 0, 0, 0], [1, 0.5, 0, 0], [1, 1, 0.4, 0.1], [1, 1, 1, 1]]) {
    const heights = rise.map((part) => flat + (tall - flat) * part);
    assert.ok(Math.abs(reach(fillLine(sizes, 900, heights), heights) - 900) < 1);
  }
});

test('one wide letter makes the others narrower, not the line longer', () => {
  const tall = sizeFor(sizes, 900, 84), heights = sizes.map(() => tall);
  const rest = fillLine(sizes, 900, heights), wide = fillLine(sizes, 900, heights, [0, 30, 0, 0]);
  assert.ok(wide[1] > rest[1]);
  assert.ok(wide[0] < rest[0]);
  assert.ok(Math.abs(reach(wide, heights) - 900) < 1);
});

test('settings stay inside what the font offers', () => {
  const settings = fillLine(sizes, 5000, sizes.map(() => 100), [50, 50, 50, 50]);
  assert.ok(settings.every((setting) => setting >= 75 && setting <= 125));
});

test('rounded widths still give the exact width, with few widths and little stretch', () => {
  const used = new Set();
  for (const size of sizes) for (let setting = 75; setting <= 125; setting += 0.1) {
    const { stretch, scale } = roundWidth(size, setting);
    used.add(stretch);
    assert.ok(Math.abs(widthAt(size, stretch) * scale - widthAt(size, setting)) < 1e-9);
    assert.ok(Math.abs(scale - 1) < 0.03);
    assert.ok(stretch >= 75 && stretch <= 125);
  }
  assert.equal(used.size, 26);
  assert.deepEqual([75, 125].map((end) => roundWidth(sizes[0], end)), [75, 125].map((stretch) => ({ stretch, scale: 1 })));
});

test('lines are evened out, so the last one is never left with a single word', () => {
  // Four of these fit into a line, five do not. Filling each line in turn would leave one word over.
  const words = Array.from({ length: 17 }, () => [2.8, 3.2, 3.8]);
  const { lines } = breakLines(words, { size: 60, gap: 20, width: 900, setting: 84 });
  assert.deepEqual(lines.flat(), words.map((_, i) => i));
  assert.deepEqual(lines.map((line) => line.length).sort(), [3, 3, 3, 4, 4]);
});
