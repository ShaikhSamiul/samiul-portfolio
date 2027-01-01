// A graphics card with three fans. One unit is 10 cm. Its middle is at the origin and its fans face +z.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Path, RingGeometry, Shape, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { box, lerp, matte, merge, mesh, metal, once, picture, slab } from './kit.js';

const CARD = { length: 3.24, height: 1.34, depth: 0.58 };
const FANS = [-1.03, 0, 1.03];
const RADIUS = 0.475;
const BODY = '#3a3f45', STRIPE = '#ffd83a';

/** One curved blade, wide at the tip and twisted towards the air. */
function blade(angle) {
  const across = 5, along = 9, points = [], index = [];
  for (let i = 0; i <= along; i += 1) {
    const t = i / along, r = lerp(0.145, RADIUS - 0.012, t);
    const sweep = 0.5 * t ** 1.4, chord = lerp(0.62, 0.5, t), pitch = lerp(0.075, 0.042, t);
    for (let j = 0; j <= across; j += 1) {
      const s = j / across - 0.5, a = angle + sweep + s * chord;
      points.push(Math.cos(a) * r, Math.sin(a) * r, -s * pitch * 2 - (s * s) * 0.05);
    }
  }
  for (let i = 0; i < along; i += 1) {
    for (let j = 0; j < across; j += 1) {
      const a = i * (across + 1) + j, b = a + 1, c = a + across + 1, d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((points.length / 3) * 2), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

export function fanShapes(blades = 11) {
  const parts = Array.from({ length: blades }, (_, i) => blade((i / blades) * Math.PI * 2));
  parts.push(new CylinderGeometry(0.15, 0.17, 0.1, 40).rotateX(Math.PI / 2));
  parts.push(new TorusGeometry(RADIUS - 0.008, 0.011, 8, 72));
  return merge(parts);
}

function hubFace() {
  return picture(128, 128, (g) => {
    g.fillStyle = '#1c1e21';
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = STRIPE;
    g.font = '900 86px "Portfolio Sans", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('S', 64, 70);
  });
}

/** The front: a long plate with cut corners and three round openings. */
function shroudShape({ length, height }) {
  const x = length / 2, y = height / 2, c = 0.16, shape = new Shape();
  shape.moveTo(-x + 0.05, -y);
  shape.lineTo(x - c * 1.6, -y);
  shape.lineTo(x, -y + c * 1.2);
  shape.lineTo(x, y - c * 0.6);
  shape.lineTo(x - c * 0.8, y);
  shape.lineTo(-x + 0.05, y);
  shape.lineTo(-x, y - 0.05);
  shape.lineTo(-x, -y + 0.05);
  shape.closePath();
  for (const at of FANS) {
    const hole = new Path();
    hole.absarc(at, 0, RADIUS + 0.014, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  return shape;
}

/** Raised panels between the fans, cut to follow their curve. */
function facets(side) {
  const list = [];
  for (const [left, right] of [[FANS[0], FANS[1]], [FANS[1], FANS[2]]]) {
    const middle = (left + right) / 2, top = side * 0.6, inner = side * 0.24, shape = new Shape();
    shape.moveTo(middle - 0.27, top);
    shape.lineTo(middle + 0.27, top);
    shape.lineTo(middle + 0.045, inner);
    shape.lineTo(middle - 0.045, inner);
    shape.closePath();
    list.push(slab(shape, 0.05, { bevel: 0.014 }));
  }
  return list;
}

/** The name along the top edge, the side you see through a PC's window. */
function edgeFace() {
  return picture(1024, 96, (g, w, h) => {
    g.fillStyle = BODY;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e9edf0';
    g.font = '700 58px "Portfolio Sans", sans-serif';
    g.textBaseline = 'middle';
    g.fillText('AMS', 60, h / 2 + 4);
    g.fillStyle = STRIPE;
    g.fillRect(60 + g.measureText('AMS').width + 26, h / 2 - 5, 210, 10);
  });
}

/** All shapes and pictures. The card at the top of the page and the one in the computer share them. */
const shapes = once(() => {
  const { length, height, depth } = CARD, front = depth / 2, behind = -front + 0.075;
  // The heatsink is a stack of thin plates with pipes running through it.
  const pipes = [-0.36, -0.14, 0.12, 0.35].map((y, i) => new TubeGeometry(new CatmullRomCurve3([
    new Vector3(-length / 2 + 0.2, y, -0.02), new Vector3(0, y, -0.02), new Vector3(length / 2 - 0.12, y, -0.02), new Vector3(length / 2 - 0.02, y, -0.07 - (i % 2) * 0.02), new Vector3(length / 2 - 0.1, y, -0.15),
  ]), 48, 0.034, 10));
  const contacts = [];
  for (let i = 0; i < 44; i += 1) if (i !== 6 && i !== 7) contacts.push(box(0.014, 0.085, 0.022, { x: -1.02 + i * 0.0215, y: -height / 2 - 0.045, z: behind, radius: 0.002, segments: 1 }));

  // The metal plate on the back.
  const back = new Shape(), x = length / 2 - 0.03, y = height / 2 - 0.03;
  back.moveTo(-x, -y);
  back.lineTo(x - 0.2, -y);
  back.lineTo(x, -y + 0.2);
  back.lineTo(x, y - 0.1);
  back.lineTo(x - 0.1, y);
  back.lineTo(-x, y);
  back.closePath();
  for (let i = 0; i < 9; i += 1) {
    const slot = new Path(), left = 0.55 + i * 0.095;
    slot.moveTo(left, -0.36);
    slot.lineTo(left + 0.045, -0.36);
    slot.lineTo(left + 0.045 + 0.1, 0.36);
    slot.lineTo(left + 0.1, 0.36);
    slot.closePath();
    back.holes.push(slot);
  }

  const edge = box(2.1, 0.012, 0.19, { x: -0.4, y: height / 2 - 0.004, z: front - 0.17, radius: 0.003, segments: 1 }), { uv, position } = edge.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (position.getX(i) + 1.45) / 2.1, 1 - (position.getZ(i) - (front - 0.265)) / 0.19);

  return {
    // The shroud folds over the top and bottom edges.
    shroud: merge([
      slab(shroudShape(CARD), 0.13, { bevel: 0.022, segments: 3, curves: 56 }).translate(0, 0, front - 0.065),
      box(length - 0.24, 0.045, 0.2, { x: -0.1, y: height / 2 - 0.03, z: front - 0.18, radius: 0.015 }),
      box(length - 0.34, 0.045, 0.2, { x: -0.13, y: -height / 2 + 0.03, z: front - 0.18, radius: 0.015 }),
    ]),
    panels: merge([...facets(1), ...facets(-1)]).translate(0, 0, front + 0.008),
    // A coloured line across two of the panels.
    accent: merge([[-0.49, 0.5], [0.49, -0.5]].map(([ax, ay]) => box(0.3, 0.028, 0.02, { x: ax, y: ay, z: front + 0.036, radius: 0.006 }))),
    plate: new BoxGeometry(0.0085, height - 0.16, depth - 0.24),
    pipes: merge(pipes),
    board: box(length - 0.42, height - 0.2, 0.018, { x: -0.18, y: -0.02, z: behind, radius: 0.004 }),
    contacts: merge(contacts),
    comb: box(0.98, 0.09, 0.016, { x: -0.55, y: -height / 2 - 0.05, z: behind, radius: 0.004 }),
    back: slab(back, 0.03, { bevel: 0.006 }).translate(0, 0, -front + 0.018),
    // The bracket with its sockets, which shows at the back of the PC.
    bracket: merge([
      box(0.02, height + 0.14, depth - 0.04, { x: -length / 2 - 0.03, y: 0.03, radius: 0.006 }),
      box(0.13, 0.022, depth - 0.04, { x: -length / 2 - 0.085, y: height / 2 + 0.09, radius: 0.006 }),
    ]),
    sockets: merge([-0.42, -0.14, 0.14, 0.42].map((py) => box(0.03, 0.17, 0.07, { x: -length / 2 - 0.036, y: py, z: 0.1, radius: 0.012 }))),
    plug: box(0.34, 0.09, 0.12, { x: 0.62, y: height / 2 + 0.02, z: -0.12, radius: 0.012 }),
    edge,
    edgeFace: edgeFace(),
    fan: fanShapes(),
    cap: new RingGeometry(0, 0.118, 40).translate(0, 0, 0.0515),
    capFace: hubFace(),
  };
});

export function createCard() {
  const { length, depth } = CARD, parts = shapes(), card = new Group();
  const add = (shape, material, options) => card.add(mesh(shape, material, options));
  const dark = matte('#141517', { roughness: 0.7 }), green = matte('#101a17', { roughness: 0.55 });
  add(parts.shroud, matte(BODY, { roughness: 0.5, metalness: 0.15 }));
  add(parts.panels, matte('#565c63', { roughness: 0.4, metalness: 0.3 }));
  add(parts.accent, matte(STRIPE, { roughness: 0.5 }), { cast: false });
  add(parts.pipes, metal('#d58d62', { roughness: 0.28 }));
  add(parts.board, green);
  add(parts.comb, green);
  add(parts.contacts, metal('#e3b04b', { roughness: 0.25 }), { cast: false });
  add(parts.back, matte('#33373c', { roughness: 0.38, metalness: 0.7 }));
  add(parts.bracket, metal('#c3c8cd', { roughness: 0.36 }));
  add(parts.sockets, dark, { cast: false });
  add(parts.plug, dark);
  add(parts.edge, matte('#ffffff', { map: parts.edgeFace, roughness: 0.5 }), { cast: false });

  const count = 74, fins = new InstancedMesh(parts.plate, metal('#b4bac0', { roughness: 0.42 }), count), at = new Matrix4();
  for (let i = 0; i < count; i += 1) fins.setMatrixAt(i, at.makeTranslation(lerp(-length / 2 + 0.12, length / 2 - 0.1, i / (count - 1)), 0, -0.035));
  fins.castShadow = fins.receiveShadow = true;
  card.add(fins);

  const fanSkin = matte('#4a4f56', { roughness: 0.42, side: DoubleSide }), cap = matte('#ffffff', { map: parts.capFace, roughness: 0.45 });
  const fans = FANS.map((fx, i) => {
    const fan = new Group();
    fan.position.set(fx, 0, depth / 2 - 0.075);
    fan.add(mesh(parts.fan, fanSkin), mesh(parts.cap, cap, { cast: false }));
    fan.rotation.z = i * 0.7;
    card.add(fan);
    return fan;
  });

  return {
    object: card,
    /** Turns the fans. The middle one runs the other way, as on many real cards. */
    spin(angle) { fans.forEach((fan, i) => { fan.rotation.z += (i === 1 ? angle : -angle); }); },
  };
}
