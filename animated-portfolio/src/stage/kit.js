// Shared tools for building the 3D objects. No React in this folder.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, ExtrudeGeometry, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, Scene, Shape, SRGBColorSpace, Vector2,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Always the same "random" numbers, so the objects look the same on every visit. */
function seeded(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Builds something the first time it is needed and hands out the same one from then on. */
export function once(build) {
  let made = null;
  return () => (made ??= build());
}

export const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Eases towards a target at the same speed on slow and fast screens. */
export const damp = (from, to, speed, seconds) => lerp(from, to, 1 - Math.exp(-speed * seconds));

/** A box with soft edges, moved into place so that many can be merged into one mesh. */
export function box(width, height, depth, { x = 0, y = 0, z = 0, radius = 0.02, segments = 3, rotate } = {}) {
  const geometry = new RoundedBoxGeometry(width, height, depth, segments, Math.min(radius, width / 2, height / 2, depth / 2));
  if (rotate) geometry.applyMatrix4(rotate);
  return geometry.translate(x, y, z);
}

/** A flat shape with a thickness and a small bevel, centred on z = 0. */
export function slab(shape, depth, { bevel = 0.02, segments = 2, curves = 24 } = {}) {
  const geometry = new ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: segments, curveSegments: curves,
  });
  return geometry.translate(0, 0, -(depth / 2 - bevel));
}

export function roundedRect(width, height, radius) {
  const x = -width / 2, y = -height / 2, r = Math.min(radius, width / 2, height / 2);
  const shape = new Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.absarc(x + width - r, y + r, r, -Math.PI / 2, 0);
  shape.lineTo(x + width, y + height - r);
  shape.absarc(x + width - r, y + height - r, r, 0, Math.PI / 2);
  shape.lineTo(x + r, y + height);
  shape.absarc(x + r, y + height - r, r, Math.PI / 2, Math.PI);
  shape.lineTo(x, y + r);
  shape.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return shape;
}

/**
 * Upholstery: an outline with a rounded edge and a face that swells towards the middle.
 * Rings of points run from the centre of the front, over the edge, to the centre of the back.
 */
export function padding(outline, depth, { round = 0.3, bulge = 0.25, points = 120, rings = 9, corner = 7, backBulge = 0 } = {}) {
  const line = outline.getSpacedPoints(points).slice(0, points);
  const centre = line.reduce((sum, p) => sum.add(p), new Vector2()).divideScalar(points);
  const normals = line.map((_, i) => {
    const before = line[(i - 1 + points) % points], after = line[(i + 1) % points];
    return new Vector2(after.y - before.y, before.x - after.x).normalize();
  });
  const half = depth / 2;
  const reachX = Math.max(...line.map((p) => Math.abs(p.x - centre.x))) - round, reachY = Math.max(...line.map((p) => Math.abs(p.y - centre.y))) - round;
  const swellAt = (x, y) => Math.max(0, 1 - Math.abs((x - centre.x) / reachX) ** 2.6) * Math.max(0, 1 - Math.abs((y - centre.y) / reachY) ** 2.6);
  const profile = [];
  const face = (side, swell) => {
    for (let k = 0; k <= rings; k += 1) profile.push({ inset: round, pull: 1 - k / rings, z: side * half, swell: side * swell });
  };
  const edge = (from, to) => {
    for (let k = 1; k < corner * 2; k += 1) {
      const angle = lerp(from, to, k / (corner * 2));
      profile.push({ inset: round * (1 - Math.cos(angle)), pull: 0, z: Math.sin(angle) * round + Math.sign(Math.sin(angle)) * (half - round) });
    }
  };
  face(1, bulge);
  edge(Math.PI / 2, -Math.PI / 2);
  const back = profile.length;
  face(-1, backBulge);
  profile.push(...profile.splice(back).reverse());

  const position = new Float32Array(profile.length * points * 3);
  const uv = new Float32Array(profile.length * points * 2);
  profile.forEach(({ inset, pull, z, swell = 0 }, r) => {
    line.forEach((p, i) => {
      const n = normals[i], at = r * points + i;
      const x = lerp(p.x - n.x * inset, centre.x, pull), y = lerp(p.y - n.y * inset, centre.y, pull);
      position.set([x, y, z + swell * swellAt(x, y)], at * 3);
      uv.set([x, y], at * 2);
    });
  });
  const index = [];
  for (let r = 0; r < profile.length - 1; r += 1) {
    for (let i = 0; i < points; i += 1) {
      const a = r * points + i, b = r * points + ((i + 1) % points), c = a + points, d = b + points;
      index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Many geometries, one mesh: fewer things for the graphics card to draw. Corners that triangles share are kept only once. */
export function merge(geometries) {
  for (const geometry of geometries) {
    for (const name of Object.keys(geometry.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geometry.deleteAttribute(name);
    if (!geometry.index) geometry.setIndex(new BufferAttribute(Uint32Array.from(geometry.attributes.position.array.subarray(0, geometry.attributes.position.count), (_, i) => i), 1));
  }
  return mergeGeometries(geometries, false);
}

/** Draws a picture for a surface. */
export function picture(width, height, draw, { repeat = false, color = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new CanvasTexture(canvas);
  if (color) texture.colorSpace = SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

export const matte = (color, extra) => new MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.05, ...extra });
export const metal = (color, extra) => new MeshStandardMaterial({ color, roughness: 0.32, metalness: 1, ...extra });

/**
 * Short fibres, all brushed the same way: random dots, smeared along one direction. The edges fit together, so the picture can repeat.
 * It is used twice, for bumps and for small changes in brightness.
 */
const fibres = once(() => {
  const size = 512, long = 6, random = seeded(7), dots = new Float32Array(size * size), strands = new Float32Array(size * size);
  for (let i = 0; i < dots.length; i += 1) dots[i] = random();
  for (let x = 0; x < size; x += 1) {
    let sum = 0;
    for (let y = 0; y < long; y += 1) sum += dots[y * size + x];
    for (let y = 0; y < size; y += 1) {
      strands[y * size + x] = sum / long;
      sum += dots[((y + long) % size) * size + x] - dots[y * size + x];
    }
  }
  const paint = (brightness, contrast, options) => picture(size, size, (g) => {
    const image = g.createImageData(size, size), { data } = image;
    for (let i = 0; i < strands.length; i += 1) {
      const row = i - (i % size), beside = strands[row + ((i + 1) % size)] + strands[row + ((i + size - 1) % size)];
      data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = brightness + (strands[i] * 0.74 + beside * 0.13 - 0.5) * contrast;
      data[i * 4 + 3] = 255;
    }
    g.putImageData(image, 0, 0);
  }, { ...options, repeat: true });
  const pile = { bump: paint(188, 148, { color: false }), shade: paint(232, 51) };
  for (const texture of Object.values(pile)) texture.repeat.set(0.34, 0.34);
  return pile;
});

/** How bright the fibres are, as a picture that repeats. */
export const pile = () => fibres().shade;

export const velvet = (color, sheen, extra) => new MeshPhysicalMaterial({
  color, roughness: 1, specularIntensity: 0.12, sheen: 1, sheenRoughness: 0.42, sheenColor: new Color(sheen), map: fibres().shade, bumpMap: fibres().bump, bumpScale: 1.4, ...extra,
});

export function mesh(geometry, material, { cast = true, receive = true } = {}) {
  const object = new Mesh(geometry, material);
  object.castShadow = cast;
  object.receiveShadow = receive;
  return object;
}

/**
 * What shiny surfaces reflect: a photo studio with one big window-like light, a strip light and a coloured floor.
 * `ground` is the colour of the paper the object stands on.
 */
export function studio({ sky = '#eef4f8', ground = '#b9d0e0', key = 9, strip = 5, wall = '#c8d6e0' } = {}) {
  const scene = new Scene();
  const panel = (color, intensity, width, height, position) => {
    const light = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(intensity), side: DoubleSide }));
    light.position.set(...position);
    light.lookAt(0, 0, 0);
    scene.add(light);
  };
  panel(wall, 0.55, 40, 24, [0, 4, -12]);
  panel(wall, 0.5, 40, 24, [0, 4, 14]);
  panel(wall, 0.4, 30, 24, [-15, 4, 0]);
  panel(wall, 0.4, 30, 24, [15, 4, 0]);
  panel(sky, 0.8, 40, 40, [0, 13, 0.01]);
  panel(ground, 0.75, 40, 40, [0, -6, 0.01]);
  panel('#fff7ea', key, 7, 5, [-7, 9, 7]);
  panel('#ffffff', strip, 1.4, 11, [11, 4, 5]);
  panel('#ffffff', strip * 0.5, 9, 1.2, [3, 8, -9]);
  return scene;
}
