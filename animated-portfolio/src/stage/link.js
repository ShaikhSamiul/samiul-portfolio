// What the page and the 3D stage tell each other. This file does not load Three.js.
import { parts } from '../data.js';
import { HOURS } from '../lib/day.js';
import { createStore } from '../lib/store.js';

/** 'loading' until the first picture is drawn, then 'ready'. 'off' means no 3D: the page shows still pictures. */
export const stage = createStore({ status: 'loading', progress: 0 });

/** What time it is on the page. See src/lib/day.js. */
export const day = createStore({ hour: HOURS.top });

/** The three objects at the top. `raised` starts their entrance. */
export const opening = createStore({ raised: false, hovered: null });

/**
 * The paper page on its way from the top to the document. Once it has `landed`, the real one takes over.
 * `page` is 'here' most of the time. It is 'away' while the page is a paper plane that flies to the top,
 * and 'coming' when it unfolds there. Then `from` is where: the middle and the size of the flat sheet, in pixels from the top of the document.
 */
export const flight = createStore({ active: false, landed: false, page: 'here', from: null });

/** The auditorium. `seats` maps a name to 'mine' or 'taken', `spot` is the seat under the light, `left` your seconds. */
export const hall = createStore({
  dark: false, seats: {}, mine: null, left: 0, spot: 'C4', rival: null, racing: false, refused: null, hovered: null, message: '', log: [],
});

/**
 * The curtain between the hall and the computer shop. Without 3D, none `hangs` there. While the shop is `waiting`, the hall goes on around it
 * and you don't see it yet. `shown` says that there is some of the curtain in the window.
 */
export const curtain = createStore({ hangs: true, waiting: false, shown: false });

/** The computer. `placed` is how many parts are in, `choice` which option each part uses. */
export const bench = createStore({
  placed: 0,
  choice: Object.fromEntries(parts.map((part) => [part.id, 0])),
  problems: {},
  running: false,
});

/**
 * The paper plane at the end. `started` lets the page fold itself, and `landed` says that it has done so. While it is `resting`, you can throw it.
 * `ready` lifts it a little. `sent` and `thrown` count how often it left with an email or from your hand. During a `trip` it flies ahead to the top.
 */
export const closing = createStore({ started: false, landed: false, resting: false, ready: false, sent: 0, thrown: 0, trip: false });

/** The air under the plane. `x` is where it is along the address, `force` goes from 0 to 1. */
export const wind = createStore({ x: 0, force: 0 });
