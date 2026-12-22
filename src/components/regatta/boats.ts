import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Boat, SunUniform } from './engine';

/**
 * Boats, in metres. Each boat's frame has +x forward, +y up (waterline at 0)
 * and +z to windward; sails set to leeward (-z). Both classes sail downwind
 * here: the MATs under asymmetric spinnakers, the FJs wing on wing.
 */

type P3 = [number, number, number];

// ================================================================== MAT 1070

export type KiteDesign = 'plain' | 'sunburst' | 'chevron' | 'bands' | 'split';

export interface MatLook {
  hull: string;
  /** The flash along the topsides, if there is one, and the bottom paint. */
  flash?: string;
  bottom?: number;
  /** Lettered on the quarters, a word to a line, in this colour. */
  name?: [string[], string];
  /** Pads along the lifelines. */
  pads?: number;
  /** Spinnaker: its pattern, and body, second and accent colours. */
  kite: [KiteDesign, string, string, string];
  crew: number[];
}

/**
 * The MAT 1070: 10.7 m long and 3.62 m wide, with a plumb bow, a wide flat run
 * aft and an open transom. Its rig: I 14.7, J 4.15, P 14.35, E 4.9; a
 * square-top main and an asymmetric spinnaker of about 100 m² on a bowsprit.
 * It runs under spinnaker with the wind on +z, unless it is `trimmed`: then
 * it can also be sailed to any wind, on either tack.
 */
export function buildMat1070(look: MatLook, sun: SunUniform, trimmed = false): Boat {
  const L = 10.7;
  const B = 3.62;
  const root = new THREE.Group();
  const motion = new THREE.Group();
  const fixed = new THREE.Group();
  root.add(motion);

  const half = (s: number) => (B / 2) * (s < 0.4 ? 0.87 + 0.13 * Math.sin((s / 0.4) * (Math.PI / 2)) : 1 - Math.pow((s - 0.4) / 0.6, 2.25) * 0.975);
  const sheer = (s: number) => 0.98 + s * s * 0.3;
  fixed.add(
    hull({
      L,
      half,
      sheer,
      chine: (s) => [0.955 - s * 0.12, 0.16 + Math.pow(s, 3) * 0.34],
      depth: (s) => 0.05 + 0.42 * Math.pow(Math.sin(Math.PI * Math.min(1, s * 0.86 + 0.07)), 1.1),
      well: { to: 0.47, width: 0.66, drop: 0.42 },
      topsides: [1, -1].map((side) => {
        const map = topsidesTexture(look, side);
        // A little light of its own, so a lettered hull still reads against the sunset.
        return gloss(look.name ? { map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.2 } : { map });
      }),
      bottom: paint(look.bottom ?? 0x15161d, 0.35),
      deck: paint(0xe9e7ee, 0.6),
      sole: paint(0xcfccd8, 0.8),
    }),
  );

  const carbon = paint(0x17181e, 0.28, 0.45);
  const wire = paint(0x24252d, 0.4, 0.6);
  const steel = paint(0xa7acb6, 0.22, 0.9);
  const black = paint(0x101116, 0.12, 0.2);
  for (const side of [1, -1]) fixed.add(rail(L, half, sheer, side, 0.032, carbon));

  // Low coachroof with a long dark window down each side, and the hatch.
  const roof = new THREE.Mesh(taper(new RoundedBoxGeometry(4.1, 0.5, 2.15, 5, 0.18), 0.5, 0.22), gloss({ color: 0xf4f2f6 }));
  roof.position.set(1.0, 1.14, 0);
  const windows = new THREE.Mesh(taper(new RoundedBoxGeometry(2.5, 0.15, 2.2, 4, 0.06), 0.68, 0.5), black);
  windows.position.set(0.75, 1.17, 0);
  const hatch = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.05, 0.62, 3, 0.02), black);
  hatch.position.set(3.7, 1.22, 0);
  fixed.add(roof, windows, hatch);

  // Winches, stanchions and lifelines, traveller.
  for (const side of [1, -1]) {
    for (const x of [-0.9, -2.6]) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.12, 0.17, 20), steel);
      drum.position.set(x, 1.09, side * 1.38);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 20), black);
      cap.position.set(x, 1.19, side * 1.38);
      fixed.add(drum, cap);
    }
    // Stanchions and lifelines, and the pulpit forward.
    const tops: P3[] = [0.08, 0.3, 0.52, 0.72, 0.88].map((s) => {
      const foot: P3 = [(s - 0.5) * L, sheer(s), side * (half(s) - 0.05)];
      const top: P3 = [foot[0], foot[1] + 0.62, foot[2] * 0.985];
      fixed.add(tube(foot, top, 0.018, carbon));
      return top;
    });
    for (let i = 0; i < tops.length - 1; i++) {
      fixed.add(tube(tops[i], tops[i + 1], 0.007, steel));
      if (look.pads && i < 3) {
        const low = (p: P3, along: number): P3 => [p[0] + along, p[1] - 0.3, p[2]];
        fixed.add(tube(low(tops[i], 0.08), low(tops[i + 1], -0.08), 0.05, paint(look.pads, 0.7)));
      }
    }
    fixed.add(tube(tops[4], [L / 2 - 0.1, sheer(1) + 0.62, side * 0.12], 0.014, steel));
    fixed.add(tube([L / 2 - 0.1, sheer(1) + 0.62, side * 0.12], [L / 2 - 0.3, sheer(1), side * 0.1], 0.014, steel));
  }
  fixed.add(tube([L / 2 - 0.1, sheer(1) + 0.62, -0.12], [L / 2 - 0.1, sheer(1) + 0.62, 0.12], 0.014, steel));
  fixed.add(tube([-2.4, 0.72, -1.1], [-2.4, 0.72, 1.1], 0.03, steel));

  // Twin wheels on their pedestals.
  for (const z of [0.98, -0.98]) {
    const hub: P3 = [-3.55, 1.22, z];
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.02, 8, 40), black);
    rim.rotation.y = Math.PI / 2;
    rim.position.set(...hub);
    const pedestal = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.78, 0.2, 3, 0.05), gloss({ color: 0xf4f2f6 }));
    pedestal.position.set(-3.38, 0.95, z);
    fixed.add(rim, pedestal);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      fixed.add(tube(hub, [hub[0], hub[1] + Math.cos(a) * 0.52, z + Math.sin(a) * 0.52], 0.016, black));
    }
  }

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.7, 0.1), black);
  fin.position.set(0.3, -1.2, 0);
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.4, 0.06), black);
  rudder.position.set(-L / 2 + 0.7, -0.65, 0);
  fixed.add(fin, rudder);

  // Rig: bowsprit, alloy mast, two pairs of swept spreaders and the wires; the jib is down on the foredeck.
  const bowX = L / 2;
  const deckY = 1.15;
  const mastX = bowX - 4.15;
  const mastTop = deckY + 15.7;
  fixed.add(tube([bowX - 0.7, 1.2, 0], [bowX + 1.95, 1.12, 0], 0.055, carbon));
  fixed.add(tube([bowX + 1.6, 1.12, 0], [bowX - 0.02, 0.35, 0], 0.012, wire));
  const alloy = paint(0xc3c6ce, 0.3, 0.55);
  fixed.add(tube([mastX, deckY, 0], [mastX, mastTop, 0], 0.1, alloy, 0.065));
  const spreaders: [number, number][] = [[deckY + 5.3, 1.05], [deckY + 10.1, 0.78]];
  for (const side of [1, -1]) {
    let below: P3 = [mastX - 0.55, sheer(0.55), side * (half(0.55) - 0.12)];
    for (const [y, w] of spreaders) {
      const tip: P3 = [mastX - 0.42 * w, y, side * w];
      fixed.add(tube([mastX, y, 0], tip, 0.03, carbon, 0.018));
      fixed.add(tube(below, tip, 0.012, wire));
      fixed.add(tube(tip, [mastX, y + 4.6, 0], 0.009, wire));
      below = tip;
    }
    fixed.add(tube(below, [mastX, mastTop - 0.7, 0], 0.012, wire));
  }
  fixed.add(tube([mastX, mastTop - 0.05, 0], [-L / 2 + 0.15, 1.0, 0], 0.01, wire));
  fixed.add(tube([bowX - 0.12, 1.25, 0], [mastX + 0.12, deckY + 13.6, 0], 0.012, wire));
  for (const [x, z, long, r] of [[3.2, 0.42, 2.2, 0.15], [2.9, 0.62, 1.7, 0.12], [3.7, 0.3, 1.2, 0.17]]) {
    fixed.add(tube([x - long / 2, 1.24, z + 0.12], [x + long / 2, 1.3, z - 0.12], r, paint(0x33343d, 0.85), r * 0.6));
  }
  fixed.add(tube([mastX, mastTop, 0], [mastX - 0.1, mastTop + 0.6, 0], 0.008, wire));

  // Main: a square-top membrane sail, right out to leeward on its boom.
  const main = new THREE.Group();
  main.position.set(mastX - 0.12, 0, 0);
  motion.add(main);
  const boomY = deckY + 1.15;
  const boom = new THREE.Group();
  boom.add(tube([0, boomY, 0], [-4.95, boomY + 0.05, 0], 0.1, paint(0xd7d8de, 0.45)));
  boom.add(tube([0.02, deckY + 0.12, 0], [-1.35, boomY - 0.05, 0], 0.03, carbon));
  main.add(bake(boom));
  const mainGeo = patch(16, 26);
  main.add(new THREE.Mesh(mainGeo, cloth(membraneTexture(), sun, 0.5, true)));
  // How the sails are set: `side` is 1 with the wind on +z and -1 on -z, passing 0 as she tacks or gybes.
  const set = { side: 1, boom: 1.12, kite: 1, jib: 0, reach: 0 };
  const shapeMain = (t: number, puff: number) =>
    setPatch(mainGeo, 16, 26, (u, v) => {
      const chord = 4.9 - v * 3.35 + Math.sin(Math.PI * v) * 0.62;
      const belly = Math.sin(Math.PI * Math.pow(u, 0.72)) * chord * (0.105 + puff * 0.02);
      const twist = u * v * v * chord * 0.42;
      const flick = Math.sin(t * 5 + v * 9) * u * u * u * 0.03;
      return [-chord * u, boomY + 0.1 + v * (14.35 - u * 0.35), (-belly - twist * Math.min(1, set.boom)) * set.side + flick];
    });

  // The spinnaker: tack on the sprit, head at the masthead, clew aft to leeward.
  const kiteGeo = patch(26, 30);
  const kite = new THREE.Mesh(kiteGeo, cloth(kiteTexture(look.kite), sun, 1.15));
  motion.add(kite);
  const T = new THREE.Vector3(bowX + 1.9, 1.75, 0);
  const H = new THREE.Vector3(mastX + 0.5, mastTop - 0.25, -0.1);
  const C = new THREE.Vector3(0.6, 3.5, -6.9);
  const sheet = tube([0, 0, 0], [0, 1, 0], 0.014, wire);
  motion.add(sheet);
  const gather = new THREE.Vector3();
  const luffCtl = mid(T, H).add(new THREE.Vector3(4.6, 0.6, 1.5));
  const leechCtl = mid(C, H).add(new THREE.Vector3(1.3, 2.0, -5.2));
  const shapeKite = (t: number, puff: number) => {
    kite.visible = sheet.visible = set.kite > 0.04;
    if (!kite.visible) return;
    const breathe = 1 + (puff - 0.5) * 0.16;
    const curl = Math.pow(Math.max(0, Math.sin(t * 0.9) * Math.sin(t * 0.37 + 1)), 2) * 1.1;
    const clew = C.clone().add(new THREE.Vector3(Math.sin(t * 0.8) * 0.25 - set.reach * 2.2, Math.sin(t * 1.1) * 0.25, set.reach * 2.4));
    setPatch(kiteGeo, 26, 30, (u, v) => {
      const p = bez(T, luffCtl, H, v).lerp(bez(clew, leechCtl, H, v), u);
      // Broad shoulders: full high up, and round across.
      const across = Math.pow(Math.sin(Math.PI * u), 0.8);
      const belly = across * Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.88 + 0.1)), 0.75) * breathe;
      p.x += belly * 3.3;
      p.z -= belly * 0.9;
      p.y += belly * 0.35 - Math.sin(Math.PI * u) * (1 - v) * (1 - v) * 0.7;
      const edge = Math.max(0, 1 - u * 6) * Math.sin(Math.PI * v);
      p.x -= edge * curl;
      p.z -= edge * curl * 0.8;
      p.x += Math.sin(t * 6 + v * 11 + u * 5) * 0.025;
      // Going up or down, it gathers in along the line from sprit to masthead.
      if (set.kite < 1) p.lerp(gather.copy(T).lerp(H, v), 1 - set.kite);
      return [p.x, p.y, p.z * set.side];
    });
    clew.z *= set.side;
    if (set.kite < 1) clew.lerp(T, 1 - set.kite);
    aim(sheet, clew, new THREE.Vector3(-3.9, 1.1, -1.5 * set.side));
  };

  // Crew: hiked aft along the windward rail, helm furthest back, trimmer looking up.
  const spots: [number, number][] = [[-4.1, 1.5], [-3.35, 1.58], [-2.6, 1.62], [-1.85, 1.66], [-1.1, 1.68], [-0.35, 1.7]];
  const seat = (group: THREE.Group, side: number) =>
    spots.forEach(([x, z], i) => group.add(sailor([x, sheer(0.2), z * side], look.crew[i % look.crew.length], 0.32 + (i % 2) * 0.12, i)));
  if (!trimmed) seat(fixed, 1);
  motion.add(bake(fixed));

  const boat: Boat = {
    root,
    motion,
    bow: bowX,
    stern: -L / 2,
    half: B / 2,
    animate(t, puff) {
      shapeKite(t, puff);
      shapeMain(t, puff);
      main.rotation.y = -set.boom * set.side + Math.sin(t * 0.5) * 0.035;
    },
  };
  if (!trimmed) return boat;

  // For any other wind: a jib for when the kite is down, and the crew on whichever rail is up.
  const jibGeo = patch(12, 22);
  const jib = new THREE.Mesh(jibGeo, cloth(membraneTexture(false), sun, 0.5, true));
  motion.add(jib);
  const rails = [1, -1].map((side) => {
    const crew = new THREE.Group();
    seat(crew, side);
    const baked = bake(crew);
    motion.add(baked);
    return baked;
  });
  const tack = new THREE.Vector3(bowX - 0.15, 1.45, 0);
  const head = new THREE.Vector3(mastX + 0.16, deckY + 13.3, 0);
  const foot = new THREE.Vector3();
  const shapeJib = () => {
    jib.visible = set.jib > 0.04;
    if (!jib.visible) return;
    const out = 0.16 + set.boom * 0.62;
    foot.set(tack.x - 4.3 * Math.cos(out), 1.9, -4.3 * Math.sin(out) * set.side);
    setPatch(jibGeo, 12, 22, (u, v) => {
      const p = tack.clone().lerp(head, v);
      const leech = foot.clone().lerp(head, v);
      p.lerp(leech, u * set.jib);
      p.z -= Math.sin(Math.PI * Math.pow(u, 0.8)) * (1 - v) * 0.55 * set.side * set.jib;
      return [p.x, p.y, p.z];
    });
  };
  const { animate } = boat;
  let flying = true;
  boat.animate = (t, puff) => {
    animate(t, puff);
    shapeJib();
  };
  boat.sailTo = (wind, dt) => {
    const off = Math.abs(wind);
    // The kite is for running and broad reaching; it stays as it is through small wobbles.
    flying = off > (flying ? 104 : 114);
    const ease = (from: number, to: number, rate: number) => from + (to - from) * (1 - Math.exp(-dt * rate));
    set.side = ease(set.side, wind < 0 ? -1 : 1, 7);
    set.boom = ease(set.boom, THREE.MathUtils.clamp(0.1 + ((off - 38) / 122) * 1.16, 0.1, 1.26), 5);
    set.reach = ease(set.reach, THREE.MathUtils.clamp((160 - off) / 50, 0, 1), 5);
    set.kite = ease(set.kite, flying ? 1 : 0, flying ? 4 : 7);
    set.jib = ease(set.jib, flying ? 0 : 1, 5);
    rails[0].visible = set.side >= 0;
    rails[1].visible = set.side < 0;
    // Hard over upwind, nearly flat on a run.
    return -set.side * (0.06 + 0.26 * THREE.MathUtils.clamp((150 - off) / 100, 0, 1));
  };
  return boat;
}

// ================================================================== FJ

export interface FjLook {
  /** Sail number, drawn big on main and jib as college fleets do. */
  number: string;
  /** The colours across the head of each sail. */
  band: [string, string];
  /** Jib goosewinged out to windward, or eased on the same side as the main. */
  wingOnWing: boolean;
  /** Life jackets: skipper, crew. */
  crew: [number, number];
}

/**
 * The FJ (Flying Junior): 4.03 m long, about 1.5 m wide, a 6 m mast and about
 * 9.3 m² of main and jib. College fleets race them without a spinnaker:
 * downwind the main goes right out, and the crew holds the jib out on the
 * other side (wing on wing) or lets it hang behind the main.
 */
export function buildFJ(look: FjLook, sun: SunUniform): Boat {
  const L = 4.03;
  const B = 1.5;
  const root = new THREE.Group();
  const motion = new THREE.Group();
  const fixed = new THREE.Group();
  root.add(motion);

  const half = (s: number) => (B / 2) * (s < 0.42 ? 0.76 + 0.24 * Math.sin((s / 0.42) * (Math.PI / 2)) : 1 - Math.pow((s - 0.42) / 0.58, 2.3) * 0.96);
  const sheer = (s: number) => 0.36 + s * s * 0.13;
  const shell = gloss({ color: 0xf3f0ea });
  fixed.add(
    hull({
      L,
      half,
      sheer,
      chine: (s) => [0.93 - s * 0.16, 0.1 + Math.pow(s, 3) * 0.16],
      depth: (s) => 0.03 + 0.14 * Math.sin(Math.PI * Math.min(1, s * 0.86 + 0.08)),
      well: { to: 0.66, width: 0.68, drop: 0.24 },
      topsides: [shell, shell],
      bottom: shell,
      deck: paint(0xe9e5dc, 0.6),
      sole: paint(0xb3aeb0, 0.85),
    }),
  );
  const rub = paint(0x3c3f4a, 0.55);
  const alloy = paint(0xb4b8c2, 0.28, 0.85);
  const wire = paint(0x3a3c44, 0.4, 0.7);
  const dark = paint(0x1c1d24, 0.5);
  for (const side of [1, -1]) fixed.add(rail(L, half, sheer, side, 0.02, rub));
  const trunk = new THREE.Mesh(new RoundedBoxGeometry(0.85, 0.2, 0.08, 2, 0.02), paint(0xe9e5dc, 0.6));
  trunk.position.set(0.2, 0.26, 0);
  const thwart = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.05, 1.05, 2, 0.02), paint(0xe9e5dc, 0.6));
  thwart.position.set(-0.2, 0.34, 0);
  const rudder = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.75, 0.03, 2, 0.012), dark);
  rudder.position.set(-L / 2 - 0.1, 0.05, 0);
  fixed.add(trunk, thwart, rudder);
  fixed.add(tube([-L / 2 - 0.05, 0.42, 0], [-1.25, 0.46, 0], 0.018, alloy));
  fixed.add(tube([-1.27, 0.46, 0], [-1.05, 0.66, 0.42], 0.009, dark));

  const bowX = L / 2;
  const mastX = bowX - 1.35;
  const deckY = 0.42;
  const mastTop = deckY + 6;
  const hounds = deckY + 4.7;
  fixed.add(tube([mastX, deckY - 0.1, 0], [mastX, mastTop, 0], 0.034, alloy, 0.026));
  fixed.add(tube([bowX - 0.08, 0.5, 0], [mastX, hounds, 0], 0.005, wire));
  for (const side of [1, -1]) {
    const foot: P3 = [mastX - 0.3, sheer(0.5), side * (half(0.5) - 0.05)];
    const tip: P3 = [mastX - 0.12, deckY + 2.45, side * 0.36];
    fixed.add(tube(foot, tip, 0.005, wire), tube(tip, [mastX, hounds, 0], 0.005, wire), tube([mastX, deckY + 2.5, 0], tip, 0.012, alloy));
  }
  // A wind indicator at the masthead.
  fixed.add(tube([mastX, mastTop, 0], [mastX, mastTop + 0.24, 0], 0.005, wire));
  fixed.add(tube([mastX - 0.16, mastTop + 0.24, 0], [mastX + 0.14, mastTop + 0.24, 0], 0.008, paint(0xd8262e, 0.5)));

  const main = new THREE.Group();
  main.position.set(mastX - 0.04, 0, 0);
  motion.add(main);
  const boomY = deckY + 0.72;
  const boom = new THREE.Group();
  boom.add(tube([0, boomY, 0], [-2.3, boomY, 0], 0.03, alloy));
  boom.add(tube([0.01, deckY + 0.08, 0], [-0.62, boomY - 0.02, 0], 0.01, wire));
  main.add(bake(boom));
  const mainGeo = patch(16, 24);
  main.add(new THREE.Mesh(mainGeo, cloth(dacronTexture(look, 'main'), sun, 0.62)));
  const shapeMain = (t: number, puff: number) =>
    setPatch(mainGeo, 16, 24, (u, v) => {
      const chord = 2.2 * (1 - v) + 0.1 + Math.sin(Math.PI * v) * 0.26;
      const belly = Math.sin(Math.PI * Math.pow(u, 0.75)) * chord * (0.12 + puff * 0.04);
      const flick = Math.sin(t * 4 + v * 7) * u * u * 0.012;
      return [-chord * u, boomY + 0.04 + v * (5.1 - u * 0.06), -belly - u * v * chord * 0.3 + flick];
    });

  const side = look.wingOnWing ? 1 : -1;
  const jibGeo = patch(12, 18);
  motion.add(new THREE.Mesh(jibGeo, cloth(dacronTexture(look, 'jib'), sun, 0.62)));
  const sheet = tube([0, 0, 0], [0, 1, 0], 0.006, wire);
  motion.add(sheet);
  const tack = new THREE.Vector3(bowX - 0.1, 0.56, 0);
  const head = new THREE.Vector3(mastX + 0.05, hounds - 0.12, 0);
  const shapeJib = (t: number, puff: number) => {
    const clew = look.wingOnWing
      ? new THREE.Vector3(mastX - 0.12 + Math.sin(t * 0.9) * 0.06, 0.98 + Math.sin(t * 1.3) * 0.04, 1.5)
      : new THREE.Vector3(mastX - 0.25, 0.85, -1.02 + Math.sin(t * 2.1) * 0.12);
    setPatch(jibGeo, 12, 18, (u, v) => {
      const p = tack.clone().lerp(head, v).lerp(clew.clone().lerp(head, v), u);
      const belly = Math.sin(Math.PI * u) * Math.pow(1 - v, 0.7) * (0.2 + puff * 0.1);
      p.x += belly * 0.95;
      p.z += side * belly * 0.4 + Math.sin(t * 5 + v * 6) * u * (1 - v) * 0.015;
      return [p.x, p.y, p.z];
    });
    aim(sheet, clew, new THREE.Vector3(-0.1, 0.78, look.wingOnWing ? 0.72 : -0.2));
  };

  fixed.add(sailor([-1.15, 0.4, 0.5], look.crew[0], 0.16, 0, 0.88));
  fixed.add(sailor([-0.28, 0.4, look.wingOnWing ? 0.46 : -0.42], look.crew[1], look.wingOnWing ? 0.12 : -0.1, 1, 0.88));
  motion.add(bake(fixed));

  return {
    root,
    motion,
    bow: bowX,
    stern: -L / 2,
    half: B / 2,
    animate(t, puff) {
      shapeMain(t, puff);
      shapeJib(t, puff);
      main.rotation.y = -1.36 + Math.sin(t * 0.6) * 0.05;
    },
  };
}

// ================================================================== motor yacht

/** A flybridge motor yacht, about 15 m, for the delivery up the East Coast. */
export function buildYacht(): Boat {
  const L = 15;
  const B = 4.6;
  const root = new THREE.Group();
  const motion = new THREE.Group();
  const fixed = new THREE.Group();
  root.add(motion);
  const half = (s: number) => (B / 2) * (s < 0.5 ? 0.92 + 0.08 * Math.sin(s * Math.PI) : 1 - Math.pow((s - 0.5) / 0.5, 2.2) * 0.97);
  const sheer = (s: number) => 1.5 + s * s * 0.95;
  const white = gloss({ color: 0xf6f4f8 });
  const teak = paint(0xb58a5e, 0.7);
  const glass = paint(0x141a2c, 0.12, 0.3);
  fixed.add(
    hull({
      L,
      half,
      sheer,
      chine: (s) => [0.92 - s * 0.2, 0.3 + Math.pow(s, 3) * 0.8],
      depth: () => 0.5,
      well: { to: 0.2, width: 0.8, drop: 0.5 },
      topsides: [white, white],
      bottom: paint(0x1b2560, 0.4),
      deck: paint(0xe9e7ee, 0.6),
      sole: teak,
    }),
  );
  for (const side of [1, -1]) fixed.add(rail(L, half, sheer, side, 0.06, paint(0x1b2560, 0.4)));
  const house = (long: number, high: number, wide: number, x: number, y: number, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(taper(new RoundedBoxGeometry(long, high, wide, 4, 0.22), 0.62, 0.75), mat);
    mesh.position.set(x, y, 0);
    fixed.add(mesh);
  };
  house(8.4, 2.1, 3.7, -0.2, 2.6, white);
  house(7.6, 0.75, 3.78, -0.1, 2.95, glass);
  house(5.6, 0.7, 3.5, -1.4, 3.85, white);
  house(1.5, 0.6, 2.6, 0.9, 4.35, glass);
  house(3.4, 0.14, 3, -1.9, 5.75, white);
  for (const z of [1.2, -1.2]) for (const x of [-3.2, -0.7]) fixed.add(tube([x, 4, z], [x, 5.75, z], 0.05, white));
  fixed.add(tube([-2.4, 5.8, 0], [-2.7, 7.4, 0], 0.04, white));
  motion.add(bake(fixed));
  return { root, motion, bow: L / 2, stern: -L / 2, half: B / 2, animate() {} };
}

// ================================================================== hull

interface HullSpec {
  L: number;
  /** All along the boat, s from 0 (transom) to 1 (bow): half breadth and height of the deck edge. */
  half(s: number): number;
  sheer(s: number): number;
  /** The chine: breadth as a fraction of the deck's, and height. */
  chine(s: number): [number, number];
  /** Depth of the canoe body. */
  depth(s: number): number;
  /** The cockpit: how far forward it runs, its share of the beam, and its depth. */
  well: { to: number; width: number; drop: number };
  /** To windward and to leeward. */
  topsides: THREE.Material[];
  bottom: THREE.Material;
  deck: THREE.Material;
  sole: THREE.Material;
}

/** A hull in fair curves, crisp only at the chine, deck edge and cockpit. */
function hull({ L, half, sheer, chine, depth, well, topsides, bottom, deck, sole }: HullSpec) {
  const group = new THREE.Group();
  const N = 56;
  const at = (s: number) => (s - 0.5) * L;
  [1, -1].forEach((side, i) => {
    group.add(
      new THREE.Mesh(
        surface(N, 8, (s, q) => {
          const [w, y] = chine(s);
          const flare = Math.sin(Math.PI * q) * 0.018 * L * 0.1;
          return [at(s), sheer(s) + (y - sheer(s)) * q, side * (half(s) * (1 + (w - 1) * q) + flare * Math.min(1, half(s)))];
        }, side < 0),
        topsides[i],
      ),
    );
  });
  group.add(
    new THREE.Mesh(
      surface(N, 22, (s, q) => {
        const [w, y] = chine(s);
        const a = (q - 0.5) * Math.PI;
        const across = Math.sign(a) * Math.pow(Math.abs(Math.sin(a)), 0.9);
        return [at(s), y - (y + depth(s)) * Math.pow(Math.cos(a), 0.75), across * half(s) * w];
      }),
      bottom,
    ),
  );

  // Deck: side decks and foredeck around a sunken cockpit open at the stern.
  const c = well.width;
  const cols = [-1, -(1 + c) / 2, -c - 0.012, -c, -c / 2, 0, c / 2, c, c + 0.012, (1 + c) / 2, 1];
  const rows = [...Array.from({ length: 24 }, (_, i) => (i / 23) * well.to), ...Array.from({ length: 25 }, (_, i) => well.to + 0.004 + (i / 24) * (0.996 - well.to))];
  const deckAt = (s: number, f: number) => {
    const inWell = s <= well.to && Math.abs(f) <= c;
    return sheer(s) + (inWell ? -well.drop : (1 - f * f) * 0.05 * (L / 10.7));
  };
  const flat = surface(rows.length - 1, cols.length - 1, (u, q) => {
    const s = rows[Math.round(u * (rows.length - 1))];
    const f = cols[Math.round(q * (cols.length - 1))];
    return [at(s), deckAt(s, f), f * half(s)];
  }).toNonIndexed();
  flat.computeVertexNormals();
  group.add(new THREE.Mesh(flat, deck));
  const floor = surface(20, 2, (u, q) => {
    const s = u * (well.to - 0.004);
    return [at(s), sheer(s) - well.drop + 0.008, (q * 2 - 1) * half(s) * (c - 0.02)];
  });
  group.add(new THREE.Mesh(floor, sole));

  // Transom, cut down to the cockpit floor.
  const [w, y] = chine(0);
  const b = half(0);
  const outline: [number, number][] = [[-b, sheer(0)], [-b * w, y]];
  for (let i = 1; i < 12; i++) {
    const a = (i / 12 - 0.5) * Math.PI;
    outline.push([Math.sin(a) * b * w, y - (y + depth(0)) * Math.pow(Math.cos(a), 0.75)]);
  }
  outline.push([b * w, y], [b, sheer(0)], [b * c, sheer(0)], [b * c, sheer(0) - well.drop], [-b * c, sheer(0) - well.drop], [-b * c, sheer(0)]);
  const transom = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, h]) => new THREE.Vector2(x, h))));
  transom.rotateY(-Math.PI / 2);
  transom.translate(at(0), 0, 0);
  group.add(new THREE.Mesh(transom, deck));
  return group;
}

/** A smooth sheet over u, q in 0..1. Its texture runs aft to forward, and top down. */
function surface(cols: number, rows: number, at: (u: number, q: number) => P3, flipU = false) {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= cols; i++) {
    for (let j = 0; j <= rows; j++) {
      position.push(...at(i / cols, j / rows));
      uv.push(flipU ? 1 - i / cols : i / cols, 1 - j / rows);
      if (i < cols && j < rows) {
        const a = i * (rows + 1) + j;
        const b = a + rows + 1;
        index.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

function rail(L: number, half: (s: number) => number, sheer: (s: number) => number, side: number, r: number, mat: THREE.Material) {
  const pts = Array.from({ length: 30 }, (_, i) => {
    const s = i / 29;
    return new THREE.Vector3((s - 0.5) * L, sheer(s) + r * 0.4, side * half(s));
  });
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 56, r, 8), mat);
}

/** Narrows and lowers a block toward the bow. */
function taper(geo: THREE.BufferGeometry, width: number, height: number) {
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox!;
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = Math.pow((p.getX(i) - min.x) / (max.x - min.x), 1.6);
    p.setZ(i, p.getZ(i) * (1 + (width - 1) * f));
    if (p.getY(i) > 0) p.setY(i, p.getY(i) * (1 + (height - 1) * f));
  }
  geo.computeVertexNormals();
  return geo;
}

// ================================================================== parts

/** Fixed parts share materials, so each boat can be drawn in a handful of calls. */
const paints = new Map<string, THREE.Material>();
function paint(color: number, roughness: number, metalness = 0) {
  const key = `${color}/${roughness}/${metalness}`;
  let mat = paints.get(key);
  if (!mat) paints.set(key, (mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide })));
  return mat;
}

function gloss(options: THREE.MeshPhysicalMaterialParameters) {
  return new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide, ...options });
}

/** Merges everything under a group into one mesh per material. */
function bake(group: THREE.Group) {
  const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
  group.updateMatrixWorld(true);
  group.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    const material = mesh.material as THREE.Material;
    byMaterial.set(material, [...(byMaterial.get(material) ?? []), geo]);
    mesh.geometry.dispose();
  });
  const out = new THREE.Group();
  byMaterial.forEach((geos, material) => {
    out.add(new THREE.Mesh(mergeGeometries(geos), material));
    geos.forEach((geo) => geo.dispose());
  });
  return out;
}

function tube(a: P3, b: P3, r: number, mat: THREE.Material, rEnd = r) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rEnd, r, va.distanceTo(vb), r < 0.02 ? 5 : 14), mat);
  mesh.position.copy(va).lerp(vb, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
  return mesh;
}

/** Re-aims a tube made one metre long. */
function aim(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  const d = b.clone().sub(a);
  mesh.position.copy(a).lerp(b, 0.5);
  mesh.scale.y = d.length();
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}

/** Someone sitting on the rail, facing in, leaning out by `lean` radians. */
function sailor([x, y, z]: P3, jacket: number, lean: number, i: number, scale = 1) {
  const body = new THREE.Group();
  body.position.set(x, y, z);
  body.scale.setScalar(scale);
  const side = Math.sign(z) || 1;
  body.rotation.set(lean, side > 0 ? 0 : Math.PI, 0);
  if (side < 0) body.rotation.x = -lean;
  const skin = paint(0xc58f70, 0.6);
  const gear = paint(0x23252f, 0.75);
  const vest = paint(jacket, 0.5);
  const capsule = (a: P3, b: P3, r: number, mat: THREE.Material) => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, va.distanceTo(vb), 5, 12), mat);
    mesh.position.copy(va).lerp(vb, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.sub(va).normalize());
    body.add(mesh);
  };
  // Facing -z: hips on the rail, knees in, feet down.
  for (const s of [-0.1, 0.1]) {
    capsule([s, 0.1, 0], [s * 1.3, 0.16, -0.4], 0.085, gear);
    capsule([s * 1.3, 0.16, -0.4], [s * 1.3, -0.2, -0.5], 0.065, gear);
  }
  capsule([0, 0.16, 0.02], [0, 0.5, 0.05], 0.15, gear);
  capsule([0, 0.32, 0.04], [0, 0.52, 0.05], 0.18, vest);
  const reach = 0.12 * Math.sin(i * 2.7);
  for (const s of [-1, 1]) {
    capsule([s * 0.2, 0.54, 0.04], [s * 0.27, 0.32, -0.12], 0.055, vest);
    capsule([s * 0.27, 0.32, -0.12], [s * 0.14 + reach, 0.33, -0.38], 0.045, gear);
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 14), skin);
  head.scale.y = 1.15;
  head.position.set(0, 0.82, 0.02);
  const hat = i % 3 === 1 ? vest : gear;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hat);
  cap.position.set(0, 0.85, 0.02);
  const brim = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.018, 0.13, 2, 0.008), hat);
  brim.position.set(0, 0.86, -0.13);
  body.add(head, cap, brim);
  return body;
}

// ================================================================== cloth

function patch(cols: number, rows: number) {
  return new THREE.PlaneGeometry(1, 1, cols, rows);
}

/** Shapes a sail: u runs luff to leech, v foot to head. */
function setPatch(geo: THREE.BufferGeometry, cols: number, rows: number, at: (u: number, v: number) => P3) {
  const p = geo.attributes.position.array as Float32Array;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) p.set(at(c / cols, 1 - r / rows), (r * (cols + 1) + c) * 3);
  }
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

/**
 * Sailcloth: matt, and lit through from behind when the sun is on the far side.
 * A two-faced sail has a texture with its two sides next to each other.
 */
function cloth(map: THREE.Texture, sun: SunUniform, through: number, twoFaced = false) {
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.62, side: THREE.DoubleSide, envMapIntensity: 0.7 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSun = { value: sun.value };
    shader.uniforms.uTint = { value: sun.through ?? new THREE.Color(1, 0.72, 0.55) };
    shader.uniforms.uThrough = { value: through };
    if (twoFaced) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        'diffuseColor *= texture2D(map, vec2(vMapUv.x * 0.5 + (gl_FrontFacing ? 0.0 : 0.5), vMapUv.y));',
      );
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSun, uTint; uniform float uThrough;')
      .replace(
        '#include <opaque_fragment>',
        `vec3 sunV = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);
         float lit = pow(max(dot(-normal, sunV), 0.0), 0.7);
         float glare = pow(max(dot(-normalize(vViewPosition), sunV), 0.0), 5.0);
         outgoingLight += diffuseColor.rgb * uTint * uThrough * lit * (0.3 + 1.25 * glare);
         #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `cloth${twoFaced}`;
  return material;
}

function bez(a: THREE.Vector3, c: THREE.Vector3, b: THREE.Vector3, t: number) {
  const s = 1 - t;
  return new THREE.Vector3(
    s * s * a.x + 2 * s * t * c.x + t * t * b.x,
    s * s * a.y + 2 * s * t * c.y + t * t * b.y,
    s * s * a.z + 2 * s * t * c.z + t * t * b.z,
  );
}

function mid(a: THREE.Vector3, b: THREE.Vector3) {
  return a.clone().add(b).multiplyScalar(0.5);
}

// ================================================================== textures

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

function canvasTexture(w: number, h: number, draw: Draw) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function poly(ctx: CanvasRenderingContext2D, color: string, points: [number, number][]) {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.fill();
}

/**
 * Spinnaker cloth, cut tri-radially: gores fan out of all three corners.
 * Canvas x runs luff to leech and y head to foot; the cloth narrows to a point
 * at the head, so upright stripes there fan out on the sail.
 */
function kiteTexture([design, body, second, accent]: MatLook['kite']) {
  return canvasTexture(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = body;
    ctx.fillRect(0, 0, w, h);
    const gores = 10;
    if (design === 'plain') {
      // Darker gores at the head and clews, as the doubled cloth there looks.
      const fade = ctx.createLinearGradient(0, 0, 0, h);
      fade.addColorStop(0, second);
      fade.addColorStop(0.3, body);
      fade.addColorStop(0.8, body);
      fade.addColorStop(1, second);
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, w, h);
    } else if (design === 'sunburst') {
      for (let i = 0; i < gores; i += 2) {
        const x = (i / gores) * w;
        poly(ctx, second, [[x, 0], [x + w / gores, 0], [x + w / gores, h * 0.5], [x + w / gores / 2, h * 0.6], [x, h * 0.5]]);
      }
      poly(ctx, accent, [[0, h * 0.74], [w / 2, h * 0.84], [w, h * 0.74], [w, h * 0.84], [w / 2, h * 0.94], [0, h * 0.84]]);
    } else if (design === 'chevron') {
      [0.3, 0.47, 0.64].forEach((y, i) =>
        poly(ctx, i === 1 ? accent : second, [[0, h * y], [w / 2, h * (y + 0.14)], [w, h * y], [w, h * (y + 0.105)], [w / 2, h * (y + 0.245)], [0, h * (y + 0.105)]]),
      );
    } else if (design === 'bands') {
      poly(ctx, second, [[0, 0], [w, 0], [w, h * 0.3], [0, h * 0.36]]);
      poly(ctx, accent, [[0, h * 0.36], [w, h * 0.3], [w, h * 0.4], [0, h * 0.46]]);
      poly(ctx, second, [[0, h * 0.72], [w, h * 0.66], [w, h], [0, h]]);
    } else {
      poly(ctx, second, [[w * 0.5, 0], [w, 0], [w, h], [w * 0.14, h]]);
      poly(ctx, accent, [[w * 0.42, 0], [w * 0.52, 0], [w * 0.22, h], [w * 0.05, h]]);
    }
    // Seams.
    ctx.strokeStyle = design === 'plain' ? 'rgba(8,10,40,0.62)' : 'rgba(20,10,40,0.2)';
    ctx.lineWidth = design === 'plain' ? 4 : 3;
    const line = (x0: number, y0: number, x1: number, y1: number) => {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    };
    for (let i = 1; i < gores; i++) line((i / gores) * w, 0, (i / gores) * w, h * 0.42);
    for (const y of [0.42, 0.53, 0.64]) line(0, h * y, w, h * y);
    for (let i = 0; i <= 6; i++) {
      line(0, h, (i / 6) * w * 0.5, h * 0.64);
      line(w, h, w - (i / 6) * w * 0.5, h * 0.64);
    }
    // Corner patches and tapes.
    ctx.fillStyle = 'rgba(20,10,40,0.28)';
    ctx.fillRect(0, 0, w, h * 0.035);
    for (const x of [0, w]) {
      ctx.beginPath();
      ctx.arc(x, h, w * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = accent;
    ctx.lineWidth = 9;
    ctx.strokeRect(0, 0, w, h);
  });
}

/** A charcoal membrane main, both faces side by side: yarns sweeping out of the corners, white draft stripes, the class number. */
function membraneTexture(numbered = true) {
  return canvasTexture(1536, 1536, (ctx, full, h) => {
    const w = full / 2;
    for (const face of [0, 1]) {
      ctx.save();
      ctx.translate(face * w, 0);
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.clip();
      const shade = ctx.createLinearGradient(0, 0, w, 0);
      shade.addColorStop(0, '#45454f');
      shade.addColorStop(1, '#2c2c35');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);
      const yarns = (x0: number, y0: number, x1: number, y1: number, bend: number, alpha: number) => {
        ctx.strokeStyle = `rgba(200,195,220,${alpha})`;
        ctx.lineWidth = 1.6;
        for (let i = -14; i <= 14; i++) {
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo((x0 + x1) / 2 + i * bend, (y0 + y1) / 2 + i * bend * 0.4, x1, y1);
          ctx.stroke();
        }
      };
      yarns(w, h, w * 0.35, 0, 40, 0.14);
      yarns(0, h, w * 0.2, 0, 34, 0.1);
      yarns(w, h, 0, h * 0.94, 9, 0.14);
      ctx.fillStyle = 'rgba(8,8,14,0.4)';
      for (let i = 0; i < 6; i++) ctx.fillRect(0, h * (0.045 + i * 0.158), w, 8);
      ctx.strokeStyle = '#f2f0f6';
      ctx.lineWidth = 11;
      for (const y of [0.24, 0.5, 0.76]) {
        ctx.beginPath();
        ctx.moveTo(0, h * y);
        ctx.quadraticCurveTo(w / 2, h * (y + 0.022), w * 0.97, h * (y + 0.008));
        ctx.stroke();
      }
      // The sail tapers, so the number is set wide to look right on it.
      ctx.translate(w * 0.62, h * 0.445);
      ctx.scale(face ? -1.5 : 1.5, 1);
      ctx.font = `800 ${h * 0.072}px "Helvetica Neue", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#f2f0f6';
      if (numbered) ctx.fillText('1070', 0, 0);
      ctx.restore();
    }
  });
}

/** Topsides, drawn bow right on the windward side and mirrored to leeward. */
function topsidesTexture(look: MatLook, side: number) {
  return canvasTexture(2048, 256, (ctx, w, h) => {
    ctx.save();
    if (side < 0) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.fillStyle = look.hull;
    ctx.fillRect(0, 0, w, h);
    if (look.flash) poly(ctx, look.flash, [[w, h * 0.1], [w, h * 0.62], [w * 0.3, h * 0.9], [0, h * 0.96], [0, h * 0.86], [w * 0.55, h * 0.62]]);
    ctx.fillStyle = `#${(look.bottom ?? 0x15161d).toString(16).padStart(6, '0')}`;
    ctx.fillRect(0, h * 0.95, w, h * 0.05);
    ctx.restore();
    if (!look.name) return;
    // Fat, tall block letters with a black drop shadow, fitted to a set width whatever the font.
    const [words, color] = look.name;
    const size = h * 0.5;
    ctx.font = `900 ${size}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
    const widest = Math.max(...words.map((word) => ctx.measureText(word).width));
    ctx.translate(side > 0 ? w * 0.03 : w * 0.97, h * 0.25);
    ctx.scale((w * 0.3) / widest, 1);
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'miter';
    ctx.lineWidth = size * 0.1;
    words.forEach((word, i) => {
      const x = (side > 0 ? 0 : -widest) + (widest - ctx.measureText(word).width) / 2;
      const y = i * h * 0.46;
      for (const [dx, dy, tone] of [[8, 9, '#10111c'], [0, 0, color]] as const) {
        ctx.fillStyle = ctx.strokeStyle = tone;
        ctx.strokeText(word, x + dx, y + dy);
        ctx.fillText(word, x + dx, y + dy);
      }
    });
  });
}

/**
 * White dacron with seams, the school's colours across the head, and the sail
 * number on both faces, one above the other so they don't clash where they
 * show through.
 */
function dacronTexture({ number, band }: FjLook, kind: 'main' | 'jib') {
  return canvasTexture(768, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#f7f3ec';
    ctx.fillRect(0, 0, w, h);
    const top = kind === 'main' ? 0.07 : 0.1;
    ctx.fillStyle = band[0];
    ctx.fillRect(0, h * top, w, h * 0.1);
    ctx.fillStyle = band[1];
    ctx.fillRect(0, h * (top + 0.115), w, h * 0.04);
    ctx.strokeStyle = 'rgba(70,60,90,0.24)';
    ctx.lineWidth = 2.5;
    for (let y = 0.1; y < 1; y += 0.105) {
      ctx.beginPath();
      ctx.moveTo(0, h * y);
      ctx.lineTo(w, h * (y - 0.03));
      ctx.stroke();
    }
    if (kind === 'main') {
      ctx.fillStyle = 'rgba(70,60,90,0.2)';
      for (const y of [0.25, 0.44, 0.63, 0.82]) ctx.fillRect(w * 0.62, h * y, w * 0.38, 9);
    } else {
      // A clear panel to see through.
      ctx.fillStyle = 'rgba(120,140,190,0.35)';
      ctx.fillRect(w * 0.3, h * 0.88, w * 0.4, h * 0.07);
    }
    ctx.fillStyle = '#14162a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Set wide, since the sail narrows toward its head.
    const place = (y: number, wide: number, mirrored: boolean) => {
      ctx.save();
      ctx.translate(w * 0.46, h * y);
      ctx.scale(mirrored ? -wide : wide, 1);
      ctx.font = `800 ${h * 0.15}px "Helvetica Neue", Arial, sans-serif`;
      ctx.fillText(number, 0, 0);
      ctx.restore();
    };
    const wide = kind === 'main' ? 1.75 : 2.1;
    place(0.42, wide * 1.15, true);
    place(0.62, wide * 0.9, false);
  });
}
