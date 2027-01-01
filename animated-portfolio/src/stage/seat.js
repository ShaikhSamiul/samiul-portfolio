// A folding theatre seat. One unit is 10 cm. It stands on y = 0 and faces +z.
import { CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Group, Matrix4, Shape, TubeGeometry, Vector3 } from 'three';
import { box, matte, merge, mesh, metal, once, padding, picture, roundedRect, slab, velvet } from './kit.js';

export const FOLDED = -1.22;
/** From the middle of the seat to the middle of its arm. */
export const ARM = 2.72;
const HINGE = [0, 3.5, -1.35];
const LEAN = -0.2;

/** The classic back: straight sides and an arched top. */
function backShape(width, height, rise, shoulder, foot = 0.35) {
  const w = width / 2, shape = new Shape();
  shape.moveTo(-w + foot, 0);
  shape.lineTo(w - foot, 0);
  shape.quadraticCurveTo(w, 0, w, foot);
  shape.lineTo(w, height - rise - shoulder);
  shape.bezierCurveTo(w, height - rise * 0.62, w - shoulder * 0.55, height - rise * 0.35, w - shoulder * 1.35, height - rise * 0.16);
  shape.bezierCurveTo(w * 0.4, height, -w * 0.4, height, -w + shoulder * 1.35, height - rise * 0.16);
  shape.bezierCurveTo(-w + shoulder * 0.55, height - rise * 0.35, -w, height - rise * 0.62, -w, height - rise - shoulder);
  shape.lineTo(-w, foot);
  shape.quadraticCurveTo(-w, 0, -w + foot, 0);
  return shape;
}

/** Cord sewn along an edge. */
function piping(shape, z, radius, detail) {
  const count = Math.round(90 * detail), points = shape.getSpacedPoints(count).slice(0, count).map((p) => new Vector3(p.x, p.y, z));
  return new TubeGeometry(new CatmullRomCurve3(points, true), Math.round(150 * detail), radius, detail < 1 ? 4 : 7, true);
}

/** The cast-iron side, seen from the side: a broad foot, a waist, and an arm at the top. */
function standShape() {
  const shape = new Shape();
  shape.moveTo(-1.75, 0);
  shape.lineTo(1.75, 0);
  shape.lineTo(1.75, 0.28);
  shape.bezierCurveTo(0.95, 0.5, 0.78, 1.4, 0.86, 2.5);
  shape.bezierCurveTo(0.95, 3.7, 1.5, 4.6, 1.95, 5.55);
  shape.lineTo(1.95, 5.78);
  shape.lineTo(-1.6, 5.78);
  shape.bezierCurveTo(-1.42, 4.4, -0.98, 3.4, -0.9, 2.4);
  shape.bezierCurveTo(-0.84, 1.4, -1.05, 0.5, -1.75, 0.28);
  shape.closePath();
  return shape;
}

const sideways = new Matrix4().makeRotationY(-Math.PI / 2);

/** The shapes, grouped by material. The hall draws fifty seats from one set. */
export function seatShapes({ detail = 1 } = {}) {
  const points = Math.round(120 * detail), rings = Math.round(9 * detail), corner = Math.max(2, Math.round(7 * detail)), curves = Math.max(4, Math.round(18 * detail));
  const lean = new Matrix4().makeRotationX(LEAN).setPosition(0, 3.55, -1.5);

  const back = backShape(4.7, 5.9, 0.75, 0.55);
  const backPad = padding(back, 0.85, { round: 0.34, bulge: 0.3, points, rings, corner });
  const backCord = piping(back, 0.06, 0.075, detail);
  const shell = slab(backShape(4.94, 6.12, 0.78, 0.6), 0.26, { bevel: 0.09, segments: detail < 1 ? 1 : 3, curves }).translate(0, -0.1, -0.52);

  // The cushion is modelled flat, with its hinge at the origin and its front towards +z.
  const cushionPad = padding(roundedRect(4.62, 4.1, 0.55), 1.12, { round: 0.42, bulge: 0.3, backBulge: 0.06, points, rings, corner });
  cushionPad.rotateX(-Math.PI / 2).translate(0, 0.72, 2.05);
  const cushionCord = piping(roundedRect(4.66, 4.14, 0.56), 0.05, 0.07, detail).rotateX(-Math.PI / 2).translate(0, 0.72, 2.05);
  const pan = slab(roundedRect(3.7, 3.1, 0.4), 0.14, { bevel: 0.05, segments: detail < 1 ? 1 : 2, curves }).rotateX(Math.PI / 2).translate(0, 0.09, 2.05);

  const stand = new ExtrudeGeometry(standShape(), { depth: 0.3, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: detail < 1 ? 1 : 3, curveSegments: curves });
  stand.translate(0, 0, -0.15).applyMatrix4(sideways);
  // One side, standing at x = 0. In a row, two neighbours share it.
  const side = [stand, box(0.72, 0.16, 3.8, { y: 0.08, radius: 0.06, segments: detail < 1 ? 1 : 3 })];
  if (detail === 1) for (const z of [-1.35, 1.35]) side.push(new CylinderGeometry(0.11, 0.13, 0.1, 6).translate(0, 0.21, z));
  side.push(new CylinderGeometry(0.34, 0.34, 0.68, Math.round(24 * detail)).rotateZ(Math.PI / 2).translate(0, HINGE[1] + 0.12, HINGE[2]));
  const arm = box(0.62, 0.42, 3.75, { y: 5.98, z: 0.2, radius: 0.2, segments: detail < 1 ? 2 : 5 });

  return {
    back: merge([backPad.applyMatrix4(lean), backCord.applyMatrix4(lean)]),
    shell: shell.applyMatrix4(lean),
    cushion: merge([cushionPad, cushionCord]),
    pan,
    side: merge(side),
    arm,
    plate: slab(roundedRect(1.02, 0.6, 0.3), 0.06, { bevel: 0.02, segments: detail < 1 ? 1 : 2, curves }).translate(0, 5.18, 0.74).applyMatrix4(lean),
    hinge: HINGE,
  };
}

function plateFace(label) {
  return picture(256, 150, (g, w, h) => {
    g.fillStyle = '#d9b45c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#2b1d08';
    g.font = '700 104px "Portfolio Sans", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, w / 2, h / 2 + 6);
  });
}

export const VELVET = '#b0121f';

/** The detailed shapes. The seat at the top of the page and the one in the hall share them. */
const detailed = once(() => {
  const shapes = seatShapes(), { uv, position } = shapes.plate.attributes;
  // The plate's own coordinates become the picture's.
  shapes.plate.computeBoundingBox();
  const { min, max } = shapes.plate.boundingBox;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (position.getX(i) - min.x) / (max.x - min.x), (position.getY(i) - min.y) / (max.y - min.y));
  return shapes;
});

export function createSeat({ label = 'C4' } = {}) {
  const shapes = detailed();
  const red = velvet(VELVET, '#ff6f61');
  const iron = matte('#34393e', { roughness: 0.46, metalness: 0.5 });
  const wood = matte('#6b3c20', { roughness: 0.42 });
  const seat = new Group();
  const cushion = new Group();
  cushion.position.set(...shapes.hinge);
  cushion.add(mesh(shapes.cushion, red), mesh(shapes.pan, wood));
  const face = metal('#ffffff', { map: plateFace(label), roughness: 0.38, metalness: 0.75 });
  seat.add(mesh(shapes.back, red), mesh(shapes.shell, wood), mesh(shapes.plate, face), cushion);
  for (const x of [-ARM, ARM]) {
    const side = mesh(shapes.side, iron), arm = mesh(shapes.arm, wood);
    side.position.x = arm.position.x = x;
    seat.add(side, arm);
  }

  return {
    object: seat,
    velvet: red,
    /** 0 is folded up, 1 is ready to sit on. */
    set open(amount) { cushion.rotation.x = FOLDED * (1 - amount); },
    get open() { return 1 - cushion.rotation.x / FOLDED; },
  };
}
