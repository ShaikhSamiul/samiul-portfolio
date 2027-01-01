import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parts } from '../src/data.js';
import { checkBuild, wattsNeeded } from '../src/lib/fit.js';

const build = (wrong = {}) => Object.fromEntries(parts.map((part) => [part.id, part.options[wrong[part.id] ?? 0]]));

test('the parts chosen at the start all fit', () => {
  assert.deepEqual(checkBuild(build()), {});
});

test('every part that offers a second choice offers one that does not fit', () => {
  const swaps = parts.filter((part) => part.options.length > 1);
  assert.ok(swaps.length >= 4);
  for (const part of swaps) {
    const problems = checkBuild(build({ [part.id]: 1 }));
    assert.ok(problems[part.id], `${part.id} should be refused`);
  }
});

test('the reason names both sides of the problem', () => {
  assert.match(checkBuild(build({ processor: 1 })).processor, /LGA1851.*AM5/);
  assert.match(checkBuild(build({ graphics: 1 })).graphics, /358 mm.*340 mm/);
});

test('a processor in the wrong socket does not also blame the cooler', () => {
  assert.deepEqual(Object.keys(checkBuild(build({ processor: 1 }))), ['processor']);
});

test('power has a quarter to spare, in steps of 50 watts', () => {
  assert.equal(wattsNeeded(build()), 650);
  assert.equal(wattsNeeded({}), 150);
  assert.match(checkBuild(build({ power: 1 })).power, /650.*450/);
});

test('an unfinished build is not a problem', () => {
  assert.deepEqual(checkBuild({}), {});
  assert.deepEqual(checkBuild({ processor: parts.find((part) => part.id === 'processor').options[1] }), {});
});
