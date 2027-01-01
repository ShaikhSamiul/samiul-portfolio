// The auditorium: five rows of ten folding seats around an aisle, seen from the stage.
// One unit is 10 cm. Every kind of part is drawn once for all seats.
import {
  AdditiveBlending, BoxGeometry, Color, ConeGeometry, DoubleSide, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3,
} from 'three';
import { ARM, FOLDED, seatShapes, VELVET } from './seat.js';
import { damp, matte, merge, mesh, metal, picture, velvet } from './kit.js';

export const ROWS = ['A', 'B', 'C', 'D', 'E'];
export const COLUMNS = 10;
const WIDE = ARM * 2, AISLE = 9, DEEP = 9.4, RISE = 2.3;

/** Rows bend slightly around the stage. */
function placeOf(row, x) {
  const bend = (x * x) / 260;
  return { position: new Vector3(x, row * RISE, -row * DEEP + bend), turn: -x / 130 };
}
const columnX = (column) => (column - (COLUMNS - 1) / 2) * WIDE + Math.sign(column - (COLUMNS - 1) / 2) * (AISLE / 2);

const seatName = (index) => `${ROWS[Math.floor(index / COLUMNS)]}${(index % COLUMNS) + 1}`;

const COLORS = { free: new Color(VELVET), mine: new Color('#ffbe0a'), taken: new Color('#3a141d') };

/** Small brass plates with their numbers. All numbers are in one picture, and each plate shows its own part of it. */
function createPlates(shape, count) {
  const cell = 128, across = COLUMNS, down = ROWS.length;
  const sheet = picture(cell * across, cell * down, (g) => {
    g.fillStyle = '#d9b45c';
    g.fillRect(0, 0, cell * across, cell * down);
    g.fillStyle = '#2b1d08';
    g.font = '700 62px "Portfolio Sans", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let i = 0; i < count; i += 1) g.fillText(seatName(i), (i % across) * cell + cell / 2, Math.floor(i / across) * cell + cell / 2 + 4);
  });
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox, { uv, position } = shape.attributes;
  for (let k = 0; k < uv.count; k += 1) {
    const u = (position.getX(k) - min.x) / (max.x - min.x), v = (position.getY(k) - min.y) / (max.y - min.y);
    uv.setXY(k, 0.14 + u * 0.72, 0.28 + v * 0.44);
  }
  const cells = new Float32Array(count * 2);
  for (let i = 0; i < count; i += 1) cells.set([i % across, down - 1 - Math.floor(i / across)], i * 2);
  shape.setAttribute('cell', new InstancedBufferAttribute(cells, 2));
  const brass = metal('#ffffff', { map: sheet, roughness: 0.42, metalness: 0.6 });
  brass.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute vec2 cell;\n${shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (uv + cell) / vec2(${across}.0, ${down}.0);`)}`;
  };
  return brass;
}

export function createHall({ floor = '#2a0a11' } = {}) {
  const hall = new Group(), house = new Group();
  const shapes = seatShapes({ detail: 0.3 });
  const count = ROWS.length * COLUMNS;
  const cloth = velvet('#ffffff', '#5e2d27', { sheenRoughness: 0.5 });
  const wood = matte('#5a321b', { roughness: 0.46 }), iron = matte('#2f3338', { roughness: 0.5, metalness: 0.45 });
  const seats = Array.from({ length: count }, (_, i) => {
    const { position, turn } = placeOf(Math.floor(i / COLUMNS), columnX(i % COLUMNS));
    return {
      name: seatName(i), index: i, status: 'free', open: 0, goal: 0, risen: 1, nudge: 0, color: COLORS.free.clone(), aim: COLORS.free,
      place: position, turn: new Quaternion().setFromEuler(new Euler(0, turn, 0)), matrix: new Matrix4(),
    };
  });
  const instanced = (geometry, material, amount = count) => {
    const item = new InstancedMesh(geometry, material, amount);
    item.castShadow = item.receiveShadow = true;
    // The rows are always in view together, so there is nothing to gain from checking each time.
    item.frustumCulled = false;
    hall.add(item);
    return item;
  };
  const back = instanced(shapes.back, cloth), shell = instanced(shapes.shell, wood), cushion = instanced(shapes.cushion, cloth), pan = instanced(shapes.pan, wood);
  const plates = instanced(shapes.plate, createPlates(shapes.plate, count));
  plates.castShadow = false;
  const stands = [];
  for (let row = 0; row < ROWS.length; row += 1) {
    for (const block of [0, 5]) {
      for (let i = 0; i <= 5; i += 1) {
        const x = i < 5 ? columnX(block + i) - ARM : columnX(block + 4) + ARM, { position, turn } = placeOf(row, x), first = row * COLUMNS + block + i;
        // Two neighbours share a stand, so it is there as soon as one of them is.
        stands.push({ place: position, turn: new Quaternion().setFromEuler(new Euler(0, turn, 0)), beside: [i > 0 ? first - 1 : first, i < 5 ? first : first - 1] });
      }
    }
  }
  const sides = instanced(shapes.side, iron, stands.length), arms = instanced(shapes.arm, wood, stands.length);

  // Broad carpeted steps, and small lamps along the aisle.
  const carpet = matte(floor, { roughness: 0.95 }), steps = [], lamps = [];
  for (let row = 0; row < ROWS.length; row += 1) {
    const top = row * RISE;
    steps.push(new BoxGeometry(400, 40, DEEP).translate(0, top - 20, -row * DEEP - 0.4));
    if (row) for (const side of [-1, 1]) lamps.push(new BoxGeometry(0.9, 0.13, 0.1).translate(side * (AISLE / 2 - 1.1), top - 0.5, -row * DEEP + DEEP / 2 - 0.36));
  }
  steps.push(new BoxGeometry(400, 40, 160).translate(0, -20, DEEP / 2 + 79.6));
  steps.push(new BoxGeometry(400, 260, 2).translate(0, 100, -ROWS.length * DEEP + 2));
  house.add(mesh(merge(steps), carpet, { cast: false }));
  house.add(mesh(merge(lamps), new MeshBasicMaterial({ color: '#ffd9a0' }), { cast: false, receive: false }));
  const pool = picture(128, 128, (g) => {
    const fade = g.createRadialGradient(64, 40, 0, 64, 40, 62);
    fade.addColorStop(0, 'rgba(255, 205, 140, 0.62)');
    fade.addColorStop(0.4, 'rgba(255, 190, 120, 0.2)');
    fade.addColorStop(1, 'rgba(255, 180, 110, 0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
  });
  const pools = [];
  for (let row = 1; row < ROWS.length; row += 1) for (const side of [-1, 1]) pools.push(new PlaneGeometry(4.6, 4.2).rotateX(-Math.PI / 2).translate(side * (AISLE / 2 - 1.1), (row - 1) * RISE + 0.03, -row * DEEP + DEEP / 2 + 1.1));
  house.add(mesh(merge(pools), new MeshBasicMaterial({ map: pool, transparent: true, blending: AdditiveBlending, depthWrite: false }), { cast: false, receive: false }));
  hall.add(house);

  const hinge = new Matrix4().makeTranslation(...shapes.hinge), tilt = new Matrix4(), full = new Matrix4(), spot = new Vector3(), scale = new Vector3();
  const place = (seat) => {
    spot.copy(seat.place).x += seat.nudge;
    seat.matrix.compose(spot, seat.turn, scale.setScalar(seat.replaced ? 0.0001 : Math.max(seat.risen, 0.0001)));
    full.copy(seat.matrix).multiply(hinge).multiply(tilt.makeRotationX(FOLDED * (1 - seat.open)));
    for (const item of [back, shell, plates]) item.setMatrixAt(seat.index, seat.matrix);
    for (const item of [cushion, pan]) item.setMatrixAt(seat.index, full);
    for (const item of [back, cushion]) item.setColorAt(seat.index, seat.color);
  };
  const placeStands = () => {
    stands.forEach(({ place: at, turn, beside }, i) => {
      // Where a detailed seat takes the place of a simple one, its stands do too.
      const hidden = beside.some((index) => seats[index].replaced);
      full.compose(at, turn, scale.setScalar(hidden ? 0.0001 : Math.max(seats[beside[0]].risen, seats[beside[1]].risen, 0.0001)));
      sides.setMatrixAt(i, full);
      arms.setMatrixAt(i, full);
    });
    sides.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = true;
  };
  const changed = () => {
    for (const item of [back, shell, plates, cushion, pan]) item.instanceMatrix.needsUpdate = true;
    for (const item of [back, cushion]) item.instanceColor.needsUpdate = true;
  };
  seats.forEach(place);
  placeStands();
  changed();

  // Boxes that answer "which seat is under the pointer?". They are never drawn.
  const target = new InstancedMesh(new BoxGeometry(WIDE - 0.1, 8.6, 4.6).translate(0, 4.8, 0), new MeshBasicMaterial({ side: DoubleSide }), count);
  seats.forEach((seat, i) => target.setMatrixAt(i, seat.matrix));
  target.computeBoundingSphere();
  target.updateMatrixWorld();

  // The visible beam of the spotlight.
  const beamFace = picture(4, 256, (g) => {
    const fade = g.createLinearGradient(0, 0, 0, 256);
    fade.addColorStop(0, 'rgba(255, 246, 225, 0.32)');
    fade.addColorStop(1, 'rgba(255, 246, 225, 0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 4, 256);
  });
  const down = new Vector3(0, -1, 0);
  const beams = ['#fff6e1', '#a9d2ff'].map((color) => {
    const beam = new Mesh(new ConeGeometry(1, 1, 48, 1, true).translate(0, -0.5, 0), new MeshBasicMaterial({ map: beamFace, color, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, opacity: 0, fog: false }));
    beam.frustumCulled = false;
    hall.add(beam);
    return beam;
  });

  return {
    object: hall,
    house,
    seats,
    target,
    beams,
    /** Sets how far each seat has come up out of the floor. */
    raise(amount) {
      seats.forEach((seat) => { seat.risen = amount(seat.index); place(seat); });
      placeStands();
      changed();
    },
    /** Hides one simple seat, because a detailed one stands there. */
    replace(index, replaced) {
      seats[index].replaced = replaced;
      place(seats[index]);
      placeStands();
      changed();
    },
    nudge(index, x) {
      seats[index].nudge = x;
      place(seats[index]);
      changed();
    },
    /** Lays the beam between a spotlight and the point it shines on. */
    shine(beam, light, point) {
      spot.copy(point).sub(light.position);
      const length = spot.length() + 5, wide = Math.tan(light.angle) * length;
      beam.position.copy(light.position);
      beam.scale.set(wide, length, wide);
      beam.quaternion.setFromUnitVectors(down, spot.normalize());
    },
    set(index, status) {
      const seat = seats[index];
      seat.status = status;
      seat.goal = status === 'free' ? 0 : 1;
      seat.aim = COLORS[status];
    },
    /** Moves cushions and colours towards their goals. Says whether anything moved. */
    update(seconds, hovered = -1) {
      let moved = false;
      for (const seat of seats) {
        const goal = seat.index === hovered && seat.status === 'free' ? 0.34 : seat.goal;
        const near = Math.abs(seat.open - goal) + Math.abs(seat.color.r - seat.aim.r) + Math.abs(seat.color.g - seat.aim.g) + Math.abs(seat.color.b - seat.aim.b);
        if (near < 0.002) continue;
        // Seats fall open quickly and spring back more slowly, like real ones.
        seat.open = damp(seat.open, goal, goal > seat.open ? 9 : 6, seconds);
        seat.color.lerp(seat.aim, 1 - Math.exp(-8 * seconds));
        place(seat);
        moved = true;
      }
      if (moved) changed();
      return moved;
    },
  };
}
