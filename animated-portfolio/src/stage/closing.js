// The end of the page: the document folds itself into a paper plane, flies over the address and lands next to it.
// You can throw it, and it comes back. On the way to the top it flies ahead of you and turns into the page again.
// We look straight down on the ground, so x and y are the page itself and z is the height above it.
import { CatmullRomCurve3, Matrix4, PerspectiveCamera, Quaternion, Scene, Vector3 } from 'three';
import gsap from 'gsap';
import { directionOf, headingOf, nearest, turningPath } from '../lib/flight.js';
import { clamp, damp, lerp } from './kit.js';
import { closing, flight, wind } from './link.js';
import { drawPage, PAGE } from './page.js';
import { createPlane, PLANE } from './plane.js';
import { measureSheet } from './sheet.js';
import { createSun } from './sun.js';

const RAD = Math.PI / 180;
/** Headings of the nose, measured from "up" and turning left. The plane rests as if it were about to leave to the right. */
const LYING = -11 * RAD, RESTING = -56 * RAD;
const MARKED = ['1l', '1m', '1p'];
/** Speeds are in sheets of paper, more or less: one unit is 10 cm. `HIGH` is how far your hand lifts the plane. */
const CRUISE = 4.4, HIGH = 0.95;
/** On the way to the top, the plane starts to unfold after this many seconds. From then on nothing stops it. */
const UNFOLD = 1.95;

export async function createClosing({ quiet, size, aim, redraw, pause }) {
  const element = document.querySelector('[data-stage="closing"]'), rest = document.querySelector('[data-rest]'), address = document.querySelector('[data-runway]');
  const page = document.querySelector('[data-sheet]'), handle = document.querySelector('[data-plane]'), name = document.querySelector('[data-label="page"]');
  if (!element || !rest || !address || !handle) return null;
  const scene = new Scene(), camera = new PerspectiveCamera(24, 1, 1, 120);
  scene.environmentRotation.x = Math.PI / 2;
  const sun = createSun(scene, { above: true, distance: 11, reach: 2.6, far: 30, map: 1024, radius: 2.4, bias: -0.0006, normalBias: 0.012 });
  sun.ground.position.z = -0.002;

  const print = () => (page ? drawPage(measureSheet(page), { scale: 1.3, marked: ({ node }) => MARKED.includes(node.parentElement.closest('[data-tag]')?.dataset.tag) }) : null);
  const plane = createPlane(print());
  scene.add(plane.object);
  await pause();

  // Lengths on the page become lengths in the scene. A sheet is about 430 pixels long on a laptop and 290 on a phone.
  let unit = 100, distance = 15, box = { width: 1, height: 1 }, home = new Vector3(), runway = { y: 0, left: 0, right: 0, height: 0 };
  let loop = null, out = null, back = null, dive = [], gates = [], radius = 1;
  const toScene = (x, y, z = 0) => new Vector3((x - box.width / 2) / unit, (box.height / 2 - y) / unit, z);
  const measure = () => {
    const frame = element.getBoundingClientRect(), spot = rest.getBoundingClientRect(), line = address.getBoundingClientRect();
    if (!frame.width) return;
    box = { width: frame.width, height: frame.height };
    unit = frame.width < 700 ? Math.min(110, spot.height / 2.95) : clamp(frame.width / 10, 84, 168);
    const x = spot.left - frame.left + spot.width / 2, y = spot.top - frame.top + spot.height / 2;
    home = toScene(x, y);
    runway = { y: line.top - frame.top + line.height / 2, left: line.left - frame.left, right: line.right - frame.left, height: line.height };
    const long = PAGE.height * unit, wide = frame.width, at = (px, py, z) => toScene(px, py, z);
    // The top of the loop stays inside the section, so nobody loses sight of the plane.
    const top = Math.max(long * 0.2, y - long * 1.02), turn = at(wide * 0.05, lerp(top, runway.y, 0.32), 1.6);
    const ahead = (length, z) => at(x - Math.sin(RESTING) * long * length, y - Math.cos(RESTING) * long * length, z);
    // Every flight ends the same way: down the left margin, along the address, and up to the place where it started.
    dive = [at(wide * 0.02, lerp(y, runway.y, 0.5), 1.25), at(wide * 0.17, runway.y - 4, 0.8), at(wide * 0.42, runway.y + 4, 0.62), at(Math.min(x - long * 0.62, wide * 0.72), Math.min(runway.y - long * 0.08, y + long * 0.62), 0.5), home];
    loop = new CatmullRomCurve3([home, ahead(0.62, 0.75), at(x + long * 0.06, top, 1.4), at(lerp(x, wide * 0.06, 0.55), top - long * 0.04, 1.8), turn, ...dive], false, 'centripetal');
    out = new CatmullRomCurve3([home, ahead(0.7, 0.9), ahead(1.8, 1.7), ahead(4.4, 2.6)], false, 'centripetal');
    back = new CatmullRomCurve3([at(-long * 1.1, runway.y - long * 0.5, 1.7), ...dive], false, 'centripetal');
    loop.arcLengthDivisions = back.arcLengthDivisions = 400;
    // After a throw it either comes down the margin like that, or turns straight onto the address.
    const line0 = at(wide * 0.1, runway.y, 1);
    gates = [{ x: turn.x, y: turn.y, heading: Math.PI, high: 1.7, landing: dive }, { x: line0.x, y: line0.y, heading: -Math.PI / 2, high: 0.9, landing: dive.slice(2) }];
    radius = clamp((wide / unit) * 0.13, 0.6, 1.3);
    changed = true;
  };

  const folds = { cornerRight: 0, cornerLeft: 0, sideRight: 0, sideLeft: 0, wing: 0, half: 0 }, flat = { ...folds };
  const folded = { cornerRight: PLANE.corner, cornerLeft: PLANE.corner, sideRight: PLANE.side, sideLeft: PLANE.side, wing: PLANE.wing, half: PLANE.half };
  /** `path` is the curve it flies along, from 0 to 1. `turn` and `lean` bring the finished plane into its resting pose. */
  const state = { turn: 0, lean: 0, path: null, along: 0, hold: 0, holdGoal: 0, time: 0, outside: 0, fade: 1 };
  let changed = true, started = false, shape = -1, play = null, mine = true;
  const mark = () => { changed = true; };
  /** Tells the page whether the plane can be thrown now. */
  const tell = (resting) => { if (!quiet) closing.set(resting ? { resting, landed: true } : { resting }); };

  /** How far somebody's hand has moved the plane away from its place, how high, and how far it has turned. */
  const grip = { x: 0, y: 0, z: 0, turn: 0 };
  let held = null, thrown = null, ride = null, frozen = null;

  const finish = () => {
    Object.assign(folds, folded);
    Object.assign(state, { turn: 1, lean: 1, path: null, along: 0 });
    Object.assign(grip, { x: 0, y: 0, z: 0, turn: 0 });
    thrown = null;
    wind.set({ force: 0 });
    tell(true);
    changed = true;
  };
  /** Back to a flat page that nobody has folded yet. */
  const restart = () => {
    Object.assign(folds, flat);
    Object.assign(state, { turn: 0, lean: 0, path: null, along: 0, fade: 1 });
    started = false;
    ride = frozen = null;
    changed = true;
    closing.set({ started: false, landed: false, resting: false, trip: false });
  };
  measure();
  if (quiet) { started = true; finish(); }

  const show = (delay) => {
    const crease = { duration: 0.55, ease: 'power2.inOut' };
    play = gsap.timeline({ delay, onUpdate: mark, onComplete: finish })
      .to(folds, { cornerRight: PLANE.corner, ...crease }, 0.35)
      .to(folds, { cornerLeft: PLANE.corner, ...crease }, 0.58)
      .to(folds, { sideRight: PLANE.side, ...crease }, 1.02)
      .to(folds, { sideLeft: PLANE.side, ...crease }, 1.25)
      .to(state, { turn: 1, duration: 1.5, ease: 'power2.inOut' }, 1)
      .to(folds, { half: PLANE.half, duration: 0.5, ease: 'power2.inOut' }, 1.74)
      .to(folds, { wing: PLANE.wing, duration: 0.5, ease: 'back.out(2.4)' }, 2.14)
      .add(() => { state.path = loop; }, 2.5)
      .to(state, { along: 1, duration: 3.7, ease: 'power1.inOut' }, 2.5)
      .to(state, { lean: 1, duration: 0.35, ease: 'power2.out' }, 6.05);
  };
  /** It comes in from the left and lands. */
  const comeBack = (timeline, from) => timeline
    .add(() => { state.path = back; state.along = 0; }, from)
    .to(state, { along: 1, duration: 2.7, ease: 'sine.out' }, from)
    .to(state, { lean: 1, duration: 0.35, ease: 'power2.out' }, from + 2.55);
  /** Somebody writes an email: the plane takes it away, and a moment later it is back. */
  const send = () => {
    if (quiet || state.path || ride || held) return;
    if (play && play.progress() < 1) play.progress(1);
    tell(false);
    play = gsap.timeline({ onUpdate: mark, onComplete: finish })
      .to(state, { lean: 0, duration: 0.2 }, 0)
      .add(() => { state.path = out; state.along = 0; }, 0.05)
      .to(state, { along: 1, duration: 1.15, ease: 'power2.in' }, 0.05);
    comeBack(play, 2.4);
  };

  /** Flies from where the plane is now. The places are [x, y], and `heights` says how high it is at the start and at the end of them. */
  const fly = (places, heights, landing, speed) => {
    const points = places.map(([x, y], i) => { const t = i / (places.length - 1); return new Vector3(x, y, lerp(...heights, t * t * (3 - 2 * t))); });
    const path = new CatmullRomCurve3([...points, ...landing], false, 'centripetal');
    path.arcLengthDivisions = 600;
    Object.assign(state, { path, along: 0 });
    thrown = { speed, total: path.getLength(), from: plane.object.quaternion.clone(), mix: 0 };
    play?.kill();
    tell(false);
    changed = true;
  };
  /** A hard throw goes further. Then it turns as a plane has to, flies over the address and lands where it lay. */
  const toss = (heading, speed) => {
    const { x, y, z } = plane.object.position, [u, v] = directionOf(heading), frame = element.getBoundingClientRect();
    const corner = toScene(-frame.left, -frame.top), width = size.width / unit, height = size.height / unit;
    const outside = ([px, py]) => Math.max(0, corner.x - px, px - corner.x - width, py - corner.y, corner.y - height - py);
    let best = null;
    // There are many ways back. It takes the one on which you see it the longest, and of those the shortest.
    for (const ahead of [0.45, 0.8, 1].map((part) => clamp(speed * 0.19, 0.5, 2.8) * part)) for (const wide of [1, 1.35, 0.75]) for (const gate of gates) {
      const way = [[x, y], ...turningPath({ x: x + u * ahead, y: y + v * ahead, heading }, gate, radius * wide, 0.5)];
      const cost = way.reduce((sum, place) => sum + 0.5 + Math.min(outside(place), 2) * 2, 0) - ahead * 1.5 + Math.abs(wide - 1) * 3;
      if (!best || cost < best.cost) best = { cost, way, gate };
    }
    fly(best.way, [z, best.gate.high], best.gate.landing, speed);
  };
  /** Somebody let go without a throw: it glides home. */
  const putBack = () => {
    const { x, y, z } = plane.object.position;
    if (Math.hypot(grip.x, grip.y) < 0.4) return;
    fly(turningPath({ x, y, heading: RESTING + grip.turn }, { x: home.x, y: home.y, heading: RESTING }, 0.55, 0.3).slice(0, -1), [z, 0.06], [home], 1.6);
  };

  const spotOf = ({ clientX, clientY }) => { const frame = element.getBoundingClientRect(); return toScene(clientX - frame.left, clientY - frame.top); };
  const grab = (event) => {
    if (event.button || !closing.get().resting || ride) return;
    handle.setPointerCapture(event.pointerId);
    handle.dataset.held = '';
    const spot = spotOf(event);
    held = { id: event.pointerId, first: spot, spot, off: plane.object.position.clone().sub(spot), trail: [], far: 0, turn: 0 };
    mine = true;
    redraw();
  };
  const drag = (event) => {
    if (held?.id !== event.pointerId) return;
    // Between two pictures the hand can move several times. All of that counts for the throw.
    const moves = event.getCoalescedEvents?.() ?? [];
    for (const move of moves.length ? moves : [event]) {
      held.spot = spotOf(move);
      held.far = Math.max(held.far, held.spot.distanceTo(held.first));
      held.trail.push({ x: held.spot.x, y: held.spot.y, time: move.timeStamp });
    }
    while (held.trail.length > 2 && event.timeStamp - held.trail[0].time > 90) held.trail.shift();
    redraw();
  };
  /** How fast the hand is, and where it is going. A hand that has stopped doesn't throw. */
  const speedOf = ({ trail }, now) => {
    const first = trail[0], last = trail.at(-1), seconds = last ? (last.time - first.time) / 1000 : 0;
    return seconds > 0 && now - last.time < 70 ? [(last.x - first.x) / seconds, (last.y - first.y) / seconds] : [0, 0];
  };
  const release = (event) => {
    if (held?.id !== event.pointerId) return;
    const hand = held, [x, y] = speedOf(hand, event.timeStamp), speed = Math.hypot(x, y);
    held = null;
    delete handle.dataset.held;
    redraw();
    // When the browser takes the finger for scrolling, or nobody has moved, the plane is just put down. A click is not a throw by hand.
    if (event.type === 'pointercancel' || hand.far < 0.08) return;
    mine = false;
    if (speed > 1.6) toss(headingOf(x, y), Math.min(speed, 15));
    else putBack();
  };
  handle.addEventListener('pointerdown', grab);
  handle.addEventListener('pointermove', drag);
  handle.addEventListener('pointerup', release);
  handle.addEventListener('pointercancel', release);

  /** Where the page stands at the top, in the window. Its name marks the spot. */
  const landing = () => {
    const label = name.getBoundingClientRect(), width = PAGE.width * unit, height = PAGE.height * unit;
    return { x: Math.max(width / 2 + 10, label.left + label.width / 2), y: label.top - height * 0.53, width, height };
  };
  /** The flat sheet is where the page will stand, so the page itself takes over. */
  const handOver = () => {
    const from = landing();
    flight.set({ page: 'coming', from: { ...from, y: from.y + window.scrollY } });
    play = gsap.to(state, { fade: 0, duration: 0.22, ease: 'none', onUpdate: mark, onComplete: restart });
  };
  /** From here on the plane keeps its place in the window, while the page goes by below it. */
  const lead = () => {
    const { left, top, width, height } = element.getBoundingClientRect(), { x, y, z } = plane.object.position;
    frozen = { left, top, right: left + width, bottom: top + height, width, height };
    const middle = toScene(size.width * 0.5 - left, size.height * 0.56 - top), sway = Math.min(0.7, (size.width / unit) * 0.09);
    ride = { x, y, z, land: 0, flat: 0, heading: RESTING, goal: RESTING, roll: 0, scroll: window.scrollY, before: null };
    flight.set({ page: 'away' });
    tell(false);
    play?.kill();
    const open = { duration: 0.4, ease: 'power2.inOut' };
    play = gsap.timeline({ onUpdate: mark, onComplete: handOver })
      .to(state, { lean: 0, duration: 0.25 }, 0)
      .to(ride, { z: 1.75, duration: 1, ease: 'power2.out' }, 0)
      .to(ride, { y: middle.y, duration: 1.35, ease: 'sine.inOut' }, 0)
      .to(ride, { x: x + sway * 0.5, duration: 0.35, ease: 'power1.out' }, 0)
      .to(ride, { x: middle.x + sway, duration: 0.8, ease: 'sine.inOut' }, 0.35)
      .to(ride, { x: middle.x - sway * 0.7, duration: 0.95, ease: 'sine.inOut' }, 1.15)
      .to(ride, { land: 1, duration: 1.1, ease: 'sine.inOut' }, UNFOLD - 0.1)
      .to(folds, { wing: 0, ...open }, UNFOLD)
      .to(folds, { half: 0, ...open }, UNFOLD + 0.08)
      .to(ride, { flat: 1, duration: 0.6, ease: 'sine.inOut' }, UNFOLD + 0.1)
      .to(folds, { sideRight: 0, ...open }, UNFOLD + 0.34)
      .to(folds, { sideLeft: 0, ...open }, UNFOLD + 0.42)
      .to(folds, { cornerRight: 0, ...open }, UNFOLD + 0.6)
      .to(folds, { cornerLeft: 0, ...open }, UNFOLD + 0.68);
  };
  /** Somebody stopped on the way. The plane flies on without them, unless they are still where it lives. */
  const part = () => {
    if (play.time() >= UNFOLD) return;
    play.kill();
    flight.set({ page: 'here', from: null });
    play = gsap.to(ride, {
      y: `+=${(size.height / unit) * 1.3}`, duration: 0.6, ease: 'power2.in', onUpdate: mark,
      onComplete() {
        const { top, bottom } = address.getBoundingClientRect();
        if (top > size.height || bottom < 0) { restart(); return; }
        ride = frozen = null;
        play = comeBack(gsap.timeline({ onUpdate: mark, onComplete: finish }), 0);
      },
    });
  };

  let sent = closing.get().sent, tossed = closing.get().thrown, stop = null;
  const listen = (next) => {
    if (next.started && !started) { started = true; show(0); }
    if (next.sent !== sent) { sent = next.sent; send(); }
    if (next.thrown !== tossed) {
      tossed = next.thrown;
      // The click that ends a throw by hand is not another one.
      if (mine && closing.get().resting) toss(RESTING, 7);
      mine = true;
    }
    if (next.trip && !ride && next.resting) lead();
    else if (!next.trip && ride && frozen && state.fade === 1) part();
    state.holdGoal = next.ready && !quiet ? 1 : 0;
    redraw();
  };

  const watch = new ResizeObserver(measure);
  watch.observe(element);
  watch.observe(address);

  const nose = new Vector3(), up = new Vector3(), right = new Vector3(), basis = new Matrix4(), later = new Vector3(), earlier = new Vector3(), goal = new Quaternion();
  /** Turns the plane so that its nose points along `nose`, rolled to one side. */
  const steer = (roll) => {
    right.set(nose.y, -nose.x, 0).normalize();
    up.crossVectors(right, nose).normalize();
    right.multiplyScalar(Math.cos(roll)).addScaledVector(up, -Math.sin(roll));
    up.crossVectors(right, nose).normalize();
    plane.object.quaternion.setFromRotationMatrix(basis.makeBasis(right, nose, up));
  };
  /** The letters of the address duck when the plane is low above them. */
  const blow = () => {
    const { position } = plane.object, y = box.height / 2 - position.y * unit, x = box.width / 2 + position.x * unit;
    const low = clamp(1.5 - Math.abs(y - runway.y) / Math.max(runway.height, 60)) * clamp((1.5 - position.z) * 2);
    wind.set({ x: x - runway.left, force: x > runway.left - 100 && x < runway.right + 100 ? low : 0 });
  };

  const poseInFlight = () => {
    const { path } = state, t = clamp(state.along), total = path.getLength(), leaving = path === out;
    path.getPointAt(t, plane.object.position);
    path.getTangentAt(t, nose);
    path.getTangentAt(Math.min(1, t + 0.03), later);
    path.getTangentAt(Math.max(0, t - 0.03), earlier);
    // It leans into turns, the way a plane has to.
    const bend = Math.atan2(earlier.x * later.y - earlier.y * later.x, earlier.x * later.x + earlier.y * later.y) / (0.06 * total);
    const calm = leaving ? 1 : clamp((1 - t) * 9), flutter = Math.sin(t * total * 1.9) * 0.07 * calm;
    nose.z += leaving ? 0.12 : 0.16 * Math.sin(Math.PI * clamp((t - 0.72) / 0.28));
    nose.normalize();
    steer(clamp(-bend * 1.15, -1, 1) * calm + flutter + state.lean * 0.3);
    // Right after a throw it still points the way it was held.
    if (thrown && thrown.mix < 1) plane.object.quaternion.copy(goal.copy(thrown.from).slerp(plane.object.quaternion, thrown.mix));
    blow();
  };
  /** Ahead of somebody on the way to the top. The nose points where it is really going, and that depends on how fast the page moves. */
  const poseOnRide = (seconds) => {
    const scroll = window.scrollY, past = (ride.scroll - scroll) / unit, end = ride.land > 0 ? landing() : null;
    const there = end ? toScene(end.x - frozen.left, end.y - frozen.top) : home;
    const x = lerp(ride.x, there.x, ride.land), y = lerp(ride.y, there.y, ride.land);
    if (ride.before) {
      const [dx, dy] = [x - ride.before.x, y - ride.before.y + past];
      if (Math.hypot(dx, dy) > 0.01) ride.goal = headingOf(dx, dy);
    }
    const heading = damp(ride.heading, nearest(ride.heading, ride.goal), 5.5, seconds), turning = seconds > 0 ? (ride.heading - heading) / seconds : 0;
    ride.roll = damp(ride.roll, clamp(turning * 0.34, -0.8, 0.8), 7, seconds);
    Object.assign(ride, { heading, scroll, before: { x, y } });
    const [u, v] = directionOf(lerp(heading, nearest(heading, 0), ride.flat));
    nose.set(u, v, 0);
    steer(ride.roll * (1 - ride.flat));
    plane.object.position.set(x, y, lerp(ride.z, 0, ride.land));
  };
  const poseAtRest = () => {
    const taken = clamp(grip.z / HIGH), lift = state.hold * (1 - taken);
    const [u, v] = directionOf(lerp(LYING, RESTING, state.turn) + grip.turn);
    nose.set(u, v, 0.1 * lift + 0.06 * taken).normalize();
    steer(state.lean * 0.3 * (1 - lift) * (1 - taken) + Math.sin(state.time * 5.2) * 0.07 * lift);
    plane.object.position.set(
      home.x + grip.x + (u * 0.12 + Math.sin(state.time * 2.1) * 0.02) * lift + state.outside * (box.width / 2 / unit - home.x + PAGE.height),
      home.y + grip.y + (v * 0.12 + Math.cos(state.time * 2.6) * 0.02) * lift,
      grip.z + 0.62 * lift + state.lean * 0.04 * (1 - lift) * (1 - taken),
    );
    if (held) blow();
  };
  const pose = (seconds) => {
    const key = folds.cornerRight + folds.cornerLeft * 7 + folds.sideRight * 49 + folds.sideLeft * 343 + folds.half * 2401 + folds.wing * 16807;
    if (key !== shape) {
      shape = key;
      plane.fold({ corner: [folds.cornerRight, folds.cornerLeft], side: [folds.sideRight, folds.sideLeft], wing: folds.wing, half: folds.half });
    }
    plane.opacity = state.fade;
    sun.ground.visible = state.fade === 1;
    if (ride) poseOnRide(seconds);
    else if (state.path) poseInFlight();
    else poseAtRest();
  };

  /** The plane follows the hand and turns to where the hand is going. Without a hand it settles down again. */
  const followHand = (seconds) => {
    let x = 0, y = 0;
    if (held) {
      const [vx, vy] = speedOf(held, performance.now()), near = 1 - grip.z / distance;
      if (Math.hypot(vx, vy) > 1.4) held.turn = headingOf(vx, vy) - RESTING;
      x = held.spot.x * near + held.off.x - home.x;
      y = held.spot.y * near + held.off.y - home.y;
      grip.turn = damp(grip.turn, nearest(grip.turn, held.turn), 7, seconds);
    } else grip.turn = damp(nearest(0, grip.turn), 0, 6, seconds);
    grip.x = damp(grip.x, x, held ? 24 : 7, seconds);
    grip.y = damp(grip.y, y, held ? 24 : 7, seconds);
    grip.z = damp(grip.z, held && held.far > 0.03 ? HIGH : 0, 9, seconds);
  };
  /** After a throw it slows down to its usual speed, and once more before it lands. */
  const flyOn = (seconds) => {
    const left = thrown.total * (1 - state.along), wanted = Math.min(CRUISE, 0.55 + left * 1.9);
    thrown.speed = damp(thrown.speed, wanted, wanted < thrown.speed ? 2.4 : 3.5, seconds);
    thrown.mix = Math.min(1, thrown.mix + seconds / 0.24);
    state.along += (thrown.speed * seconds) / thrown.total;
    state.lean = clamp(1 - left / 0.8);
    if (state.along >= 1) finish();
  };

  return {
    element,
    scene,
    camera,
    ground: '#ea5426',
    /** On the way to the top, the view stays where it was in the window, above everything else. */
    frame: () => frozen,
    get front() { return Boolean(ride); },
    start() {
      if (closing.get().started && !started) {
        // Somebody who jumps here is early. The page is pushed onto the table first, and then it folds.
        started = true;
        gsap.fromTo(state, { outside: 1 }, { outside: 0, duration: 0.8, ease: 'power3.out', onUpdate: mark });
        show(0.45);
      }
      stop = closing.subscribe(listen);
      listen(closing.get());
    },
    resize() {
      if (page) plane.texture = print();
      if (ride) {
        play.kill();
        flight.set({ page: 'here', from: null });
        restart();
      }
      measure();
    },
    update(seconds, rect) {
      let busy = changed || Boolean(ride);
      changed = false;
      if (state.holdGoal > 0 || state.hold > 0.002) {
        state.hold = damp(state.hold, state.path || ride ? 0 : state.holdGoal, 7, seconds);
        state.time += seconds;
        busy = true;
      } else state.hold = 0;
      if (held || (!state.path && Math.abs(grip.x) + Math.abs(grip.y) + grip.z + Math.abs(grip.turn) > 0.002)) { followHand(seconds); busy = true; }
      if (thrown) { flyOn(seconds); busy = true; }
      if (Math.abs(rect.height - box.height) > 1 || Math.abs(rect.width - box.width) > 1) { measure(); busy = true; }
      distance = aim(camera, { at: [0, 0, 0], width: rect.width / unit, height: rect.height / unit }, rect);
      const lit = sun.update();
      if (!busy) return lit;
      pose(seconds);
      sun.aim(plane.object.position);
      sun.cast();
      return true;
    },
    dispose() {
      stop?.();
      watch.disconnect();
      play?.kill();
      handle.removeEventListener('pointerdown', grab);
      handle.removeEventListener('pointermove', drag);
      handle.removeEventListener('pointerup', release);
      handle.removeEventListener('pointercancel', release);
    },
  };
}
