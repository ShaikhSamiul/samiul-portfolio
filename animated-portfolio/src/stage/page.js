// A sheet of A4 paper that can bend. One unit is 10 cm. Its middle is at the origin and its front faces +z.
import { DoubleSide, Group, MeshStandardMaterial, PlaneGeometry } from 'three';
import { clamp, lerp, mesh, picture } from './kit.js';

export const PAGE = { width: 2.1, height: 2.97 };
const COLUMNS = 36, ROWS = 48, STEPS = 96;

/**
 * Bends the sheet around one direction, like real paper: it curves but never stretches.
 * `curve` is an even bend over the whole sheet, `curl` an extra bend that starts at `from`,
 * and `angle` is the direction (0 bends the sides towards you, 90° bends the top).
 */
function bend(geometry, flat, { curve = 0, curl = 0, from = 0.4, angle = 0 }) {
  const { position, normal } = geometry.attributes;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const reach = (PAGE.width / 2) * Math.abs(cos) + (PAGE.height / 2) * Math.abs(sin);
  const step = (reach * 2) / STEPS;
  const xs = new Float32Array(STEPS + 1), zs = new Float32Array(STEPS + 1), turns = new Float32Array(STEPS + 1);
  const bendAt = (s) => {
    const t = clamp((s / reach - from) / (1 - from));
    return curve + curl * t * t * (3 - 2 * t);
  };
  const middle = STEPS / 2;
  for (const way of [1, -1]) {
    let x = 0, z = 0, turn = 0;
    for (let i = middle; way > 0 ? i < STEPS : i > 0; i += way) {
      const s = -reach + i * step, next = turn + bendAt(s + (way * step) / 2) * step * way, half = (turn + next) / 2;
      x += Math.cos(half) * step * way;
      z += Math.sin(half) * step * way;
      turn = next;
      xs[i + way] = x;
      zs[i + way] = z;
      turns[i + way] = turn;
    }
  }
  for (let i = 0; i < position.count; i += 1) {
    const u = flat[i * 2], v = flat[i * 2 + 1];
    const s = u * cos + v * sin, t = v * cos - u * sin;
    const at = clamp((s + reach) / step, 0, STEPS), low = Math.min(STEPS - 1, Math.floor(at)), k = at - low;
    const x = lerp(xs[low], xs[low + 1], k), z = lerp(zs[low], zs[low + 1], k), turn = lerp(turns[low], turns[low + 1], k);
    position.setXYZ(i, x * cos - t * sin, x * sin + t * cos, z);
    normal.setXYZ(i, -Math.sin(turn) * cos, -Math.sin(turn) * sin, Math.cos(turn));
  }
  position.needsUpdate = normal.needsUpdate = true;
  geometry.computeBoundingSphere();
}

/**
 * Draws the page from the measured lines of the real one in the document, so that the two match when they swap.
 * Lines for which `marked` is true get a stroke of yellow.
 */
export function drawPage(sheet, { paper = '#fcfdfd', scale = 2, marked = () => false } = {}) {
  return picture(Math.round(sheet.width * scale), Math.round(sheet.height * scale), (g) => {
    g.scale(scale, scale);
    g.fillStyle = paper;
    g.fillRect(0, 0, sheet.width, sheet.height);
    g.textBaseline = 'alphabetic';
    for (const rule of sheet.rules) {
      g.fillStyle = rule.color;
      g.fillRect(rule.x, rule.y, rule.width, rule.height);
    }
    for (const line of sheet.lines) {
      g.font = line.font;
      if (marked(line)) {
        const { width, fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = g.measureText(line.text);
        g.fillStyle = '#ffd83a';
        g.fillRect(line.x - 3, line.y - up * 0.96, width + 6, (up + down) * 0.94);
      }
      g.fillStyle = line.color;
      if ('letterSpacing' in g) g.letterSpacing = line.spacing;
      g.fillText(line.text, line.x, line.y);
    }
  });
}

export function createPage(texture) {
  const geometry = new PlaneGeometry(PAGE.width, PAGE.height, COLUMNS, ROWS);
  const flat = new Float32Array(geometry.attributes.position.count * 2);
  for (let i = 0; i < flat.length / 2; i += 1) {
    flat[i * 2] = geometry.attributes.position.getX(i);
    flat[i * 2 + 1] = geometry.attributes.position.getY(i);
  }
  // Paper lets a little light through, so its shaded side is never dark.
  const paper = new MeshStandardMaterial({ map: texture ?? null, color: '#f7fbff', roughness: 0.86, side: DoubleSide, emissive: '#ffffff', emissiveMap: texture ?? null, emissiveIntensity: 0.1, shadowSide: DoubleSide });
  const sheet = mesh(geometry, paper);
  const object = new Group();
  object.add(sheet);
  let last = '';
  return {
    object,
    material: paper,
    bend(shape) {
      const key = `${shape.curve}|${shape.curl}|${shape.from}|${shape.angle}`;
      if (key === last) return;
      last = key;
      bend(geometry, flat, shape);
    },
    set texture(next) {
      paper.map?.dispose();
      paper.map = paper.emissiveMap = next;
      paper.needsUpdate = true;
    },
  };
}
