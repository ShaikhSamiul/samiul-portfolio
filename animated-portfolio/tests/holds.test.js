import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clock, createHolds, HOLD_SECONDS } from '../src/lib/holds.js';

const at = () => {
  const time = { ms: 1_000_000 };
  return { time, holds: createHolds({ now: () => time.ms }) };
};

test('the first visitor gets the seat and the second is refused', () => {
  const { holds } = at();
  assert.equal(holds.take('C4', 'you'), 'OK');
  assert.equal(holds.take('C4', 'visitor'), null);
  assert.equal(holds.holder('C4'), 'you');
});

test('asking twice for your own seat is refused too, like SET NX', () => {
  const { holds } = at();
  holds.take('C4', 'you');
  assert.equal(holds.take('C4', 'you'), null);
});

test('a hold ends after five minutes and not before', () => {
  const { holds, time } = at();
  holds.take('C4', 'you');
  time.ms += (HOLD_SECONDS - 1) * 1000;
  assert.equal(holds.secondsLeft('C4'), 1);
  assert.equal(holds.take('C4', 'visitor'), null);
  time.ms += 1000;
  assert.equal(holds.secondsLeft('C4'), 0);
  assert.equal(holds.take('C4', 'visitor'), 'OK');
});

test('taking another seat gives the first one back', () => {
  const { holds } = at();
  holds.take('C4', 'you');
  holds.take('D2', 'you');
  assert.equal(holds.seatOf('you'), 'D2');
  assert.ok(holds.isFree('C4'));
});

test('a refused visitor keeps the seat they already had', () => {
  const { holds } = at();
  holds.take('A1', 'you');
  holds.take('B2', 'visitor');
  assert.equal(holds.take('B2', 'you'), null);
  assert.equal(holds.seatOf('you'), 'A1');
});

test('only the holder can give a seat back', () => {
  const { holds } = at();
  holds.take('C4', 'you');
  assert.equal(holds.release('C4', 'visitor'), false);
  assert.equal(holds.release('C4', 'you'), true);
  assert.ok(holds.isFree('C4'));
});

test('a booked seat cannot be held', () => {
  const { holds } = at();
  holds.take('C4', 'visitor');
  holds.book('C4');
  assert.equal(holds.take('C4', 'you'), null);
  assert.equal(holds.holder('C4'), null);
  assert.equal(holds.isFree('C4'), false);
});

test('the clock shows minutes and seconds', () => {
  assert.equal(clock(300), '5:00');
  assert.equal(clock(298), '4:58');
  assert.equal(clock(9), '0:09');
});
