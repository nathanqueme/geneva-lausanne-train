// Shapes, paint and the two materials shared by every part of the train.
import * as THREE from "three";
import { mergeVertices, toCreasedNormals } from "three/addons/utils/BufferGeometryUtils.js";
import { U, outdoors, clamp, rnd } from "../core.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const place = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, k = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ")), typeof k === "number" ? V(k, k, k) : V(...k));

// Collects shapes into one mesh. Each has a colour, roughness, metal, glow, and the number of a pattern (0 none, 1 seat cloth, 2 knit, 3 speckle).
export class Kit {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.rm = []; this.uv = []; this.idx = []; }
  add(g, { hex = 0xffffff, rough = 0.6, metal = 0, glow = 0, tex = 0, at, shade, uv } = {}) {
    const P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, C = g.attributes.color, base = this.pos.length / 3, c = new THREE.Color(hex), p = V(), n = V(), nm = at && new THREE.Matrix3().getNormalMatrix(at);
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i);
      const t = uv ? uv(p, n) : T ? [T.getX(i), T.getY(i)] : [0, 0];
      if (at) { p.applyMatrix4(at); n.applyMatrix3(nm).normalize(); }
      const k = shade ? shade(p, n) : 1;
      this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(t[0], t[1]); this.rm.push(rough, metal, glow, tex);
      this.col.push(c.r * k * (C ? C.getX(i) : 1), c.g * k * (C ? C.getY(i) : 1), c.b * k * (C ? C.getZ(i) : 1));
    }
    const flip = at && at.determinant() < 0, I = g.index, m = I ? I.count : P.count;
    for (let i = 0; i < m; i += 3) { const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; this.idx.push(base + a, base + (flip ? d : b), base + (flip ? b : d)); }
    return this;
  }
  // A flat four-sided face, seen from the side where a, b, c, d run against the clock.
  quad(a, b, c, d, o = {}) { return this.add(face([a, b, c, d]), o); }
  // Everything of another kit, moved.
  kit(k, at) {
    const base = this.pos.length / 3, nm = new THREE.Matrix3().getNormalMatrix(at), p = V(), flip = at.determinant() < 0;
    for (let i = 0; i < k.pos.length; i += 3) { p.fromArray(k.pos, i).applyMatrix4(at); this.pos.push(p.x, p.y, p.z); p.fromArray(k.nor, i).applyMatrix3(nm).normalize(); this.nor.push(p.x, p.y, p.z); }
    for (const x of k.col) this.col.push(x); for (const x of k.rm) this.rm.push(x); for (const x of k.uv) this.uv.push(x);
    for (let i = 0; i < k.idx.length; i += 3) this.idx.push(base + k.idx[i], base + k.idx[i + (flip ? 2 : 1)], base + k.idx[i + (flip ? 1 : 2)]);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute("position", f(this.pos, 3)); g.setAttribute("normal", f(this.nor, 3)); g.setAttribute("color", f(this.col, 3)); g.setAttribute("aRm", f(this.rm, 4)); g.setAttribute("uv", f(this.uv, 2));
    g.setIndex(this.idx); g.computeBoundingSphere(); return g;
  }
}
function face(q) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(q.flat(), 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g; }

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const rod = (r, l, n = 10, r2 = r) => new THREE.CylinderGeometry(r2, r, l, n);
export const ball = (r, n = 12) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7));
// Joins the seams and smooths the light on a shape.
export function weld(g) { g.deleteAttribute("normal"); g.deleteAttribute("uv"); const m = mergeVertices(g, 1e-5); m.computeVertexNormals(); return m; }
// A box with round edges that may be bent by `bend(p)`; n = divisions of the flat parts.
export function soft(w, h, d, r, bend, n = [1, 1, 1], k = 2) {
  const line = (len, m) => { const o = []; for (let i = 0; i <= k; i++) o.push(-len / 2 + r * (1 - Math.cos((i / k) * Math.PI / 2)) * 1); for (let i = 1; i < m; i++) o.push(-len / 2 + r + (len - 2 * r) * i / m); for (let i = k; i >= 0; i--) o.push(-o[i]); return o; };
  const X = line(w, n[0]), Y = line(h, n[1]), Z = line(d, n[2]), g = new THREE.BoxGeometry(2, 2, 2, X.length - 1, Y.length - 1, Z.length - 1), P = g.attributes.position, p = V(), q = V(), pick = (a, v) => a[Math.round((v + 1) / 2 * (a.length - 1))];
  for (let i = 0; i < P.count; i++) {
    p.set(pick(X, P.getX(i)), pick(Y, P.getY(i)), pick(Z, P.getZ(i)));
    q.set(clamp(p.x, r - w / 2, w / 2 - r), clamp(p.y, r - h / 2, h / 2 - r), clamp(p.z, r - d / 2, d / 2 - r));
    p.sub(q).normalize().multiplyScalar(r).add(q); bend?.(p); P.setXYZ(i, p.x, p.y, p.z);
  }
  return weld(g);
}
// A tube through points with a radius at each; `flat` squeezes it along its own second axis.
export function limb(pts, radii, n = 8, m = 10, flat = 1, side = V(1, 0, 0)) {
  const P = pts.map((p) => Array.isArray(p) ? V(...p) : p), curve = new THREE.CatmullRomCurve3(P, false, "centripetal"), pos = [], idx = [], t = V(), a = side.clone(), b = V(), c = V();
  const push = (v) => pos.push(v.x, v.y, v.z);
  for (let i = 0; i <= m; i++) {
    const u = i / m, f = u * (P.length - 1), k = Math.min(P.length - 2, Math.floor(f)), w = f - k, r = radii[k] + (radii[k + 1] - radii[k]) * w * w * (3 - 2 * w);
    curve.getPoint(u, c); curve.getTangent(u, t); b.crossVectors(t, a).normalize(); a.crossVectors(b, t).normalize();
    for (let j = 0; j < n; j++) { const q = j / n * Math.PI * 2; push(V().copy(c).addScaledVector(a, Math.cos(q) * r).addScaledVector(b, Math.sin(q) * r * flat)); }
  }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const j2 = (j + 1) % n, A = i * n + j, B = i * n + j2, C = A + n, D = B + n; idx.push(A, B, D, A, D, C); }
  const s = pos.length / 3; push(P[0]); push(P[P.length - 1]);
  for (let j = 0; j < n; j++) idx.push(s, (j + 1) % n, j, s + 1, m * n + j, m * n + (j + 1) % n);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Level rings [y, z, rx, rz], from low to high.
export function rings(list, n = 14, pow = 1) {
  const pos = [], idx = [], m = list.length;
  for (const [y, z, rx, rz] of list) for (let j = 0; j < n; j++) { const q = j / n * Math.PI * 2, c = Math.cos(q), s = Math.sin(q); pos.push(Math.sign(c) * Math.abs(c) ** pow * rx, y, z + Math.sign(s) * Math.abs(s) ** pow * rz); }
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const j2 = (j + 1) % n, A = i * n + j, B = i * n + j2; idx.push(A, B + n, B, A, A + n, B + n); }
  const s = pos.length / 3, l = list[m - 1]; pos.push(0, list[0][0], list[0][1], 0, l[0], l[1]);
  for (let j = 0; j < n; j++) idx.push(s, j, (j + 1) % n, s + 1, (m - 1) * n + (j + 1) % n, (m - 1) * n + j);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function roundRect(x0, y0, x1, y1, r, P = THREE.Shape) {
  const s = new P(), h = Math.PI / 2; r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.absarc(x1 - r, y0 + r, r, -h, 0); s.lineTo(x1, y1 - r); s.absarc(x1 - r, y1 - r, r, 0, h); s.lineTo(x0 + r, y1); s.absarc(x0 + r, y1 - r, r, h, 2 * h); s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, 2 * h, 3 * h);
  return s;
}
// A plate cut from a shape, with soft edges.
export function plate(shape, depth, bevel = 0, seg = 6, steps = 1) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: steps, curveSegments: seg });
  g.translate(0, 0, bevel); return toCreasedNormals(g, 0.7);
}

export function canvas(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); draw(g, w, h); return c; }
export function picture(c, { colour = true, repeat = false } = {}) {
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (colour) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// Patterns: red = seat cloth, green = knit, blue = speckle. One repeat is 24 cm for the cloth, 12 cm for the knit, 60 cm for the floor.
const cloth = picture(canvas(512, 512, (g, w) => {
  const d = g.createImageData(w, w);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, cx = Math.floor(x / 64), cy = Math.floor(y / 32), fx = x % 64, fy = y % 32, long = 18 + 34 * rnd(cx * 7 + cy * 13, 3), on = rnd(cx + cy * 8, 1) > 0.42 && fy > 10 && fy < 17 && fx > 6 && fx < 6 + long ? 1 : 0;
    const thread = 0.5 + 0.5 * Math.sin(x * Math.PI / 2) * Math.sin(y * Math.PI / 2);
    d.data[i] = 255 * clamp(on * (0.5 + 0.5 * rnd(cx, cy + 40)) * (0.75 + 0.25 * thread) + 0.12 * (rnd(x, y) - 0.5) + 0.06);
    const kx = (x % 32) / 32, ky = ((y + Math.abs(kx - 0.5) * 32) % 24) / 24;
    d.data[i + 1] = 255 * clamp(0.62 + 0.38 * Math.sin(ky * Math.PI) * (0.6 + 0.4 * Math.abs(kx - 0.5) * 2) + 0.12 * (rnd(x, y + 999) - 0.5));
    const q = rnd(x >> 1, (y >> 1) + 5000); d.data[i + 2] = 255 * (q > 0.965 ? 1 : q < 0.05 ? 0.1 : 0.5 + 0.12 * (rnd(x, y + 77) - 0.5));
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
}), { colour: false, repeat: true });

const VERT = "\nattribute vec4 aRm; varying vec4 vRm; varying vec2 vTx; varying vec3 vAt;", FRAG = "\nvarying vec4 vRm; varying vec2 vTx; varying vec3 vAt; uniform sampler2D uCloth;";
function dress(s, frag, glow) {
  s.uniforms.uCloth = { value: cloth };
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>" + VERT).replace("#include <begin_vertex>", "#include <begin_vertex>\n vRm = aRm; vTx = uv; vAt = position;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>" + FRAG)
    .replace("#include <color_fragment>", `#include <color_fragment>
  if (vRm.w > 0.5) {
    vec3 cl = texture2D(uCloth, vTx).rgb;
    if (vRm.w < 1.5) diffuseColor.rgb = mix(diffuseColor.rgb * (0.86 + 0.5 * cl.g * 0.4), vec3(0.30, 0.46, 0.58), cl.r * 0.42);
    else if (vRm.w < 2.5) diffuseColor.rgb *= 0.55 + 0.62 * cl.g;
    else diffuseColor.rgb *= 0.45 + 1.1 * cl.b;
  }` + frag)
    .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vRm.x;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = vRm.y;")
    .replace("#include <emissivemap_fragment>", `totalEmissiveRadiance += diffuseColor.rgb * vRm.z * ${glow};`);
}
// Outside: paint with a little dust from the track on its lower part.
export const paint = outdoors(new THREE.MeshStandardMaterial({ vertexColors: true }), (s) => dress(s, `
  { float low = 1.0 - smoothstep(0.35, 1.5, vAt.y), n = 0.5 + 0.5 * sin(vAt.z * 5.1 + sin(vAt.z * 1.7) * 2.0) * sin(vAt.y * 9.0 + vAt.z * 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.105, 0.085), low * (0.16 + 0.16 * n)); }`, "(0.12 + 1.1 * uNight)"), "paint");
// Shades of the train where the roof or the car itself is not drawn, but still throws its shadow.
export const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

// Inside: the sky lights it only through the windows, so its share is cut down.
export const IN = { uSky: { value: new THREE.Vector2(0.55, 0.35) } };
export function indoors(mat, more, key = "") {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, IN, { uNight: U.uNight });
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec2 uSky; uniform float uNight;")
      .replace("#include <lights_fragment_maps>", `
#if defined(RE_IndirectDiffuse)
  vec3 lampOnly = irradiance;
#endif
#include <lights_fragment_maps>
#if defined(RE_IndirectDiffuse)
  { vec3 sky = irradiance - lampOnly; irradiance = lampOnly + mix(vec3(dot(sky, vec3(0.3, 0.5, 0.2))), sky, 0.4) * uSky.x; }
#endif
#if defined(RE_IndirectSpecular)
  radiance *= uSky.y;
#endif`);
    more?.(s);
  };
  mat.customProgramCacheKey = () => "in" + key;
  return mat;
}
export const trim = indoors(new THREE.MeshStandardMaterial({ vertexColors: true }), (s) => dress(s, "", "1.0"), "trim");
// The saloon gets darker towards the floor and under the seats. (The seats are measured from the floor, the rest from the rail.)
export const saloonTrim = indoors(new THREE.MeshStandardMaterial({ vertexColors: true }), (s) => dress(s, `
  { float h = vAt.y > 2.0 ? vAt.y - 2.5 : vAt.y; diffuseColor.rgb *= mix(0.42, 1.0, smoothstep(-0.1, 0.95, h)); }`, "1.0"), "saloon");
