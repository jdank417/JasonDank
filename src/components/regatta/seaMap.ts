import * as THREE from 'three';
import { mapCamera } from '@/lib/mapCamera';
import { buildMat1070, buildYacht } from './boats';
import { FAWN } from './scenes';

/**
 * The "Where I've sailed" chart as a model at dusk: land raised out of a
 * moving sea, lit low from the west, with harbour lights along the shore and
 * a boat to sail around it. One shader draws land and water from a map of the
 * distance to the coast, so it costs little next to the racing scenes.
 */

export interface SeaMap {
  /** Puts the boat at a chart position, on a compass heading in degrees. */
  sail(x: number, y: number, heading: number, show: boolean): void;
  stop(): void;
}

export interface SeaMapSpec {
  /** The coastline as an SVG path, on a chart 1000 wide and `height` tall. */
  coast: string;
  height: number;
  /** Narrow water the coastline leaves out. */
  river: [number, number][];
  route: [number, number][];
  craft: 'mat' | 'yacht';
  /** Draw single frames instead of running. */
  still: boolean;
  /** Called once the first frame is up. */
  onReady(): void;
}

const SUN = new THREE.Vector3(-0.82, 0.36, -0.44).normalize();

export function mountSeaMap(host: HTMLElement, spec: SeaMapSpec): SeaMap {
  const { height } = spec;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const view = mapCamera(height);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, view.up, view.back);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const near = 200;
  camera.projectionMatrix.makePerspective(-view.side * near, view.side * near, view.top * near, view.bottom * near, near, 20000);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

  const scene = new THREE.Scene();
  const sunlight = new THREE.DirectionalLight(0xffb27a, 3.4);
  sunlight.position.copy(SUN);
  const front = new THREE.DirectionalLight(0xc9b8ff, 1.5);
  front.position.set(0.3, 0.7, 1);
  scene.add(sunlight, front, new THREE.HemisphereLight(0xb79cff, 0x2a1c5c, 1.5));

  const uniforms = {
    uMap: { value: coastMap(spec) },
    uSize: { value: new THREE.Vector2(1000, height) },
    uSun: { value: SUN },
    uTime: { value: 0 },
    /** Chart units to a CSS pixel, so texture reads the same on every view and screen. */
    uPx: { value: 1.5 },
    uBoat: { value: new THREE.Vector4(-9999, 0, 1, 0) },
    uLong: { value: 60 },
  };
  // A margin all round, so raised land never lifts clear of the picture's edge.
  const rows = Math.round((280 * height) / 1000);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1100, height + 160, 280, rows).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({ uniforms, vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG }),
  );
  // Drawn in this order: ground, then the route lying on it, then the boat over both.
  scene.add(ground, routeLine(spec.route, height, uniforms));

  const sun = { value: SUN };
  const boat = spec.craft === 'mat' ? buildMat1070(FAWN, sun) : buildYacht();
  const long = boat.bow - boat.stern;
  const rig = new THREE.Group();
  rig.add(boat.root);
  rig.traverse((object) => (object.renderOrder = object instanceof THREE.Group ? 0 : 2));
  rig.visible = false;
  scene.add(rig);

  let ratio = Math.min(window.devicePixelRatio || 1, 2);
  let raf = 0;
  let last = 0;
  let time = 4;
  let seen = false;
  let slow = 0;
  let ready = false;
  let shown = 0;
  let want = 0;

  const draw = () => {
    uniforms.uTime.value = time;
    boat.animate(time, 0.5 + 0.4 * Math.sin(time * 0.7));
    boat.motion.rotation.set(Math.sin(time * 1.1) * 0.05 + (spec.craft === 'mat' ? 0.07 : 0), 0, Math.sin(time * 1.7) * 0.02);
    rig.visible = shown > 0.02;
    rig.scale.setScalar(((uniforms.uLong.value / long) * Math.max(0.02, shown)));
    renderer.render(scene, camera);
    if (!ready) {
      ready = true;
      spec.onReady();
    }
  };
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.05, Math.max(0, (now - last) / 1000)) : 0;
    // Ease the resolution down on devices that can't keep up.
    slow = last ? slow * 0.95 + (now - last) * 0.05 : 0;
    last = now;
    if (slow > 26 && ratio > 1) {
      ratio = Math.max(1, ratio - 0.35);
      slow = 0;
      resize();
    }
    time += dt;
    shown += (want - shown) * Math.min(1, dt * 7);
    draw();
  };
  const run = () => {
    cancelAnimationFrame(raf);
    last = 0;
    if (seen && !spec.still) raf = requestAnimationFrame(tick);
  };

  function resize() {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    uniforms.uPx.value = 1000 / w;
    uniforms.uLong.value = ((w < 420 ? 40 : 52) * 1000) / w;
    if (spec.still) {
      shown = want;
      draw();
    }
  }
  const sizer = new ResizeObserver(resize);
  sizer.observe(host);
  resize();
  const watcher = new IntersectionObserver((entries) => {
    seen = entries[entries.length - 1].isIntersecting;
    run();
  });
  watcher.observe(host);

  return {
    sail(x, y, heading, show) {
      const a = (heading * Math.PI) / 180;
      const [east, south] = [Math.sin(a), -Math.cos(a)];
      rig.position.set(x - 500, 0, y - height / 2);
      rig.rotation.y = Math.atan2(-south, east);
      uniforms.uBoat.value.set(x, y, east, south);
      want = show ? 1 : 0;
      if (spec.still) {
        shown = want;
        draw();
      }
    },
    stop() {
      cancelAnimationFrame(raf);
      sizer.disconnect();
      watcher.disconnect();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        const material = mesh.material as THREE.MeshStandardMaterial;
        material.map?.dispose();
        material.dispose();
      });
      uniforms.uMap.value.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

/** Red: distance to the coast in chart units, positive on land. Green: height of the land. */
function coastMap({ coast, height, river }: SeaMapSpec) {
  const scale = Math.min(1, Math.sqrt(900_000 / (1000 * height)));
  const w = Math.round(1000 * scale);
  const h = Math.round(height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.scale(w / 1000, h / height);
  ctx.fill(new Path2D(coast), 'evenodd');
  if (river.length) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = 11;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    river.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
  }
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const toLand = new Float32Array(w * h);
  const toSea = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = pixels[i * 4 + 3] / 255;
    toLand[i] = a >= 1 ? 0 : a <= 0 ? 1e10 : Math.max(0, 0.5 - a) ** 2;
    toSea[i] = a <= 0 ? 0 : a >= 1 ? 1e10 : Math.max(0, a - 0.5) ** 2;
  }
  distances(toLand, w, h);
  distances(toSea, w, h);

  const data = new Uint16Array(w * h * 2);
  const half = THREE.DataUtils.toHalfFloat;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const d = Math.max(-400, Math.min(400, (Math.sqrt(toSea[i]) - Math.sqrt(toLand[i])) / scale));
      let land = 0;
      if (d > 0) {
        const [mx, my] = [x / scale, y / scale];
        const hills = noise(mx / 95, my / 95) * 0.6 + noise(mx / 38 + 7, my / 38) * 0.28 + noise(mx / 15, my / 15 + 3) * 0.12;
        land = (1 - Math.exp(-d / 5)) * 3.5 + (1 - Math.exp(-d / 34)) * 46 * hills * hills;
      }
      data[i * 2] = half(d);
      data[i * 2 + 1] = half(land);
    }
  }
  const texture = new THREE.DataTexture(data, w, h, THREE.RGFormat, THREE.HalfFloatType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Squared distance to the nearest zero, in place (Felzenszwalb and Huttenlocher). */
function distances(grid: Float32Array, w: number, h: number) {
  const n = Math.max(w, h);
  const f = new Float64Array(n);
  const z = new Float64Array(n + 1);
  const v = new Uint16Array(n);
  const line = (offset: number, stride: number, length: number) => {
    v[0] = 0;
    z[0] = -1e20;
    z[1] = 1e20;
    f[0] = grid[offset];
    for (let q = 1, k = 0; q < length; q++) {
      f[q] = grid[offset + q * stride];
      let s = 0;
      do {
        const r = v[k];
        s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
      } while (s <= z[k] && --k > -1);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = 1e20;
    }
    for (let q = 0, k = 0; q < length; q++) {
      while (z[k + 1] < q) k++;
      const r = v[k];
      grid[offset + q * stride] = f[r] + (q - r) * (q - r);
    }
  };
  for (let x = 0; x < w; x++) line(x, w, h);
  for (let y = 0; y < h; y++) line(y * w, 1, w);
}

function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const spot = (a: number, b: number) => {
    let n = Math.imul(a, 374761393) + Math.imul(b, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const top = spot(ix, iy) * (1 - u) + spot(ix + 1, iy) * u;
  const low = spot(ix, iy + 1) * (1 - u) + spot(ix + 1, iy + 1) * u;
  return top * (1 - v) + low * v;
}

/** The track, as a glowing dashed line lying on the water. */
function routeLine(route: [number, number][], height: number, uniforms: { uPx: { value: number }; uTime: { value: number } }) {
  const a: number[] = [];
  const b: number[] = [];
  const corner: number[] = [];
  const along: number[] = [];
  let run = 0;
  for (let i = 0; i < route.length - 1; i++) {
    const [p, q] = [route[i], route[i + 1]];
    for (const c of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) {
      a.push(p[0] - 500, p[1] - height / 2);
      b.push(q[0] - 500, q[1] - height / 2);
      corner.push(...c);
      along.push(run);
    }
    run += Math.hypot(q[0] - p[0], q[1] - p[1]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(along.length * 3), 3));
  geo.setAttribute('a', new THREE.Float32BufferAttribute(a, 2));
  geo.setAttribute('b', new THREE.Float32BufferAttribute(b, 2));
  geo.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2));
  geo.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  const line = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      // Where segments meet, the brighter one wins, so joins don't show.
      blending: THREE.CustomBlending,
      blendEquation: THREE.MaxEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      vertexShader: /* glsl */ `
        attribute vec2 a, b, corner;
        attribute float along;
        uniform float uPx;
        varying vec2 vAt; varying float vLong, vAlong;
        void main() {
          vec2 d = b - a;
          vLong = max(length(d), 0.001);
          d /= vLong;
          float r = uPx * 9.0;
          vAt = vec2(corner.x * vLong + (corner.x * 2.0 - 1.0) * r, corner.y * r);
          vAlong = along;
          vec2 p = a + d * vAt.x + vec2(-d.y, d.x) * vAt.y;
          gl_Position = projectionMatrix * viewMatrix * vec4(p.x, 1.0, p.y, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uPx, uTime;
        varying vec2 vAt; varying float vLong, vAlong;
        void main() {
          float d = length(vec2(vAt.x - clamp(vAt.x, 0.0, vLong), vAt.y)) / uPx;
          float s = mod((vAlong + clamp(vAt.x, 0.0, vLong)) / uPx - uTime * 7.0, 12.0);
          float dash = smoothstep(0.0, 1.0, s) * smoothstep(8.0, 7.0, s);
          float core = smoothstep(1.7, 0.8, d) * dash;
          float halo = exp(-d * d * 0.09) * 0.2;
          vec3 c = vec3(1.0, 0.42, 0.1) * halo + vec3(1.0, 0.62, 0.24) * core;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }),
  );
  line.frustumCulled = false;
  line.renderOrder = 1;
  return line;
}

const GROUND_VERT = /* glsl */ `
  uniform sampler2D uMap; uniform vec2 uSize;
  varying vec2 vP;
  void main() {
    vP = position.xz + uSize * 0.5;
    vec3 p = position;
    p.y += texture2D(uMap, vP / uSize).g;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const GROUND_FRAG = /* glsl */ `
  uniform sampler2D uMap; uniform vec2 uSize; uniform vec3 uSun; uniform vec4 uBoat;
  uniform float uTime, uPx, uLong;
  varying vec2 vP;

  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float land(vec2 p) { return texture2D(uMap, p / uSize).g; }

  void main() {
    vec2 at = texture2D(uMap, vP / uSize).rg;
    float sd = at.x;
    vec2 q = vP / uPx; // CSS pixels
    float far = 1.0 - vP.y / uSize.y;

    // Long evening shadows, thrown east off the hills.
    float shade = 0.0;
    vec2 toSun = normalize(uSun.xz);
    float climb = uSun.y / length(uSun.xz);
    for (int i = 1; i <= 12; i++) {
      float s = float(i) * 4.5;
      shade = max(shade, (land(vP + toSun * s) - at.y - s * climb) / (1.5 + s * 0.05));
    }
    float open = 1.0 - clamp(shade, 0.0, 1.0);

    // ---- Land: wooded hills, sunlit on their western faces.
    float e = 1.6;
    vec2 slope = vec2(land(vP + vec2(e, 0)) - land(vP - vec2(e, 0)), land(vP + vec2(0, e)) - land(vP - vec2(0, e))) / (2.0 * e);
    vec2 tq = q / 2.4;
    float tree = vnoise(tq);
    slope += vec2(vnoise(tq + vec2(0.4, 0)) - tree, vnoise(tq + vec2(0, 0.4)) - tree) * 0.42;
    vec3 n = normalize(vec3(-slope.x * 1.25, 1.0, -slope.y * 1.25));
    float lit = max(dot(n, uSun), 0.0) * open;
    vec3 soil = mix(vec3(0.03, 0.013, 0.085), vec3(0.1, 0.026, 0.12), smoothstep(3.0, 24.0, at.y));
    vec3 ground = soil * (0.45 + 0.4 * n.y + 0.5 * tree) + vec3(1.0, 0.24, 0.07) * pow(lit, 3.2) * (0.3 + at.y * 0.03);
    ground += vec3(0.9, 0.36, 0.16) * smoothstep(uPx * 1.6, 0.0, sd) * (0.1 + 0.4 * open);

    // Harbour lights, thickest by the shore.
    vec2 cell = floor(q / 8.0);
    vec2 jig = vec2(hash(cell + 3.1), hash(cell + 9.7)) * 0.36 + 0.32;
    float r = length(q - (cell + jig) * 8.0);
    float town = smoothstep(uPx * 1.5, uPx * 5.0, sd) * exp(-sd / (uPx * 26.0)) * smoothstep(0.4, 0.75, vnoise(q / 46.0));
    float on = step(hash(cell * 1.7 + 5.0), town * 0.7) * (0.75 + 0.25 * sin(uTime * (1.0 + 3.0 * jig.x) + jig.y * 60.0));
    ground += vec3(1.0, 0.42, 0.09) * on * (smoothstep(1.25, 0.3, r) * 2.4 + exp(-r * r * 0.4) * 0.5);

    // ---- Water: the sunset lying in long streaks on a slow swell.
    float t = uTime;
    vec2 swell = vec2(vnoise(q / vec2(64.0, 17.0) + vec2(t * 0.1, t * 0.09)), vnoise(q / vec2(31.0, 7.0) + vec2(-t * 0.16, t * 0.15)));
    float chop = vnoise(q / vec2(13.0, 2.6) + vec2(t * 0.35, -t * 0.3));
    float face = swell.x * 0.46 + swell.y * 0.34 + chop * 0.2;
    float glow = 0.1 + 0.9 * pow(clamp(far, 0.0, 1.0), 1.4);
    float near = exp(min(sd, 0.0) / (uPx * 9.0));
    vec3 deep = mix(vec3(0.006, 0.007, 0.055), vec3(0.03, 0.012, 0.12), far);
    vec3 sheen = mix(vec3(0.03, 0.03, 0.24), vec3(0.3, 0.055, 0.15), glow);
    vec3 sea = mix(deep, sheen, smoothstep(0.3, 0.85, face));
    sea += vec3(1.0, 0.27, 0.04) * smoothstep(0.52, 0.82, face) * glow * 0.72;
    sea += vec3(1.4, 0.62, 0.18) * smoothstep(0.7, 0.95, chop) * smoothstep(0.52, 0.8, swell.y) * (glow + 0.08) * 0.55;
    sea += vec3(0.012, 0.09, 0.2) * near * (0.7 + 0.6 * face);
    sea *= 0.55 + 0.45 * open;

    // Surf: a line or two rolling in and breaking on the shore.
    float off = -sd / uPx + (vnoise(q / 11.0) - 0.5) * 3.0;
    float roll = fract((off + t * 1.6) / 6.5);
    float surf = smoothstep(0.7, 0.88, roll) * smoothstep(1.0, 0.92, roll) * exp(-max(off, 0.0) / 5.0) * 0.8;
    surf += smoothstep(1.5, 0.2, off) * 0.55;
    sea += vec3(0.8, 0.5, 0.52) * surf * (0.2 + 0.5 * vnoise(q / 3.0 + t * 0.3));

    // The boat's wake.
    vec2 d = vP - uBoat.xy;
    float aft = -dot(d, uBoat.zw) / uLong, wide = abs(d.x * uBoat.w - d.y * uBoat.z) / uLong;
    float arms = smoothstep(0.075, 0.0, abs(wide - 0.12 - aft * 0.2)) + smoothstep(0.13, 0.0, wide) * 0.8;
    sea += vec3(0.95, 0.75, 0.8) * arms * smoothstep(-0.3, 0.1, aft) * exp(-max(aft, 0.0) * 1.1) * (0.25 + 0.6 * vnoise(q / 2.6)) * step(-0.5, aft);

    float aa = max(fwidth(sd), 0.001) * 0.7;
    vec3 c = mix(sea, ground, smoothstep(-aa, aa, sd));
    vec2 edge = vP / uSize - 0.5;
    c *= 1.0 - 0.9 * dot(edge, edge);
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
