import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fromHex, HOURS, hourAt, lightAt, shadowOf, sunAt, turnPenShadow } from '../src/lib/day.js';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const colour = (name) => fromHex(css.match(new RegExp(`--color-${name}: (#[0-9a-f]{6})`))[1]);
/** Every few minutes from the top of the page to its end. */
const day = Array.from({ length: 141 }, (_, i) => lightAt(HOURS.top + ((HOURS.contact - HOURS.top) * i) / 140));

/** How well words can be read, as in the web's accessibility guidelines. 4.5 is enough for small ones and 3 for large ones. */
const bright = (rgb) => rgb.map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)).reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [light, dark] = [bright(a), bright(b)].sort((x, y) => y - x); return (light + 0.05) / (dark + 0.05); };

test('the day goes forward from section to section', () => {
  const hours = Object.values(HOURS);
  hours.slice(1).forEach((hour, i) => assert.ok(hour > hours[i], `${Object.keys(HOURS)[i + 1]} is later`));
});

test('the time follows the scroll position', () => {
  const stops = [{ y: 0, hour: 12 }, { y: 1000, hour: 14 }, { y: 1500, hour: 19 }];
  assert.deepEqual([-50, 0, 500, 1000, 1250, 1500, 9000].map((y) => hourAt(y, stops)), [12, 12, 13, 14, 16.5, 19, 19]);
  // Two sections can share a place when the end of the page is near.
  assert.equal(hourAt(1500, [...stops, { y: 1500, hour: 20 }]), 20);
});

test('the sun goes down but never sets, and every shadow turns one way and grows', () => {
  day.forEach((light, i) => {
    assert.ok(light.height > 10, 'the sun stays above the ground');
    const [x, y] = shadowOf(light);
    assert.ok(x > 0 && y > 0, 'shadows fall to the right and down');
    if (!i) return;
    const before = shadowOf(day[i - 1]);
    assert.ok(Math.hypot(x, y) >= Math.hypot(...before) - 1e-9, 'longer than before');
    assert.ok(Math.atan2(y, x) <= Math.atan2(before[1], before[0]) + 1e-9, 'turned towards the right');
  });
});

test('3D scenes and the page have the same sun', () => {
  for (const light of day) {
    const [right, up, near] = sunAt(light), [x, y] = shadowOf(light);
    assert.ok(Math.abs(Math.hypot(right, up, near) - 1) < 1e-9);
    // Light that comes from the upper left throws the shadow to the lower right.
    assert.ok(Math.abs(-right / up - x) < 1e-9 && Math.abs(near / up - y) < 1e-9);
  }
});

test("the pen's shadow turns and grows like the others", () => {
  const turned = (light) => { const [turn, length, back] = turnPenShadow(light).match(/-?[\d.]+/g).map(Number); return [turn + back, length]; };
  assert.deepEqual(turned({ height: 48, swing: 59 }), [0, 1], 'in the light of the photograph it stays as it is');
  const lengths = day.map((light) => turned(light)[1]);
  lengths.slice(1).forEach((length, i) => assert.ok(length >= lengths[i], 'longer than before'));
  assert.ok(lengths.at(-1) > 2, 'in the evening it is more than twice as long');
});

test('words can be read at any time of day', () => {
  for (const { ground, lit } of day) {
    for (const surface of [ground, lit]) assert.ok(contrast(colour('ink'), surface) > 7);
    assert.ok(contrast(colour('soft'), ground) > 4.5);
    assert.ok(contrast(colour('marker'), colour('ink')) > 7);
  }
  assert.ok(contrast(colour('ink'), colour('sunset')) > 4.5, 'in the evening sun');
  for (const dark of ['wine', 'night']) assert.ok(contrast([1, 1, 1], colour(dark)) > 7, dark);
  const unused = fromHex(css.match(/\.tool-wall li \{[^}]*color: (#[0-9a-f]{6})/)[1]);
  assert.ok(contrast(unused, lightAt(HOURS.about).ground) > 3, 'the large tools that a project does not use');
});

test('the page starts in the colours of noon', () => {
  assert.deepEqual(lightAt(HOURS.top).ground.map((value) => Math.round(value * 255)), colour('noon').map((value) => Math.round(value * 255)));
  const noon = css.match(/--color-noon: (#[0-9a-f]{6})/)[1], html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(css, new RegExp(`@property --ground \\{[^}]*initial-value: ${noon}`));
  assert.match(html, new RegExp(`name="theme-color" content="${noon}"`));
});
