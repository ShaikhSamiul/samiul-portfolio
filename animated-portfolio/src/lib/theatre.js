// The auditorium behind the seat booking demo: your seat, some simulated visitors, and your other windows.
import { hall } from '../stage/link.js';
import { createHolds, HOLD_SECONDS } from './holds.js';
import { createWindowLock } from './windowLock.js';

const YOU = 'you';
const ROWS = ['A', 'B', 'C', 'D', 'E'];
const SEATS = ROWS.flatMap((row) => Array.from({ length: 10 }, (_, i) => `${row}${i + 1}`));
const BOOKED = ['A3', 'A4', 'B6', 'B7', 'D1', 'D2', 'E6', 'E7', 'E8'];
const HELD = ['C9', 'B2', 'D5'];

const command = (seat, visitor) => `SET hold:seat:${seat} ${visitor} NX EX ${HOLD_SECONDS}`;

export function createTheatre({ random = Math.random } = {}) {
  const holds = createHolds();
  let elsewhere = [], visitors = 0, timer = 0, second = 0, lock = null, racing = false;
  const someone = () => `visitor-${(visitors = (visitors % 97) + 1)}`;
  const pickFrom = (list) => list[Math.floor(random() * list.length)];

  BOOKED.forEach((seat) => holds.book(seat));
  HELD.forEach((seat) => holds.take(seat, someone()));

  const show = (change = {}) => {
    const mine = holds.seatOf(YOU), seats = {};
    for (const seat of SEATS) if (seat === mine) seats[seat] = 'mine'; else if (!holds.isFree(seat) || elsewhere.includes(seat)) seats[seat] = 'taken';
    hall.set({ seats, mine, left: mine ? holds.secondsLeft(mine) : 0, ...change });
  };
  const isFree = (seat) => holds.isFree(seat) && !elsewhere.includes(seat);
  const free = () => SEATS.filter(isFree);

  /** The answer to one request, exactly as the real app asks for it. */
  const ask = async (seat, visitor) => {
    let open = isFree(seat);
    if (open && visitor === YOU && lock) open = await lock.take(seat);
    return open ? holds.take(seat, visitor) : null;
  };
  const line = (seat, visitor, reply) => ({ id: `${seat}-${visitor}-${reply}-${performance.now()}`, text: command(seat, visitor), reply: reply ?? 'nil' });

  /** Now and then another visitor takes a seat, books it or leaves. */
  const wander = () => {
    if (!racing) {
      const others = SEATS.filter((seat) => holds.holder(seat) && holds.holder(seat) !== YOU);
      const open = free().filter((seat) => seat !== hall.get().hovered);
      const chance = random();
      if (others.length && (chance < 0.42 || open.length < 22)) {
        const seat = pickFrom(others);
        if (chance < 0.2 && open.length > 20) holds.book(seat);
        else holds.release(seat, holds.holder(seat));
      } else if (open.length) holds.take(pickFrom(open), someone());
      show();
    }
    timer = setTimeout(wander, 3200 + random() * 3600);
  };

  show();

  return {
    seats: SEATS,
    /** Starts the visitors and the clock while the hall is on the screen. */
    open() {
      if (second) return;
      lock ??= createWindowLock((seats) => { elsewhere = seats; show(); });
      lock?.read();
      timer = setTimeout(wander, 2600);
      second = setInterval(() => {
        const before = hall.get().mine;
        lock?.read();
        if (before && !holds.seatOf(YOU)) { lock?.free(); show({ message: `Five minutes are over, so ${before} is free again.` }); } else show();
      }, 1000);
    },
    close() {
      clearTimeout(timer);
      clearInterval(second);
      timer = second = 0;
    },
    /** A click on a seat: take it, or give it back if it is yours. */
    async pick(seat) {
      if (racing) return;
      if (holds.holder(seat) === YOU) { this.giveBack(); return; }
      const reply = await ask(seat, YOU);
      const own = elsewhere.includes(seat);
      show({
        spot: seat,
        refused: reply ? null : { seat, at: performance.now() },
        log: [line(seat, YOU, reply)],
        message: reply ? `Nobody else can take ${seat} until the time is up.` : own ? `You already hold ${seat} in another window.` : `${seat} is taken. Somebody else was faster.`,
      });
    },
    giveBack() {
      const seat = holds.seatOf(YOU);
      if (!seat) return;
      holds.release(seat, YOU);
      lock?.free();
      show({ message: `${seat} is free again.`, log: [] });
    },
    /** You and another visitor ask for the same seat. Chance decides whose request arrives first. */
    async race(wait) {
      if (racing) return;
      racing = true;
      const open = free().filter((seat) => /[BCD]/.test(seat));
      const seat = pickFrom(open.length ? open : free()), rival = someone(), first = random() < 0.5;
      show({ spot: seat, rival: seat, racing: true, log: [], message: `You and another visitor both want ${seat}.` });
      await wait(1250);
      const order = first ? [YOU, rival] : [rival, YOU], log = [];
      for (const visitor of order) {
        log.push(line(seat, visitor, await ask(seat, visitor)));
        show({ log: [...log] });
        await wait(620);
      }
      racing = false;
      show({
        racing: false, rival: null,
        message: first ? `Your request came first, so ${seat} is yours.` : `The other request came first, so ${seat} is taken. You can choose another seat.`,
      });
    },
  };
}
