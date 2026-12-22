import * as THREE from 'three';

/**
 * The finish: the scene is drawn in high dynamic range, then bright things
 * bloom, the sun throws rays past whatever is in front of it, and the picture
 * is graded, with a little grain to keep the sky from banding.
 */

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const LEVELS = 5;

/** `day` keeps white sails and clouds from glowing, and leaves out the sunset grade. */
export function makePost(renderer: THREE.WebGLRenderer, day = false) {
  const hdr = { type: THREE.HalfFloatType, depthBuffer: false };
  const main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const down = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, hdr));
  const up = Array.from({ length: LEVELS - 1 }, () => new THREE.WebGLRenderTarget(4, 4, hdr));
  const rays = new THREE.WebGLRenderTarget(4, 4, hdr);

  const pass = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string) =>
    new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false });

  const downMat = pass(
    { tex: { value: null }, texel: { value: new THREE.Vector2() }, first: { value: 0 } },
    /* glsl */ `
      varying vec2 vUv; uniform sampler2D tex; uniform vec2 texel; uniform float first;
      vec3 s(vec2 o) {
        vec3 c = min(texture2D(tex, vUv + o * texel).rgb, 12.0);
        if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(1.0, 2.6, l); }
        return c;
      }
      void main() {
        vec3 c = s(vec2(0.0)) * 4.0 + s(vec2(-1, -1)) + s(vec2(1, -1)) + s(vec2(-1, 1)) + s(vec2(1, 1));
        gl_FragColor = vec4(c / 8.0, 1.0);
      }`,
  );
  const upMat = pass(
    { tex: { value: null }, base: { value: null }, texel: { value: new THREE.Vector2() } },
    /* glsl */ `
      varying vec2 vUv; uniform sampler2D tex, base; uniform vec2 texel;
      vec3 s(float x, float y) { return texture2D(tex, vUv + vec2(x, y) * texel).rgb; }
      void main() {
        vec3 c = (s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.) + 2.0 * (s(0., -1.) + s(0., 1.) + s(-1., 0.) + s(1., 0.)) + 4.0 * s(0., 0.)) / 16.0;
        gl_FragColor = vec4(texture2D(base, vUv).rgb + c * 0.92, 1.0);
      }`,
  );
  const rayMat = pass(
    { tex: { value: null }, sun: { value: new THREE.Vector2() } },
    /* glsl */ `
      varying vec2 vUv; uniform sampler2D tex; uniform vec2 sun;
      void main() {
        vec2 stepv = (sun - vUv) * 0.85 / 28.0;
        float j = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
        vec2 uv = vUv + stepv * j;
        vec3 c = vec3(0.0); float w = 1.0, sum = 0.0;
        for (int i = 0; i < 28; i++) { c += min(texture2D(tex, uv).rgb, 4.0) * w; sum += w; w *= 0.955; uv += stepv; }
        gl_FragColor = vec4(c / sum, 1.0);
      }`,
  );
  const finalMat = pass(
    {
      tex: { value: null },
      bloom: { value: null },
      rays: { value: null },
      rayAmount: { value: 0 },
      time: { value: 0 },
      day: { value: day ? 1 : 0 },
      aspect: { value: 1 },
    },
    /* glsl */ `
      varying vec2 vUv; uniform sampler2D tex, bloom, rays; uniform float rayAmount, time, aspect, day;
      vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      void main() {
        vec2 c = vUv - 0.5;
        vec3 col = texture2D(tex, vUv).rgb;
        col += texture2D(bloom, vUv).rgb * mix(0.075, 0.03, day);
        col += texture2D(rays, vUv).rgb * vec3(1.0, 0.66, 0.42) * rayAmount;
        col *= 1.0 - dot(c, c) * mix(0.55, 0.12, day);
        col = aces(col * mix(0.8, 0.86, day));
        // Grade: cobalt in the shadows, gold in the highlights, a touch more colour.
        float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(vec3(l), col, mix(1.2, 1.12, day));
        col += vec3(-0.004, 0.0, 0.028) * (1.0 - smoothstep(0.0, 0.4, l)) * (1.0 - day);
        col = pow(max(col, 0.0), vec3(1.0 / 2.2));
        float g = fract(sin(dot(gl_FragCoord.xy + fract(time) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor = vec4(col + (g - 0.5) * 0.022, 1.0);
      }`,
  );

  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), finalMat);
  quad.frustumCulled = false;
  const scene = new THREE.Scene().add(quad);
  const camera = new THREE.Camera();
  const draw = (material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) => {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
  };

  const sun = new THREE.Vector3();
  return {
    main,
    setSize(w: number, h: number) {
      main.setSize(w, h);
      down.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      up.forEach((t, i) => t.setSize(down[i].width, down[i].height));
      rays.setSize(down[1].width, down[1].height);
      finalMat.uniforms.aspect.value = w / h;
    },
    render(t: number, sunDir: THREE.Vector3, view: THREE.Camera) {
      let source = main;
      down.forEach((target, i) => {
        downMat.uniforms.tex.value = source.texture;
        downMat.uniforms.texel.value.set(1 / source.width, 1 / source.height);
        downMat.uniforms.first.value = i === 0 ? 1 : 0;
        draw(downMat, target);
        source = target;
      });
      for (let i = LEVELS - 2; i >= 0; i--) {
        upMat.uniforms.tex.value = source.texture;
        upMat.uniforms.base.value = down[i].texture;
        upMat.uniforms.texel.value.set(1 / source.width, 1 / source.height);
        draw(upMat, up[i]);
        source = up[i];
      }
      sun.copy(sunDir).multiplyScalar(1000).add(view.position).project(view);
      const ahead = sun.z < 1;
      const off = Math.max(Math.abs(sun.x), Math.abs(sun.y));
      const amount = ahead && !day ? 0.3 * (1 - THREE.MathUtils.smoothstep(off, 0.8, 1.7)) : 0;
      if (amount > 0) {
        rayMat.uniforms.tex.value = down[1].texture;
        rayMat.uniforms.sun.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5);
        draw(rayMat, rays);
      }
      finalMat.uniforms.tex.value = main.texture;
      finalMat.uniforms.bloom.value = up[0].texture;
      finalMat.uniforms.rays.value = rays.texture;
      finalMat.uniforms.rayAmount.value = amount;
      finalMat.uniforms.time.value = t;
      draw(finalMat, null);
    },
    dispose() {
      [main, ...down, ...up, rays].forEach((t) => t.dispose());
      [downMat, upMat, rayMat, finalMat].forEach((m) => m.dispose());
      quad.geometry.dispose();
    },
  };
}
