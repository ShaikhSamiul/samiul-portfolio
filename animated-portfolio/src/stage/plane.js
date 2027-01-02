// The page once more, this time with creases: it can fold itself into a paper plane. Its nose points to +y and its front faces +z.
import { BackSide, BufferAttribute, BufferGeometry, DoubleSide, FrontSide, Group, MeshStandardMaterial } from 'three';
import { createSheet } from '../lib/fold.js';
import { mesh, picture } from './kit.js';
import { PAGE } from './page.js';

const KEEL = 0.27;
/** All creases closed: a finished plane with its wings slightly raised. */
export const PLANE = { corner: Math.PI, side: Math.PI, wing: 1.3, half: 1.45 };

/** Which creases have lost their print after no fold, the first one, the second one and the last one. */
const WORN = [[], ['corner'], ['corner', 'side'], ['corner', 'side', 'wing', 'half']];
/** From this angle on, a fold has left its mark. */
const CREASED = 0.7;

/** Print comes off where paper is folded. Without this, letters from the lower layers would show at the edges. */
const wear = (texture, creases) => texture && picture(texture.image.width, texture.image.height, (g, width, height) => {
  const across = width / PAGE.width, down = height / PAGE.height;
  g.drawImage(texture.image, 0, 0);
  g.strokeStyle = '#fcfdfd';
  g.lineWidth = across * 0.022;
  g.lineCap = 'round';
  g.beginPath();
  for (const [x, y, u, v] of creases) {
    g.moveTo((x + PAGE.width / 2) * across, (PAGE.height / 2 - y) * down);
    g.lineTo((u + PAGE.width / 2) * across, (PAGE.height / 2 - v) * down);
  }
  g.stroke();
});

export function createPlane(texture) {
  const sheet = createSheet(PAGE.width, PAGE.height, KEEL), geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(sheet.position, 3));
  geometry.setAttribute('normal', new BufferAttribute(sheet.normal, 3));
  // Once the flaps are down, nobody can see their print, so they take their colour from the empty margin.
  const printed = sheet.uv, plain = Float32Array.from(printed);
  for (const i of sheet.flaps) plain.set([0.02, 0.98], i * 2);
  const uv = new BufferAttribute(Float32Array.from(printed), 2);
  let covered = false;
  geometry.setAttribute('uv', uv);
  geometry.setIndex(sheet.index);
  // It can fade away, so it is see-through from the start. Changing that later would take a new shader.
  const paper = { color: '#f7fbff', roughness: 0.86, emissive: '#ffffff', emissiveIntensity: 0.1, shadowSide: DoubleSide, transparent: true };
  const front = (map) => mesh(geometry, new MeshStandardMaterial({ ...paper, side: FrontSide, map, emissiveMap: map }));
  // Each fold has a print of its own. All of them are ready before anything moves, because drawing the page again
  // in the middle of a fold would stop everything for a moment.
  const prints = (fresh) => WORN.map((names) => (names.length ? wear(fresh, names.flatMap((name) => sheet.creases[name])) : fresh));
  const fronts = prints(texture).map(front);
  const object = new Group();
  const back = mesh(geometry, new MeshStandardMaterial({ ...paper, side: BackSide }), { cast: false });
  object.add(...fronts, back);
  return {
    object,
    /** Each value is an angle, or a pair of angles for the right and the left side. */
    fold({ corner, side, wing, half }) {
      const pair = (angle) => (Array.isArray(angle) ? angle : [angle, angle]);
      sheet.fold({ corner: pair(corner), side: pair(side), wing: pair(wing), half });
      const made = [corner, side, half].filter((angle) => Math.max(...pair(angle)) > CREASED).length;
      fronts.forEach((one, i) => { one.visible = i === made; });
      const down = [...pair(corner), ...pair(side)].every((angle) => angle > Math.PI - 0.02);
      if (down !== covered) {
        covered = down;
        uv.array.set(down ? plain : printed);
        uv.needsUpdate = true;
      }
      geometry.attributes.position.needsUpdate = geometry.attributes.normal.needsUpdate = true;
      geometry.computeBoundingSphere();
    },
    set opacity(amount) { for (const { material } of [...fronts, back]) material.opacity = amount; },
    set texture(next) {
      prints(next).forEach((map, i) => {
        const { material } = fronts[i];
        material.map?.dispose();
        material.map = material.emissiveMap = map;
        material.needsUpdate = true;
      });
    },
  };
}
