// Sun, moon, sky, clouds and the colour of the air at each time of day.
import * as THREE from "three";
import { U, mix, ease } from "./core.js";

const c = (r, g, b) => new THREE.Color(r, g, b);
// az: degrees from north, clockwise. Colours are linear light.
export const TIMES = {
  morning: { hour: 8.4, az: 98, alt: 21, sun: c(1.0, 0.83, 0.62), power: 3.5, top: c(0.07, 0.19, 0.52), low: c(0.50, 0.63, 0.80), glow: c(1.0, 0.80, 0.56), haze: 0.85, night: 0, sky: 0.85, cloud: 0.42, look: 0.88 },
  noon: { hour: 13.2, az: 196, alt: 56, sun: c(1.0, 0.95, 0.86), power: 4.2, top: c(0.045, 0.165, 0.52), low: c(0.36, 0.56, 0.84), glow: c(0.95, 0.92, 0.84), haze: 0.5, night: 0, sky: 0.95, cloud: 0.5, look: 0.82 },
  sunset: { hour: 16.6, az: 232, alt: 12, sun: c(1.0, 0.60, 0.28), power: 9.5, top: c(0.040, 0.125, 0.36), low: c(0.74, 0.46, 0.31), glow: c(1.25, 0.62, 0.20), haze: 0.7, night: 0.16, sky: 0.62, cloud: 0.42, look: 0.98 },
  night: { hour: 22.6, az: 165, alt: 34, sun: c(0.50, 0.64, 1.0), power: 0.34, top: c(0.004, 0.009, 0.026), low: c(0.020, 0.032, 0.066), glow: c(0.035, 0.045, 0.08), haze: 0.9, night: 1, sky: 0.06, cloud: 0.3, look: 1.7 },
};
export const S = { uTop: { value: c(0, 0, 0) }, uCloud: { value: 0.5 }, uPower: { value: 3 } };
export const SKY = /* glsl */`
uniform vec3 uTop; uniform float uCloud, uPower;
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
vec3 clearSky(vec3 v) {
  float y = max(v.y, 0.0), m = max(dot(v, uSun), 0.0);
  vec3 k = mix(uTop, uAir, exp(-y * 5.5) * 0.88 + 0.07);
  k = mix(k, uGlow * 1.15, exp(-y * 7.0) * pow(m, 5.0) * 0.72 * (1.0 - uNight));
  k += uGlow * (pow(m, 60.0) * 0.35 + pow(m, 9.0) * 0.12) * (1.0 - uNight * 0.7);
  return k;
}`;

export class Sky {
  constructor(renderer, outside, inside) {
    this.r = renderer; this.scenes = [outside, inside]; this.now = {}; this.want = TIMES.noon; Object.assign(this.now, this.copy(TIMES.noon)); this.age = 1e9;
    const g = new THREE.SphereGeometry(1, 48, 32);
    this.mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, ...S, uBare: { value: 0 } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 1000.0, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `uniform float uTime, uNight, uHaze, uBare; uniform vec3 uSun, uSunHue, uAir, uGlow; varying vec3 vDir;
${SKY}
void main(){ vec3 v = normalize(vDir), k = clearSky(v); float m = max(dot(v, uSun), 0.0);
  if (v.y > 0.0) {
    if (uNight > 0.4) { vec3 q = v * 210.0; vec3 i = floor(q); float s = h21(i.xy + i.z * 17.3); vec3 f = fract(q) - 0.5; k += vec3(0.8, 0.9, 1.0) * step(0.985, s) * smoothstep(0.36, 0.0, length(f)) * (0.12 + 0.6 * h21(i.yz + 3.0)) * smoothstep(0.02, 0.3, v.y) * smoothstep(0.4, 1.0, uNight); }
    // fair-weather clouds with a lit side, and thin high ones
    vec2 p = v.xz / (v.y + 0.09); vec2 w = vec2(uTime * 0.0016, uTime * 0.0007);
    vec2 a = p * 0.62 + w + 11.0; float n = fbm(a * 1.5) * 0.72 + fbm(a * 5.5) * 0.28; float lim = mix(0.68, 0.44, uCloud);
    float d = smoothstep(lim, lim + 0.16, n); vec2 to = normalize(uSun.xz + 1e-4) * 0.16; float n2 = fbm((a + to) * 1.5) * 0.72 + fbm((a + to) * 5.5) * 0.28;
    float lit = clamp(0.62 + (n - n2) * 3.4, 0.12, 1.0);
    vec3 cl = mix(uAir * 0.62 + uTop * 0.35, uSunHue * uPower * 0.33 + uAir * 0.18, lit); cl += uGlow * pow(m, 12.0) * 0.6 * (1.0 - d);
    cl = mix(cl, uAir, exp(-v.y * 9.0) * 0.75);
    float hi = smoothstep(0.48, 0.92, fbm(p * vec2(0.55, 1.7) * 0.9 + w * 2.0 + 40.0)) * 0.42;
    k = mix(k, uAir * 0.6 + uSunHue * uPower * 0.17, hi * smoothstep(0.05, 0.4, v.y)); k = mix(k, cl, d * smoothstep(0.015, 0.16, v.y) * 0.94);
  }
  float disc = smoothstep(0.99994, 0.999965, dot(v, uSun)); if (uNight > 0.6) disc = smoothstep(0.99995, 0.99997, dot(v, uSun)) * 0.09;
  k += uSunHue * disc * 22.0 * (1.0 - uBare);
  gl_FragColor = vec4(k, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
    this.dome = new THREE.Mesh(g, this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = 1000; // last, so only where nothing else is
    outside.add(this.dome);
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.12; outside.add(this.sun, this.sun.target);
    this.sun2 = new THREE.DirectionalLight(0xffffff, 3); inside.add(this.sun2, this.sun2.target);
    this.pm = new THREE.PMREMGenerator(renderer); this.env = new THREE.Scene(); this.env.add(new THREE.Mesh(g, this.mat.clone()));
    const em = this.env.children[0].material; em.uniforms = { ...this.mat.uniforms, uBare: { value: 1 } }; em.depthTest = false;
    // Below the horizon the light that comes back is the ground's.
    em.fragmentShader = em.fragmentShader.replace("gl_FragColor = vec4(k, 1.0);", "k = mix(k, (uAir * 0.5 + uSunHue * uPower * uSun.y * 0.18) * vec3(0.80, 0.82, 0.86), smoothstep(0.02, -0.08, v.y)); k = mix(k, vec3(dot(k, vec3(0.3, 0.6, 0.1))), 0.38); /* or every grey thing turns violet */ gl_FragColor = vec4(min(k, vec3(3.0)), 1.0);");
  }
  shadows(n) { const s = this.sun.shadow; if (s.mapSize.x <= n) return; s.mapSize.setScalar(n); s.map?.dispose(); s.map = null; }
  copy(t) { const o = {}; for (const k in t) o[k] = t[k].isColor ? t[k].clone() : t[k]; return o; }
  set(name, now = false) { this.want = TIMES[name]; if (now) Object.assign(this.now, this.copy(this.want)); this.age = now ? 1e9 : Math.min(this.age, 5); }
  update(dt, eye, box = 170, turn = null) {
    const n = this.now, w = this.want, k = ease(1.3, dt); let far = 0;
    for (const q in w) if (w[q].isColor) { far += Math.abs(n[q].r - w[q].r) + Math.abs(n[q].b - w[q].b); n[q].lerp(w[q], k); } else { far += Math.abs(n[q] - w[q]) * 0.02; n[q] = mix(n[q], w[q], k); }
    const a = n.az * Math.PI / 180, h = n.alt * Math.PI / 180; U.uSun.value.set(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
    U.uSunHue.value.copy(n.sun); U.uAir.value.copy(n.low); U.uGlow.value.copy(n.glow); U.uNight.value = n.night; U.uHaze.value = n.haze; S.uTop.value.copy(n.top); S.uCloud.value = n.cloud; S.uPower.value = n.power;
    this.r.toneMappingExposure = n.look;
    for (const s of [this.sun, this.sun2]) { s.color.copy(n.sun); s.intensity = n.power * (s === this.sun ? 1 : 0.5); }
    // The shadow map moves in whole texels, or edges would shimmer.
    const m = this.sun.shadow, cam = m.camera; if (cam.right !== box) { cam.left = cam.bottom = -box; cam.right = cam.top = box; cam.near = 1; cam.far = 1400; cam.updateProjectionMatrix(); }
    const s = U.uSun.value, x = _x.crossVectors(_up, s).normalize(), y = _y.crossVectors(s, x), st = 2 * box / m.mapSize.x, u = Math.round(eye.dot(x) / st) * st, v = Math.round(eye.dot(y) / st) * st, d = eye.dot(s);
    this.sun.target.position.copy(x).multiplyScalar(u).addScaledVector(y, v).addScaledVector(s, d); this.sun.position.copy(this.sun.target.position).addScaledVector(s, 700);
    this.sun2.position.copy(eye).addScaledVector(s, 30); this.sun2.target.position.copy(eye);
    for (const q of [this.sun, this.sun2]) q.target.updateMatrixWorld();
    this.age += dt; if (this.age > (far > 0.03 ? 0.35 : 40)) { this.age = 0; const old = this.rt; const tm = this.r.toneMapping; this.r.toneMapping = THREE.NoToneMapping; this.rt = this.pm.fromScene(this.env, 0, 0.1, 10); this.r.toneMapping = tm; for (const q of this.scenes) { q.environment = this.rt.texture; } old?.dispose(); }
    this.scenes[0].environmentIntensity = 0.82; this.scenes[1].environmentIntensity = 0.7;
  }
}
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
