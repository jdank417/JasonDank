import * as THREE from 'three';

type RGB = [number, number, number];

export interface SkySpec {
  /** Toward the sun: +x is the way the fleet is sailing, +y up, +z to windward. */
  sun: RGB;
  /** Linear colours: the horizon under the sun and opposite it, then upward. */
  horizon: RGB;
  away: RGB;
  low: RGB;
  high: RGB;
  top: RGB;
  /** Broad daylight: a white sun, white clouds and no stars. */
  day?: boolean;
}

export function skyUniforms(spec: SkySpec) {
  return {
    uTime: { value: 0 },
    uDay: { value: spec.day ? 1 : 0 },
    uSun: { value: new THREE.Vector3(...spec.sun).normalize() },
    uHorizon: { value: new THREE.Vector3(...spec.horizon) },
    uAway: { value: new THREE.Vector3(...spec.away) },
    uLow: { value: new THREE.Vector3(...spec.low) },
    uHigh: { value: new THREE.Vector3(...spec.high) },
    uTop: { value: new THREE.Vector3(...spec.top) },
  };
}

export type SkyUniforms = ReturnType<typeof skyUniforms>;

/** The clear sky, shared with the water, which reflects it. */
export const SKY_GLSL = /* glsl */ `
  uniform float uTime, uDay;
  uniform vec3 uSun, uHorizon, uAway, uLow, uHigh, uTop;
  vec3 skyBase(vec3 d) {
    float h = max(d.y, 0.0);
    float az = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz));
    vec3 col = mix(mix(uAway, uHorizon, az * az), mix(uHigh, uLow, 0.35 + 0.65 * az), smoothstep(0.0, 0.16, h));
    col = mix(col, uHigh, smoothstep(0.1, 0.36, h));
    col = mix(col, uTop, smoothstep(0.3, 0.9, h));
    float s = max(dot(d, uSun), 0.0);
    vec3 halo = mix(vec3(1.0, 0.5, 0.2), vec3(1.0, 0.94, 0.82), uDay);
    return col + halo * (pow(s, 7.0) * 0.22 + pow(s, 48.0) * 0.5) + mix(vec3(1.0, 0.72, 0.4), vec3(1.0), uDay) * pow(s, 420.0) * 1.6;
  }
`;

export function makeSky(uniforms: SkyUniforms) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      ${SKY_GLSL}
      float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { v += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; }
        return v;
      }
      // Cloud cover on a flat layer overhead, so the clouds run away to the horizon.
      float cover(vec2 p) {
        vec2 q = p * vec2(0.55, 1.0);
        q += 0.9 * vec2(fbm(q * 0.7 + 3.1), fbm(q * 0.7 + 7.7));
        return fbm(q);
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 col = skyBase(d);
        float s = max(dot(d, uSun), 0.0);
        if (d.y > 0.004) {
          vec2 p = d.xz / (d.y + 0.13) * 0.8 + vec2(uTime * 0.006, 4.0);
          float c = cover(p);
          // Denser toward the sun means less light gets through: lit rims, dusky bellies.
          float toSun = cover(p + normalize(uSun.xz) * 0.16);
          float a = smoothstep(0.43, 0.7, c) * smoothstep(0.0, 0.07, d.y);
          float lit = clamp(0.55 + (c - toSun) * 4.0, 0.0, 1.0);
          float near = pow(s, 3.0);
          vec3 dusk = mix(uHigh * 0.75, uLow * 0.55, near);
          vec3 glow = mix(uLow * 1.3 + vec3(0.1, 0.02, 0.06), vec3(1.5, 0.55, 0.2), near);
          dusk = mix(dusk, vec3(0.62, 0.66, 0.77), uDay);
          glow = mix(glow, vec3(1.1, 1.03, 0.93), uDay);
          col = mix(col, mix(dusk, glow, lit), a * mix(0.86, 0.8, uDay));
          vec2 st = floor(d.xz / (d.y + 0.35) * 190.0);
          col += step(0.9975, hash(st)) * smoothstep(0.35, 0.75, d.y) * (1.0 - a) * 0.5 * (1.0 - uDay);
        }
        float disc = smoothstep(0.99925, 0.99955, s);
        col = mix(col, vec3(9.0, 5.4, 2.6), disc);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  return mesh;
}
