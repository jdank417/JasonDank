import * as THREE from 'three';
import { SKY_GLSL, type SkyUniforms } from './sky';

/**
 * The water. A few long Gerstner waves carry the boats, worked out the same
 * way here (for the boats) and in the shader (for the surface); tiled ripples
 * give it texture. It mirrors the sky directly and the boats and shore from a
 * flipped render, and the boats leave foam in it.
 *
 * Everything is in the fleet's frame: the boats stay near the origin and the
 * sea streams past toward -x.
 */

export interface WaterSpec {
  /** Waves: heading (radians off the course), length and height from trough to crest (m). */
  waves: [number, number, number][];
  /** How sharp the crests are, 0..1. */
  sharp: number;
  /** Strength of the small ripples. */
  ripple: number;
  /** Whitecaps, 0..1. */
  caps: number;
  deep: number;
  shallow: number;
}

const MAX_BOATS = 6;

export function makeOcean(spec: WaterSpec, speed: number, sky: SkyUniforms, quality: number) {
  const n = spec.waves.length;
  const waves = spec.waves.map(([angle, length, height]) => {
    const k = (Math.PI * 2) / length;
    return { x: Math.cos(angle), z: Math.sin(angle), k, a: height / 2, w: Math.sqrt(9.81 * k), phase: length * 1.7 };
  });
  const phases = new Float32Array(n);
  const rippleShift = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()];

  const uniforms = {
    ...sky,
    uWave: { value: waves.map((w) => new THREE.Vector4(w.x, w.z, w.k, w.a)) },
    uPhase: { value: phases },
    uSharp: { value: spec.sharp },
    uYaw: { value: 0 },
    uRipple: { value: spec.ripple },
    uCaps: { value: spec.caps },
    uDeep: { value: new THREE.Color(spec.deep) },
    uShallow: { value: new THREE.Color(spec.shallow) },
    uTex: { value: rippleTexture() },
    uShift: { value: rippleShift },
    uMirror: { value: null as THREE.Texture | null },
    uMirrorMat: { value: new THREE.Matrix4() },
    /** Each boat: stern x, z, half beam, length; and its drift to windward per metre sailed. */
    uBoat: { value: Array.from({ length: MAX_BOATS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uDrift: { value: new Float32Array(MAX_BOATS) },
    uWash: { value: 1 },
  };

  const WAVES_GLSL = /* glsl */ `
    uniform vec4 uWave[${n}];
    uniform float uPhase[${n}];
    uniform float uSharp;
    // Short waves flatten out with distance, before they can shimmer.
    float ease(float k, float dist) { float q = dist * k * 0.0085; return exp(-q * q); }
  `;

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      uniform float uYaw;
      varying vec2 vFlat;
      varying vec3 vPos;
      ${WAVES_GLSL}
      void main() {
        float ang = uYaw + position.x;
        vec2 p = cameraPosition.xz + position.y * vec2(cos(ang), sin(ang));
        vFlat = p;
        vec3 q = vec3(p.x, 0.0, p.y);
        for (int i = 0; i < ${n}; i++) {
          vec4 w = uWave[i];
          float f = w.w * ease(w.z, position.y);
          float th = w.z * dot(w.xy, p) + uPhase[i];
          q += vec3(w.x * uSharp * f * cos(th), f * sin(th), w.y * uSharp * f * cos(th));
        }
        vPos = q;
        gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vFlat;
      varying vec3 vPos;
      uniform float uRipple, uCaps, uWash;
      uniform vec3 uDeep, uShallow;
      uniform sampler2D uTex, uMirror;
      uniform vec2 uShift[3];
      uniform mat4 uMirrorMat;
      uniform vec4 uBoat[${MAX_BOATS}];
      uniform float uDrift[${MAX_BOATS}];
      ${WAVES_GLSL}
      ${SKY_GLSL}
      void main() {
        vec3 toCam = cameraPosition - vPos;
        float dist = length(toCam);
        vec3 V = toCam / dist;

        vec2 slope = vec2(0.0);
        float pinch = 0.0;
        for (int i = 0; i < ${n}; i++) {
          vec4 w = uWave[i];
          float ka = w.z * w.w * ease(w.z, dist);
          float th = w.z * dot(w.xy, vFlat) + uPhase[i];
          slope -= w.xy * ka * cos(th);
          pinch += uSharp * ka * sin(th);
        }

        vec4 t0 = texture2D(uTex, vFlat / 17.0 + uShift[0]);
        vec4 t1 = texture2D(uTex, vFlat.yx / 5.3 + uShift[1]);
        vec4 t2 = texture2D(uTex, vFlat / 61.0 + uShift[2]);
        // Gusts: patches of rougher and smoother water.
        float gust = 0.55 + 0.9 * t2.b;
        vec2 rip = (t0.rg - 0.5) * 1.1 + (t1.gr - 0.5) * 0.75 * exp(-dist / 70.0) + (t2.rg - 0.5) * 0.6;
        slope += rip * uRipple * gust;

        // Wakes: a churned wash off each transom, and a wave peeling off each bow.
        float foam = 0.0;
        for (int i = 0; i < ${MAX_BOATS}; i++) {
          vec4 b = uBoat[i];
          if (b.w < 0.5) continue;
          float aft = b.x - vFlat.x;
          float fromBow = aft + b.w;
          if (fromBow < -1.0 || aft > 170.0) continue;
          float dz = vFlat.y - b.y + uDrift[i] * max(aft, 0.0);
          float side = abs(dz);
          float w = b.z * 0.85 + max(aft, 0.0) * 0.075;
          float wash = smoothstep(w, w * 0.3, side) * smoothstep(-0.1, 0.5, aft) * exp(-max(aft, 0.0) / (b.w * 6.0));
          float arm = b.z * min(1.0, fromBow / b.w * 1.5) + max(fromBow - b.w * 0.4, 0.0) * 0.2;
          float aw = b.z * 0.16 + max(fromBow, 0.0) * 0.045;
          float q = (side - arm) / aw;
          float ridge = exp(-q * q) * smoothstep(0.0, b.w * 0.12, fromBow) * exp(-max(fromBow, 0.0) / (b.w * 3.2));
          foam = max(foam, max(wash * 1.05, ridge * 0.95) * uWash);
          slope.y += sign(dz) * q * ridge * 0.55 * uWash;
        }
        vec4 f0 = texture2D(uTex, vFlat / 6.5 + uShift[0] * (17.0 / 6.5));
        vec4 f1 = texture2D(uTex, vFlat / 2.1 + uShift[0] * (17.0 / 2.1));
        float lace = f0.a * 0.62 + f1.a * 0.38;
        foam = max(foam, smoothstep(0.38, 0.8, pinch * 1.05 + (t2.b - 0.5) * 1.1) * uCaps);
        float white = smoothstep(1.06 - foam, 1.5 - foam, lace + foam * 0.2) * smoothstep(0.02, 0.2, foam);

        vec3 N = normalize(vec3(slope.x, 1.0, slope.y));
        float nv = max(dot(N, V), 0.0);
        float fres = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
        fres = mix(fres, min(fres, 0.72), smoothstep(40.0, 400.0, dist));

        vec3 R = reflect(-V, N);
        // Far off, a pixel holds many wave faces: on average they mirror higher sky.
        R.y = abs(R.y) + 0.12 * smoothstep(20.0, 500.0, dist);
        R = normalize(R);
        vec3 mirror = skyBase(R);
        vec4 mp = uMirrorMat * vec4(vPos.x + N.x * 2.2, 0.0, vPos.z + N.z * 2.2, 1.0);
        vec2 muv = clamp(mp.xy / mp.w, 0.002, 0.998);
        vec4 m = texture2D(uMirror, muv);
        mirror = mix(mirror, m.rgb, m.a * 0.92);

        // Light through the backs of the waves.
        float through = pow(max(dot(-V, normalize(uSun + vec3(0.0, 0.35, 0.0))), 0.0), 3.0);
        vec3 body = mix(uDeep, uShallow, clamp(0.18 + vPos.y * 0.35 + pinch * 0.6, 0.0, 1.0));
        body += uShallow * mix(vec3(1.5, 0.9, 0.9), vec3(0.7, 1.1, 1.0), uDay) * through * clamp(vPos.y * 0.4 + pinch, 0.0, 1.0) * 0.7;

        vec3 col = mix(body, mirror, fres);
        float s = max(dot(R, uSun), 0.0);
        float tight = mix(900.0, 260.0, smoothstep(5.0, 260.0, dist));
        col += mix(vec3(1.0, 0.62, 0.32), vec3(1.0, 0.95, 0.85), uDay) * pow(s, tight) * 9.0 * (1.0 - m.a * 0.85);

        float sunSide = 0.5 + 0.5 * dot(-V.xz, normalize(uSun.xz));
        vec3 foamCol = mix(vec3(0.42, 0.36, 0.62), vec3(1.05, 0.72, 0.6), sunSide * (0.55 + 0.45 * lace));
        foamCol = mix(foamCol, mix(vec3(0.72, 0.82, 0.9), vec3(1.05, 1.05, 1.02), 0.4 + 0.6 * lace), uDay);
        col = mix(col, foamCol, white * 0.92);

        float haze = 1.0 - exp(-dist / 1500.0);
        col = mix(col, skyBase(normalize(vec3(-V.x, 0.012, -V.z))), haze * 0.9);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });

  // A fan in front of the camera, fine up close and out past the horizon.
  const ACROSS = Math.round(200 * quality);
  const OUT = Math.round(190 * quality);
  const SPREAD = 2.6;
  const position = new Float32Array((ACROSS + 1) * (OUT + 1) * 3);
  const index: number[] = [];
  for (let r = 0; r <= OUT; r++) {
    const radius = 0.5 * Math.pow(9000, r / OUT);
    for (let a = 0; a <= ACROSS; a++) {
      const i = r * (ACROSS + 1) + a;
      position.set([(a / ACROSS - 0.5) * SPREAD, radius, 0], i * 3);
      if (r < OUT && a < ACROSS) index.push(i, i + ACROSS + 1, i + 1, i + 1, i + ACROSS + 1, i + ACROSS + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  /** Height of the surface at a point in the fleet's frame. */
  const heightAt = (x: number, z: number) => {
    let px = x;
    let pz = z;
    let y = 0;
    // The waves also push the surface sideways: step back to what ends up here.
    for (let pass = 0; pass < 3; pass++) {
      let ox = 0;
      let oz = 0;
      y = 0;
      waves.forEach((w, i) => {
        const th = w.k * (w.x * px + w.z * pz) + phases[i];
        ox += w.x * spec.sharp * w.a * Math.cos(th);
        oz += w.z * spec.sharp * w.a * Math.cos(th);
        y += w.a * Math.sin(th);
      });
      px = x - ox;
      pz = z - oz;
    }
    return y;
  };

  const TAU = Math.PI * 2;
  const wrap = (v: number, m: number) => ((v % m) + m) % m;
  const update = (t: number, camera: THREE.Camera) => {
    waves.forEach((w, i) => {
      phases[i] = wrap((w.k * w.x * speed - w.w) * t + w.phase, TAU);
    });
    rippleShift[0].set(wrap((speed * t) / 17 - t * 0.03, 1), wrap(t * 0.012, 1));
    // This layer is sampled turned a quarter, so the course runs along its second axis.
    rippleShift[1].set(wrap(-t * 0.05, 1), wrap((speed * t) / 5.3 - t * 0.09, 1));
    rippleShift[2].set(wrap((speed * t) / 61 - t * 0.02, 1), wrap(-t * 0.006, 1));
    const e = camera.matrixWorld.elements;
    uniforms.uYaw.value = Math.atan2(-e[10], -e[8]);
  };

  return { mesh, uniforms, heightAt, update };
}

/**
 * One tiling texture for the small stuff: ripple slopes in red and green, soft
 * patches in blue and foam lace in alpha.
 */
function rippleTexture() {
  const S = 256;
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ripples = Array.from({ length: 34 }, () => {
    const k = 2 + Math.floor(Math.pow(rand(), 1.6) * 22);
    const angle = (rand() - 0.5) * 2.4;
    const x = Math.round(k * Math.cos(angle)) || 1;
    const y = Math.round(k * Math.sin(angle));
    return { x, y, a: 1 / Math.pow(Math.hypot(x, y), 0.55), p: rand() * 6.283 };
  });
  const patches = Array.from({ length: 9 }, () => ({
    x: Math.round((rand() - 0.5) * 6),
    y: Math.round((rand() - 0.5) * 6),
    p: rand() * 6.283,
  }));
  const cells = (count: number) => {
    const pts = Array.from({ length: count * count }, () => [rand(), rand()]);
    return (u: number, v: number) => {
      const x = u * count;
      const y = v * count;
      const cx = Math.floor(x);
      const cy = Math.floor(y);
      let a = 9;
      let b = 9;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const p = pts[((cy + j + count) % count) * count + ((cx + i + count) % count)];
          const d = Math.hypot(cx + i + p[0] - x, cy + j + p[1] - y);
          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) b = d;
        }
      }
      return b - a;
    };
  };
  const big = cells(9);
  const fine = cells(21);
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const v = y / S;
      let sx = 0;
      let sy = 0;
      for (const r of ripples) {
        const c = Math.cos(6.28318 * (r.x * u + r.y * v) + r.p) * r.a;
        const len = Math.hypot(r.x, r.y);
        sx += (c * r.x) / len;
        sy += (c * r.y) / len;
      }
      let patch = 0;
      for (const p of patches) patch += Math.sin(6.28318 * (p.x * u + p.y * v) + p.p);
      const wobbleU = u + sx * 0.004;
      const wobbleV = v + sy * 0.004;
      const lace = 1 - Math.min(1, Math.min(big(wobbleU, wobbleV) * 1.5, fine(wobbleU, wobbleV) * 2.1));
      const i = (y * S + x) * 4;
      data[i] = Math.max(0, Math.min(255, 128 + sx * 26));
      data[i + 1] = Math.max(0, Math.min(255, 128 + sy * 26));
      data[i + 2] = Math.max(0, Math.min(255, 128 + patch * 26));
      data[i + 3] = lace * 255;
    }
  }
  const texture = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
