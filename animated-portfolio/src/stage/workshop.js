// The computer shop scene. Each part flies in and clicks into place. One that does not fit stops short and turns red.
import { DirectionalLight, Group, Mesh, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShadowMaterial } from 'three';
import gsap from 'gsap';
import { damp, lerp } from './kit.js';
import { bench } from './link.js';
import { createComputer } from './pc.js';

const RAD = Math.PI / 180;

export async function createWorkshop({ quiet, pointer, size, aim, redraw, pause }) {
  const element = document.querySelector('[data-stage="bench"]');
  if (!element) return null;
  const scene = new Scene(), camera = new PerspectiveCamera(24, 1, 1, 120);
  scene.environmentIntensity = 0.85;
  const sun = new DirectionalLight('#fffaf0', 3.1);
  sun.position.set(-5.5, 9, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -6, right: 7, top: 8, bottom: -5, near: 1, far: 34 });
  sun.shadow.radius = 2;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  sun.shadow.autoUpdate = false;
  scene.add(sun);
  const floor = new Mesh(new PlaneGeometry(50, 30).rotateX(-Math.PI / 2), new ShadowMaterial({ color: '#0f4a3c', opacity: 0.36 }));
  floor.receiveShadow = true;
  scene.add(floor);

  const computer = await createComputer(pause), table = new Group();
  table.add(computer.object);
  scene.add(table);
  const inside = new PointLight('#ffe9a8', 0, 5, 1.6);
  inside.position.set(0.9, 3.1, 0.5);
  computer.object.add(inside);

  const state = { cables: 0, power: 0, yaw: 0, kick: 0, turn: 0 };
  let changed = true;
  const mark = () => { changed = true; };

  /** Every part remembers where it is: 'out', 'in' or 'stuck'. */
  const parts = Object.entries(computer.parts).map(([id, part], order) => {
    const skins = new Set();
    part.object.traverse((item) => { for (const skin of [item.material].flat()) if (skin?.emissive) skins.add(skin); });
    part.object.visible = false;
    // `away` goes from 0 (in place) over 1 (held in front of it) to 2 (off the table).
    return { id, order, ...part, skins: [...skins], where: 'out', option: 0, away: 2, red: 0, twist: 0, play: null };
  });
  const pose = (part) => {
    const { object, place, from, hover, turn = [0, 0, 0], away, twist } = part;
    const near = Math.min(away, 1), far = Math.max(0, away - 1);
    object.position.set(...place.map((value, i) => value + lerp(hover[i] * near, from[i], far)));
    object.rotation.set(turn[0] + far * 0.5 + twist, turn[1] - far * 0.7, turn[2] + far * 0.35 + twist * 0.6);
    object.visible = away < 1.995;
    for (const skin of part.skins) skin.emissive.setRGB(0.5 * part.red, 0.015 * part.red, 0.02 * part.red);
  };
  parts.forEach(pose);

  const settle = (part, where, option, delay) => {
    const swap = option !== part.option && part.where !== 'out';
    if (where === part.where && !swap) { part.variant?.(option); part.option = option; return; }
    part.play?.kill();
    const timeline = gsap.timeline({ delay, onUpdate: () => { pose(part); mark(); } });
    part.play = timeline;
    const leave = () => timeline.to(part, { away: 1, twist: 0, duration: quiet ? 0 : 0.24, ease: 'power2.out' }).to(part, { away: 2, red: 0, duration: quiet ? 0 : 0.42, ease: 'power2.in' });
    if (swap || where === 'out') leave();
    if (swap) timeline.add(() => part.variant?.(option));
    else part.variant?.(option);
    part.option = option;
    part.where = where;
    if (where === 'out') return;
    if (quiet) {
      timeline.set(part, { away: where === 'in' ? 0 : 0.8, red: where === 'in' ? 0 : 1, twist: 0 });
      return;
    }
    timeline.to(part, { away: 1, duration: part.id === 'cabinet' ? 0.5 : 0.62, ease: 'power3.out' });
    if (where === 'in') {
      timeline.to(part, { away: 0, red: 0, duration: 0.3, ease: 'power3.in' }, '+=0.04')
        .fromTo(state, { kick: 1 }, { kick: 0, duration: 0.5, ease: 'elastic.out(1, 0.35)', onUpdate: mark });
    } else {
      timeline.to(part, { away: 0.34, duration: 0.26, ease: 'power2.in' }, '+=0.04')
        .to(part, { red: 1, duration: 0.12 })
        .to(part, { away: 0.82, duration: 0.5, ease: 'back.out(2.2)' }, '<')
        .fromTo(part, { twist: 0.09 }, { twist: 0, duration: 0.8, ease: 'elastic.out(1, 0.22)' }, '<');
    }
  };

  const listen = ({ placed, choice, problems, running }) => {
    let wait = 0;
    parts.forEach((part) => {
      const where = part.order >= placed ? 'out' : problems[part.id] ? 'stuck' : 'in';
      if (where !== part.where || choice[part.id] !== part.option) {
        settle(part, where, choice[part.id], where === 'out' ? 0 : wait);
        // When several parts come at once, they still arrive one after the other.
        if (where !== 'out') wait += quiet ? 0 : 0.16;
      }
    });
    const complete = placed === parts.length && !Object.keys(problems).length;
    gsap.to(state, { cables: complete ? 1 : 0, duration: quiet ? 0 : complete ? 1 : 0.4, delay: complete && !quiet ? wait + 0.75 : 0, ease: 'power2.inOut', overwrite: 'auto', onUpdate: mark });
    gsap.to(state, { power: running && complete ? 1 : 0, duration: quiet ? 0 : running ? 1.4 : 0.9, ease: running ? 'power2.in' : 'power2.out', onUpdate: mark });
    redraw();
  };
  let stop = null;

  const frame = { at: [0.12, 2.42, 0], width: 6.3, height: 6.1, yaw: 27 * RAD, pitch: 11 * RAD };
  let reach = 0;

  return {
    element,
    scene,
    camera,
    ground: '#b9d6c2',
    start() {
      stop = bench.subscribe(listen);
      listen(bench.get());
    },
    update(seconds, rect) {
      let busy = changed;
      changed = false;
      // The computer turns a little while you read down the list.
      const list = element.closest('section').querySelector('[data-parts]').getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, (size.height * 0.6 - list.top) / Math.max(1, list.height)));
      const goal = (0.5 - progress) * 24 * RAD + (pointer.inside && !quiet ? (pointer.x / size.width - 0.5) * -8 * RAD : 0);
      if (Math.abs(goal - state.yaw) > 0.0005) { state.yaw = quiet ? goal : damp(state.yaw, goal, 4, seconds); busy = true; }
      if (progress !== reach) { reach = progress; busy = true; }
      if (state.power > 0.01) { computer.spin(state.power * 24 * seconds); busy = true; }
      if (!busy) return false;
      table.rotation.y = state.yaw;
      table.rotation.z = state.kick * 0.006;
      table.position.y = -Math.abs(state.kick) * 0.02;
      computer.cables.length = state.cables;
      for (const light of computer.lights) light.opacity = state.power;
      computer.memory.color.setRGB(lerp(0.58, 1, state.power), lerp(0.62, 0.68, state.power), lerp(0.65, 0.04, state.power));
      inside.intensity = state.power * 7;
      aim(camera, frame, rect);
      sun.shadow.needsUpdate = true;
      return true;
    },
    dispose() {
      stop?.();
      parts.forEach((part) => part.play?.kill());
    },
  };
}
