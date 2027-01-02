// The curtain between the theatre and the computer shop. How far it is closed depends only on where the page is, so it has no clock of its own.
// Places are measured in windows: at 0 the shop begins at the upper edge of the window, and at -1 it began one window above that.

/** For this long, the shop stands still behind the curtain. It is the same as --stand in index.css. */
export const STAND = 0.95;
/** Between these two places the curtain is closed. Halfway, the stage behind it changes from the hall to the shop. */
const SHUT = -0.15, AGAIN = -0.3, CHANGE = (SHUT + AGAIN) / 2;

const ease = (t) => t * t * (3 - 2 * t);
const part = (value) => Math.min(1, Math.max(0, value));

/** How far the curtain is closed, from 0 to 1. `from` is the place where it starts to close. */
export const closedAt = (place, from = 0.42) => ease(part(place > SHUT ? (from - place) / (from - SHUT) : (place + STAND) / (AGAIN + STAND)));

/** Until the change, what you see around the curtain still belongs to the hall. */
export const isWaiting = (place) => place > CHANGE;

/**
 * The hem of a heavy cloth comes later than the rail it hangs from. When the rail stops, the hem swings on for a while.
 * `hem` is { at, speed }, and `pull` how fast the rail moves. It never swings further than `most`.
 */
export function swing(hem, pull, seconds, most) {
  const goal = -most * Math.tanh((pull * 0.16) / most), stiff = 5.4, loss = 0.3;
  let { at, speed } = hem;
  // In one long step it would swing higher and higher, so a slow computer takes several short ones.
  for (let left = seconds; left > 1e-6; left -= 0.05) {
    const step = Math.min(left, 0.05);
    speed += (stiff * stiff * (goal - at) - 2 * loss * stiff * speed) * step;
    at += speed * step;
  }
  return { at, speed };
}
