import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildFJ, buildMat1070, type FjLook, type MatLook } from './boats';
import { mountRace, type RaceSpec } from './engine';

/**
 * The two racing scenes on the sailing page: at sunset for its dark theme and
 * on a clear morning for its light one. Positions are [ahead, up, to windward], metres; see ./engine.
 */

const DUSK = {
  horizon: [1.0, 0.3, 0.075] as [number, number, number],
  away: [0.26, 0.1, 0.26] as [number, number, number],
  low: [0.52, 0.11, 0.17] as [number, number, number],
  high: [0.105, 0.045, 0.24] as [number, number, number],
  top: [0.014, 0.012, 0.07] as [number, number, number],
};

const MORNING = {
  horizon: [0.95, 0.84, 0.7] as [number, number, number],
  away: [0.8, 0.8, 0.78] as [number, number, number],
  low: [0.4, 0.63, 0.86] as [number, number, number],
  high: [0.15, 0.38, 0.74] as [number, number, number],
  top: [0.05, 0.19, 0.52] as [number, number, number],
  day: true,
};

/** The same race by daylight. */
const byDay = (spec: RaceSpec, sun: [number, number, number], water: { deep: number; shallow: number }): RaceSpec => ({
  ...spec,
  water: { ...spec.water, ...water },
  sky: { sun, ...MORNING },
  fog: { color: 0xd9dcda, near: spec.fog.near * 2, far: spec.fog.far * 1.9 },
});

const FAWN_BLUE = '#1b5fd6';
/** Fawn Liebowitz, as she is: white all over, blue lettering, lifeline pads and bottom, with a kite to match. */
export const FAWN: MatLook = {
  hull: '#f8f7f8',
  bottom: 0x1a6fa8,
  name: [['FAWN', 'LIEBOWITZ'], FAWN_BLUE],
  pads: 0x1f4fc4,
  kite: ['plain', FAWN_BLUE, '#164fb8', '#0c1230'],
  crew: [0xff2f72, 0x23304f, 0xd5d8de, 0x26407a, 0xd8263c, 0x2456d6],
};

const mats: [number, number, MatLook][] = [
  [0, 0, FAWN],
  [-19, 15, { hull: '#1d2140', flash: '#e8e4f0', kite: ['sunburst', '#ff5a2a', '#ffd9a8', '#ffffff'], crew: [0xe8e4f0, 0xff6a2b] }],
  [-31, -9, { hull: '#f2f0ec', flash: '#14a7a0', kite: ['bands', '#ffffff', '#12b5a6', '#ffcf3a'], crew: [0x14a7a0, 0x23252f] }],
  [-46, 27, { hull: '#23252f', flash: '#ffc42e', kite: ['split', '#ffc42e', '#ff3f86', '#ffffff'], crew: [0xffc42e, 0x23252f] }],
  [-64, 9, { hull: '#f2f0ec', flash: '#d8262e', kite: ['sunburst', '#ec2f45', '#ffffff', '#ffd23f'], crew: [0xd8262e, 0xf4f1ea] }],
  [-82, 40, { hull: '#f2f0ec', flash: '#7a3ff2', kite: ['chevron', '#a65bff', '#ffffff', '#ffd23f'], crew: [0x7a3ff2, 0x23252f] }],
];

/** A fleet of MAT 1070s surfing home under spinnaker, the sun going down over Marblehead behind them. */
const MAT_FLEET: RaceSpec = {
  speed: 11,
  heel: 0.09,
  trim: 0.028,
  jostle: 1,
  fleet: mats.map(([ahead, windward, look]) => ({ ahead, windward, build: (sun) => buildMat1070(look, sun) })),
  water: {
    waves: [[0.1, 34, 1.15], [-0.32, 21, 0.62], [0.5, 12.5, 0.34], [-0.75, 7.6, 0.2], [0.95, 4.7, 0.11]],
    sharp: 0.85,
    ripple: 0.27,
    caps: 0.6,
    deep: 0x0b0a35,
    shallow: 0x2b3f9a,
  },
  sky: { sun: [-1, 0.085, -0.02], ...DUSK },
  fog: { color: 0x8a3a52, near: 90, far: 1500 },
  shore: { build: marbleheadShore },
  marks: { color: 0xff5a1f, every: 330, side: 21, scale: 1 },
  spray: 1,
  gulls: 3,
  camera: {
    landscape: { fov: 42, from: [28, 3.1, 25], to: [-8, 6, 6.4], sway: [3.4, 0.6, 3.4] },
    portrait: { fov: 56, from: [21, 2.5, 18.5], to: [-3, 4.8, 0], sway: [2.8, 0.5, 2.8] },
  },
  shake: 0.045,
};

const RED: [string, string] = ['#c8172f', '#1c1f3d'];
const NAVY: [string, string] = ['#1f3a93', '#f2b632'];
const GOLD: [string, string] = ['#17181f', '#f2b632'];
const fjs: [number, number, FjLook][] = [
  [0, 0, { number: '12', band: GOLD, wingOnWing: true, crew: [0xe0312f, 0x2456d6] }],
  [-6.8, 4.6, { number: '7', band: RED, wingOnWing: false, crew: [0xf2b632, 0xe0312f] }],
  [-5.6, -5.4, { number: '2', band: NAVY, wingOnWing: true, crew: [0x2456d6, 0xf2b632] }],
  [-14.5, 0.8, { number: '4', band: RED, wingOnWing: true, crew: [0xff6a2b, 0x2f9e62] }],
  [-13, -11.5, { number: '9', band: GOLD, wingOnWing: false, crew: [0xf2b632, 0x2456d6] }],
  [-22, -7, { number: '5', band: NAVY, wingOnWing: true, crew: [0x2456d6, 0xe0312f] }],
];

/** College FJs running wing on wing down the Charles, Boston behind. */
const FJ_CHARLES: RaceSpec = {
  speed: 2.9,
  heel: -0.02,
  trim: 0.01,
  jostle: 0.45,
  fleet: fjs.map(([ahead, windward, look]) => ({ ahead, windward, build: (sun) => buildFJ(look, sun) })),
  water: {
    waves: [[0.15, 6.5, 0.1], [-0.4, 4.1, 0.06], [0.7, 2.7, 0.035]],
    sharp: 0.7,
    ripple: 0.17,
    caps: 0,
    deep: 0x100d38,
    shallow: 0x2e3a8c,
  },
  sky: { sun: [-1, 0.1, -0.36], ...DUSK },
  fog: { color: 0x8a3a52, near: 80, far: 1050 },
  shore: { build: bostonShore, tile: 900 },
  marks: { color: 0xffb52e, every: 130, side: 9, scale: 0.55 },
  spray: 0.3,
  gulls: 2,
  camera: {
    landscape: { fov: 29, from: [15.5, 1.5, 8], to: [-5, 3.05, -2.6], sway: [1.4, 0.25, 1.8] },
    portrait: { fov: 46, from: [12, 1.5, 4.6], to: [-4, 2.9, -1.4], sway: [1.2, 0.25, 1.5] },
  },
  shake: 0.012,
};

export const SCENES = {
  mat: (host: HTMLElement, day: boolean, options?: { manual?: boolean }) =>
    mountRace(host, day ? byDay(MAT_FLEET, [-0.5, 0.6, 0.62], { deep: 0x06426f, shallow: 0x1f93ab }) : MAT_FLEET, options),
  fj: (host: HTMLElement, day: boolean, options?: { manual?: boolean }) =>
    mountRace(host, day ? byDay(FJ_CHARLES, [-0.5, 0.55, 0.66], { deep: 0x0d3f63, shallow: 0x2f86a0 }) : FJ_CHARLES, options),
};

// ================================================================== shores

const rough = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 1, envMapIntensity: 0.6, side: THREE.DoubleSide });
/** Brighter than white, so they bloom. */
const glow = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false });

/** The same numbers every time, so the coast doesn't change between visits. */
function dice(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

/** Collects simple shapes by material and draws each set in one go. */
function builder() {
  const sets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const add = (mat: THREE.Material, geo: THREE.BufferGeometry, x: number, y: number, z: number, turn = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (turn) g.rotateY(turn);
    g.translate(x, y, z);
    sets.set(mat, [...(sets.get(mat) ?? []), g]);
  };
  const done = () => {
    const group = new THREE.Group();
    sets.forEach((geos, mat) => group.add(new THREE.Mesh(mergeGeometries(geos), mat)));
    return group;
  };
  return { add, done };
}

/** A ridge of land seen side on, running along z. */
function ridge(length: number, height: number, bumps: [number, number, number][], wooded: number) {
  const N = 260;
  const shape = new THREE.Shape();
  shape.moveTo(-length / 2, -4);
  for (let i = 0; i <= N; i++) {
    const x = (i / N - 0.5) * length;
    let y = 0;
    for (const [k, a, p] of bumps) y += a * Math.sin(x * k + p);
    const ends = Math.min(1, (length / 2 - Math.abs(x)) / (length * 0.16));
    const trees = (Math.abs(Math.sin(x * 0.31)) + Math.abs(Math.sin(x * 0.173 + 1))) * wooded;
    shape.lineTo(x, Math.max(0, (height + y) * Math.sqrt(Math.max(0, ends)) + trees * ends));
  }
  shape.lineTo(length / 2, -4);
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/** A pitched roof with its gable ends to the front or to the sides. */
function gable(w: number, h: number, d: number, sideways: boolean) {
  const [span, run] = sideways ? [d, w] : [w, d];
  const shape = new THREE.Shape([new THREE.Vector2(-span * 0.54, 0), new THREE.Vector2(span * 0.54, 0), new THREE.Vector2(0, h)]);
  const roof = new THREE.ExtrudeGeometry(shape, { depth: run * 1.06, bevelEnabled: false });
  roof.translate(0, 0, -run * 0.53);
  if (sideways) roof.rotateY(Math.PI / 2);
  return roof;
}

/** Wooded headlands, the old town (its lamps lit at dusk), a steeple, a lighthouse and a harbour full of masts. */
function marbleheadShore(day: boolean) {
  const paint = (dusk: number, light: number) => rough(day ? light : dusk);
  const r = dice(11);
  const { add, done } = builder();
  add(paint(0x4a2350, 0x7f9a94), ridge(3400, 58, [[0.004, 18, 0], [0.011, 9, 2]], 5), -1250, 0, 120);
  add(paint(0x331c4a, 0x5d8068), ridge(1900, 30, [[0.007, 10, 1], [0.021, 4, 0]], 5), -900, 0, 420);
  add(paint(0x2b1843, 0x54764f), ridge(1100, 24, [[0.009, 8, 4], [0.02, 4, 2]], 5), -860, 0, -560);
  const near = paint(0x1f1238, 0x4c6f4c);
  add(near, ridge(760, 14, [[0.013, 5, 1], [0.04, 1.6, 0]], 2), -700, 0, 160);

  const walls = (day ? [0xf3ede0, 0xcfd6d8, 0xb5533f, 0xe6cf9c] : [0x6d4a72, 0x58406f, 0x7d5570, 0x9a7a94]).map(rough);
  const roof = paint(0x1c1233, 0x5b5f69);
  const lamp = day ? rough(0x39485c) : glow(3.2, 1.35, 0.35);
  for (let i = 0; i < 64; i++) {
    const w = 7 + r() * 6;
    const h = 6 + r() * 6;
    const z = -120 + i * 8.4 + r() * 5;
    const y = 5 + r() * 8;
    const x = -685 + r() * 14;
    add(walls[i % 4], new THREE.BoxGeometry(8, h + 8, w), x, y + h / 2 - 4, z);
    add(roof, gable(8, 3 + r() * 2.5, w, r() > 0.45), x, y + h, z);
    for (let k = 0; k < 2; k++) if (r() > 0.45) add(lamp, new THREE.PlaneGeometry(1.1, 1.6), x + 4.1, y + h * (0.35 + 0.4 * r()), z + (r() - 0.5) * w * 0.6, Math.PI / 2);
  }
  const white = paint(0xc9b2c8, 0xf6f1e6);
  add(white, new THREE.BoxGeometry(6, 34, 6), -690, 22, 196);
  add(white, new THREE.CylinderGeometry(2.4, 2.8, 8, 8), -690, 43, 196);
  add(roof, new THREE.ConeGeometry(2.8, 18, 8), -690, 56, 196);

  // Marblehead Light: an iron column on eight splayed legs, showing a steady green.
  add(paint(0x2b1843, 0x54764f), ridge(170, 9, [[0.05, 2, 0]], 0.6), -560, 0, -250);
  const iron = paint(0x7a4a3c, 0x8a4f3c);
  const black = paint(0x1c1026, 0x23262c);
  const [lx, lz, foot, neck] = [-552, -250, 8, 46];
  add(iron, new THREE.CylinderGeometry(1.5, 1.7, neck - foot, 16), lx, (neck + foot) / 2, lz);
  const strut = (a: THREE.Vector3, b: THREE.Vector3, radius: number) => {
    const geo = new THREE.CylinderGeometry(radius, radius, a.distanceTo(b), 5);
    geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    const c = a.clone().add(b).multiplyScalar(0.5);
    add(iron, geo, c.x, c.y, c.z);
  };
  const leg = (k: number, f: number) => {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    const out = 10.5 + (3.2 - 10.5) * f;
    return new THREE.Vector3(lx + Math.cos(a) * out, foot + (neck - foot) * f, lz + Math.sin(a) * out);
  };
  for (let k = 0; k < 8; k++) {
    strut(leg(k, 0), leg(k, 1), 0.34);
    [0, 0.34, 0.67].forEach((f) => {
      if (f) strut(leg(k, f), leg(k + 1, f), 0.2);
      strut(leg(k, f), leg(k + 1, f + 0.33), 0.1);
    });
  }
  add(black, new THREE.CylinderGeometry(4.2, 3.4, 1, 16), lx, neck + 0.4, lz);
  add(black, new THREE.CylinderGeometry(2.5, 2.5, 5, 16), lx, neck + 3.2, lz);
  add(black, new THREE.CylinderGeometry(3.2, 3.2, 0.5, 16), lx, neck + 5.9, lz);
  add(day ? glow(0.35, 1.5, 0.75) : glow(1.4, 7, 3), new THREE.CylinderGeometry(1.7, 1.7, 3, 16), lx, neck + 7.5, lz);
  add(black, new THREE.ConeGeometry(2.6, 2.8, 16), lx, neck + 10.3, lz);

  // Masts in the harbour.
  const spar = paint(0x2a1a3c, 0xd9d4c8);
  for (let i = 0; i < 70; i++) {
    const h = 11 + r() * 11;
    const x = -600 + r() * 60;
    const z = -60 + r() * 420;
    add(spar, new THREE.CylinderGeometry(0.14, 0.18, h, 5), x, h / 2 + 1, z);
    add(spar, new THREE.SphereGeometry(1, 10, 6).scale(1.6, 0.7, 4 + r() * 3) as THREE.BufferGeometry, x, 0.4, z);
  }
  return done();
}

/** Rows of windows, `litShare` of them lit, drawn once and tiled over a building's faces. */
function facade(cols: number, rows: number, wall: string, dark: string, litShare: number, seed: number) {
  const r = dice(seed);
  const make = (lit: boolean) => {
    const canvas = document.createElement('canvas');
    canvas.width = cols * 16;
    canvas.height = rows * 16;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = lit ? '#000' : wall;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const on = on_[y * cols + x];
        ctx.fillStyle = lit ? (on > 0 ? `rgba(255,${150 + on * 70},${60 + on * 60},${0.45 + on * 0.55})` : '#000') : dark;
        ctx.fillRect(x * 16 + 4, y * 16 + 3, 8, 10);
      }
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  };
  const on_ = Array.from({ length: cols * rows }, () => (r() < litShare ? 0.2 + r() * 0.8 : 0));
  return (roughness: number, metalness: number) =>
    new THREE.MeshStandardMaterial({ map: make(false), emissiveMap: make(true), emissive: 0xffffff, emissiveIntensity: 1.3, roughness, metalness });
}

/** A block whose texture shows one window about every `unit` metres. */
function block(w: number, h: number, d: number, cols: number, rows: number, unit = 4) {
  const geo = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  const uv = geo.attributes.uv;
  const normal = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const wide = Math.abs(normal.getX(i)) > 0.5 ? d : w;
    const top = Math.abs(normal.getY(i)) > 0.5;
    uv.setXY(i, top ? 0 : uv.getX(i) * (Math.max(1, Math.round(wide / unit)) / cols), top ? 0 : uv.getY(i) * (Math.round(h / unit) / rows));
  }
  return geo;
}

/** The far bank: trees along the river path, brick rows, a gold dome, a spire, towers, and an arched bridge. */
function bostonShore(day: boolean) {
  const paint = (dusk: number, light: number) => rough(day ? light : dusk);
  const r = dice(5);
  const { add, done } = builder();
  const Z = -210;
  add(paint(0x2a1836, 0x5f7d4a), new THREE.BoxGeometry(900, 3, 60), 0, 0.2, Z - 20);
  add(paint(0x5a4258, 0xb3a793), new THREE.BoxGeometry(900, 2.6, 1.5), 0, 0.6, Z + 10.5);

  // Autumn trees.
  const leaves = (day ? [0x9c4a30, 0xb9762f, 0x74803a, 0xc2933c, 0x55703a] : [0x7a2f2c, 0x8f4a24, 0x5a2a3a, 0x9a5c26, 0x43283f]).map(rough);
  const trunk = paint(0x22142c, 0x5a4636);
  for (let i = 0; i < 128; i++) {
    const x = -450 + i * 7 + r() * 5;
    const z = Z + 2 + r() * 8;
    const s = 2.6 + r() * 2.1;
    const leaf = leaves[Math.floor(r() * 5)];
    for (let k = 0; k < 3; k++) {
      add(leaf, new THREE.IcosahedronGeometry(s * (0.62 + r() * 0.35), 2), x + (r() - 0.5) * s * 1.3, 4 + s * (0.7 + r() * 0.7), z + (r() - 0.5) * s);
    }
    add(trunk, new THREE.CylinderGeometry(0.25, 0.35, 5, 6), x, 3.4, z);
  }
  const lamp = day ? rough(0xf3ede0) : glow(4.5, 2.2, 0.8);
  for (let i = 0; i < 30; i++) add(lamp, new THREE.SphereGeometry(0.42, 8, 6), -440 + i * 30, 5.6, Z + 11);

  type Paint = [wall: string, window: string];
  const front = (cols: number, rows: number, dusk: Paint, litShare: number, seed: number, light: Paint) =>
    facade(cols, rows, ...(day ? light : dusk), day ? 0 : litShare, seed);

  // Brick rows with bow fronts, chimneys and mansard roofs.
  const bricks = [
    front(6, 6, ['#7a3f3c', '#2c1a34'], 0.2, 3, ['#a9573f', '#3c4a5c']),
    front(6, 6, ['#8a5148', '#2e1c36'], 0.16, 8, ['#bd7355', '#42505f']),
    front(6, 6, ['#65343c', '#281730'], 0.22, 13, ['#8f4738', '#364356']),
  ].map((f) => f(0.9, 0));
  const slate = paint(0x2b1c3a, 0x55606e);
  for (let x = -450; x < 446; ) {
    const w = 8 + Math.floor(r() * 3) * 2;
    const h = 17 + Math.floor(r() * 4) * 2.6;
    const mat = bricks[Math.floor(r() * 3)];
    add(mat, block(w, h, 14, 6, 6, 2.9), x + w / 2, h / 2 + 1.5, Z - 24);
    add(slate, new THREE.CylinderGeometry(0.62, 0.7072, 1, 4, 1).rotateY(Math.PI / 4).scale(w, 3, 14) as THREE.BufferGeometry, x + w / 2, h + 3, Z - 24);
    if (r() > 0.4) add(mat, new THREE.BoxGeometry(1.4, 4, 1.4), x + 1, h + 5, Z - 23);
    x += w;
  }

  // Towers, well back.
  const glass = front(12, 24, ['#3d3f74', '#5a5f9c'], 0.13, 21, ['#7fa3bd', '#a9cbdf'])(0.16, 0.75);
  const stone = front(10, 20, ['#74597c', '#38264e'], 0.17, 34, ['#b9b4aa', '#64798c'])(0.85, 0);
  const pale = front(8, 20, ['#94728a', '#432d55'], 0.14, 55, ['#ded2bd', '#74899a'])(0.8, 0);
  const tower = (mat: THREE.Material, x: number, z: number, w: number, d: number, h: number, turn = 0) => add(mat, block(w, h, d, mat === glass ? 12 : mat === stone ? 10 : 8, mat === glass ? 24 : 20, 4.4), x, h / 2, z, turn);
  tower(glass, -120, -520, 44, 26, 206, 0.35);
  tower(stone, -260, -470, 40, 40, 128);
  tower(stone, -260, -470, 30, 30, 158);
  add(slate, new THREE.CylinderGeometry(0.4, 1.1, 44, 8), -260, 180, -470);
  tower(pale, -30, -450, 34, 30, 104);
  tower(pale, -30, -450, 24, 22, 122);
  tower(glass, 70, -560, 36, 36, 168, 0.7);
  tower(stone, 150, -430, 46, 26, 84);
  tower(pale, 226, -500, 30, 30, 138);
  tower(glass, 330, -470, 40, 28, 116, 0.2);
  tower(stone, 405, -540, 36, 32, 150);
  tower(pale, -350, -430, 48, 28, 78);
  tower(glass, -420, -540, 34, 34, 142, 0.5);
  tower(stone, -190, -400, 36, 24, 66);
  tower(pale, 20, -390, 40, 22, 58);
  tower(stone, 290, -400, 44, 24, 62);

  // The dome on the hill, and a church spire.
  add(paint(0x2f1c3c, 0x5f7d4a), ridge(260, 20, [], 1).rotateY(-Math.PI / 2) as THREE.BufferGeometry, -90, 0, -262);
  add(bricks[1], block(52, 18, 20, 6, 6, 3.4), -90, 28, -258);
  const white = paint(0xd9c2cc, 0xf6f1e6);
  for (let i = 0; i < 9; i++) add(white, new THREE.CylinderGeometry(0.7, 0.8, 13, 10), -106 + i * 4, 28, -246);
  add(white, new THREE.CylinderGeometry(8, 8.6, 7, 28), -90, 40, -258);
  const gold = new THREE.MeshStandardMaterial({ color: 0xffb640, roughness: 0.22, metalness: 1, emissive: 0x7a3a08, emissiveIntensity: day ? 0.35 : 0.7 });
  add(gold, new THREE.SphereGeometry(8.4, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), -90, 43.4, -258);
  add(gold, new THREE.ConeGeometry(0.9, 6, 10), -90, 54, -258);
  add(bricks[2], block(8, 32, 8, 6, 6, 3), 128, 17, -240);
  add(white, new THREE.CylinderGeometry(2.6, 3.4, 9, 8), 128, 37, -240);
  add(white, new THREE.ConeGeometry(2.6, 22, 8), 128, 52, -240);
  return done();
}
