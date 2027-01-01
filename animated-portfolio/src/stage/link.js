// What the page and the 3D stage tell each other. This file does not load Three.js.
import { parts } from '../data.js';
import { createStore } from '../lib/store.js';

/** 'loading' until the first picture is drawn, then 'ready'. 'off' means no 3D: the page shows still pictures. */
export const stage = createStore({ status: 'loading', progress: 0 });

/** The three objects at the top. `raised` starts their entrance. */
export const opening = createStore({ raised: false, hovered: null });

/** Whether the paper page has landed, so that the real one can take over. */
export const flight = createStore({ active: false, landed: false });

/** The auditorium. `seats` maps a name to 'mine' or 'taken', `spot` is the seat under the light, `left` your seconds. */
export const hall = createStore({
  dark: false, seats: {}, mine: null, left: 0, spot: 'C4', rival: null, racing: false, refused: null, hovered: null, message: '', log: [],
});

/** The computer. `placed` is how many parts are in, `choice` which option each part uses. */
export const bench = createStore({
  placed: 0,
  choice: Object.fromEntries(parts.map((part) => [part.id, 0])),
  problems: {},
  running: false,
});

/** The paper plane at the end. `ready` lifts it a little, and `sent` counts how often it was sent off. */
export const closing = createStore({ started: false, ready: false, sent: 0 });

/** The air under the plane. `x` is where it is along the address, `force` goes from 0 to 1. */
export const wind = createStore({ x: 0, force: 0 });
