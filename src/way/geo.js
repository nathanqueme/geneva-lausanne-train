// Writes many small solids into one mesh, and the few materials they all share.
import * as THREE from "three";
import { U, outdoors, rnd } from "../core.js";

const hues = new Map();
// A colour as the root of its light, so that 8 bits are enough in the dark.
export const hue = (h) => { let c = hues.get(h); if (!c) { const k = new THREE.Color(h); hues.set(h, c = [k.r, k.g, k.b].map((x) => Math.round(Math.sqrt(x) * 255))); } return c; };
const ID = new THREE.Matrix4(), grown = (a, n) => { const b = new a.constructor(n); b.set(a); return b; };

export class Build {
  constructor(way = false, n = 512) {
    this.n = this.k = 0; this.cap = n; this.icap = n * 2;
    this.P = new Float32Array(n * 3); this.N = new Int16Array(n * 4); this.C = new Uint8Array(n * 4); this.F = new Uint8Array(n * 4); this.W = way ? new Float32Array(n * 4) : null; this.I = new Uint32Array(n * 2);
    this.e = ID.elements; this.c = hue("#999"); this.f = [180, 0, 0, 0]; this.w = [0, 0, 0, 0]; this.lit = 0;
  }
  at(m) { this.e = (m || ID).elements; return this; }
  // rough, metal: 0..1; glow: 0..0.9 shines at night, 1 shines always; `lit` (kept) = how much lamp light reaches it at night.
  paint(h, rough = 0.7, metal = 0, glow = 0) { this.c = hue(h); this.f = [rough * 255, metal * 255, glow * 255, this.lit * 255]; return this; }
  v(x, y, z, a, b, c) {
    const n = this.n++, e = this.e;
    if (n >= this.cap) { const q = this.cap *= 2; this.P = grown(this.P, q * 3); this.N = grown(this.N, q * 4); this.C = grown(this.C, q * 4); this.F = grown(this.F, q * 4); if (this.W) this.W = grown(this.W, q * 4); }
    let i = n * 3; this.P[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; this.P[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; this.P[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    i = n * 4; const N = this.N, l = 32767 / (Math.hypot(a, b, c) || 1); N[i] = (e[0] * a + e[4] * b + e[8] * c) * l; N[i + 1] = (e[1] * a + e[5] * b + e[9] * c) * l; N[i + 2] = (e[2] * a + e[6] * b + e[10] * c) * l;
    const q = this.c, f = this.f; this.C[i] = q[0]; this.C[i + 1] = q[1]; this.C[i + 2] = q[2]; this.C[i + 3] = 255; this.F[i] = f[0]; this.F[i + 1] = f[1]; this.F[i + 2] = f[2]; this.F[i + 3] = f[3];
    if (this.W) { const w = this.w; this.W[i] = w[0]; this.W[i + 1] = w[1]; this.W[i + 2] = w[2]; this.W[i + 3] = w[3]; }
    return n;
  }
  tri(a, b, c) { if (this.k + 3 > this.icap) this.I = grown(this.I, this.icap *= 2); this.I[this.k++] = a; this.I[this.k++] = b; this.I[this.k++] = c; }
  face(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  // Corners against the clock, seen from outside.
  quad(p, q, r, s) {
    const ax = r[0] - p[0], ay = r[1] - p[1], az = r[2] - p[2], bx = s[0] - q[0], by = s[1] - q[1], bz = s[2] - q[2], n = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
    this.face(this.v(...p, ...n), this.v(...q, ...n), this.v(...r, ...n), this.v(...s, ...n));
  }
  // Seen from both sides.
  sheet(p, q, r, s) { this.quad(p, q, r, s); this.quad(s, r, q, p); }
  box(x, y, z, w, h, l, under = true) {
    const a = x - w / 2, b = x + w / 2, c = y - h / 2, d = y + h / 2, e = z - l / 2, f = z + l / 2;
    this.quad([a, d, e], [a, d, f], [b, d, f], [b, d, e]); if (under) this.quad([a, c, e], [b, c, e], [b, c, f], [a, c, f]);
    this.quad([b, c, e], [b, d, e], [b, d, f], [b, c, f]); this.quad([a, c, e], [a, c, f], [a, d, f], [a, d, e]);
    this.quad([a, c, f], [b, c, f], [b, d, f], [a, d, f]); this.quad([a, c, e], [a, d, e], [b, d, e], [b, c, e]);
  }
  _axes(a, b) {
    let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) || 1; d = d.map((x) => x / l);
    const up = Math.abs(d[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0]; let u = [up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]]; const m = Math.hypot(...u); u = u.map((x) => x / m);
    return [u, [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], d];
  }
  // A bar from a to b, w wide and h high.
  bar(a, b, w, h = w, ends = false) {
    const [u, v, d] = this._axes(a, b), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [0, 1, 2].map((k) => u[k] * i * w / 2 + v[k] * j * h / 2)), on = (p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
    for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; this.quad(on(a, p), on(a, q), on(b, q), on(b, p)); }
    if (ends) { this.quad(on(a, c[3]), on(a, c[2]), on(a, c[1]), on(a, c[0])); this.quad(on(b, c[0]), on(b, c[1]), on(b, c[2]), on(b, c[3])); }
  }
  tube(a, b, r, sides = 6, r2 = r, ends = false) {
    const [u, v, d] = this._axes(a, b), n0 = this.n;
    for (let i = 0; i <= sides; i++) { const t = i / sides * 6.28318, c = Math.cos(t), s = Math.sin(t), n = [0, 1, 2].map((k) => u[k] * c + v[k] * s); this.v(a[0] + n[0] * r, a[1] + n[1] * r, a[2] + n[2] * r, ...n); this.v(b[0] + n[0] * r2, b[1] + n[1] * r2, b[2] + n[2] * r2, ...n); }
    for (let i = 0; i < sides; i++) { const p = n0 + i * 2; this.face(p, p + 2, p + 3, p + 1); }
    if (ends) for (const [p, q, k] of [[a, r, -1], [b, r2, 1]]) { const m = this.v(...p, ...d.map((x) => x * k)); for (let i = 0; i <= sides; i++) { const t = i / sides * 6.28318 * k, c = Math.cos(t) * q, s = Math.sin(t) * q; this.v(p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s, ...d.map((x) => x * k)); if (i) this.tri(m, m + i, m + i + 1); } }
  }
  // A skin over rings of points (each ring closed, all with the same number of points, against the clock seen from the last ring); `pick(i, j)` may change the paint.
  loft(R, pick, open = false) {
    const m = R[0].length, nm = R.map((r, i) => r.map((_, j) => {
      const a = r[open ? Math.min(m - 1, j + 1) : (j + 1) % m], b = r[open ? Math.max(0, j - 1) : (j + m - 1) % m], c = R[Math.min(R.length - 1, i + 1)][j], d = R[Math.max(0, i - 1)][j];
      const x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2], p = c[0] - d[0], q = c[1] - d[1], s = c[2] - d[2], n = [y * s - z * q, z * p - x * s, x * q - y * p], l = Math.hypot(...n);
      return l > 1e-9 ? n.map((k) => k / l) : [0, 1, 0];
    }));
    for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < (open ? m - 1 : m); j++) {
      const k = (j + 1) % m; if (pick && pick(i, j) === false) continue;
      this.face(this.v(...R[i][j], ...nm[i][j]), this.v(...R[i][k], ...nm[i][k]), this.v(...R[i + 1][k], ...nm[i + 1][k]), this.v(...R[i + 1][j], ...nm[i + 1][j]));
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.n, put = (k, a, s, norm) => g.setAttribute(k, new THREE.BufferAttribute(a.slice(0, n * s), s, norm));
    put("position", this.P, 3); put("normal", this.N, 4, true); put("color", this.C, 4, true); put("fin", this.F, 4, true); if (this.W) put("way", this.W, 4);
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.I.subarray(0, this.k)) : this.I.slice(0, this.k), 1)); return g;
  }
  mesh(mat, at, cast = false) {
    if (!this.k) return null;
    const m = new THREE.Mesh(this.geometry(), mat); if (at) m.position.copy(at); m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); return m;
  }
}

export const canvas = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; };
export function picture(c, wrap = false) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

const FIN = /* glsl */`diffuseColor.rgb *= vColor.rgb * vColor.rgb;`;
// Vertex colour, roughness, metal and glow from the attributes `color` and `fin`.
export function finish(s, extra = "") {
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 fin; varying vec4 vFin;").replace("#include <begin_vertex>", "#include <begin_vertex>\n  vFin = fin;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vFin;").replace("#include <color_fragment>", FIN + extra)
    .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vFin.x;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = vFin.y;")
    .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * (vFin.z > 0.95 ? 1.6 : vFin.z * uNight * 2.4) + diffuseColor.rgb * vec3(1.0, 0.86, 0.66) * vFin.w * uNight * 0.5;");
}
const std = (o, more, key) => outdoors(new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...o }), more, key);

export function makeMaterials() {
  const stones = picture(canvas(512, 512, (g, w) => {
    g.fillStyle = "#4a443d"; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 2600; i++) {
      const x = rnd(i, 1) * w, y = rnd(i, 2) * w, r = 7 + rnd(i, 3) * 9, a = rnd(i, 4) * 6.28, l = 74 + rnd(i, 5) * 78, t = rnd(i, 6), n = 5 + (rnd(i, 7) * 3 | 0);
      for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) {
        if (x + ox < -20 || x + ox > w + 20 || y + oy < -20 || y + oy > w + 20) continue;
        const poly = (k, dx, dy) => { g.beginPath(); for (let j = 0; j < n; j++) { const q = a + j / n * 6.28, e = r * k * (0.75 + rnd(i * 9 + j, 8) * 0.45); g.lineTo(x + ox + dx + Math.cos(q) * e, y + oy + dy + Math.sin(q) * e * 0.8); } g.fill(); };
        g.fillStyle = "rgba(20,17,14,.55)"; poly(1.1, 1.5, 2); g.fillStyle = `rgb(${l + t * 16 | 0},${l + t * 6 | 0},${l - 4 - t * 8 | 0})`; poly(1, 0, 0); g.fillStyle = "rgba(255,248,235,.13)"; poly(0.6, -1.5, -2);
      }
    }
  }), true);
  const grit = picture(canvas(256, 256, (g, w) => {
    const d = g.createImageData(w, w); for (let i = 0; i < w * w; i++) { const v = 214 + rnd(i, 11) * 30 - (rnd(i, 12) > 0.93 ? 34 : 0) + (rnd(i, 13) > 0.96 ? 12 : 0); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0);
  }), true);
  const AA = /* glsl */`
float band(float d, float h, float f) { return min(1.0, 2.0 * h / f) * clamp((h - abs(d)) / f + 0.5, 0.0, 1.0); }
float dash(float v, float len, float on, float f) { float d = abs(fract(v / len) - 0.5) * len; return mix(clamp((on * 0.5 - d) / f + 0.5, 0.0, 1.0), on / len, clamp(f / on - 0.4, 0.0, 1.0)); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;
  const way = (body, rough) => (s) => {
    s.uniforms.uMap = { value: rough.map };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 way; varying vec4 vRoad; varying vec3 vSpot;").replace("#include <project_vertex>", "vRoad = way; vSpot = transformed;\n#include <project_vertex>");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec4 vRoad; varying vec3 vSpot; uniform sampler2D uMap; float shine, metal; vec3 lamp;\n" + AA)
      .replace("#include <color_fragment>", "shine = 0.95; metal = 0.0; lamp = vec3(0.0);\n" + body)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = shine;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = metal;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += lamp;");
  };
  // Stones by place, sleepers and rails by the way along the track: far off nothing else is drawn.
  const bed = std({ vertexColors: true }, way(/* glsl */`
  vec3 c = texture2D(uMap, vSpot.xz * 0.62).rgb; float big = soft(vSpot.xz * 0.35 + 7.0);
  c = mix(c, texture2D(uMap, vSpot.zx * 0.41 + 0.37).rgb, smoothstep(0.35, 0.65, soft(vSpot.xz * 1.1))) * (0.72 + 0.34 * big);
  c = mix(c, c * vec3(1.12, 0.93, 0.76), (1.0 - smoothstep(0.7, 1.9, abs(vRoad.x))) * 0.7);
  float fu = max(fwidth(vRoad.x), 1e-4), fv = max(fwidth(vRoad.y), 1e-4);
  float wood = dash(vRoad.y, 0.6, 0.25, fv) * clamp((1.3 - abs(vRoad.x)) / fu + 0.5, 0.0, 1.0) * vRoad.z;
  c = mix(c, vec3(0.36, 0.345, 0.32) * (0.9 + 0.2 * hash(vec2(floor(vRoad.y / 0.6), 3.0))), wood * 0.9);
  float foot = band(abs(vRoad.x) - 0.7525, 0.08, fu) * vRoad.z, top = band(abs(vRoad.x) - 0.7525, 0.036, fu) * vRoad.z;
  c = mix(c, vec3(0.12, 0.075, 0.05), foot * 0.8); c = mix(c, vec3(0.62, 0.63, 0.65), top); shine = mix(0.95, 0.35, top); metal = top * 0.8;
  diffuseColor.rgb = c * vColor.rgb * vColor.rgb;`, { map: stones }), "bed");
  // Roads (way.z 1 two ways, 2 motorway, 3 plain) and platforms (10 + 1 track on the right + 2 track on the left; way.x from the right edge, way.w the width).
  const tar = std({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, way(/* glsl */`
  float u = vRoad.x, v = vRoad.y, k = vRoad.z, w = vRoad.w, fu = max(fwidth(u), 1e-4), fv = max(fwidth(v), 1e-4), big = soft(vSpot.xz * 0.23), line = 0.0;
  vec3 c = texture2D(uMap, vSpot.xz * 0.45).rgb * vColor.rgb * vColor.rgb * vec3(1.05, 1.0, 0.90) * (0.80 + 0.36 * big);
  if (k > 9.5) {
    float side = k - 10.0, r = mod(floor(side + 0.5), 2.0) > 0.5 ? u : 99.0, l = side > 1.5 ? w - u : 99.0, d = min(r, l);
    float slab = clamp((0.42 - d) / fu + 0.5, 0.0, 1.0), joint = band(fract(v / 1.25) * 1.25 - 0.6, 0.008, fv) * slab;
    c = mix(c, vec3(0.50, 0.49, 0.46) * (0.88 + 0.2 * big), slab) * (1.0 - 0.45 * joint);
    float strip = band(d - 1.12, 0.13, fu), rib = 0.86 + 0.14 * mix(sin((d - 1.0) * 6.28 / 0.055), 0.0, clamp(fu * 40.0, 0.0, 1.0));
    c = mix(c, vec3(0.80) * rib, strip * 0.93);
    float seam = band(fract(v / 6.0) * 6.0 - 3.0, 0.012, fv); c *= 1.0 - 0.3 * seam;
    float g = (fract(v / 22.0) - 0.5) * 22.0; lamp = c * vec3(1.0, 0.87, 0.68) * uNight * (0.22 + 0.62 * exp(-g * g / 38.0)); shine = 0.88;
  } else {
    float wear = soft(vec2(u * 1.3, v * 0.05)) * 0.12; c *= 0.94 + wear;
    if (k > 1.5 && k < 2.5) { line = band(u - 4.95, 0.09, fu) + band(u + 2.4, 0.09, fu) + band(u - 1.25, 0.075, fu) * dash(v, 18.0, 6.0, fv); }
    else if (k < 1.5) { line = band(abs(u) - w + 0.3, 0.06, fu) * step(3.4, w) + band(u, 0.06, fu) * dash(v, 9.0, 3.0, fv); }
    c = mix(c, vec3(0.78), clamp(line, 0.0, 1.0) * 0.85); shine = 0.92;
  }
  diffuseColor.rgb = c;`, { map: grit }), "tar");
  const paint = std({ vertexColors: true }, (s) => finish(s), "paint");
  const sleeper = std({ vertexColors: true }, (s) => finish(s), "paint");
  // Standing people: they shift their weight a little.
  const folk = std({ vertexColors: true }, (s) => {
    finish(s); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 way;\nuniform float uTime;").replace("#include <begin_vertex>", `#include <begin_vertex>
  float hh = way.y * way.y; transformed.xz += (vec2(sin(uTime * 0.7 + way.x), sin(uTime * 0.53 + way.x * 1.7)) * 0.012 + vec2(sin(uTime * 0.19 + way.x * 3.1)) * 0.012) * hh; transformed.y += sin(uTime * 1.5 + way.x) * 0.0025 * hh;`);
  }, "folk");
  const glass = std({ color: "#b9d3d6", roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }, null, "glass");
  // Wires never thinner than a pixel: they fade instead.
  const uHigh = { value: 540 };
  const wire = outdoors(new THREE.MeshBasicMaterial({ color: "#23282a", transparent: true, depthWrite: false, side: THREE.DoubleSide }), (s) => {
    s.uniforms.uHigh = uHigh;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 run; uniform float uHigh; varying float vThin;").replace("#include <project_vertex>", `#include <project_vertex>
  vec3 rt = normalize((modelViewMatrix * vec4(run.xyz, 0.0)).xyz), rs = cross(rt, normalize(mvPosition.xyz)); rs /= max(length(rs), 1e-3);
  float rw = abs(run.w), rp = 0.62 * -mvPosition.z * 2.0 / (projectionMatrix[1][1] * uHigh), rr = max(rw, rp); vThin = min(1.0, rw / rr * 1.7 + 0.04);
  mvPosition.xyz += rs * rr * sign(run.w); gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vThin;").replace("#include <opaque_fragment>", "diffuseColor.a *= vThin;\n#include <opaque_fragment>");
  }, "wire");
  const uClock = { value: 8 * 3600 };
  // A round station clock, drawn by the shader: it always shows the time of the ride.
  const clock = std({ roughness: 0.35 }, (s) => {
    s.uniforms.uClock = uClock;
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
uniform float uClock; vec2 turned(vec2 p, float a) { float c = cos(a), n = sin(a); return vec2(c * p.x - n * p.y, n * p.x + c * p.y); }
float slab(vec2 p, vec2 a, vec2 b, float f) { vec2 q = abs(p - a) - b; return clamp(0.5 - max(q.x, q.y) / f, 0.0, 1.0); }`).replace("#include <color_fragment>", `
  vec2 p = (vUv - 0.5) * 2.0; float r = length(p), f = max(fwidth(p.y), 1e-4) * 1.2; if (r > 1.0) discard; vec3 face = vec3(0.93); float a = atan(p.x, p.y);
  float m = (fract(a / 6.28318 * 60.0 + 0.5) - 0.5) / 60.0 * 6.28318 * r, h = (fract(a / 6.28318 * 12.0 + 0.5) - 0.5) / 12.0 * 6.28318 * r;
  float ink = clamp(0.5 - (abs(m) - 0.012) / f, 0.0, 1.0) * step(0.84, r) * step(r, 0.92) + clamp(0.5 - (abs(h) - 0.032) / f, 0.0, 1.0) * step(0.70, r) * step(r, 0.92);
  ink = max(ink, slab(turned(p, uClock / 43200.0 * 6.28318), vec2(0.0, 0.2), vec2(0.055, 0.38), f)); ink = max(ink, slab(turned(p, floor(uClock / 60.0) / 60.0 * 6.28318), vec2(0.0, 0.32), vec2(0.042, 0.52), f));
  face = mix(face, vec3(0.02), min(ink, 1.0)); float sec = floor(uClock) / 60.0 * 6.28318; vec2 q = turned(p, sec);
  face = mix(face, vec3(0.75, 0.02, 0.02), max(slab(q, vec2(0.0, 0.2), vec2(0.014, 0.5), f), clamp(0.5 + (0.06 - r) / f, 0.0, 1.0))); diffuseColor.rgb = face;`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * uNight * 0.9;");
  }, "clock"); clock.defines.USE_UV = "";
  const board = (map) => std({ map, roughness: 0.4 }, (s) => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * uNight * 0.85;"); }, "board");
  // The glow around lamps at night.
  const dot = picture(canvas(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, "rgba(255,255,255,1)"); q.addColorStop(0.12, "rgba(255,255,255,.55)"); q.addColorStop(0.4, "rgba(255,255,255,.12)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }));
  const halo = outdoors(new THREE.PointsMaterial({ map: dot, size: 2.6, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }), (s) => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "diffuseColor.a *= uNight * 0.8; outgoingLight *= diffuseColor.a; diffuseColor.a = 1.0;\n#include <opaque_fragment>").replace("throughAir(gl_FragColor.rgb, vWay)", "gl_FragColor.rgb"); }, "halo");
  return { bed, tar, paint, sleeper, folk, glass, wire, clock, board, halo, uHigh, uClock };
}
