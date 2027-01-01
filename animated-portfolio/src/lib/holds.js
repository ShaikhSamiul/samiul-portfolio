// The rule behind the seat booking app, in small. On the server, Redis keeps the holds:
//   SET hold:seat:C4 <visitor> NX EX 300
// NX: only if nobody has it yet. EX 300: forget it after 300 seconds.

export const HOLD_SECONDS = 300;

export function createHolds({ seconds = HOLD_SECONDS, now = () => Date.now() } = {}) {
  const held = new Map(), booked = new Set();

  const clean = (seat) => {
    const hold = held.get(seat);
    if (hold && hold.until <= now()) held.delete(seat);
    return held.get(seat);
  };
  const seatOf = (visitor) => [...held.keys()].find((seat) => clean(seat)?.visitor === visitor) ?? null;

  return {
    seatOf,
    /** Answers like Redis: 'OK' if the seat was free, otherwise null. A visitor can hold one seat at a time. */
    take(seat, visitor) {
      if (booked.has(seat) || clean(seat)) return null;
      const before = seatOf(visitor);
      if (before) held.delete(before);
      held.set(seat, { visitor, until: now() + seconds * 1000 });
      return 'OK';
    },
    /** Only the visitor who holds a seat can give it back. */
    release(seat, visitor) {
      if (clean(seat)?.visitor !== visitor) return false;
      return held.delete(seat);
    },
    book(seat) {
      held.delete(seat);
      booked.add(seat);
    },
    unbook: (seat) => booked.delete(seat),
    holder: (seat) => clean(seat)?.visitor ?? null,
    secondsLeft(seat) {
      const hold = clean(seat);
      return hold ? Math.ceil((hold.until - now()) / 1000) : 0;
    },
    isFree: (seat) => !booked.has(seat) && !clean(seat),
    isBooked: (seat) => booked.has(seat),
  };
}

/** 298 → "4:58" */
export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
