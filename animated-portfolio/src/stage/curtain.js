// The curtain between the theatre and the computer shop: two halves of heavy velvet in front of everything else.
// The graphics card lays the folds and works out the light on them, so nothing has to be built or sent again while it moves.
import { Color, DoubleSide, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector4 } from 'three';
import { closedAt, isWaiting, STAND, swing } from '../lib/curtain.js';
import { lightAt, shadowOf } from '../lib/day.js';
import { clamp, damp, lerp, pile } from './kit.js';
import { curtain, day } from './link.js';
import { VELVET } from './seat.js';

/** One unit is 100 pixels. */
const UNIT = 100;
/** Like damp, but it arrives. */
const glide = (from, to, speed, seconds) => { const next = damp(from, to, speed, seconds); return Math.abs(next - to) < 0.002 ? to : next; };
/** Windows per second. Whoever jumps past the curtain doesn't see it. Once they are slow again, it takes its place. */
const RUSH = 6, CALM = 2.2;

/**
 * Where a point of the cloth hangs: `u` goes from the outer end to the inner one, and `v` from the rail to the hem. The fourth number is 1 on a ridge and -1 in a fold.
 * The cloth always has the same length. When the halves are pushed together, the folds get narrower and deeper.
 */
const HANG = /* glsl */`
  uniform float uSide, uInner, uOuter, uHem, uFolds, uCloth, uHigh, uStir, uTime;
  float innerAt(float v) { return uInner + uHem * pow(v, 1.5); }
  vec4 hang(float u, float v) {
    float seed = uSide * 3.7, inner = innerAt(v), outer = uOuter + uHem * 0.25 * v * v;
    float pitch = (inner - outer) / uFolds, rate = uCloth / (inner - outer);
    float turn = 6.2831853 * (uFolds * u + 0.17 * sin(u * 16.0 + seed) + 0.07 * sin(u * 37.0 - seed));
    // No fold hangs quite straight, and none is as deep at the rail as at the hem.
    turn += v * (1.1 * sin(u * 9.0 + seed) + 0.5 * sin(u * 23.0 - v * 2.4 + seed)) + uStir * v * sin(u * 14.0 + v * 4.0 - uTime * 7.0);
    float deep = 0.25 * pitch * sqrt(max(rate * rate - 1.0, 0.0)) * (0.8 + 0.3 * sin(u * 27.0 + v * 2.2 + seed * 1.3)) * (0.78 + 0.4 * v);
    float x = mix(outer, inner, u) + pitch * 0.07 * sin(2.0 * turn), ridge = cos(turn);
    return vec4(x * uSide, mix(uHigh, -uHigh, v), deep * ridge - pitch * 0.8 * smoothstep(0.972, 1.0, u) + (uSide < 0.0 ? 0.7 : 0.0), ridge);
  }
`;
const CLOTH = {
  vertexShader: /* glsl */`${HANG}
    varying vec3 vNormal;
    varying vec4 vSpot;
    varying vec2 vCloth;
    void main() {
      float u = position.x, v = position.y;
      vec4 spot = hang(u, v);
      vec3 along = hang(u + 0.0015, v).xyz - hang(u - 0.0015, v).xyz, down = hang(u, v + 0.01).xyz - hang(u, v - 0.01).xyz;
      vNormal = cross(down, along) * uSide;
      vNormal /= max(length(vNormal), 1e-6);
      vSpot = vec4(spot.xy, spot.w, u);
      vCloth = vec2(u * uCloth + uSide, v * uHigh * 2.0);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(spot.xyz, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uPile;
    uniform vec3 uColor, uSheen;
    uniform vec2 uHalf;
    uniform float uSide, uDay;
    varying vec3 vNormal;
    varying vec4 vSpot;
    varying vec2 vCloth;
    void main() {
      vec3 n = normalize(vNormal);
      // Light doesn't reach into the folds. The short fibres shine where you look along them, and where a hand has brushed them they lie differently.
      float reached = smoothstep(-1.1, 0.9, vSpot.z), graze = pow(1.0 - clamp(n.z, 0.0, 1.0), 1.6);
      float lit = max(dot(n, normalize(vec3(-0.46, 0.4, 0.79))) * 0.84 + 0.16, 0.0), other = max(dot(n, normalize(vec3(0.84, 0.1, 0.53))), 0.0);
      float brushed = texture2D(uPile, vec2(vCloth.x * 0.16, vCloth.y * 0.011)).r * 1.25;
      // One lamp from the gallery makes a soft pool of light in the middle.
      float pool = 1.0 - 0.74 * smoothstep(0.1, 1.45, length(vSpot.xy / uHalf * vec2(0.8, 1.0) - vec2(-0.08, 0.14)));
      vec3 color = (uColor * (0.03 + 1.5 * lit * lit + 0.2 * other) * mix(1.0, brushed, 0.7) + uSheen * graze * (0.04 + 0.3 * lit)) * mix(0.08, 1.0, reached) * pool;
      // When it opens, the day on the stage catches the folds next to the gap.
      float facing = max(n.x * uSide, 0.0);
      color += (uColor * 1.5 + uSheen * 0.16 * facing) * uDay * facing * smoothstep(0.55, 1.0, vSpot.w) * mix(0.25, 1.0, reached);
      gl_FragColor = vec4(color * mix(1.0, texture2D(uPile, vCloth * 0.45).r * 1.25, 1.3), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
/**
 * The shadow next to the inner edge, on whatever lies behind. In the dark hall it is soft. On the stage the sun throws it, like every other shadow
 * of the day: to the right, with a clear edge. So there you only see the one of the left half.
 */
const SHADOW = {
  vertexShader: /* glsl */`${HANG}
    uniform float uReach;
    varying float vAway;
    void main() {
      vAway = position.x;
      gl_Position = projectionMatrix * modelViewMatrix * vec4((innerAt(position.y) - 0.3 + position.x * (uReach + 0.3)) * uSide, mix(uHigh, -uHigh, position.y), -1.2, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform vec4 uShade;
    uniform float uDay;
    varying float vAway;
    void main() {
      float soft = (1.0 - vAway) * (1.0 - vAway), clear = 1.0 - smoothstep(0.86, 1.0, vAway);
      gl_FragColor = vec4(uShade.rgb, uShade.a * mix(soft, clear, uDay));
      #include <colorspace_fragment>
    }`,
};

export async function createCurtain({ size, aim }) {
  const element = document.querySelector('[data-stage="curtain"]'), stay = document.querySelector('[data-stage="hall"]')?.parentElement, room = element?.querySelector('[data-stand]');
  if (!room || !stay) return null;
  const scene = new Scene(), camera = new PerspectiveCamera(24, 1, 1, 120);
  // Points from (0, 0) to (1, 1). The shader puts them where they belong.
  const grid = (across, down) => new PlaneGeometry(1, 1, across, down).translate(0.5, 0.5, 0), cloth = grid(180, 22), edge = grid(1, 22);
  const shared = {
    uInner: { value: 0 }, uOuter: { value: 0 }, uHem: { value: 0 }, uFolds: { value: 8 }, uCloth: { value: 8 }, uHigh: { value: 5 }, uStir: { value: 0 }, uTime: { value: 0 },
    uPile: { value: pile() }, uColor: { value: new Color(VELVET) }, uSheen: { value: new Color('#ff3a34') }, uDay: { value: 0 }, uHalf: { value: new Vector2(1, 1) },
  };
  const shades = [], black = new Color(0, 0, 0), shade = new Color();
  for (const side of [1, -1]) {
    const uniforms = { ...shared, uSide: { value: side }, uShade: { value: new Vector4() }, uReach: { value: 1 } };
    shades.push(uniforms);
    const half = new Mesh(cloth, new ShaderMaterial({ ...CLOTH, uniforms, side: DoubleSide })), shadow = new Mesh(edge, new ShaderMaterial({ ...SHADOW, uniforms, side: DoubleSide, transparent: true, depthWrite: false }));
    half.frustumCulled = shadow.frustumCulled = false;
    scene.add(half, shadow);
  }

  /**
   * `closed` is what you see. `there` goes to 0 for somebody who jumps past, and `cover` to 1 when it has to close no matter where the page is.
   * `stir` lets the folds tremble while the cloth moves.
   */
  const state = { closed: 0, there: 0, cover: 0, pace: 0, calm: 0, stir: 0, scroll: window.scrollY, time: performance.now(), rail: null };
  let hem = { at: 0, speed: 0 }, rushing = false, awake = false, waiting = false, changed = true;

  /** Finds out where the page is, and tells everybody else when the stage changes. */
  const follow = (seconds) => {
    const tall = room.offsetHeight / STAND, top = element.getBoundingClientRect().top, place = top / tall, scroll = window.scrollY, time = performance.now();
    state.pace = damp(state.pace, Math.abs(scroll - state.scroll) / tall / Math.max((time - state.time) / 1000, 0.004), 16, seconds);
    Object.assign(state, { scroll, time });
    if (state.pace > RUSH) { rushing = true; state.calm = 0; }
    else if (rushing && state.pace < CALM) { state.calm += seconds; if (state.calm > 0.12) rushing = false; }
    // Somebody may be here already when the curtain is ready. Then it stays away until they come back.
    if (!awake && (place > 1 || place < -STAND - 0.1)) awake = true;

    // Nobody should see how the stage changes. So that happens below the window, or behind the closed curtain. Only a jump simply goes past it.
    const unseen = place > 1, late = isWaiting(place);
    if (rushing ? unseen || !late : unseen || state.closed > 0.97) waiting = awake && late && !rushing;
    state.there = glide(state.there, awake && !rushing ? 1 : 0, 11, seconds);
    state.cover = glide(state.cover, awake && !rushing && waiting !== late ? 1 : 0, 9, seconds);
    // It doesn't start before the seats are out of view, because it can't be in front of them and behind their words.
    const closed = Math.max(state.cover, closedAt(place, clamp((top - stay.getBoundingClientRect().bottom) / tall, 0.05, 0.42)) * state.there);
    if (closed !== state.closed) { state.closed = closed; changed = true; }
    // Once the rail is open, the hem can't swing into view any more when it swings less than this.
    const shown = closed > 0.002 || Math.abs(hem.at) > 0.2;
    curtain.set({ waiting, shown });
    return shown;
  };

  return {
    element,
    scene,
    camera,
    ground: '#e7e9e7',
    front: true,
    frame: () => ({ left: 0, top: 0, right: size.width, bottom: size.height, width: size.width, height: size.height }),
    wanted: (_, __, seconds) => follow(seconds),
    leave() { hem = { at: 0, speed: 0 }; state.rail = null; state.stir = 0; },
    update(seconds, rect) {
      const wide = size.width / 2 / UNIT, closed = state.closed, away = -wide - 1.1;
      // Open, each half hangs bunched up next to the window, so far away that you don't see its shadow either. Closed, they meet and overlap a little.
      const inner = lerp(away, 0.16 + wide * 0.02, closed), outer = lerp(away - wide * 0.24, -wide - 0.12, closed);
      const pull = state.rail === null || !seconds ? 0 : (inner - state.rail) / seconds;
      state.rail = inner;
      hem = swing(hem, pull, seconds, wide * 0.26);
      state.stir = damp(state.stir, clamp(Math.abs(pull) * 0.05 + Math.abs(hem.speed) * 0.06, 0, 0.5), 5, seconds);
      const busy = changed || Math.abs(hem.at) + Math.abs(hem.speed) > 0.004 || state.stir > 0.004;
      changed = false;
      if (!busy) return false;
      shared.uInner.value = inner;
      shared.uOuter.value = outer;
      shared.uHem.value = hem.at;
      shared.uStir.value = state.stir;
      shared.uTime.value += seconds;
      shared.uFolds.value = Math.round(clamp((wide * UNIT) / 92, 4, 11));
      shared.uCloth.value = wide * 1.42;
      shared.uHigh.value = (size.height / 2 + size.top) / UNIT + 0.1;
      shared.uHalf.value.set(wide, size.height / 2 / UNIT);
      const light = lightAt(day.get().hour), lit = waiting ? 0 : 1;
      shared.uDay.value = lit;
      shade.setRGB(...light.shade, SRGBColorSpace);
      for (const { uShade, uReach, uSide } of shades) {
        const { r, g, b } = lit ? shade : black;
        uShade.value.set(r, g, b, lit ? light.depth * (uSide.value > 0) : 0.5 * clamp(closed * 8));
        // It hangs 60 pixels in front of the stage.
        uReach.value = lit ? shadowOf(light)[0] * 0.6 : 1.2;
      }
      aim(camera, { at: [0, 0, 0], width: rect.width / UNIT, height: rect.height / UNIT }, rect);
      return true;
    },
    resize() { changed = true; },
  };
}
