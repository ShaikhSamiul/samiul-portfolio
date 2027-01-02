// The page is one day long: noon at the top, evening at the end. The light gives the ground its colour,
// and every shadow turns and grows with it. This is only arithmetic, so it can be tested without a browser.

const RAD = Math.PI / 180;

/** What time it is when you get to each section. */
export const HOURS = { top: 12, work: 12.6, 'document-analyzer': 13.3, 'seat-booking': 15, 'computer-shop': 16.4, tools: 17, about: 17.5, ask: 18, contact: 19 };

/**
 * The light at some hours. Between them, everything changes gradually.
 * `ground` is the colour of the page, `lit` where the sun comes in through a window, and `shade` with `depth` the colour of a shadow. `sun` with `power` is the direct light,
 * `sky` the light that comes from everywhere. `height` says how high the sun stands. `swing` says where shadows fall:
 * at 0 to the right, at 90 straight away from it. Both are in degrees.
 */
const LIGHT = [
  { hour: 12, ground: '#e7e9e7', lit: '#ffffff', shade: '#1b2a44', depth: 0.44, sun: '#fffaf2', power: 3.5, sky: 0.8, height: 58, swing: 62 },
  { hour: 15, ground: '#e0e0dc', lit: '#fffaf0', shade: '#1f2943', depth: 0.44, sun: '#fff3e0', power: 3.4, sky: 0.78, height: 43, swing: 46 },
  { hour: 16.4, ground: '#d6d4cf', lit: '#fff3df', shade: '#272843', depth: 0.44, sun: '#ffe6c4', power: 3.4, sky: 0.74, height: 33, swing: 34 },
  { hour: 18.2, ground: '#cdc5be', lit: '#ffdfb6', shade: '#3a2440', depth: 0.44, sun: '#ffcf9c', power: 3.5, sky: 0.66, height: 22, swing: 22 },
  { hour: 19, ground: '#cabfb6', lit: '#ffb37a', shade: '#55102a', depth: 0.5, sun: '#ffb578', power: 3.8, sky: 0.6, height: 17, swing: 15 },
];

const toLinear = (value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const toGamma = (value) => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);

/** '#rrggbb' as three numbers from 0 to 1. */
export const fromHex = (hex) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);

/** Colours are mixed in OKLab, where the way from one to the other looks even and does not turn grey. */
const toLab = (rgb) => {
  const [r, g, b] = rgb.map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const fromLab = ([light, a, b]) => {
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((value) => Math.min(1, Math.max(0, toGamma(Math.max(0, value)))));
};

const COLOURS = ['ground', 'lit', 'shade', 'sun'], NUMBERS = ['depth', 'power', 'sky', 'height', 'swing'];
const STEPS = LIGHT.map((step) => ({ ...step, ...Object.fromEntries(COLOURS.map((name) => [name, toLab(fromHex(step[name]))])) }));

let latest = null;

/** Everything about the light at one hour. Colours are three numbers from 0 to 1. */
export function lightAt(hour) {
  // Everybody who asks in the same frame asks about the same hour.
  if (latest?.hour === hour) return latest;
  const later = STEPS.findIndex((step) => step.hour > hour), next = later < 0 ? STEPS.length - 1 : Math.max(1, later);
  const from = STEPS[next - 1], to = STEPS[next], t = Math.min(1, Math.max(0, (hour - from.hour) / (to.hour - from.hour)));
  const mix = (a, b) => a + (b - a) * t, light = { hour };
  for (const name of COLOURS) light[name] = fromLab(from[name].map((value, i) => mix(value, to[name][i])));
  for (const name of NUMBERS) light[name] = mix(from[name], to[name]);
  latest = light;
  return light;
}

export const toCss = (rgb, alpha = 1) => `rgb(${rgb.map((value) => Math.round(value * 255)).join(' ')}${alpha < 1 ? ` / ${alpha.toFixed(3)}` : ''})`;

/** The direction to the sun as [right, up, towards you]. For things seen from above it is [right, up the page, above the page]. */
export function sunAt({ height, swing }, { above = false } = {}) {
  const low = Math.cos(height * RAD), side = -low * Math.cos(swing * RAD), front = low * Math.sin(swing * RAD), high = Math.sin(height * RAD);
  return above ? [side, front, high] : [side, high, front];
}

/** How far the shadow falls of something that is one unit above the page: to the right and down. */
export function shadowOf({ height, swing }) {
  const length = 1 / Math.tan(height * RAD);
  return [length * Math.cos(swing * RAD), length * Math.sin(swing * RAD)];
}

/** The pen is a photograph, and so is its shadow. This was the light. `end` is where the pen's upper end is, seen from its tip, and `up` how high. */
const PHOTO = { height: 48, swing: 59, end: [0.635, -0.73], up: 0.5 };
/** Where the upper end of the pen throws its shadow, as an angle and a length. */
function shadowOfPen(light) {
  const [x, y] = shadowOf(light), right = PHOTO.end[0] + x * PHOTO.up, down = PHOTO.end[1] + y * PHOTO.up;
  return { angle: Math.atan2(down, right) / RAD, length: Math.hypot(right, down) };
}
const photographed = shadowOfPen(PHOTO);

/** Turns and stretches the photographed shadow around the tip of the pen, so that it falls like all the others. This is a CSS transform. */
export function turnPenShadow(light) {
  const { angle, length } = shadowOfPen(light);
  return `rotate(${angle.toFixed(1)}deg) scaleX(${(length / photographed.length).toFixed(3)}) rotate(${(-photographed.angle).toFixed(1)}deg)`;
}

/** The time at a scroll position. `stops` are `{ y, hour }` from top to bottom. */
export function hourAt(y, stops) {
  const next = stops.findIndex((stop) => stop.y > y);
  if (next === 0 || !stops.length) return stops[0]?.hour ?? HOURS.top;
  if (next < 0) return stops.at(-1).hour;
  const from = stops[next - 1], to = stops[next];
  return from.hour + ((y - from.y) / (to.y - from.y)) * (to.hour - from.hour);
}
