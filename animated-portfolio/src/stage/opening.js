// The still life at the top: a page, a theatre seat and a graphics card in hard sunlight.
// When you scroll, the page takes off and lands on the real one in the Document Analyzer section.
import { Box3, Euler, Group, PerspectiveCamera, Quaternion, Raycaster, Scene, Vector2, Vector3 } from 'three';
import gsap from 'gsap';
import { createCard } from './card.js';
import { clamp, damp, lerp } from './kit.js';
import { flight, opening } from './link.js';
import { createPage, drawPage, PAGE } from './page.js';
import { createSeat } from './seat.js';
import { measureSheet } from './sheet.js';
import { createSun } from './sun.js';

const RAD = Math.PI / 180;

/** Where everything stands. Narrow places get a tighter group. `rise` moves it up to the name when there is room to spare. */
const LAYOUTS = {
  wide: {
    rise: 0.5,
    frame: { at: [0.05, 1.62, 0], width: 7.1, height: 3.9, yaw: 0, pitch: 11 * RAD },
    page: { at: [-2.15, 0, -0.35], yaw: 27, bend: 0.62 },
    seat: { at: [0.02, 0, 0.1], yaw: -27 },
    card: { at: [2.2, 0, 0.75], yaw: -20 },
  },
  tall: {
    rise: 0,
    frame: { at: [0, 1.6, 0], width: 5.5, height: 4.1, yaw: 0, pitch: 12 * RAD },
    page: { at: [-1.6, 0, -0.7], yaw: 24, bend: 0.62 },
    seat: { at: [0.1, 0, 0.35], yaw: -24 },
    card: { at: [1.75, 0, -0.35], yaw: -24 },
  },
};

export async function createOpening({ quiet, pointer, size, aim, redraw, pause }) {
  const element = document.querySelector('[data-stage="opening"]');
  const labels = Object.fromEntries([...document.querySelectorAll('[data-label]')].map((label) => [label.dataset.label, label]));
  const sheet = document.querySelector('[data-sheet]');
  const scene = new Scene(), camera = new PerspectiveCamera(24, 1, 1, 80);
  const sun = createSun(scene, { distance: 12, reach: 6.5, far: 28, bias: -0.0004 });

  const page = createPage(sheet ? drawPage(measureSheet(sheet)) : null);
  await pause();
  const seat = createSeat();
  seat.object.scale.setScalar(0.34);
  await pause();
  // The card stands on its short side, with its bracket on top.
  const card = createCard();
  const cardStand = new Group();
  card.object.rotation.z = -Math.PI / 2;
  card.object.position.y = 1.64;
  cardStand.add(card.object);
  const pageStand = new Group();
  page.object.position.y = PAGE.height / 2;
  pageStand.add(page.object);

  const items = { page: pageStand, seat: seat.object, card: cardStand };
  const drop = { page: 1, seat: 1, card: 1 };
  const state = { spin: 0, open: 0, openGoal: 0, curl: 0, curlGoal: 0, yaw: 0, pitch: 0, lean: 0 };
  for (const item of Object.values(items)) scene.add(item);
  if (quiet) Object.keys(drop).forEach((name) => { drop[name] = 0; });

  let layout = LAYOUTS.wide, moving = true;
  const room = ({ frame }) => Math.min(element.clientWidth / frame.width, element.clientHeight / frame.height);
  const place = () => {
    // Side by side, unless the tighter group could be shown much larger.
    layout = room(LAYOUTS.tall) > room(LAYOUTS.wide) * 1.2 ? LAYOUTS.tall : LAYOUTS.wide;
    for (const [name, item] of Object.entries(items)) {
      const { at, yaw } = layout[name];
      item.position.set(...at);
      item.rotation.set(0, yaw * RAD, 0);
    }
    moving = true;
  };
  place();

  /** Everything drops in and settles. Each object lands the way it would in real life. */
  const raise = () => {
    if (quiet) return;
    const move = () => { moving = true; };
    gsap.timeline({ onUpdate: move })
      .to(drop, { seat: 0, duration: 0.95, ease: 'bounce.out' }, 0.1)
      .to(state, { open: 0.55, duration: 0.16, ease: 'power2.out' }, 0.44)
      .to(state, { open: 0, duration: 0.7, ease: 'bounce.out' }, 0.6)
      .to(drop, { card: 0, duration: 0.85, ease: 'bounce.out' }, 0.34)
      .fromTo(state, { lean: 0.16 }, { lean: 0, duration: 1.25, ease: 'elastic.out(1, 0.34)' }, 0.66)
      .fromTo(state, { spin: 26 }, { spin: 0, duration: 3.2, ease: 'power2.out' }, 0.34)
      .to(drop, { page: 0, duration: 1.7, ease: 'power2.out' }, 0.2);
  };
  let started = false;
  const start = ({ raised, hovered }) => {
    if (raised && !started) { started = true; raise(); }
    state.openGoal = hovered === 'seat' ? 1 : 0;
    state.curlGoal = hovered === 'page' ? 1 : 0;
    if (hovered === 'card' && !quiet) gsap.to(state, { spin: 16, duration: 0.6, overwrite: 'auto' });
    else if (state.spin > 0 && started && hovered !== 'card' && drop.card === 0) gsap.to(state, { spin: 0, duration: 1.6, ease: 'power2.out', overwrite: 'auto' });
    redraw();
  };
  const stop = opening.subscribe(start);
  start(opening.get());

  // Which object is under the pointer?
  const ray = new Raycaster(), spot = new Vector2(), box = new Box3(), hit = new Vector3();
  const findHovered = (rect) => {
    if (!pointer.inside || !started || pointer.y > rect.bottom + 40) return null;
    spot.set((pointer.x / size.width) * 2 - 1, 1 - ((pointer.y + size.top) / (size.height + size.top * 2)) * 2);
    ray.setFromCamera(spot, camera);
    let best = null, near = Infinity;
    for (const [name, item] of Object.entries(items)) {
      if (name === 'page' && lift > 0.02) continue;
      box.setFromObject(item);
      if (!ray.ray.intersectBox(box, hit)) continue;
      const distance = hit.distanceTo(camera.position);
      if (distance < near) { near = distance; best = name; }
    }
    return best;
  };

  // The flight of the page. Both ends are described as seen on the screen, so they always match the document.
  let lift = 0, target = null;
  /** On its way back from the end of the page, the sheet unfolds in the air. From there it only has to come down. */
  const guest = { t: 1, play: null };
  const welcome = ({ page: where }) => {
    if (where !== 'coming' || guest.play) return;
    guest.t = 0.9999;
    guest.play = gsap.to(guest, { t: 0, duration: 0.95, delay: 0.1, ease: 'sine.inOut', onUpdate: redraw, onComplete() { guest.play = null; moving = true; flight.set({ page: 'here', from: null }); } });
  };
  const noGuest = flight.subscribe(welcome);
  const facing = new Quaternion(), rest = new Quaternion(), swing = new Quaternion(), tumble = new Euler();
  const point = new Vector3(), forward = new Vector3(), centre = new Vector3();
  const canFly = () => Boolean(sheet) && !quiet && window.matchMedia('(min-width: 64rem) and (min-height: 38rem)').matches;
  const measureFlight = () => {
    if (!canFly()) { target = null; flight.set({ active: false, landed: true }); return; }
    const from = window.scrollY + element.closest('section').getBoundingClientRect().top + size.height * 0.05;
    const until = window.scrollY + sheet.getBoundingClientRect().top - size.height * 0.2;
    target = { from, until };
    flight.set({ active: true, landed: window.scrollY >= until });
  };
  measureFlight();

  const flyPage = (rect) => {
    const { page: where, from } = flight.get(), here = where === 'here';
    const t = where === 'coming' ? guest.t : where === 'away' ? 1 : target ? clamp((window.scrollY - target.from) / (target.until - target.from)) : 0;
    const changed = t !== lift;
    lift = t;
    if (target && here) flight.set({ landed: t >= 1 });
    // While it is a paper plane, it can't be here as well.
    pageStand.visible = t < 1;
    // Back at the top, it gets its exact place in the next frame.
    if (changed && t <= 0) moving = true;
    if (t <= 0 || t >= 1) return changed;

    // From the standing pose to the place of the real page, or to where the plane has unfolded. Both are in window pixels.
    const goal = here ? sheet.getBoundingClientRect() : { left: from.x - from.width / 2, top: from.y - window.scrollY - from.height / 2, width: from.width, height: from.height };
    const { at, yaw } = layout.page;
    centre.set(at[0], at[1] + PAGE.height / 2, at[2]).project(camera);
    // The camera's picture covers the whole canvas, which starts above the window.
    const startX = ((centre.x + 1) / 2) * size.width, startY = ((1 - centre.y) / 2) * (size.height + size.top * 2) - size.top;
    camera.getWorldDirection(forward);
    const startDepth = point.set(at[0], at[1] + PAGE.height / 2, at[2]).sub(camera.position).dot(forward);
    const focal = rect.height / 2 / Math.tan((camera.fov * RAD) / 2);
    const goalDepth = (focal * PAGE.width) / goal.width;
    const go = t * t * (3 - 2 * t), arc = Math.sin(Math.PI * t);
    // To the document it flies in a wide arc. From above it comes down in front of the seat, and not through it.
    const x = lerp(startX, goal.left + goal.width / 2, go) + arc * size.width * (here ? 0.1 : -0.03);
    const y = lerp(startY, goal.top + goal.height / 2, go) - arc * size.height * (here ? 0.1 : 0.05);
    const depth = lerp(startDepth, goalDepth, go) * (1 - arc * (here ? 0.08 : 0.14));
    point.set((x / size.width) * 2 - 1, 1 - ((y + size.top) / (size.height + size.top * 2)) * 2, 0.5).unproject(camera).sub(camera.position);
    point.multiplyScalar(depth / point.dot(forward)).add(camera.position);

    facing.copy(camera.quaternion);
    rest.setFromEuler(tumble.set(0, yaw * RAD, 0));
    pageStand.quaternion.copy(rest).slerp(facing, clamp(go * 1.15));
    swing.setFromEuler(here ? tumble.set(arc * 0.75, -arc * 0.85, arc * 0.5) : tumble.set(arc * 0.5, arc * 0.3, -arc * 0.16));
    pageStand.quaternion.multiply(swing);
    pageStand.position.copy(point).sub(centre.set(0, PAGE.height / 2, 0).applyQuaternion(pageStand.quaternion));
    const flat = 1 - go;
    page.bend({ curve: layout.page.bend * flat + Math.sin(t * 9) * 0.35 * arc, curl: arc * 0.8, from: 0.1, angle: arc * 0.9 });
    return changed;
  };

  return {
    element,
    scene,
    camera,
    ground: '#e7e9e7',
    // Somebody can jump past the whole flight in one step. The page still has to land then, or the real one would never show up.
    wanted: (rect, { height, top }) => (rect.bottom > -top && rect.top < height + top) || (target !== null && (!flight.get().landed || window.scrollY < target.until + height * 0.2)),
    measure: measureFlight,
    resize() {
      place();
      if (sheet) page.texture = drawPage(measureSheet(sheet));
      measureFlight();
    },
    update(seconds, rect) {
      let busy = moving;
      moving = false;
      if (target === null ? canFly() : !canFly()) measureFlight();

      if (pointer.moved) {
        const hovered = findHovered(rect);
        if (hovered !== opening.get().hovered) opening.set({ hovered });
      }
      // The camera drifts a few degrees with the pointer.
      const wantYaw = pointer.inside && !quiet ? (pointer.x / size.width - 0.5) * 9 * RAD : 0;
      const wantPitch = pointer.inside && !quiet ? (pointer.y / size.height - 0.5) * 4 * RAD : 0;
      if (Math.abs(wantYaw - state.yaw) + Math.abs(wantPitch - state.pitch) > 0.0004) {
        state.yaw = damp(state.yaw, wantYaw, 3.2, seconds);
        state.pitch = damp(state.pitch, wantPitch, 3.2, seconds);
        busy = true;
      }
      const { frame, rise } = layout, [x, y, z] = frame.at;
      const spare = Math.max(0, (frame.width * rect.height) / rect.width - frame.height);
      aim(camera, { ...frame, at: [x, y - spare * rise, z] }, rect, state);
      camera.setViewOffset(rect.width, rect.height, -rect.left, -size.top - rect.top, size.width, size.height + size.top * 2);
      camera.updateMatrixWorld();

      let shape = busy;
      if (Math.abs(state.openGoal - state.open) > 0.002 && started && drop.seat === 0) {
        state.open = damp(state.open, state.openGoal, state.openGoal > state.open ? 8 : 6, seconds);
        shape = true;
      }
      if (Math.abs(state.curlGoal - state.curl) > 0.002) { state.curl = damp(state.curl, state.curlGoal, 6, seconds); shape = true; }
      if (state.spin > 0.02) { card.spin(state.spin * seconds); shape = true; }

      if (shape && lift === 0) {
        const { at, yaw } = layout.page, fall = drop.page;
        pageStand.position.set(at[0] - fall * 1.2, at[1] + fall * 6.4 + Math.sin(fall * 9) * fall * 0.5, at[2] + fall * 0.8);
        pageStand.rotation.set(-fall * 1.5 + Math.sin(fall * 8) * fall * 0.7, yaw * RAD + fall * 2.2, Math.sin(fall * 10) * fall * 0.8);
        page.bend({ curve: layout.page.bend + Math.sin(fall * 14) * fall * 0.8, curl: state.curl * 1.5, from: -0.1, angle: 1.05 * state.curl });
      }
      if (shape) {
        seat.object.position.y = drop.seat * 7.5;
        seat.open = state.open;
        cardStand.position.y = drop.card * 7.5;
        cardStand.rotation.x = -state.lean;
      }
      if (flyPage(rect)) shape = true;
      const lit = sun.update();
      if (shape) sun.cast();

      placeLabels();
      return shape || lit;
    },
    leave() { opening.set({ hovered: null }); },
    dispose() {
      stop();
      noGuest();
      guest.play?.kill();
    },
  };

  /** Puts each name under its object. Where the objects stand close together, the names share one line. */
  function placeLabels() {
    const home = element.getBoundingClientRect(), from = 10 - home.left, until = size.width - home.left - 10;
    const spots = Object.entries(labels).map(([name, label]) => {
      const { at } = layout[name], width = label.offsetWidth;
      centre.set(at[0], 0, at[2] + (name === 'seat' ? 0.75 : 0.45)).project(camera);
      const x = ((centre.x + 1) / 2) * size.width - home.left - width / 2;
      const y = ((1 - centre.y) / 2) * (size.height + size.top * 2) - size.top - home.top + 4;
      return { name, label, width, x: clamp(x, from, until - width), y };
    });
    if (layout === LAYOUTS.tall) {
      const [first, second, third] = spots, y = Math.max(...spots.map((spot) => spot.y));
      if (third.x - first.x - first.width - second.width < 60) { first.x = from; third.x = until - third.width; }
      const free = third.x - first.x - first.width - second.width;
      first.y = third.y = y;
      // The seat stands in front, so on the smallest phones its name goes a step lower.
      Object.assign(second, { x: first.x + first.width + free / 2, y: free < 10 ? y + 22 : y });
    }
    // Once the page takes off, the names would only be in its way.
    for (const { name, label, x, y } of spots) {
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      label.style.visibility = started && drop[name] < 0.02 && lift < 0.02 ? 'visible' : 'hidden';
    }
  }
}
