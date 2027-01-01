// A computer that can be put together part by part. One unit is 10 cm.
// The cabinet stands on y = 0 with its open side towards +z, its back on the left and its front on the right.
import {
  BoxGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Path, RingGeometry, Shape, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { createCard, fanShapes } from './card.js';
import { box, lerp, matte, merge, mesh, metal, once, picture, roundedRect, slab } from './kit.js';

const CASE = { length: 4.6, height: 4.75, depth: 2.2 };
const WALL = 0.045;
const TRAY = -CASE.depth / 2 + 0.24;
const BOARD = { width: 2.44, height: 3.05, x: -0.86, y: 2.95, z: TRAY + 0.08 };
const SOCKET = [BOARD.x - 0.1, BOARD.y + 0.62];
const TOP = BOARD.z + 0.02;

const disc = (radius, depth, sides = 40) => new CylinderGeometry(radius, radius, depth, sides).rotateX(Math.PI / 2);

const FAN = 1.2;
const fanParts = once(() => {
  const outline = roundedRect(FAN, FAN, 0.12), hole = new Path(), scale = (FAN * 0.46) / 0.475;
  hole.absarc(0, 0, FAN * 0.468, 0, Math.PI * 2, true);
  outline.holes.push(hole);
  return {
    frame: merge([0.1, -0.1].map((z) => slab(outline, 0.05, { bevel: 0.012, curves: 40 }).translate(0, 0, z))),
    ring: new CylinderGeometry(FAN * 0.482, FAN * 0.482, 0.2, 56, 1, true).rotateX(Math.PI / 2),
    blades: fanShapes(9).scale(scale, scale, scale * 1.4),
    light: new TorusGeometry(FAN * 0.472, 0.014, 8, 72).translate(0, 0, 0.12),
  };
});

/** A square fan: a frame with a round opening, and blades that turn on their own. */
function createFan({ frame = '#f2f4f5', blades = '#dfe4e7' } = {}) {
  const parts = fanParts(), fan = new Group(), turning = new Group();
  turning.add(mesh(parts.blades, matte(blades, { roughness: 0.5, side: DoubleSide })));
  const light = new MeshBasicMaterial({ color: '#ffd83a', transparent: true, opacity: 0 });
  fan.add(mesh(parts.frame, matte(frame, { roughness: 0.55 })), mesh(parts.ring, matte(frame, { roughness: 0.6, side: DoubleSide })), turning, mesh(parts.light, light, { cast: false, receive: false }));
  return { object: fan, turning, light };
}

/** The cabinet, without its glass side. */
function createCabinet() {
  const { length, height, depth } = CASE, cabinet = new Group();
  const paint = matte('#eef1f3', { roughness: 0.48 }), inside = matte('#dfe4e8', { roughness: 0.6 });
  const back = -length / 2, front = length / 2;

  const shell = [
    box(length, WALL, depth, { y: 0.16, radius: 0.015 }),
    box(length, WALL, depth, { y: height, radius: 0.015 }),
    // Rails along the open side keep the outline crisp.
    box(length, 0.1, 0.05, { y: 0.19, z: depth / 2 - 0.02, radius: 0.015 }),
    box(length, 0.1, 0.05, { y: height - 0.03, z: depth / 2 - 0.02, radius: 0.015 }),
  ];
  for (const x of [back + 0.5, front - 0.5]) for (const z of [-0.8, 0.8]) shell.push(box(0.5, 0.14, 0.2, { x, y: 0.07, z, radius: 0.04 }));
  cabinet.add(mesh(merge(shell), paint));

  // The wall the motherboard is screwed to, with openings for cables.
  const tray = new Shape();
  tray.moveTo(back, 0.16);
  tray.lineTo(front, 0.16);
  tray.lineTo(front, height);
  tray.lineTo(back, height);
  tray.closePath();
  const cut = (x, y, w, h, r = 0.09) => {
    const hole = new Path();
    const points = roundedRect(w, h, r).getPoints(6).reverse();
    points.forEach((p, i) => (i ? hole.lineTo(p.x + x, p.y + y) : hole.moveTo(p.x + x, p.y + y)));
    tray.holes.push(hole);
  };
  cut(0.62, 3.75, 0.2, 0.95);
  cut(0.62, 2.35, 0.2, 0.95);
  cut(-0.9, 1.14, 1.5, 0.18);
  cabinet.add(mesh(slab(tray, WALL, { bevel: 0.008 }).translate(0, 0, TRAY - 0.03), inside));
  cabinet.add(mesh(new BoxGeometry(length - 0.02, height - 0.2, 0.01).translate(0, height / 2 + 0.08, -depth / 2 + 0.01), matte('#b9c2c9')));

  // The back, with openings for the sockets, the fan and the cards.
  const rear = new Shape(), half = depth / 2;
  rear.moveTo(-half, 0.16);
  rear.lineTo(half, 0.16);
  rear.lineTo(half, height);
  rear.lineTo(-half, height);
  rear.closePath();
  const vent = new Path();
  vent.absarc(0.16, 3.92, 0.56, 0, Math.PI * 2, true);
  rear.holes.push(vent);
  for (let i = 0; i < 6; i += 1) {
    const slot = new Path(), y = 1.52 + i * 0.205;
    slot.moveTo(-0.42, y);
    slot.lineTo(-0.42, y + 0.1);
    slot.lineTo(0.62, y + 0.1);
    slot.lineTo(0.62, y);
    slot.closePath();
    rear.holes.push(slot);
  }
  cabinet.add(mesh(slab(rear, WALL, { bevel: 0.008, curves: 40 }).rotateY(-Math.PI / 2).translate(back, 0, 0), paint));

  // The front: a frame around fine steel mesh.
  const face = roundedRect(depth, height - 0.14, 0.07), window = new Path();
  roundedRect(depth - 0.26, height - 0.42, 0.05).getPoints(6).reverse().forEach((p, i) => (i ? window.lineTo(p.x, p.y) : window.moveTo(p.x, p.y)));
  face.holes.push(window);
  cabinet.add(mesh(slab(face, 0.1, { bevel: 0.02 }).rotateY(Math.PI / 2).translate(front + 0.05, height / 2 + 0.09, 0), paint));
  const holes = picture(64, 64, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#000000';
    for (const [x, y] of [[16, 16], [48, 16], [0, 48], [32, 48], [64, 48]]) {
      g.beginPath();
      g.arc(x, y, 11, 0, Math.PI * 2);
      g.fill();
    }
  }, { repeat: true, color: false });
  holes.repeat.set(13, 29);
  const net = matte('#e6eaed', { alphaMap: holes, alphaTest: 0.42, side: DoubleSide, roughness: 0.5, metalness: 0.2 });
  cabinet.add(mesh(new BoxGeometry(0.012, height - 0.36, depth - 0.2).translate(front + 0.04, height / 2 + 0.09, 0), net));

  const fans = [0.92, 2.18, 3.44].map((y) => {
    const fan = createFan();
    fan.object.rotation.y = Math.PI / 2;
    fan.object.position.set(front - 0.17, y + 0.12, 0.02);
    cabinet.add(fan.object);
    return fan;
  });
  const rearFan = createFan();
  rearFan.object.rotation.y = Math.PI / 2;
  rearFan.object.position.set(back + 0.18, 3.92, 0.16);
  cabinet.add(rearFan.object);
  fans.push(rearFan);

  const power = mesh(new CylinderGeometry(0.075, 0.075, 0.03, 32).translate(front - 0.28, height + 0.03, 0.72), metal('#c9ced2', { roughness: 0.3 }));
  cabinet.add(power);
  return { object: cabinet, fans, power };
}

/** Copper lines and printed labels. */
function boardFace() {
  return picture(1024, 1280, (g, w, h) => {
    g.fillStyle = '#15191c';
    g.fillRect(0, 0, w, h);
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(120, 138, 146, 0.17)';
    const wires = (x, y, dx, dy, count, gap, bendAt) => {
      for (let i = 0; i < count; i += 1) {
        const o = i * gap;
        g.beginPath();
        g.moveTo(x + (dx ? 0 : o), y + (dx ? o : 0));
        g.lineTo(x + (dx ? dx * bendAt : o), y + (dx ? o : dy * bendAt));
        g.lineTo(x + (dx ? dx * bendAt + 60 : o + 60), y + (dx ? o + 60 : dy * bendAt + 60));
        g.lineTo(x + (dx || o + 60), y + (dx ? o + 60 : dy));
        g.stroke();
      }
    };
    wires(560, 170, 200, 0, 34, 9, 0.45);
    wires(330, 560, 0, 330, 30, 10, 0.4);
    wires(640, 700, 0, 380, 22, 10, 0.5);
    wires(90, 820, 420, 0, 14, 9, 0.6);
    g.fillStyle = 'rgba(214, 224, 229, 0.75)';
    g.font = '600 20px "Portfolio Sans", sans-serif';
    [['ATX12V', 60, 42], ['DDR5_A1  A2  B1  B2', 716, 108], ['M2_1', 330, 742], ['PCIE_1', 60, 846], ['PCIE_2', 60, 1050], ['FRONT PANEL', 760, 1250]].forEach(([text, x, y]) => g.fillText(text, x, y));
    g.fillStyle = 'rgba(214, 224, 229, 0.4)';
    for (let i = 0; i < 260; i += 1) {
      const x = 40 + ((i * 197) % (w - 80)), y = 40 + ((i * 331) % (h - 80));
      g.fillRect(x, y, 9, 4);
      g.fillStyle = i % 3 ? 'rgba(170, 146, 104, 0.6)' : 'rgba(214, 224, 229, 0.4)';
    }
  });
}

function createBoard() {
  const { width, height } = BOARD, board = new Group(), w = width / 2, h = height / 2;
  const sheet = mesh(new BoxGeometry(width, height, 0.03), [0, 1, 2, 3, 4, 5].map((i) => matte('#ffffff', i === 4 ? { map: boardFace(), roughness: 0.55 } : { color: '#101416' })));
  board.add(sheet);
  const dark = matte('#1c2023', { roughness: 0.55 }), alloy = metal('#9aa3aa', { roughness: 0.38 }), steel = metal('#d6dadd', { roughness: 0.28 });
  const sx = SOCKET[0] - BOARD.x, sy = SOCKET[1] - BOARD.y;

  // Cooling blocks around the socket, cut into ribs.
  const blocks = [];
  for (let i = 0; i < 9; i += 1) blocks.push(box(0.24, 0.085, 0.26, { x: -w + 0.52, y: sy - 0.44 + i * 0.11, z: 0.14, radius: 0.012, segments: 2 }));
  for (let i = 0; i < 9; i += 1) blocks.push(box(0.085, 0.2, 0.26, { x: sx - 0.44 + i * 0.11, y: h - 0.17, z: 0.14, radius: 0.012, segments: 2 }));
  blocks.push(box(0.62, 0.62, 0.09, { x: w - 0.52, y: -h + 0.56, z: 0.06, radius: 0.03 }));
  board.add(mesh(merge(blocks), alloy));

  const plastic = [
    box(0.36, 1.32, 0.42, { x: -w + 0.2, y: h - 0.74, z: 0.22, radius: 0.03 }),
    box(0.11, 0.6, 0.13, { x: w - 0.1, y: sy + 0.1, z: 0.08, radius: 0.012 }),
    box(0.3, 0.13, 0.13, { x: -w + 0.7, y: h - 0.06, z: 0.08, radius: 0.012 }),
    box(1.6, 0.09, 0.1, { x: -w + 1.06, y: -0.53, z: 0.06, radius: 0.012 }),
    box(1.6, 0.09, 0.1, { x: -w + 1.06, y: -1.14, z: 0.06, radius: 0.012 }),
    box(0.24, 0.1, 0.1, { x: w - 0.08, y: -h + 1.1, z: 0.06, radius: 0.01 }),
    box(0.4, 0.07, 0.08, { x: w - 0.3, y: -h + 0.08, z: 0.05, radius: 0.01 }),
  ];
  for (let i = 0; i < 4; i += 1) plastic.push(box(0.062, 1.36, 0.075, { x: 0.52 + i * 0.105, y: sy, z: 0.05, radius: 0.008, segments: 1 }));
  board.add(mesh(merge(plastic), dark));

  const bright = [
    box(0.56, 0.66, 0.035, { x: sx, y: sy, z: 0.03, radius: 0.012 }),
    box(0.02, 0.56, 0.02, { x: sx + 0.32, y: sy, z: 0.05, radius: 0.008 }),
    box(1.62, 0.012, 0.085, { x: -w + 1.06, y: -0.482, z: 0.06, radius: 0.003, segments: 1 }),
    box(1.62, 0.012, 0.085, { x: -w + 1.06, y: -0.578, z: 0.06, radius: 0.003, segments: 1 }),
  ];
  for (const x of [-w + 0.08, 0.32, w - 0.06]) for (const y of [h - 0.08, 0.02, -h + 0.08]) bright.push(disc(0.045, 0.02, 20).translate(x, y, 0.022));
  board.add(mesh(merge(bright), steel));
  board.add(mesh(box(0.42, 0.42, 0.03, { x: sx, y: sy, z: 0.035, radius: 0.004 }), matte('#2b2a24', { roughness: 0.7 })));

  // Small round capacitors and square coils next to the cooling blocks.
  const cans = new InstancedMesh(disc(0.032, 0.09, 18), metal('#cfd4d8', { roughness: 0.32 }), 22), at = new Matrix4();
  for (let i = 0; i < 22; i += 1) {
    const [x, y] = i < 9 ? [-w + 0.74, sy - 0.44 + i * 0.11] : i < 17 ? [sx - 0.4 + (i - 9) * 0.11, h - 0.37] : [w - 0.95, -h + 0.32 + (i - 17) * 0.12];
    cans.setMatrixAt(i, at.makeTranslation(x, y, 0.06));
  }
  cans.castShadow = cans.receiveShadow = true;
  board.add(cans);
  board.add(mesh(box(0.8, 0.22, 0.045, { x: sx + 0.02, y: -0.16, z: 0.035, radius: 0.012 }), matte('#262b2f', { roughness: 0.5 })));
  return board;
}

/** A picture for each option, and a way to switch between them. */
function choices(material, pictures) {
  material.map = pictures[0];
  return (index) => { material.map = pictures[index] ?? pictures[0]; };
}

function createProcessor() {
  const chip = new Group();
  chip.add(mesh(box(0.4, 0.4, 0.022, { radius: 0.006 }), matte('#1f3b30', { roughness: 0.5 })));
  const lid = roundedRect(0.33, 0.33, 0.03);
  const name = (cores, socket) => picture(256, 256, (g) => {
    g.fillStyle = '#c4c9cd';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#454c52';
    g.font = '700 44px "Portfolio Sans", sans-serif';
    g.textAlign = 'center';
    g.fillText(cores, 128, 122);
    g.font = '500 32px "Portfolio Sans", sans-serif';
    g.fillText(socket, 128, 166);
  });
  const face = slab(lid, 0.032, { bevel: 0.008 }).translate(0, 0, 0.026);
  const uv = face.attributes.uv, p = face.attributes.position;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, p.getX(i) / 0.33 + 0.5, p.getY(i) / 0.33 + 0.5);
  const lidSkin = metal('#ffffff', { roughness: 0.34, metalness: 0.85 });
  chip.add(mesh(face, lidSkin));
  return { object: chip, variant: choices(lidSkin, [name('8 cores', 'AM5'), name('14 cores', 'LGA1851')]) };
}

function createMemory() {
  const pair = new Group(), black = matte('#23272b', { roughness: 0.4, metalness: 0.35 });
  const body = [], lines = [], green = [];
  for (const x of [0.105, 0.315]) {
    green.push(box(0.014, 1.33, 0.32, { x, z: 0.13, radius: 0.003, segments: 1 }));
    const side = new Shape();
    side.moveTo(-0.66, 0.02);
    side.lineTo(0.66, 0.02);
    side.lineTo(0.66, 0.34);
    side.lineTo(0.5, 0.42);
    side.lineTo(-0.5, 0.42);
    side.lineTo(-0.66, 0.34);
    side.closePath();
    // Drawn lying down, then stood up so that its length runs along y and its height towards you.
    body.push(slab(side, 0.07, { bevel: 0.012 }).applyMatrix4(new Matrix4().makeBasis(new Vector3(0, 1, 0), new Vector3(0, 0, 1), new Vector3(1, 0, 0))).translate(x, 0, 0.02));
    lines.push(box(0.03, 0.86, 0.014, { x, z: 0.445, radius: 0.005, segments: 1 }));
  }
  pair.add(mesh(merge(body), black), mesh(merge(green), matte('#0f1c18')));
  const light = new MeshBasicMaterial({ color: '#c9ced2' });
  pair.add(mesh(merge(lines), light, { cast: false }));
  return { object: pair, light };
}

function createStorage() {
  const drive = new Group();
  const face = picture(512, 140, (g, w, h) => {
    g.fillStyle = '#1b1f23';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#eef1f3';
    g.font = '700 46px "Portfolio Sans", sans-serif';
    g.textBaseline = 'middle';
    g.fillText('1 TB', 40, h / 2 + 3);
    g.fillStyle = '#8f999f';
    g.font = '500 28px "Portfolio Sans", sans-serif';
    g.fillText('NVMe', 172, h / 2 + 5);
  });
  const skin = matte('#ffffff', { map: face, roughness: 0.4 }), edge = matte('#15191c');
  drive.add(mesh(new BoxGeometry(0.8, 0.22, 0.05), [edge, edge, edge, edge, skin, edge]));
  drive.add(mesh(box(0.03, 0.2, 0.01, { x: -0.41, z: -0.015, radius: 0.002, segments: 1 }), metal('#e3b04b', { roughness: 0.3 }), { cast: false }));
  return drive;
}

function createCooler() {
  const cooler = new Group(), alloy = metal('#c4cad0', { roughness: 0.36 }), dark = matte('#24282c', { roughness: 0.42, metalness: 0.3 });
  const count = 40, plate = new BoxGeometry(0.52, 1.24, 0.009);
  const fins = new InstancedMesh(plate, alloy, count), at = new Matrix4();
  for (let i = 0; i < count; i += 1) fins.setMatrixAt(i, at.makeTranslation(0, 0, lerp(0.36, 1.42, i / (count - 1))));
  fins.castShadow = fins.receiveShadow = true;
  cooler.add(fins);
  const pipes = [], tips = [];
  for (const y of [-0.42, -0.14, 0.14, 0.42]) for (const x of [-0.1, 0.1]) {
    pipes.push(new TubeGeometry(new CatmullRomCurve3([new Vector3(x * 0.6, y * 0.3, 0.06), new Vector3(x, y * 0.8, 0.14), new Vector3(x, y, 0.32), new Vector3(x, y, 0.9), new Vector3(x, y, 1.47)]), 30, 0.03, 10));
    tips.push(disc(0.03, 0.05, 18).translate(x, y, 1.49));
  }
  cooler.add(mesh(merge([...pipes, ...tips]), metal('#d58d62', { roughness: 0.26 })));
  cooler.add(mesh(box(0.42, 0.42, 0.09, { z: 0.06, radius: 0.012 }), alloy));
  cooler.add(mesh(slab(roundedRect(0.54, 1.26, 0.07), 0.05, { bevel: 0.016 }).translate(0, 0, 1.45), dark));
  cooler.add(mesh(box(0.035, 0.7, 0.012, { z: 1.479, radius: 0.004, segments: 1 }), matte('#ffd83a', { roughness: 0.5 }), { cast: false }));
  const fan = createFan({ frame: '#24282c', blades: '#3b4147' });
  fan.object.rotation.y = Math.PI / 2;
  fan.object.position.set(0.4, 0, 0.84);
  cooler.add(fan.object);
  return { object: cooler, fan };
}

function createPower() {
  const unit = new Group(), { x, y, z } = { x: 1.5, y: 0.86, z: 1.5 };
  unit.add(mesh(box(x, y, z, { radius: 0.03 }), matte('#1e2225', { roughness: 0.5, metalness: 0.3 })));
  const label = (watts) => picture(640, 340, (g, w, h) => {
    g.fillStyle = '#262b2f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2f4f5';
    g.font = '800 132px "Portfolio Sans", sans-serif';
    g.textBaseline = 'middle';
    g.fillText(watts, 44, h / 2 + 6);
    const wide = g.measureText(watts).width;
    g.font = '500 60px "Portfolio Sans", sans-serif';
    g.fillText('watts', 66 + wide, h / 2 + 30);
    g.fillStyle = '#ffd83a';
    g.fillRect(44, h - 44, w - 88, 9);
  });
  const front = matte('#ffffff', { roughness: 0.5 }), edge = matte('#262b2f');
  const face = mesh(new BoxGeometry(1.22, 0.65, 0.012).translate(0, 0, z / 2 + 0.004), [edge, edge, edge, edge, front, edge], { cast: false });
  unit.add(face);
  const sockets = [];
  for (let i = 0; i < 6; i += 1) sockets.push(box(0.02, 0.14, 0.2, { x: x / 2 + 0.006, y: i % 2 ? 0.16 : -0.12, z: -0.5 + Math.floor(i / 2) * 0.32, radius: 0.006, segments: 1 }));
  unit.add(mesh(merge(sockets), matte('#0e1012'), { cast: false }));
  unit.add(mesh(new RingGeometry(0.1, 0.52, 48).rotateX(-Math.PI / 2).translate(0, y / 2 + 0.003, 0), matte('#0f1214', { roughness: 0.7 }), { cast: false }));
  return { object: unit, variant: choices(front, [label('750'), label('450')]) };
}

/** Cables that grow from the power supply to the parts when everything fits. */
function createCables() {
  const group = new Group(), skin = matte('#f4f6f7', { roughness: 0.7 }), wires = [];
  const bundle = (points, count, gap, along) => {
    for (let i = 0; i < count; i += 1) {
      const o = (i - (count - 1) / 2) * gap;
      const curve = new CatmullRomCurve3(points.map(([x, y, z, spread = 1]) => new Vector3(x + along[0] * o * spread, y + along[1] * o * spread, z + along[2] * o * spread)));
      const wire = mesh(new TubeGeometry(curve, 64, 0.021, 6), skin);
      wire.geometry.setDrawRange(0, 0);
      wires.push(wire);
      group.add(wire);
    }
  };
  // The board's wide plug, then the card's.
  bundle([[-0.66, 0.74, -0.2, 0.8], [0.1, 0.8, -0.1], [0.72, 1.3, -0.12], [0.86, 2.3, -0.3], [0.78, 3.2, -0.28], [0.5, 3.62, -0.34], [0.27, 3.67, -0.6]], 9, 0.058, [0, 1, 0]);
  bundle([[-0.66, 0.6, 0.36, 0.7], [0.3, 0.52, 0.72], [0.98, 1.02, 0.98], [0.94, 1.78, 1.12], [0.34, 2.26, 1.06], [0.04, 2.28, 0.74]], 6, 0.05, [0.75, 0.25, 0]);
  return {
    object: group,
    set length(amount) {
      for (const wire of wires) {
        const total = wire.geometry.index.count, ring = 6 * 6;
        wire.geometry.setDrawRange(0, Math.round((total * amount) / ring) * ring);
        wire.visible = amount > 0.001;
      }
    },
  };
}

/**
 * Every part with the place it belongs. `from` is where it waits, seen from its place.
 * The order is the order in which you would really build it. `pause` is called between two parts, because this takes a while.
 */
export async function createComputer(pause) {
  const root = new Group(), made = [];
  // The fans come first, because several parts have them.
  for (const build of [fanParts, createCabinet, createPower, createBoard, createProcessor, createMemory, createStorage, createCooler, createCard, createCables]) {
    made.push(build());
    await pause();
  }
  const [, cabinet, power, board, processor, memory, drive, cooler, card, cables] = made;
  const [sx, sy] = SOCKET;
  const parts = {
    cabinet: { object: cabinet.object, place: [0, 0, 0], from: [0, 7, 0], hover: [0, 1, 0] },
    power: { object: power.object, variant: power.variant, place: [-CASE.length / 2 + 0.86, 0.63, 0.02], from: [0.4, 0.5, 6], hover: [0, 0, 2.1] },
    motherboard: { object: board, place: [BOARD.x, BOARD.y, BOARD.z], from: [1.6, 0.8, 6], hover: [0.2, 0, 1.9] },
    processor: { object: processor.object, variant: processor.variant, place: [sx, sy, TOP + 0.045], from: [0.6, 1.8, 5], hover: [0, 0, 1.1] },
    memory: { object: memory.object, variant: (index) => memory.object.scale.set(1, 1, index ? 0.72 : 1), place: [BOARD.x + 0.52, sy, TOP + 0.04], from: [2, 1.4, 5], hover: [0, 0, 0.9] },
    storage: { object: drive, place: [sx + 0.02, BOARD.y - 0.16, TOP + 0.075], from: [1.8, -1, 5], hover: [0.4, 0, 0.8] },
    cooler: { object: cooler.object, place: [sx, sy, TOP + 0.05], from: [-0.6, 1.4, 6], hover: [0, 0, 1.6] },
    graphics: { object: card.object, variant: (index) => card.object.scale.set(index ? 1.105 : 1, 1, 1), place: [-CASE.length / 2 + 1.72, BOARD.y - 0.79, TOP + 0.76], from: [1.4, -0.6, 6.4], hover: [0, 0, 1.9], turn: [Math.PI / 2, 0, 0] },
  };
  for (const part of Object.values(parts)) {
    part.object.position.set(...part.place);
    if (part.turn) part.object.rotation.set(...part.turn);
    root.add(part.object);
  }
  root.add(cables.object);
  cables.length = 0;

  return {
    object: root,
    parts,
    cables,
    lights: [...cabinet.fans.map((fan) => fan.light), cooler.fan.light],
    memory: memory.light,
    /** Turns every fan by a step. */
    spin(step) {
      for (const fan of cabinet.fans) fan.turning.rotation.z -= step;
      cooler.fan.turning.rotation.z -= step * 1.15;
      card.spin(step * 1.3);
    },
  };
}
