import * as THREE from 'three';
import { makeOcean, type WaterSpec } from './ocean';
import { makePost } from './post';
import { makeSky, skyUniforms, type SkySpec } from './sky';

/**
 * A small real-time racing scene: a fleet sailing one course across endless
 * water, into the sunset or by day, seen from a camera boat. Scenes (./scenes) describe
 * the fleet, the water, the coast and the camera; boats (./boats) are built
 * to their real dimensions in metres.
 *
 * The world moves with the fleet: the lead boat stays near the origin and the
 * sea streams past. +x is the course, +y up, +z to windward.
 *
 * With reduced motion the scene is drawn once, still.
 */

export interface Boat {
  root: THREE.Group;
  /** Rolls and pitches; everything on deck hangs off it. */
  motion: THREE.Group;
  /** Called every frame with the time and a 0..1 puff strength. */
  animate(t: number, puff: number): void;
  /**
   * Trims for the wind, given as degrees off the bow (positive to starboard,
   * +z), easing over `dt` seconds. Returns the heel for it, radians.
   */
  sailTo?(wind: number, dt: number): number;
  /** Bow and stern, metres from the centre along the boat. */
  bow: number;
  stern: number;
  /** Half the beam, metres. */
  half: number;
}

/** Where the sun is, and the colour it has coming through sailcloth (orange unless given). */
export type SunUniform = { value: THREE.Vector3; through?: THREE.Color };

export interface Entry {
  build: (sun: SunUniform) => Boat;
  /** Metres ahead of (+) or astern of the leader, and to windward (+) or leeward. */
  ahead: number;
  windward: number;
}

interface CameraRig {
  fov: number;
  /** Where it floats, and what it looks at: [ahead, up, windward], metres from the leader. */
  from: [number, number, number];
  to: [number, number, number];
  /** How far it wanders either way as the camera boat works around the fleet. */
  sway: [number, number, number];
}

export interface RaceSpec {
  /** Boat speed, m/s. */
  speed: number;
  /** Mean heel to leeward, and bow-up trim, radians. */
  heel: number;
  trim: number;
  /** How much the boats wander about their places, 0..1. */
  jostle: number;
  fleet: Entry[];
  water: WaterSpec;
  sky: SkySpec;
  fog: { color: number; near: number; far: number };
  /** The coast; `tile` metres of it repeat if it slides by. */
  shore: { build: (day: boolean) => THREE.Object3D; tile?: number };
  /** Racing marks the fleet leaves astern now and then. */
  marks?: { color: number; every: number; side: number; scale: number };
  /** Spray thrown, 0..1. */
  spray: number;
  gulls: number;
  camera: { landscape: CameraRig; portrait: CameraRig };
  /** Camera shake, metres. */
  shake: number;
}

export interface Race {
  stop(): void;
  /** Advances by `dt` seconds and draws. The scene does this itself unless `manual`. */
  step(dt: number): void;
}

export function mountRace(host: HTMLElement, spec: RaceSpec, { manual = false } = {}): Race {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = host.clientWidth < 640;

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  // Drawn at the screen's full density; eased off below if the device can't keep up.
  let ratio = Math.min(Math.max(window.devicePixelRatio || 1, 1.25), 2);
  renderer.setClearColor(0x000000, 0);
  renderer.info.autoReset = false;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;opacity:0;transition:opacity 1.2s ease';
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(spec.fog.color, spec.fog.near, spec.fog.far);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.3, 6000);

  // ---------------------------------------------------------------- sky and light
  const skyU = skyUniforms(spec.sky);
  const sunDir = skyU.uSun.value;
  const day = !!spec.sky.day;
  const sunU: SunUniform = day ? { value: sunDir, through: new THREE.Color(1, 0.96, 0.88) } : skyU.uSun;
  const sky = makeSky(skyU);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene().add(sky);
  const envTarget = pmrem.fromScene(skyScene, 0.01);
  pmrem.dispose();
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.55;
  scene.add(sky);

  scene.add(day ? new THREE.HemisphereLight(0xcfe4ff, 0x4f7f96, 0.9) : new THREE.HemisphereLight(0xa48ef5, 0x3a2350, 0.6));
  const sun = new THREE.DirectionalLight(day ? 0xfff1dc : 0xffa25c, day ? 3 : 3.4);
  sun.position.copy(sunDir).setY(sunDir.y + 0.18).multiplyScalar(100);
  // Bounce from the bright sky behind the camera, so faces toward us still read.
  const fill = new THREE.DirectionalLight(day ? 0xe6f0ff : 0xc3b2ff, 0.7);
  scene.add(sun, fill);

  // ---------------------------------------------------------------- water and shore
  const ocean = makeOcean(spec.water, spec.speed, skyU, small ? 0.75 : 1);
  scene.add(ocean.mesh);
  const mirrorTarget = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  ocean.uniforms.uMirror.value = mirrorTarget.texture;
  const mirrorCam = new THREE.PerspectiveCamera();

  const shores: THREE.Object3D[] = [];
  const tile = spec.shore.tile;
  const first = spec.shore.build(day);
  for (let i = 0; i < (tile ? 4 : 1); i++) {
    const shore = i ? first.clone() : first;
    shores.push(shore);
    scene.add(shore);
  }

  // ---------------------------------------------------------------- fleet
  const boats = spec.fleet.map((entry, i) => {
    const boat = entry.build(sunU);
    scene.add(boat.root);
    return { entry, boat, seed: i * 7.31 + 1.7, dip: 0, owed: 0, wash: 0 };
  });
  const marks = spec.marks ? [0, 1].map(() => makeMark(spec.marks!.color, spec.marks!.scale)) : [];
  if (marks.length) scene.add(...marks);
  const gulls = Array.from({ length: spec.gulls }, (_, i) => {
    const gull = makeGull();
    scene.add(gull.root);
    return { ...gull, phase: i * 2.3, radius: 9 + i * 4, height: 11 + i * 2.6 };
  });

  const spray = makeSpray(small ? 2200 : 4600, skyU.uSun, day);
  scene.add(spray.points);
  const post = makePost(renderer, day);

  // ---------------------------------------------------------------- input and size
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  let rig = spec.camera.landscape;
  const resize = () => {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    post.setSize(canvas.width, canvas.height);
    mirrorTarget.setSize(canvas.width >> 1, canvas.height >> 1);
    spray.uniforms.uScale.value = canvas.height;
    camera.aspect = w / h;
    rig = w / h < 1 ? spec.camera.portrait : spec.camera.landscape;
    camera.fov = rig.fov;
    camera.updateProjectionMatrix();
  };

  // ---------------------------------------------------------------- one frame
  const v = new THREE.Vector3();
  const look = new THREE.Vector3();
  const sway = (t: number, i: number) => Math.sin(t * (0.11 + i * 0.037) + i * 2.1);

  function simulate(t: number, dt: number) {
    ocean.update(t, camera);
    boats.forEach((b, i) => {
      const { entry, boat, seed } = b;
      const j = spec.jostle;
      const x = entry.ahead + (Math.sin(t * 0.09 + seed) * 2.6 + Math.sin(t * 0.31 + seed * 2) * 0.9) * j;
      const z = entry.windward + Math.sin(t * 0.07 + seed * 3) * 1.6 * j;
      const vz = Math.cos(t * 0.07 + seed * 3) * 0.112 * j;
      const bow = ocean.heightAt(x + boat.bow * 0.8, z);
      const stern = ocean.heightAt(x + boat.stern * 0.9, z);
      const up = ocean.heightAt(x, z + boat.half);
      const down = ocean.heightAt(x, z - boat.half);
      const puff = 0.5 + Math.sin(t * 0.43 + seed) * 0.3 + Math.sin(t * 1.3 + seed * 2) * 0.2;
      boat.root.position.set(x, (bow + stern + up + down) / 4, z);
      boat.root.rotation.y = Math.sin(t * 0.5 + seed) * 0.03 - vz / spec.speed;
      const pitch = Math.atan2(bow - stern, (boat.bow - boat.stern) * 0.85) * 0.8 + spec.trim;
      boat.motion.rotation.z = pitch;
      boat.motion.rotation.x = -spec.heel * (0.55 + puff * 0.9) - Math.atan2(up - down, boat.half * 2) * 0.5 + Math.sin(t * 0.9 + seed) * 0.02;
      boat.animate(t + seed, puff);

      const length = boat.bow - boat.stern;
      ocean.uniforms.uBoat.value[i].set(x + boat.stern, z, boat.half, length);
      ocean.uniforms.uDrift.value[i] = vz / spec.speed;

      if (dt <= 0) return;
      // The bow throws most as it drops into the back of a wave.
      const fall = Math.max(0, (b.dip - pitch) / dt);
      b.dip = pitch;
      const force = Math.min(2.4, 0.55 + fall * 5) * spec.spray;
      const scale = length / 10.7;
      b.owed += dt * 380 * force * (i === 0 ? 1.5 : 0.55);
      for (; b.owed >= 1; b.owed--) {
        const s = Math.random() < 0.5 ? 1 : -1;
        const back = Math.random();
        const r = Math.random();
        // Mostly drops, with some fine mist hanging about them.
        const mist = Math.random() < 0.14;
        const px = x + boat.bow * (0.95 - back * 0.75);
        const pz = z + s * boat.half * Math.min(1, 0.12 + back * 1.1);
        spray.emit(
          px,
          ocean.heightAt(px, pz) + 0.1,
          pz,
          -spec.speed * (0.25 + 0.3 * r) + (Math.random() - 0.3) * 1.5,
          (1.1 + r * r * 4.6 * force) * Math.sqrt(scale),
          s * (1.4 + Math.random() * 3.4) * Math.sqrt(scale),
          (mist ? 0.5 + Math.random() * 0.7 : 0.045 + Math.random() * 0.1) * (0.4 + 0.6 * scale),
          0.5 + Math.random() * 0.6,
          mist ? 0.2 : 0.85,
        );
      }
      // And the transom kicks up a low rooster tail.
      b.wash += dt * 120 * spec.spray * (i === 0 ? 1.4 : 0.6);
      for (; b.wash >= 1; b.wash--) {
        const s = Math.random() - 0.5;
        spray.emit(
          x + boat.stern - Math.random() * 0.6,
          stern + 0.1,
          z + s * boat.half * 1.5,
          -spec.speed * (0.55 + Math.random() * 0.3),
          (0.5 + Math.random() * 1.7) * Math.sqrt(scale),
          s * 1.8,
          (0.04 + Math.random() * 0.09) * (0.4 + 0.6 * scale),
          0.4 + Math.random() * 0.5,
          0.6,
        );
      }
    });
    if (dt > 0) spray.update(dt, spec.speed, ocean.heightAt);
  }

  function frame(t: number, dt: number) {
    const ease = 1 - Math.exp(-dt * 2.5);
    pointer.x += (pointer.tx - pointer.x) * ease;
    pointer.y += (pointer.ty - pointer.y) * ease;
    const rect = host.getBoundingClientRect();
    const scrolled = manual ? 0 : Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height)));

    // Camera: rides its own boat, works around the leader, and lifts off as the page scrolls.
    const [fx, fy, fz] = rig.from;
    const [sx, sy, sz] = rig.sway;
    camera.position.set(
      fx + sway(t, 0) * sx + scrolled * 10,
      fy + sway(t, 1) * sy - pointer.y * 0.5 + scrolled * 9,
      fz + sway(t, 2) * sz + pointer.x * 2.2,
    );
    const swell = ocean.heightAt(camera.position.x, camera.position.z);
    camera.position.y = Math.max(camera.position.y + swell * 0.45, swell + 0.7);
    camera.position.add(v.set(Math.sin(t * 7.3) * 0.3, Math.sin(t * 5.1) + Math.sin(t * 8.7) * 0.4, Math.sin(t * 6.1) * 0.3).multiplyScalar(spec.shake));
    look.set(...rig.to);
    camera.lookAt(look);
    camera.rotateZ(Math.sin(t * 0.63) * 0.008 + Math.sin(t * 1.7) * 0.003);
    camera.updateMatrixWorld();

    simulate(t, dt);
    skyU.uTime.value = t;
    fill.position.copy(camera.position).setY(camera.position.y + 14);

    if (tile) {
      const slide = (t * spec.speed) % tile;
      shores.forEach((shore, i) => (shore.position.x = (i - 2) * tile - slide));
    }
    marks.forEach((mark, i) => {
      const { every, side } = spec.marks!;
      const off = 40 - (((t * spec.speed + i * every * 0.5) % every) + every) % every;
      mark.position.set(off, 0, side * (i ? 0.6 : 1));
      mark.position.y = ocean.heightAt(off, mark.position.z);
      mark.rotation.z = Math.sin(t * 1.4 + i) * 0.1;
    });
    gulls.forEach((g) => {
      const a = t * 0.28 + g.phase;
      g.root.position.set(-6 + Math.cos(a) * g.radius, g.height + Math.sin(t * 0.7 + g.phase), 6 + Math.sin(a) * g.radius);
      g.root.rotation.set(0.25, -a - Math.PI / 2, 0);
      const flap = Math.sin(t * 6 + g.phase * 3) * 0.5 * (0.5 + 0.5 * Math.sin(t * 0.8 + g.phase)) + 0.12;
      g.left.rotation.x = -flap;
      g.right.rotation.x = flap;
    });

    // The mirror image: the scene from under the water, clipped at the surface.
    reflect(camera, mirrorCam);
    ocean.uniforms.uMirrorMat.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(mirrorCam.projectionMatrix)
      .multiply(mirrorCam.matrixWorldInverse);
    ocean.mesh.visible = sky.visible = spray.points.visible = false;
    renderer.setRenderTarget(mirrorTarget);
    renderer.clear();
    renderer.render(scene, mirrorCam);
    ocean.mesh.visible = sky.visible = spray.points.visible = true;

    renderer.setRenderTarget(post.main);
    renderer.clear();
    renderer.render(scene, camera);
    post.render(t, sunDir, camera);
  }

  // ---------------------------------------------------------------- loop
  let raf = 0;
  let visible = true;
  let last = 0;
  let clock = 40;
  let slow = 0;
  let count = 0;
  const step = (dt: number) => {
    clock += dt;
    frame(clock, dt);
  };
  const loop = (now: number) => {
    raf = 0;
    // The first frame after a pause has no step; rAF's clock can also run behind.
    const gap = last ? Math.max(0, now - last) : 0;
    last = now;
    step(Math.min(0.05, gap / 1000));
    // If frames run long for a while, draw fewer pixels.
    if (gap > 0 && gap < 400) {
      slow += gap;
      if (++count === 45) {
        if (slow / count > 23 && ratio > 1) {
          ratio = Math.max(1, ratio * 0.8);
          resize();
        }
        slow = count = 0;
      }
    }
    if (visible && !document.hidden) raf = requestAnimationFrame(loop);
  };
  const resume = () => {
    if (manual || reduced || raf || !visible || document.hidden) return;
    last = slow = count = 0;
    raf = requestAnimationFrame(loop);
  };
  const io = new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    resume();
  });
  const ro = new ResizeObserver(() => {
    resize();
    frame(clock, 0);
  });

  resize();
  // Start with spray already in the air.
  for (let i = 0; i < 45; i++) simulate(clock - 1.5 + i / 30, 1 / 30);
  frame(clock, 0);
  canvas.style.opacity = '1';
  if (!manual) {
    io.observe(host);
    ro.observe(host);
    document.addEventListener('visibilitychange', resume);
    resume();
  }

  return {
    step,
    stop() {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pointermove', onPointer);
      const textures = new Set<THREE.Texture>();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material as THREE.Material | undefined;
        if (!material) return;
        Object.values(material).forEach((value) => value instanceof THREE.Texture && textures.add(value));
        material.dispose();
      });
      textures.forEach((texture) => texture.dispose());
      ocean.uniforms.uTex.value.dispose();
      mirrorTarget.dispose();
      envTarget.dispose();
      post.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

// ================================================================== mirror

const plane = new THREE.Plane();
const clip = new THREE.Vector4();
const corner = new THREE.Vector4();

/** Sets `out` to `cam` flipped in the water's surface, its near plane laid along the surface. */
function reflect(cam: THREE.PerspectiveCamera, out: THREE.PerspectiveCamera) {
  const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
  out.position.copy(cam.position).setY(-cam.position.y);
  out.up.set(up.x, -up.y, up.z).negate();
  out.lookAt(out.position.x + forward.x, out.position.y - forward.y, out.position.z + forward.z);
  out.updateMatrixWorld();
  out.projectionMatrix.copy(cam.projectionMatrix);
  plane.set(new THREE.Vector3(0, 1, 0), 0.05).applyMatrix4(out.matrixWorldInverse);
  clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  const p = out.projectionMatrix.elements;
  corner.set((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
  clip.multiplyScalar(2 / clip.dot(corner));
  p[2] = clip.x;
  p[6] = clip.y;
  p[10] = clip.z + 1;
  p[14] = clip.w;
  out.projectionMatrixInverse.copy(out.projectionMatrix).invert();
}

// ================================================================== spray

function makeSpray(count: number, uSun: SunUniform, day: boolean) {
  const pos = new Float32Array(count * 3).fill(-1000);
  const vel = new Float32Array(count * 3);
  const look = new Float32Array(count * 2); // size, opacity
  const life = new Float32Array(count);
  const span = new Float32Array(count);
  const size = new Float32Array(count);
  const solid = new Float32Array(count);
  let next = 0;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('look', new THREE.BufferAttribute(look, 2));
  const uniforms = {
    uSun: { value: uSun.value },
    uScale: { value: 1000 },
    uShade: { value: day ? new THREE.Vector3(0.82, 0.9, 0.98) : new THREE.Vector3(0.5, 0.42, 0.72) },
    uLit: { value: day ? new THREE.Vector3(1.15, 1.15, 1.12) : new THREE.Vector3(1.5, 0.95, 0.68) },
  };
  const points = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */ `
        attribute vec2 look; uniform float uScale; uniform vec3 uSun, uShade, uLit;
        varying float vA; varying vec3 vC; varying float vSpin;
        void main() {
          vec4 p = viewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * p;
          float px = look.x * uScale * projectionMatrix[1][1] * 0.5 / max(0.5, -p.z);
          gl_PointSize = clamp(px, 1.0, 90.0);
          vA = look.y * min(1.0, px) * smoothstep(1.2, 4.0, -p.z);
          // Backlit: droplets between us and the sun light up.
          float s = max(dot(normalize(position - cameraPosition), uSun), 0.0);
          vC = mix(uShade, uLit, 0.25 + 0.75 * pow(s, 3.0));
          vSpin = position.x * 3.0 + position.z * 5.0;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA; varying vec3 vC; varying float vSpin;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float a = atan(p.y, p.x);
          float r = length(p) * (1.0 + 0.16 * sin(a * 3.0 + vSpin) + 0.1 * sin(a * 7.0 - vSpin * 2.0));
          float alpha = smoothstep(1.0, 0.15, r) * vA;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(vC * alpha, alpha);
        }`,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 20;
  return {
    points,
    uniforms,
    emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number, seconds: number, opacity: number) {
      const i = next;
      next = (next + 1) % count;
      pos.set([x, y, z], i * 3);
      vel.set([vx, vy, vz], i * 3);
      size[i] = s;
      solid[i] = opacity;
      life[i] = span[i] = seconds;
    },
    update(dt: number, speed: number, heightAt: (x: number, z: number) => number) {
      const drag = Math.exp(-dt * 1.3);
      for (let i = 0; i < count; i++) {
        if (life[i] <= 0) continue;
        const j = i * 3;
        life[i] -= dt;
        // Air drags the drops back to the speed of the water, not of the boat.
        vel[j] = -speed * 0.8 + (vel[j] + speed * 0.8) * drag;
        vel[j + 1] -= 9.81 * dt * 0.75;
        vel[j + 2] *= drag;
        pos[j] += vel[j] * dt;
        pos[j + 1] += vel[j + 1] * dt;
        pos[j + 2] += vel[j + 2] * dt;
        if (vel[j + 1] < 0 && pos[j + 1] < 1 && pos[j + 1] < heightAt(pos[j], pos[j + 2])) life[i] = 0;
        const age = 1 - Math.max(0, life[i]) / span[i];
        look[i * 2] = size[i] * (0.6 + age * 2.2);
        look[i * 2 + 1] = life[i] > 0 ? solid[i] * (1 - age) * Math.min(1, age * 12) : 0;
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.look.needsUpdate = true;
    },
  };
}

// ================================================================== props

function makeMark(color: number, scale: number) {
  const mark = new THREE.Group();
  mark.scale.setScalar(scale);
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.12, roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 1.1, 10, 28), mat);
  body.position.y = 0.95;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.735, 0.735, 0.4, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0xf7f1e6, roughness: 0.5 }));
  band.position.y = 1.0;
  mark.add(body, band);
  return mark;
}

function makeGull() {
  const root = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xd9d2e6, side: THREE.DoubleSide, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), white);
  body.scale.set(2.6, 0.9, 0.9);
  root.add(body);
  const wing = (side: number) => {
    // Swept, with a bend at the wrist.
    const p = [
      [0.12, 0, 0.05], [-0.12, 0, 0.05], [0.17, 0.09, 0.36], [-0.07, 0.09, 0.36], [-0.1, 0.02, 0.8],
    ].map(([x, y, z]) => [x, y, z * side]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([p[0], p[1], p[2], p[2], p[1], p[3], p[2], p[3], p[4]].flat(), 3));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, white);
  };
  const left = wing(1);
  const right = wing(-1);
  root.add(left, right);
  return { root, left, right };
}
