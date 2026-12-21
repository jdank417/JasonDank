import * as THREE from 'three';

/**
 * A fleet of International One Designs beating upwind at sunset, built from
 * primitives in the spirit of early-2000s real-time 3D: flat-shaded lofted
 * hulls, chunky water, and a slightly low render resolution scaled up without
 * smoothing.
 *
 * The fleet sails on; the camera paces it from windward. Boats heel, pitch
 * through the waves and jostle for position, crews hike on the rail, foam
 * trails off the sterns, a windward mark comes and goes, gulls wheel
 * overhead. With reduced motion it is drawn once, still. Returns a function
 * that tears it all down.
 *
 * World axes: the fleet heads mostly +x (right) and a little -z (away from
 * the camera). The wind blows from +z, the camera's side, so the boats heel
 * away and their crews hike toward the viewer, with the sunset behind them.
 */

/** Fraction of CSS pixels rendered: below 1 gives the chunky console look. */
const RENDER_SCALE = 0.6;

/** Boat speed, in scene units a second. */
const SPEED = 1.6;
const HEADING = Math.atan2(0.32, 1);
const DIR = new THREE.Vector3(Math.cos(HEADING), 0, -Math.sin(HEADING));
const SIDE = new THREE.Vector3(Math.sin(HEADING), 0, Math.cos(HEADING)); // to windward

interface Entry {
  sail: string;
  hull: number;
  /** Place in the fleet: metres ahead (+) or astern, and to windward (+) or leeward. */
  ahead: number;
  windward: number;
}

// IOD 7 (Gypsey) and IOD 16 (Tango) are boats raced from the résumé.
const FLEET: Entry[] = [
  { sail: '7', hull: 0x14235c, ahead: 0, windward: 0 },
  { sail: '16', hull: 0xe9e1cf, ahead: -4, windward: -5 },
  { sail: '11', hull: 0x1e4a3a, ahead: -9.5, windward: -3 },
  { sail: '22', hull: 0x8a2430, ahead: -11, windward: -10.5 },
  { sail: '3', hull: 0x111114, ahead: -17, windward: -8 },
  { sail: '9', hull: 0xd9c9a3, ahead: -20, windward: -15 },
];

export function mountRegatta(host: HTMLElement): () => void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = host.clientWidth < 640;

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(RENDER_SCALE);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const canvas = renderer.domElement;
  canvas.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;opacity:0;transition:opacity 1.2s ease';
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x5a2a78, 40, 140);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);

  // ---------------------------------------------------------------- sky
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(250, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0.25, 0.05, -1).normalize() } },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSun;
        varying vec3 vDir;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
        }
        float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
        void main() {
          float h = clamp(vDir.y, -0.2, 1.0);
          vec3 horizon = vec3(1.0, 0.55, 0.22);
          vec3 mid = vec3(0.62, 0.24, 0.52);
          vec3 high = vec3(0.24, 0.14, 0.55);
          vec3 top = vec3(0.06, 0.05, 0.2);
          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.12, h));
          col = mix(col, high, smoothstep(0.12, 0.32, h));
          col = mix(col, top, smoothstep(0.32, 0.8, h));
          // The sun, low on the horizon, and its warm haze.
          float d = max(0.0, dot(vDir, uSun));
          col += vec3(1.0, 0.6, 0.25) * pow(d, 18.0) * 0.8;
          col = mix(col, vec3(1.0, 0.92, 0.7), smoothstep(0.9985, 0.9992, d));
          // Long streaky clouds, lit from below.
          vec2 uv = vec2(atan(vDir.x, -vDir.z) * 2.5, h * 16.0);
          float c = fbm(uv * vec2(1.0, 0.3) + vec2(uTime * 0.01, 0.0));
          c = smoothstep(0.52, 0.85, c) * smoothstep(0.03, 0.1, h) * (1.0 - smoothstep(0.35, 0.7, h));
          vec3 cloud = mix(vec3(1.0, 0.62, 0.35), vec3(0.5, 0.28, 0.6), smoothstep(0.08, 0.35, h));
          col = mix(col, cloud, c * 0.7);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  scene.add(sky);

  // ---------------------------------------------------------------- lights
  scene.add(new THREE.HemisphereLight(0xb79cff, 0x1a1040, 1.1));
  const sunLight = new THREE.DirectionalLight(0xffa560, 2.6);
  scene.add(sunLight);
  scene.add(sunLight.target);
  const fill = new THREE.DirectionalLight(0x9fb0ff, 1.4);
  scene.add(fill);
  scene.add(fill.target);

  // ---------------------------------------------------------------- water
  const CELL = 1.5;
  const COLS = small ? 56 : 80;
  const ROWS = small ? 40 : 56;
  const waterGeo = new THREE.PlaneGeometry(COLS * CELL, ROWS * CELL, COLS, ROWS);
  waterGeo.rotateX(-Math.PI / 2);
  const waterBase = Float32Array.from(waterGeo.attributes.position.array);
  const water = new THREE.Mesh(
    waterGeo,
    new THREE.MeshStandardMaterial({ color: 0x3a3a9e, emissive: 0x120c3a, roughness: 0.38, metalness: 0.15, flatShading: true }),
  );
  scene.add(water);
  const waveAt = (x: number, z: number, t: number) =>
    Math.sin(x * 0.32 - z * 0.12 + t * 1.2) * 0.18 +
    Math.sin(z * 0.5 + x * 0.1 + t * 1.6) * 0.12 +
    Math.sin((x - z) * 0.9 + t * 2.4) * 0.05;

  // The sun's path on the water.
  const glitterTex = radialTexture('rgba(255,190,110,0.9)', 'rgba(255,140,60,0)');
  const glitter = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 120),
    new THREE.MeshBasicMaterial({ map: glitterTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
  );
  glitter.rotation.x = -Math.PI / 2;
  scene.add(glitter);

  // ---------------------------------------------------------------- far shore
  // Three identical stretches of coast that wrap, drifting by slowly.
  const TILE = 110;
  const shore = new THREE.Group();
  const windows: THREE.MeshBasicMaterial[] = [];
  const glowTex = radialTexture('rgba(255,210,140,1)', 'rgba(255,150,60,0)');
  for (let k = -1; k <= 1; k++) {
    const tile = makeShore(windows, glowTex);
    tile.position.x = k * TILE;
    shore.add(tile);
  }
  scene.add(shore);

  // ---------------------------------------------------------------- fleet
  const boats = FLEET.map((entry) => {
    const boat = makeIOD(entry.sail, entry.hull);
    scene.add(boat.root);
    return { ...entry, ...boat, jostle: Math.random() * 10 };
  });

  // The windward mark and a committee boat flying the class flag.
  const mark = makeMark();
  scene.add(mark);

  // ---------------------------------------------------------------- foam
  const FOAM = small ? 500 : 900;
  const foamPos = new Float32Array(FOAM * 3);
  const foamCol = new Float32Array(FOAM * 3);
  const foamVel = new Float32Array(FOAM * 3);
  const foamLife = new Float32Array(FOAM);
  let foamNext = 0;
  const foamGeo = new THREE.BufferGeometry();
  foamGeo.setAttribute('position', new THREE.BufferAttribute(foamPos, 3));
  foamGeo.setAttribute('color', new THREE.BufferAttribute(foamCol, 3));
  const foamTex = radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const foam = new THREE.Points(
    foamGeo,
    new THREE.PointsMaterial({
      size: 0.45,
      map: foamTex,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  foam.frustumCulled = false;
  scene.add(foam);
  const emit = (x: number, y: number, z: number, vx: number, vz: number) => {
    const i = foamNext;
    foamNext = (foamNext + 1) % FOAM;
    foamPos.set([x, y, z], i * 3);
    foamVel.set([vx, 0, vz], i * 3);
    foamLife[i] = 1;
  };

  // ---------------------------------------------------------------- gulls
  const gulls = Array.from({ length: 3 }, (_, i) => {
    const gull = makeGull();
    gull.root.scale.setScalar(0.7);
    scene.add(gull.root);
    return { ...gull, phase: i * 2.1, radius: 7 + i * 3, height: 10 + i * 1.5 };
  });

  // ---------------------------------------------------------------- input
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  let aspect = 1;
  const resize = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setSize(w, h, false);
    aspect = w / h;
    camera.aspect = aspect;
    camera.fov = aspect < 0.8 ? 64 : aspect < 1.2 ? 54 : 42;
    camera.updateProjectionMatrix();
    if (reduced) frame(12, 0);
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  // ---------------------------------------------------------------- frame
  const lead = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  let first = true;

  function frame(t: number, dt: number) {
    pointer.x += (pointer.tx - pointer.x) * 0.04;
    pointer.y += (pointer.ty - pointer.y) * 0.04;
    const rect = host.getBoundingClientRect();
    const scrolled = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height)));

    lead.copy(DIR).multiplyScalar(t * SPEED);

    // Boats: hold their place in the fleet, jostling, riding the waves.
    boats.forEach((b, i) => {
      const ahead = b.ahead + Math.sin(t * 0.08 + b.jostle) * 2.2;
      const windward = b.windward + Math.sin(t * 0.05 + b.jostle * 2) * 0.8;
      tmp.copy(lead).addScaledVector(DIR, ahead).addScaledVector(SIDE, windward);
      const bow = waveAt(tmp.x + DIR.x * 2.5, tmp.z + DIR.z * 2.5, t);
      const stern = waveAt(tmp.x - DIR.x * 2.5, tmp.z - DIR.z * 2.5, t);
      b.root.position.set(tmp.x, (bow + stern) / 2 - 0.05, tmp.z);
      b.root.rotation.y = HEADING;
      const gust = Math.sin(t * 0.35 + i) * 0.5 + Math.sin(t * 0.9 + i * 3) * 0.25;
      b.heel.rotation.x = -(0.32 + gust * 0.1);
      b.heel.rotation.z = Math.atan2(bow - stern, 5) * 0.8;
      b.main.rotation.y = -(0.16 + gust * 0.03);
      b.crew.forEach((c, k) => (c.rotation.x = 0.9 + Math.sin(t * 1.3 + k + i) * 0.06));

      // Foam: a bow wave and a wake off the stern.
      if (dt > 0) {
        const sx = tmp.x - DIR.x * 3;
        const sz = tmp.z - DIR.z * 3;
        for (let n = 0; n < 2; n++) {
          emit(
            sx + (Math.random() - 0.5) * 0.6,
            waveAt(sx, sz, t) + 0.05,
            sz + (Math.random() - 0.5) * 0.6,
            (Math.random() - 0.5) * 0.4,
            (Math.random() - 0.5) * 0.4,
          );
        }
        const bx = tmp.x + DIR.x * 2.4;
        const bz = tmp.z + DIR.z * 2.4;
        if (Math.random() < 0.7) {
          const side = Math.random() < 0.5 ? -1 : 1;
          emit(bx, waveAt(bx, bz, t) + 0.1, bz, SIDE.x * side * 0.9 + DIR.x * 0.6, SIDE.z * side * 0.9 + DIR.z * 0.6);
        }
      }
    });

    // Foam drifts, spreads and fades.
    for (let i = 0; i < FOAM; i++) {
      if (foamLife[i] <= 0) {
        foamCol.set([0, 0, 0], i * 3);
        continue;
      }
      foamLife[i] -= dt * 0.28;
      foamPos[i * 3] += foamVel[i * 3] * dt;
      foamPos[i * 3 + 2] += foamVel[i * 3 + 2] * dt;
      foamPos[i * 3 + 1] = waveAt(foamPos[i * 3], foamPos[i * 3 + 2], t) + 0.06;
      const a = Math.max(0, foamLife[i]) * 0.55;
      foamCol.set([a, a * 0.95, a * 0.9], i * 3);
    }
    foamGeo.attributes.position.needsUpdate = true;
    foamGeo.attributes.color.needsUpdate = true;

    // Camera: pace the fleet from windward, a touch behind the leader.
    const portrait = aspect < 1;
    camPos
      .copy(lead)
      .addScaledVector(DIR, portrait ? -6 : -3)
      .addScaledVector(SIDE, portrait ? 21 : 20)
      .add(tmp.set(pointer.x * 1.6 + Math.sin(t * 0.11) * 1.2, 4 - pointer.y * 0.8 + Math.sin(t * 0.17) * 0.4 + scrolled * 3, 0));
    camLook.copy(lead).addScaledVector(DIR, portrait ? -7 : -9).addScaledVector(SIDE, -6);
    camLook.y = portrait ? 1.6 : 1.8;
    if (first || dt === 0) {
      camera.position.copy(camPos);
      first = false;
    } else {
      camera.position.lerp(camPos, 0.08);
    }
    camera.lookAt(camLook);

    // Everything far away follows the camera.
    sky.position.copy(camera.position);
    (sky.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
    sunLight.position.copy(camera.position).add(tmp.set(30, 18, -60));
    sunLight.target.position.copy(lead);
    fill.position.copy(camera.position).add(tmp.set(-10, 12, 20));
    fill.target.position.copy(lead);
    glitter.position.set(camera.position.x + 14, 0.3, camera.position.z - 70);

    // Water: the mesh follows the camera in whole cells, waves in world space.
    const wx = Math.round((camera.position.x + 10) / CELL) * CELL;
    const wz = Math.round((camera.position.z - 30) / CELL) * CELL;
    water.position.set(wx, 0, wz);
    const pos = waterGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < pos.length; i += 3) {
      pos[i + 1] = waveAt(waterBase[i] + wx, waterBase[i + 2] + wz, t);
    }
    waterGeo.attributes.position.needsUpdate = true;
    waterGeo.computeVertexNormals();
    (glitter.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 4.3) * 0.12;

    // The coast drifts by at a tenth of the fleet's speed, wrapping.
    const drift = camera.position.x * 0.1;
    shore.position.set(camera.position.x - (((drift % TILE) + TILE) % TILE), 0, camera.position.z - 95);
    windows.forEach((mat, i) => {
      const flick = Math.sin(t * (1.5 + (i % 4)) + i) * 0.04;
      mat.color.setRGB(1, 0.42 + flick, 0.1);
    });

    // The mark comes up ahead every so often and falls astern.
    const lap = 90;
    const along = 46 - (((t * SPEED) % lap) + lap) % lap;
    mark.position.copy(lead).addScaledVector(DIR, along).addScaledVector(SIDE, -10);
    mark.position.y = waveAt(mark.position.x, mark.position.z, t);
    mark.rotation.z = Math.sin(t * 1.4) * 0.12;

    // Gulls wheel over the leader.
    gulls.forEach((g) => {
      const a = t * 0.35 + g.phase;
      g.root.position.copy(lead).add(tmp.set(Math.cos(a) * g.radius, g.height + Math.sin(t * 0.8 + g.phase), Math.sin(a) * g.radius * 0.6));
      g.root.rotation.y = -a;
      const flap = Math.sin(t * 7 + g.phase * 3) * 0.6;
      g.left.rotation.x = flap;
      g.right.rotation.x = -flap;
    });

    renderer.render(scene, camera);
  }

  // ---------------------------------------------------------------- loop
  let raf = 0;
  let visible = true;
  let last = performance.now();
  let clock = 12;
  const loop = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    frame(clock, dt);
    if (visible && !document.hidden) raf = requestAnimationFrame(loop);
  };
  const resume = () => {
    if (!reduced && !raf && visible && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(loop);
    }
  };
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    resume();
  });
  io.observe(host);
  document.addEventListener('visibilitychange', resume);

  resize();
  // Start with the wakes already drawn out behind the boats.
  if (!reduced) for (let i = 0; i < 90; i++) frame(clock - 3 + i / 30, 1 / 30);
  frame(clock, 0);
  canvas.style.opacity = '1';
  resume();

  return () => {
    cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    document.removeEventListener('visibilitychange', resume);
    window.removeEventListener('pointermove', onPointer);
    const textures = new Set<THREE.Texture>();
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      mesh.geometry?.dispose();
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(material) ? material : material ? [material] : []).forEach((m) => {
        Object.values(m).forEach((value) => value instanceof THREE.Texture && textures.add(value));
        m.dispose();
      });
    });
    textures.forEach((texture) => texture.dispose());
    renderer.dispose();
    canvas.remove();
  };
}

// ================================================================== the boat

/**
 * An International One Design, roughly to scale (1 unit ≈ 1.5 m): long
 * overhangs, a narrow lofted hull, a tall masthead-ish rig with a big main and
 * a small jib, and three crew hiking on the windward rail. Local +x is
 * forward and +z is to windward.
 */
function makeIOD(sailNumber: string, hullColor: number) {
  const root = new THREE.Group();
  const heel = new THREE.Group();
  root.add(heel);

  const L = 6.2;
  const hull = new THREE.Mesh(
    loftHull(L, 1.25),
    new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.35, metalness: 0.1, flatShading: true, side: THREE.DoubleSide }),
  );
  heel.add(hull);
  const deck = new THREE.Mesh(
    deckGeometry(L, 1.25),
    new THREE.MeshStandardMaterial({ color: 0xb98a55, roughness: 0.7, flatShading: true, side: THREE.DoubleSide }),
  );
  heel.add(deck);
  const cockpit = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.12, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 }),
  );
  cockpit.position.set(-0.9, 0.58, 0);
  heel.add(cockpit);
  const keel = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.9, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x1a1a24, flatShading: true }),
  );
  keel.position.set(0.1, -0.75, 0);
  heel.add(keel);

  // Rig.
  const spar = new THREE.MeshStandardMaterial({ color: 0xd8cfbf, roughness: 0.5 });
  const mastX = 0.9;
  const mastTop = 8.2;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, mastTop, 6), spar);
  mast.position.set(mastX, mastTop / 2 + 0.4, 0);
  heel.add(mast);
  const forestay = line([L / 2 - 0.15, 0.62, 0], [mastX, mastTop * 0.82, 0]);
  heel.add(forestay);

  // The main hangs off the mast and swings a little; its boom with it.
  const main = new THREE.Group();
  main.position.set(mastX, 0, 0);
  heel.add(main);
  const boomY = 1.05;
  const footLen = 3.4;
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, footLen, 6), spar);
  boom.rotation.z = Math.PI / 2;
  boom.position.set(-footLen / 2, boomY, 0);
  main.add(boom);
  const sailTex = sailTexture(sailNumber);
  const sailMat = new THREE.MeshStandardMaterial({
    map: sailTex,
    color: 0xffffff,
    emissive: 0xff8a3a,
    emissiveIntensity: 0.22,
    roughness: 0.85,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const mainsail = new THREE.Mesh(sailGeometry(footLen, mastTop - 0.3 - boomY, 0.35), sailMat);
  mainsail.position.set(-0.05, boomY + 0.05, 0);
  main.add(mainsail);

  const jibMat = new THREE.MeshStandardMaterial({
    color: 0xf4ead8,
    emissive: 0xff8a3a,
    emissiveIntensity: 0.22,
    roughness: 0.85,
    side: THREE.DoubleSide,
    flatShading: true,
  });
  const jib = new THREE.Mesh(sailGeometry(2.2, mastTop * 0.78 - 0.7, 0.3, true), jibMat);
  jib.position.set(L / 2 - 0.25, 0.7, 0);
  jib.rotation.y = -0.1;
  heel.add(jib);

  // Crew on the windward rail, leaning out.
  const jackets = [0xd94a2a, 0xf2c14e, 0x2a6fd9];
  const crew = [-0.4, -1.2, -1.9].map((x, k) => {
    const sailor = new THREE.Group();
    sailor.position.set(x, 0.62, 0.55);
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.16, 0.42, 3, 6),
      new THREE.MeshStandardMaterial({ color: jackets[k], roughness: 0.6, flatShading: true }),
    );
    body.position.y = 0.3;
    sailor.add(body);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xe0a882, roughness: 0.7, flatShading: true }),
    );
    head.position.y = 0.7;
    sailor.add(head);
    sailor.rotation.x = 0.9;
    heel.add(sailor);
    return sailor;
  });

  return { root, heel, main, crew };
}

/** The hull as lofted cross sections: sheer, round bilge, canoe body. */
function loftHull(L: number, beam: number) {
  const STATIONS = 14;
  const SEGS = 6;
  const positions: number[] = [];
  const ring = (s: number) => {
    const x = (s - 0.5) * L;
    // Long overhangs: full beam amidships, fine at both ends.
    const half = (beam / 2) * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, s * 0.96 + 0.02))), 0.75);
    const sheer = 0.55 + Math.pow((s - 0.48) * 2, 2) * 0.32;
    const body = Math.sin(Math.PI * Math.min(1, Math.max(0, (s - 0.16) / 0.68)));
    const depth = 0.42 * Math.pow(body, 0.8) - 0.05;
    // From one sheer, down round the bilge to the keel, and up to the other.
    return Array.from({ length: SEGS * 2 + 1 }, (_, j) => {
      const k = Math.abs(j - SEGS) / SEGS; // 0 at the keel, 1 at the sheer
      return new THREE.Vector3(
        x,
        -depth + (sheer + depth) * Math.pow(k, 1.6),
        Math.sign(j - SEGS) * half * Math.pow(Math.sin((k * Math.PI) / 2), 0.55),
      );
    });
  };
  const rings = Array.from({ length: STATIONS + 1 }, (_, i) => ring(i / STATIONS));
  for (let i = 0; i < STATIONS; i++) {
    const a = rings[i];
    const b = rings[i + 1];
    for (let j = 0; j < a.length - 1; j++) {
      positions.push(...a[j].toArray(), ...b[j].toArray(), ...b[j + 1].toArray());
      positions.push(...a[j].toArray(), ...b[j + 1].toArray(), ...a[j + 1].toArray());
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** The deck: a fan between the two sheer lines. */
function deckGeometry(L: number, beam: number) {
  const STATIONS = 14;
  const positions: number[] = [];
  const at = (s: number, side: number) => {
    const half = (beam / 2) * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, s * 0.96 + 0.02))), 0.75);
    const sheer = 0.55 + Math.pow((s - 0.48) * 2, 2) * 0.32;
    return [(s - 0.5) * L, sheer + 0.01, side * half];
  };
  for (let i = 0; i < STATIONS; i++) {
    const s0 = i / STATIONS;
    const s1 = (i + 1) / STATIONS;
    positions.push(...at(s0, -1), ...at(s1, 1), ...at(s1, -1));
    positions.push(...at(s0, -1), ...at(s0, 1), ...at(s1, 1));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * A triangular sail as a cambered grid: luff up the local y axis, foot aft
 * along -x, bellied to leeward (-z). `jib` sets the luff raked aft from the tack.
 */
function sailGeometry(foot: number, luff: number, camber: number, jib = false) {
  // Both sails run aft (-x) from their luff.
  const N = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const at = (u: number, v: number) => {
    const w = 1 - v; // the sail narrows to the head
    const x = jib ? -v * foot * 0.95 - u * w * foot * 0.05 - u * w * foot : -u * w * foot;
    const y = v * luff + (jib ? 0 : u * w * 0.15);
    const z = -Math.sin(Math.PI * u) * camber * w * foot * 0.35;
    return { p: [x, y, z], uv: [u * w, v] };
  };
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N - i; j++) {
      const a = at(j / N, i / N);
      const b = at((j + 1) / N, i / N);
      const c = at(j / N, (i + 1) / N);
      positions.push(...a.p, ...b.p, ...c.p);
      uvs.push(...a.uv, ...b.uv, ...c.uv);
      if (j < N - i - 1) {
        const d = at((j + 1) / N, (i + 1) / N);
        positions.push(...b.p, ...d.p, ...c.p);
        uvs.push(...b.uv, ...d.uv, ...c.uv);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/** Sailcloth with panel seams, battens and the sail number. */
function sailTexture(sailNumber: string) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f6eddc';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(120,100,80,0.35)';
  ctx.lineWidth = 2;
  for (let y = 18; y < size; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y - 10);
    ctx.stroke();
  }
  // u runs aft, which is to the viewer's left from windward: mirror the
  // number so it reads from the camera's side.
  ctx.save();
  ctx.translate(size * 0.3, size * (1 - 0.44));
  ctx.scale(-1, 1);
  ctx.fillStyle = '#14163a';
  ctx.font = 'bold 72px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sailNumber, 0, 0);
  ctx.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  return texture;
}

// ================================================================== the rest

function makeMark() {
  const mark = new THREE.Group();
  const buoy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.7, 1.6, 8),
    new THREE.MeshStandardMaterial({ color: 0xff6a1a, emissive: 0x401000, roughness: 0.5, flatShading: true }),
  );
  buoy.position.y = 0.6;
  mark.add(buoy);
  const top = new THREE.Mesh(
    new THREE.ConeGeometry(0.5, 0.5, 8),
    new THREE.MeshStandardMaterial({ color: 0xff6a1a, emissive: 0x401000, roughness: 0.5, flatShading: true }),
  );
  top.position.y = 1.65;
  mark.add(top);
  return mark;
}

function makeGull() {
  const root = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf2ece4, side: THREE.DoubleSide, flatShading: true });
  const body = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.6, 5), white);
  body.rotation.z = -Math.PI / 2;
  root.add(body);
  const wing = () => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0.15, 0, 0, -0.15, 0, 0, -0.05, 0, 0.75], 3));
    geo.computeVertexNormals();
    return geo;
  };
  const left = new THREE.Mesh(wing(), white);
  const right = new THREE.Mesh(wing(), white);
  right.scale.z = -1;
  root.add(left, right);
  return { root, left, right };
}

/** One stretch of far coast: low hills, a town with lit windows, a lighthouse. */
function makeShore(windows: THREE.MeshBasicMaterial[], glowTex: THREE.Texture) {
  const tile = new THREE.Group();
  const land = new THREE.MeshStandardMaterial({ color: 0x2a1d52, roughness: 1, flatShading: true });
  for (let i = 0; i < 7; i++) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(10 + (i % 3) * 4, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), land);
    hill.scale.y = 0.28 + (i % 2) * 0.1;
    hill.position.set(-50 + i * 16, 0, -(i % 2) * 6);
    tile.add(hill);
  }
  const wallColors = [0x4a3a7a, 0x5a3a6a, 0x3c3c78, 0x6a4060, 0x8a7aa0];
  for (let i = 0; i < 16; i++) {
    const w = 1.6 + (i % 3) * 0.5;
    const h = 1.6 + ((i * 7) % 5) * 0.35;
    const x = -28 + i * 3.6 + Math.sin(i * 12.9) * 0.8;
    const z = 4 + Math.sin(i * 4.1) * 2;
    const house = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, 1.8),
      new THREE.MeshStandardMaterial({ color: wallColors[i % wallColors.length], roughness: 0.9, flatShading: true }),
    );
    house.position.set(x, h / 2 + 0.6, z);
    tile.add(house);
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(w * 0.8, 1, 4),
      new THREE.MeshStandardMaterial({ color: 0x1f1a46, roughness: 0.9, flatShading: true }),
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(x, h + 1.1, z);
    tile.add(roof);
    if (i % 3 !== 1) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xff9a38, fog: false, toneMapped: false });
      windows.push(mat);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.5), mat);
      win.position.set(x, h * 0.6 + 0.6, z + 0.91);
      tile.add(win);
    }
  }
  // A white church steeple and a lighthouse on the point.
  const white = new THREE.MeshStandardMaterial({ color: 0xe4dcf0, roughness: 0.6, flatShading: true });
  const steeple = new THREE.Mesh(new THREE.BoxGeometry(1, 4.5, 1), white);
  steeple.position.set(4, 2.9, 3);
  tile.add(steeple);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.4, 4), new THREE.MeshStandardMaterial({ color: 0x1f1a46, flatShading: true }));
  spire.rotation.y = Math.PI / 4;
  spire.position.set(4, 6.3, 3);
  tile.add(spire);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 6, 10), white);
  tower.position.set(36, 4.5, 6);
  tile.add(tower);
  const lamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.7, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd28a, fog: false, toneMapped: false }),
  );
  lamp.position.set(36, 7.85, 6);
  tile.add(lamp);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
  );
  glow.position.set(36, 7.85, 6);
  glow.scale.setScalar(5);
  tile.add(glow);
  return tile;
}

function line(a: number[], b: number[]) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b], 3));
  return new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x2a2440 }));
}

function radialTexture(inner: string, outer: string) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
