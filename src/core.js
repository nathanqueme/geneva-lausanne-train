// What every part of the ride shares: data, the line, the light and the air.
import * as THREE from "three";

import { LINE, L } from "./lines.js";

export const DATA = import.meta.env.BASE_URL + `data/${LINE}/`;
// Metres. x is east, y is up (above the sea), z is SOUTH. The origin is given in lines.js.
// Every file goes through here: it is counted for the bar on the title, and asked for again if the network drops it.
export const files = { asked: 0, done: 0 };
export async function get(url, as = "arrayBuffer") {
  files.asked++;
  for (let n = 0; ; n++) try { const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status); const b = await r[as](); files.done++; return b; } catch (e) { if (n >= 2) { files.asked--; throw e; } await new Promise((q) => setTimeout(q, 500 + 1500 * n)); }
}
// A picture lives on the graphics card only; the copy it came from is let go, which on a phone is half the memory.
export const letGo = (t) => { t.onUpdate = () => { t.onUpdate = null; t.image.close?.(); }; return t; };
export async function grab(name) {
  const b = await get(DATA + name), h = new Uint8Array(b, 0, 2);
  // Some servers unpack it on the way.
  if (h[0] !== 0x1f || h[1] !== 0x8b) return b;
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
export const rnd = (i, k = 0) => { let h = Math.imul(i | 0, 374761393) + Math.imul(k | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// The track we ride on: a point every 5 m ; y is the top of the rails.
export class Line {
  constructor(xyz, info) { this.p = xyz; this.n = xyz.length / 3; this.ds = info.length / (this.n - 1); this.length = info.length; this.stations = info.stations; }
  static async load() { const [b, j] = await Promise.all([grab("line.bin"), get(DATA + "line.json", "json")]); const p = new Float32Array(b), line = new Line(p, j); L.measure(line.length); if (!L.back) return line;
    const q = new Float32Array(p.length), n = line.n; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) q[i * 3 + k] = p[(n - 1 - i) * 3 + k];
    const turned = new Line(q, { length: j.length, stations: j.stations.map((st) => ({ ...st, at: j.length - st.at })).reverse() }); turned.out = line; return turned; } // `out`: as it is in the files
  // Position after s metres, smooth from point to point.
  pos(s, out = new THREE.Vector3()) {
    const { p, n } = this, u = clamp(s / this.ds, 0, n - 1.0001), i = Math.floor(u), t = u - i, a = Math.max(0, i - 1) * 3, b = i * 3, c = b + 3, d = Math.min(n - 1, i + 2) * 3;
    const f = (k) => { const A = p[a + k], B = p[b + k], C = p[c + k], D = p[d + k]; return B + 0.5 * t * (C - A + t * (2 * A - 5 * B + 4 * C - D + t * (3 * (B - C) + D - A))); };
    return out.set(f(0), f(1), f(2));
  }
  dir(s, out = new THREE.Vector3()) { const a = this.pos(Math.max(0, s - 1.5), _a), b = this.pos(Math.min(this.length, s + 1.5), _b); return out.subVectors(b, a).normalize(); }
  // A frame on the track: +z ahead, +y up, so +x is to the LEFT , -x to the right.
  frame(s, out = new THREE.Matrix4()) { return aim(this.pos(s, _c), this.dir(s, _d), out); }
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
export function aim(p, z, out = new THREE.Matrix4()) { _x.crossVectors(UP, z).normalize(); _y.crossVectors(z, _x); return out.makeBasis(_x, _y, z).setPosition(p); }

// The light and the air, set by sky.js, read by every shader.
export const U = {
  uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0.4, 0.6, 0.6).normalize() }, uSunHue: { value: new THREE.Color(1, 0.95, 0.85) }, uAir: { value: new THREE.Color(0.55, 0.70, 0.90) },
  uGlow: { value: new THREE.Color(1, 0.85, 0.6) }, uNight: { value: 0 }, uHaze: { value: 1 },
};
export const AIR = /* glsl */`
uniform float uTime, uNight, uHaze; uniform vec3 uSun, uSunHue, uAir, uGlow;
vec3 throughAir(vec3 c, vec3 way) {
  float d = length(way); vec3 v = way / max(d, 1e-3);
  vec3 keep = exp(-d * uHaze * vec3(0.9e-5, 1.45e-5, 2.5e-5));
  float s = pow(max(dot(v, uSun), 0.0), 8.0);
  return c * keep + mix(uAir, uGlow, s * 0.6) * (1.0 - keep);
}`;
// Gives a built-in material our air. Everything outside must go through here (once per material).
// `more(shader)` may change the shader further; give it a `key` of its own if it does.
export function outdoors(mat, more, key = "") {
  mat.fog = false;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWay;")
      .replace("#include <project_vertex>", "#include <project_vertex>\n  vWay = (inverse(viewMatrix) * vec4(mvPosition.xyz, 0.0)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWay;\n" + AIR)
      .replace("#include <opaque_fragment>", "#include <opaque_fragment>\n  gl_FragColor.rgb = throughAir(gl_FragColor.rgb, vWay);");
    more?.(s);
  };
  mat.customProgramCacheKey = () => "out" + key;
  return mat;
}
