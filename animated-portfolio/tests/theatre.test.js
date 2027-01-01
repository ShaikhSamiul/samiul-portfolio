import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTheatre } from '../src/lib/theatre.js';
import { hall } from '../src/stage/link.js';

const now = () => Promise.resolve();
const rolls = (...values) => { let i = 0; return () => values[i++ % values.length]; };

test('a free seat becomes yours and a taken one is refused', async () => {
  const theatre = createTheatre();
  await theatre.pick('C4');
  assert.equal(hall.get().mine, 'C4');
  assert.equal(hall.get().left, 300);
  assert.equal(hall.get().log[0].reply, 'OK');
  await theatre.pick('A3');
  assert.equal(hall.get().mine, 'C4');
  assert.equal(hall.get().log[0].reply, 'nil');
  assert.match(hall.get().message, /A3 is taken/);
});

test('picking your own seat gives it back', async () => {
  const theatre = createTheatre();
  await theatre.pick('C4');
  await theatre.pick('C4');
  assert.equal(hall.get().mine, null);
  assert.equal(hall.get().seats.C4, undefined);
});

test('a race has exactly one winner, whoever comes first', async () => {
  for (const chance of [0.1, 0.9]) {
    const theatre = createTheatre({ random: rolls(0.3, chance) });
    await theatre.race(now);
    const { log, seats, mine, message, racing } = hall.get();
    assert.deepEqual(log.map((entry) => entry.reply), ['OK', 'nil']);
    assert.equal(racing, false);
    if (chance < 0.5) {
      assert.match(log[0].text, / you /);
      assert.equal(seats[mine], 'mine');
      assert.match(message, /is yours/);
    } else {
      assert.match(log[1].text, / you /);
      assert.equal(mine, null);
      assert.match(message, /is taken/);
    }
  }
});

test('losing a race does not cost you the seat you already had', async () => {
  const theatre = createTheatre({ random: rolls(0.3, 0.9) });
  await theatre.pick('E1');
  await theatre.race(now);
  assert.equal(hall.get().mine, 'E1');
});
