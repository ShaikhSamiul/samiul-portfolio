import assert from 'node:assert/strict';
import { test } from 'node:test';
import { penPath, QUESTION_MARK, strokePath } from '../src/lib/strokes.js';

/** All corners of an outline. */
const cornersOf = (path) => path.match(/-?[\d.]+ -?[\d.]+/g).map((pair) => pair.split(' ').map(Number));
const box = (points) => [0, 1].map((k) => [Math.min(...points.map((point) => point[k])), Math.max(...points.map((point) => point[k]))]);

test('the question mark has a curve and a dot, and fits into its box', () => {
  assert.equal(QUESTION_MARK.length, 2);
  for (const [x, y] of QUESTION_MARK.flat()) assert.ok(x > 0 && x < 1 && y > 0 && y < 1, `${x}, ${y}`);
  const [curve, dot] = QUESTION_MARK.map(box);
  assert.ok(dot[1][0] > curve[1][1], 'the dot is below the curve');
});

test('the pen leaves a line that is wide in one direction and narrow in the other', () => {
  const tip = { long: 20, thick: 8, angle: 0 };
  const [[left, right], [top, bottom]] = box(cornersOf(penPath([[0, 0], [100, 0]], tip)));
  assert.deepEqual([left, right, top, bottom], [-10, 110, -4, 4]);
  const upright = box(cornersOf(penPath([[0, 0], [0, 100]], tip)));
  assert.deepEqual(upright, [[-10, 10], [-4, 104]]);
});

test('every piece of a pen line is a closed outline', () => {
  for (const line of QUESTION_MARK) {
    const pieces = penPath(line, { long: 0.15, thick: 0.08 }).split('M').slice(1);
    assert.equal(pieces.length, line.length - 1);
    for (const piece of pieces) assert.match(piece, /Z$/);
  }
});

test('a stroke covers its line of text and little more', () => {
  const [[left, right], [top, bottom]] = box(cornersOf(strokePath({ left: 40, right: 400, top: 100, height: 30 }, 5)));
  assert.ok(left <= 40 && left > 25 && right >= 400 && right < 415);
  assert.ok(top > 96 && top < 108 && bottom > 122 && bottom < 134);
});
