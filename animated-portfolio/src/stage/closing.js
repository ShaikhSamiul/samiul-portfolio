// The end of the page: the document folds itself into a paper plane, flies over the address and lands next to it.
// We look straight down on yellow paper, so x and y are the page itself and z is the height above it.
import { CatmullRomCurve3, DirectionalLight, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, Vector3 } from 'three';
import gsap from 'gsap';
import { clamp, damp, lerp } from './kit.js';
import { closing, wind } from './link.js';
import { drawPage, PAGE } from './page.js';
import { createPlane, PLANE } from './plane.js';
import { measureSheet } from './sheet.js';

const RAD = Math.PI / 180;
/** Directions of the nose, measured from "up" and turning left. The plane rests as if it were about to leave to the right. */
const LYING = -11 * RAD, RESTING = -56 * RAD;
const MARKED = ['1l', '1m', '1p'];

export async function createClosing({ quiet, aim, redraw, pause }) {
  const element = document.querySelector('[data-stage="closing"]'), rest = document.querySelector('[data-rest]'), address = document.querySelector('[data-runway]');
  const page = document.querySelector('[data-sheet]');
  if (!element || !rest || !address) return null;
  const scene = new Scene(), camera = new PerspectiveCamera(24, 1, 1, 120);
  scene.environmentRotation.x = Math.PI / 2;
  scene.environmentIntensity = 0.72;
  const sun = new DirectionalLight('#fffaf0', 3.2), sunAt = new Vector3(-4.2, 5.4, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 24 });
  sun.shadow.radius = 2.4;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.012;
  sun.shadow.autoUpdate = false;
  scene.add(sun, sun.target);
  const paper = new Mesh(new PlaneGeometry(60, 60), new ShadowMaterial({ color: '#3d2700', opacity: 0.36 }));
  paper.receiveShadow = true;
  paper.position.z = -0.002;
  scene.add(paper);

  const print = () => (page ? drawPage(measureSheet(page), { scale: 1.3, marked: ({ node }) => MARKED.includes(node.parentElement.closest('[data-tag]')?.dataset.tag) }) : null);
  const plane = createPlane(print());
  scene.add(plane.object);
  await pause();

  // Lengths on the page become lengths in the scene. A sheet is about 430 pixels long on a laptop and 290 on a phone.
  let unit = 100, box = { width: 1, height: 1 }, home = new Vector3(), runway = { y: 0, left: 0, right: 0, height: 0 }, loop = null, away = null;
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
    const top = Math.max(long * 0.2, y - long * 1.02);
    const ahead = (length, z) => at(x - Math.sin(RESTING) * long * length, y - Math.cos(RESTING) * long * length, z);
    // A loop to the left, down the margin, along the address, and back up to where it started.
    const dive = [at(wide * 0.02, lerp(y, runway.y, 0.5), 1.25), at(wide * 0.17, runway.y - 4, 0.8), at(wide * 0.42, runway.y + 4, 0.62), at(Math.min(x - long * 0.62, wide * 0.72), Math.min(runway.y - long * 0.08, y + long * 0.62), 0.5), home];
    loop = new CatmullRomCurve3([home, ahead(0.62, 0.75), at(x + long * 0.06, top, 1.4), at(lerp(x, wide * 0.06, 0.55), top - long * 0.04, 1.8), at(wide * 0.05, lerp(top, runway.y, 0.32), 1.6), ...dive], false, 'centripetal');
    away = {
      out: new CatmullRomCurve3([home, ahead(0.7, 0.9), ahead(1.8, 1.7), ahead(4.4, 2.6)], false, 'centripetal'),
      back: new CatmullRomCurve3([at(-long * 1.1, runway.y - long * 0.5, 1.7), ...dive], false, 'centripetal'),
    };
    loop.arcLengthDivisions = away.back.arcLengthDivisions = 400;
    changed = true;
  };

  const folds = { cornerRight: 0, cornerLeft: 0, sideRight: 0, sideLeft: 0, wing: 0, half: 0 };
  const state = { turn: 0, lean: 0, path: null, along: 0, hold: 0, holdGoal: 0, time: 0, outside: 0 };
  let changed = true, started = false, folded = -1, trip = null;
  const mark = () => { changed = true; };
  const finish = () => {
    Object.assign(folds, { cornerRight: PLANE.corner, cornerLeft: PLANE.corner, sideRight: PLANE.side, sideLeft: PLANE.side, wing: PLANE.wing, half: PLANE.half });
    Object.assign(state, { turn: 1, lean: 1, path: null, along: 0 });
    wind.set({ force: 0 });
    changed = true;
  };
  measure();
  if (quiet) { started = true; finish(); }

  const show = (delay) => {
    const crease = { duration: 0.55, ease: 'power2.inOut' };
    trip = gsap.timeline({ delay, onUpdate: mark, onComplete: finish })
      .to(folds, { cornerRight: PLANE.corner, ...crease }, 0.35)
      .to(folds, { cornerLeft: PLANE.corner, ...crease }, 0.58)
      .to(folds, { sideRight: PLANE.side, ...crease }, 1.02)
      .to(folds, { sideLeft: PLANE.side, ...crease }, 1.25)
      .to(state, { turn: 1, duration: 1.5, ease: 'power2.inOut' }, 1)
      .to(folds, { half: PLANE.half, duration: 0.5, ease: 'power2.inOut' }, 1.74)
      .to(folds, { wing: PLANE.wing, duration: 0.5, ease: 'back.out(2.4)' }, 2.14)
      .add(() => { state.path = 'loop'; }, 2.5)
      .to(state, { along: 1, duration: 3.7, ease: 'power1.inOut' }, 2.5)
      .to(state, { lean: 1, duration: 0.35, ease: 'power2.out' }, 6.05);
  };
  /** Somebody writes an email: the plane takes it away, and a moment later it is back. */
  const send = () => {
    if (quiet || state.path) return;
    if (trip && trip.progress() < 1) trip.progress(1);
    trip = gsap.timeline({ onUpdate: mark, onComplete: finish })
      .to(state, { lean: 0, duration: 0.2 }, 0)
      .add(() => { state.path = 'out'; state.along = 0; }, 0.05)
      .to(state, { along: 1, duration: 1.15, ease: 'power2.in' }, 0.05)
      .add(() => { state.path = 'back'; state.along = 0; }, 2.4)
      .to(state, { along: 1, duration: 2.7, ease: 'sine.out' }, 2.4)
      .to(state, { lean: 1, duration: 0.35, ease: 'power2.out' }, 4.95);
  };
  let sent = closing.get().sent, stop = null;
  const listen = (next) => {
    if (next.started && !started) { started = true; show(0); }
    if (next.sent !== sent) { sent = next.sent; send(); }
    state.holdGoal = next.ready && !quiet ? 1 : 0;
    redraw();
  };

  const watch = new ResizeObserver(measure);
  watch.observe(element);
  watch.observe(address);

  const nose = new Vector3(), up = new Vector3(), right = new Vector3(), basis = new Matrix4(), later = new Vector3(), earlier = new Vector3();
  /** Turns the plane so that its nose points along `nose`, rolled to one side. */
  const steer = (roll) => {
    right.set(nose.y, -nose.x, 0).normalize();
    up.crossVectors(right, nose).normalize();
    right.multiplyScalar(Math.cos(roll)).addScaledVector(up, -Math.sin(roll));
    up.crossVectors(right, nose).normalize();
    plane.object.quaternion.setFromRotationMatrix(basis.makeBasis(right, nose, up));
  };

  const pose = () => {
    const key = folds.cornerRight + folds.cornerLeft * 7 + folds.sideRight * 49 + folds.sideLeft * 343 + folds.half * 2401 + folds.wing * 16807;
    if (key !== folded) {
      folded = key;
      plane.fold({ corner: [folds.cornerRight, folds.cornerLeft], side: [folds.sideRight, folds.sideLeft], wing: folds.wing, half: folds.half });
    }
    const curve = state.path === 'loop' ? loop : away?.[state.path];
    if (curve) {
      const t = clamp(state.along), total = curve.getLength();
      curve.getPointAt(t, plane.object.position);
      curve.getTangentAt(t, nose);
      curve.getTangentAt(Math.min(1, t + 0.03), later);
      curve.getTangentAt(Math.max(0, t - 0.03), earlier);
      // It leans into turns, the way a plane has to.
      const bend = Math.atan2(earlier.x * later.y - earlier.y * later.x, earlier.x * later.x + earlier.y * later.y) / (0.06 * total);
      const calm = state.path === 'out' ? 1 : clamp((1 - t) * 9), flutter = Math.sin(t * total * 1.9) * 0.07 * calm;
      nose.z += (state.path === 'out' ? 0.12 : 0.16 * Math.sin(Math.PI * clamp((t - 0.72) / 0.28)));
      nose.normalize();
      steer(clamp(-bend * 1.15, -1, 1) * calm + flutter + state.lean * 0.3);
      const y = box.height / 2 - plane.object.position.y * unit, x = box.width / 2 + plane.object.position.x * unit;
      const low = clamp(1.5 - Math.abs(y - runway.y) / Math.max(runway.height, 60)) * clamp((1.5 - plane.object.position.z) * 2);
      wind.set({ x: x - runway.left, force: x > runway.left - 100 && x < runway.right + 100 ? low : 0 });
      return;
    }
    const heading = lerp(LYING, RESTING, state.turn), lift = state.hold;
    nose.set(-Math.sin(heading), Math.cos(heading), 0.1 * lift).normalize();
    steer(state.lean * 0.3 * (1 - lift) + Math.sin(state.time * 5.2) * 0.07 * lift);
    plane.object.position.copy(home);
    plane.object.position.x += (Math.sin(-heading) * 0.12 + Math.sin(state.time * 2.1) * 0.02) * lift + state.outside * (box.width / 2 / unit - home.x + PAGE.height);
    plane.object.position.y += (Math.cos(heading) * 0.12 + Math.cos(state.time * 2.6) * 0.02) * lift;
    plane.object.position.z = 0.62 * lift + state.lean * 0.04 * (1 - lift);
  };

  return {
    element,
    scene,
    camera,
    ground: '#ffd83a',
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
      measure();
    },
    update(seconds, rect) {
      let busy = changed;
      changed = false;
      if (state.holdGoal > 0 || state.hold > 0.002) {
        state.hold = damp(state.hold, state.path ? 0 : state.holdGoal, 7, seconds);
        state.time += seconds;
        busy = true;
      } else state.hold = 0;
      if (Math.abs(rect.height - box.height) > 1 || Math.abs(rect.width - box.width) > 1) { measure(); busy = true; }
      aim(camera, { at: [0, 0, 0], width: rect.width / unit, height: rect.height / unit }, rect);
      if (!busy) return false;
      pose();
      sun.target.position.copy(plane.object.position);
      sun.target.position.z = 0;
      sun.position.copy(sun.target.position).add(sunAt);
      sun.target.updateMatrixWorld();
      sun.shadow.needsUpdate = true;
      return true;
    },
    dispose() {
      stop?.();
      watch.disconnect();
      trip?.kill();
    },
  };
}
