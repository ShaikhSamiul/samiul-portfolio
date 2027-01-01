// The seat booking scene. It starts as one seat in daylight, like at the top of the page.
// Then the lights go down, the other seats rise around it, and a spotlight follows the pointer.
import { DirectionalLight, Fog, Mesh, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, ShadowMaterial, SpotLight, Vector2, Vector3 } from 'three';
import gsap from 'gsap';
import { createHall } from './hall.js';
import { damp, lerp } from './kit.js';
import { hall } from './link.js';
import { createSeat } from './seat.js';

const RAD = Math.PI / 180;
const DARK = '#1c0206';

export async function createAuditorium({ quiet, pointer, size, aim, redraw, theatre, pause }) {
  const element = document.querySelector('[data-stage="hall"]');
  if (!element) return null;
  const scene = new Scene(), camera = new PerspectiveCamera(26, 1, 4, 900);
  scene.fog = new Fog(DARK, 900, 1000);
  const seats = createHall({ floor: '#4a121f' });
  scene.add(seats.object);
  await pause();
  const byName = new Map(seats.seats.map((seat) => [seat.name, seat]));
  // Up close you see a detailed seat. From far away a simple one takes over.
  const star = byName.get('C4'), closeUp = createSeat({ label: 'C4' });
  closeUp.object.position.copy(star.place);
  closeUp.object.quaternion.copy(star.turn);
  scene.add(closeUp.object);
  seats.replace(star.index, true);

  const sun = new DirectionalLight('#fffaf0', 0);
  sun.position.copy(star.place).add(new Vector3(-26, 40, 24));
  sun.target.position.copy(star.place);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18, near: 5, far: 110 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.06;
  sun.shadow.autoUpdate = false;
  scene.add(sun, sun.target);
  const daylight = new Mesh(new PlaneGeometry(160, 90).rotateX(-Math.PI / 2), new ShadowMaterial({ color: '#0d3a63', opacity: 0.4 }));
  daylight.position.copy(star.place);
  daylight.receiveShadow = true;
  scene.add(daylight);

  const fill = new DirectionalLight('#ffb39a', 0);
  fill.position.set(-30, 60, 60);
  scene.add(fill);
  const lamp = (color, shadow) => {
    const light = new SpotLight(color, 0, 0, 0.088, 0.3, 0);
    if (shadow) {
      light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      Object.assign(light.shadow.camera, { near: 30, far: 170 });
      light.shadow.bias = -0.0008;
      light.shadow.normalBias = 0.05;
      light.shadow.autoUpdate = false;
    }
    scene.add(light, light.target);
    return light;
  };
  const spot = lamp('#fff1d6', true), other = lamp('#9fd0ff', false);
  spot.position.set(-36, 66, 36);
  other.position.set(40, 62, 30);

  /** How far the lights are down (0 to 1), how far the other seats have risen, and where the camera stands. */
  const state = { dark: 0, rise: 0, view: 0, lamp: 0, rival: 0, distance: 100 };
  const aimAt = new Vector3().copy(star.place).add(new Vector3(0, 4.6, 0)), rivalAt = aimAt.clone(), goal = new Vector3();
  let changed = true, shake = null;

  const far = seats.seats.map((seat) => seat.place.distanceTo(star.place));
  const farthest = Math.max(...far);
  const lights = () => {
    const { dark } = state;
    sun.intensity = 3.3 * (1 - dark);
    daylight.material.opacity = 0.4 * (1 - dark);
    daylight.visible = dark < 0.98;
    scene.environmentIntensity = lerp(0.8, 0.26, dark);
    fill.intensity = 0.62 * dark;
    spot.intensity = 5.2 * state.lamp;
    other.intensity = 5 * state.rival;
    seats.house.visible = dark > 0.55;
    seats.beams[0].material.opacity = 0.42 * state.lamp;
    seats.beams[1].material.opacity = 0.6 * state.rival;
    for (const beam of seats.beams) beam.visible = beam.material.opacity > 0.01;
    // In the dark, the last rows fade away.
    scene.fog.near = state.distance + lerp(400, 0, dark);
    scene.fog.far = state.distance + lerp(500, 120, dark);
  };

  let play = null;
  const dim = (dark) => {
    play?.kill();
    const mark = () => { changed = true; };
    if (quiet) {
      Object.assign(state, dark ? { dark: 1, rise: 1, view: 1, lamp: 1 } : { dark: 0, rise: 0, view: 0, lamp: 0 });
      mark();
      redraw();
      return;
    }
    play = gsap.timeline({ onUpdate: mark });
    if (dark) {
      play.to(state, { dark: 1, duration: 0.85, ease: 'power2.inOut' }, 0)
        .to(state, { lamp: 1, duration: 0.3, ease: 'power2.out' }, 0.5)
        .to(state, { view: 1, duration: 2.3, ease: 'power3.inOut' }, 0.55)
        .to(state, { rise: 1, duration: 1.7, ease: 'none' }, 0.75);
    } else {
      play.to(state, { rise: 0, duration: 0.5, ease: 'power2.in' }, 0)
        .to(state, { view: 0, duration: 0.9, ease: 'power2.inOut' }, 0)
        .to(state, { dark: 0, lamp: 0, duration: 0.5 }, 0.3);
    }
  };
  let wasDark = false, risen = -1;
  const listen = (next) => {
    if (next.dark !== wasDark) { wasDark = next.dark; dim(wasDark); }
    for (const seat of seats.seats) seats.set(seat.index, next.seats[seat.name] ?? 'free');
    if (next.rival) {
      rivalAt.copy(byName.get(next.rival).place).add(new Vector3(16, 10, 0));
      gsap.to(state, { rival: 1, duration: 0.25, onUpdate: () => { changed = true; } });
    } else if (state.rival > 0) gsap.to(state, { rival: 0, duration: 0.6, onUpdate: () => { changed = true; } });
    if (next.refused && next.refused.at !== shake?.at) shake = { ...next.refused };
    changed = true;
    redraw();
  };
  let stop = null;

  // The camera's two places: close to one seat, and far enough to see them all.
  const near = { at: star.place.clone().add(new Vector3(-4.2, 4.5, 2.4)), width: 26, height: 17.2, yaw: 27 * RAD, pitch: 11 * RAD };
  const frame = { at: [0, 0, 0], width: 0, height: 0, yaw: 0, pitch: 0 };
  const compose = (rect) => {
    const tall = rect.width < rect.height * 1.05, t = state.view;
    // On wide screens the words stand on the left and the hall on the right.
    const wide = tall ? { at: [0, 6, -19], width: 71, height: 60, pitch: 40 * RAD } : { at: [-10.6, 4.6, -15], width: 98, height: 61, pitch: 24 * RAD };
    const start = tall ? { ...near, at: near.at.clone().add(new Vector3(4.2, 0.6, -2)), width: 13.5, height: 24 } : near;
    frame.at = [lerp(start.at.x, wide.at[0], t), lerp(start.at.y, wide.at[1], t), lerp(start.at.z, wide.at[2], t)];
    frame.width = lerp(start.width, wide.width, t);
    frame.height = lerp(start.height, wide.height, t);
    frame.yaw = lerp(start.yaw, 0, t);
    frame.pitch = lerp(start.pitch, wide.pitch, t);
  };

  const ray = new Raycaster(), at = new Vector2();
  const seatAt = (x, y) => {
    at.set((x / size.width) * 2 - 1, 1 - ((y + size.top) / (size.height + size.top * 2)) * 2);
    ray.setFromCamera(at, camera);
    const hit = ray.intersectObject(seats.target, false)[0];
    return hit ? seats.seats[hit.instanceId].name : null;
  };
  const press = (event) => {
    if (state.view < 0.85) return;
    const name = seatAt(event.clientX, event.clientY);
    if (name) theatre.pick(name);
  };
  const leave = () => hall.set({ hovered: null });
  element.addEventListener('click', press);
  element.addEventListener('pointerleave', leave);

  const point = (light, position) => {
    light.target.position.copy(position);
    light.target.updateMatrixWorld();
  };

  return {
    element,
    scene,
    camera,
    ground: '#c9dcea',
    clip: true,
    start() {
      // Somebody who jumps here finds the lights down already. Then the lamp goes on, and the other seats come up.
      if (hall.get().dark) state.dark = 1;
      stop = hall.subscribe(listen);
      listen(hall.get());
    },
    update(seconds, rect) {
      let busy = changed;
      changed = false;
      const { hovered, mine, spot: chosen } = hall.get();

      compose(rect);
      const sway = pointer.inside && !quiet && state.view > 0.95 ? (pointer.x / size.width - 0.5) * 5 * RAD : 0;
      if (Math.abs(sway - (frame.sway ?? 0)) > 0.0004) { frame.sway = damp(frame.sway ?? 0, sway, 3, seconds); busy = true; }
      frame.yaw += frame.sway ?? 0;
      state.distance = aim(camera, frame, rect);
      camera.setViewOffset(rect.width, rect.height, -rect.left, -size.top - rect.top, size.width, size.height + size.top * 2);
      camera.updateMatrixWorld();

      if (pointer.moved && state.view > 0.85) {
        const over = document.elementFromPoint(pointer.x, pointer.y) === element ? seatAt(pointer.x, pointer.y) : null;
        if (over !== hovered) hall.set({ hovered: over });
        element.style.cursor = over ? 'pointer' : '';
      }

      goal.copy(byName.get(hall.get().hovered ?? chosen ?? mine ?? 'C4').place).y += 4.6;
      if (goal.distanceToSquared(aimAt) > 0.0004) {
        aimAt.x = damp(aimAt.x, goal.x, 9, seconds);
        aimAt.y = damp(aimAt.y, goal.y, 9, seconds);
        aimAt.z = damp(aimAt.z, goal.z, 9, seconds);
        busy = true;
      }
      if (hall.get().rival) {
        goal.copy(byName.get(hall.get().rival).place).y += 4.6;
        rivalAt.lerp(goal, 1 - Math.exp(-3.4 * seconds));
        busy = true;
      }

      const detailed = state.view < 0.55;
      if (detailed !== closeUp.object.visible) {
        closeUp.object.visible = detailed;
        seats.replace(star.index, detailed);
        busy = true;
      }
      if (Math.abs(risen - state.rise) > 0.0001) {
        risen = state.rise;
        seats.raise((index) => {
          if (index === star.index) return 1;
          // A ring of seats at a time, starting next to the first one.
          const t = Math.min(1, Math.max(0, risen * 1.55 - (far[index] / farthest) * 0.75) / 0.36);
          return t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
        });
        busy = true;
      }
      if (shake) {
        // A taken seat shakes its head.
        const t = (performance.now() - shake.at) / 420;
        seats.nudge(byName.get(shake.seat).index, t < 1 ? Math.sin(t * Math.PI * 5) * 0.32 * (1 - t) : 0);
        if (t >= 1) shake = null;
        busy = true;
      }
      if (seats.update(seconds, byName.get(hall.get().hovered)?.index ?? -1)) busy = true;
      if (!busy) return false;

      lights();
      point(spot, aimAt);
      point(other, rivalAt);
      seats.shine(seats.beams[0], spot, aimAt);
      if (state.rival > 0) seats.shine(seats.beams[1], other, rivalAt);
      if (state.dark < 0.98) sun.shadow.needsUpdate = true;
      if (state.lamp > 0) spot.shadow.needsUpdate = true;
      return true;
    },
    leave() { hall.set({ hovered: null }); },
    dispose() {
      stop?.();
      play?.kill();
      element.removeEventListener('click', press);
      element.removeEventListener('pointerleave', leave);
    },
  };
}
