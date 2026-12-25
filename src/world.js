// The country itself: ground, houses, vines, the lake, and the Alps far away. Square kilometres come and go as the train moves.
import * as THREE from "three";
import { DATA, U, grab, outdoors, AIR, clamp } from "./core.js";
import { SKY, S } from "./sky.js";
import { Trees } from "./trees.js";
import { Strip } from "./strip.js";
import { GROUND } from "./ground.js";
import { L } from "./lines.js";

const LAKE = L.lake, BED = L.rivers ? -1000 : L.lake, KM = 1000, FE = (L.farE - L.e0) * KM, FS = (L.n0 - L.farN) * KM, FW = 132000, FH = 124000; // the far country's west and north edges, and its size
const tex = (img, srgb = true) => { const t = new THREE.Texture(img); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; if (!srgb) t.format = THREE.RedFormat; t.anisotropy = 8; t.needsUpdate = true; return t; };
async function picture(name, max) { const b = await (await fetch(DATA + name)).blob(); const i = await createImageBitmap(b); return i.width > max ? createImageBitmap(i, { resizeWidth: max, resizeHeight: max, resizeQuality: "medium" }).then((x) => (i.close(), x)) : i; }

export class World {
  constructor(renderer, scene, line, low = false) {
    this.line = line; this.r = renderer; this.scene = scene; this.low = low; this.tiles = new Map(); this.busy = 0; this.reach = low ? 3300 : 6200; this.trees = new Trees(renderer, scene, low); this.grids = {};
    this.mask = new THREE.DataTexture(new Uint8Array(132 * 124), 132, 124, THREE.RedFormat); this.mask.needsUpdate = true; this.detail = detail(); this.vineLeaf = vineLeaf(); this.strip = new Strip(line, scene, this.detail, low);
  }
  async load() {
    const [names, near, far, hue, lake] = await Promise.all([fetch(DATA + "tiles.json").then((r) => r.json()), fetch(DATA + "fine.json").then((r) => r.json()), grab("far.bin"), picture("far.webp", this.low ? 1024 : 4096), grab("lake.bin"), this.strip.load()]);
    this.fine = new Set(near); this.names = names.map((t) => { const [e, n] = t.split("-").map(Number); return { t, x: (e - L.e0) * KM + 500, z: -((n - L.n0) * KM + 500), e, n }; });
    this.makeFar(new Int16Array(far), hue); this.makeLake(lake); this.houseMat = houses(); this.vineMat = vines(this.vineLeaf); this.vineBox = vineBox();
  }
  // ---- far away
  makeFar(d, hue) {
    const W = 1057, H = 993, h = new Float32Array(W * H); let first = 0; for (let r = 0, i = 0; r < H; r++) { first += d[i]; let v = first; h[i++] = v / 4; for (let c = 1; c < W; c++) { v += d[i]; h[i++] = v / 4; } } this.fh = h;
    const nm = new Uint8Array(W * H * 4); for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const a = h[r * W + Math.max(0, c - 1)], b = h[r * W + Math.min(W - 1, c + 1)], e = h[Math.max(0, r - 1) * W + c], f = h[Math.min(H - 1, r + 1) * W + c], nx = (a - b) / 250, nz = (e - f) / 250, l = 1 / Math.hypot(nx, 1, nz), i = (r * W + c) * 4; nm[i] = (nx * l * 0.5 + 0.5) * 255; nm[i + 1] = l * 255; nm[i + 2] = (nz * l * 0.5 + 0.5) * 255; nm[i + 3] = 255; }
    const tn = new THREE.DataTexture(nm, W, H); tn.magFilter = THREE.LinearFilter; tn.minFilter = THREE.LinearMipmapLinearFilter; tn.generateMipmaps = true; tn.anisotropy = 8; tn.needsUpdate = true;
    const mat = this.farMat = outdoors(new THREE.MeshLambertMaterial({ map: tex(hue) }), (s) => {
      Object.assign(s.uniforms, { tN: { value: tn }, tMask: { value: this.mask }, uMirror: this.uMirror });
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vP;").replace("#include <begin_vertex>", "vec3 transformed = position; vP = position; { float q = max(0.0, distance(cameraPosition.xz, position.xz) - 14000.0); transformed.y -= q * q / 14.8e6; }");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vP; uniform sampler2D tN, tMask; uniform float uMirror; float farLit = 0.0;")
        .replace("#include <map_fragment>", `vec2 g = vec2(vP.x - (${FE}.0), vP.z - (${FS}.0)); if (texture2D(tMask, g / vec2(132000.0, 124000.0)).r > 0.5 && uMirror < 0.5) discard; if (vP.y < ${L.sea.toFixed(1)}) discard;
          vec3 fc = texture2D(map, vMapUv).rgb; float fl = dot(fc, vec3(0.3, 0.6, 0.1)); fc = mix(vec3(fl), fc, 0.62) * vec3(1.10, 1.0, 0.86); vec3 fn = normalize(texture2D(tN, (g / 125.0 + 0.5) / vec2(${W}.0, ${H}.0)).xyz * vec3(2.0, 1.0, 2.0) - vec3(1.0, 0.0, 1.0));
          float snow = smoothstep(0.35, 0.75, fl) * smoothstep(1100.0, 1700.0, vP.y); snow = max(snow, smoothstep(${L.snow[0]}.0, ${L.snow[1]}.0, vP.y + fn.y * 500.0 - 380.0) * smoothstep(0.45, 0.72, fn.y)); float rock = smoothstep(0.80, 0.58, fn.y) * smoothstep(1300.0, 2100.0, vP.y); fc = mix(fc * vec3(1.06, 1.10, 1.0), vec3(0.20, 0.19, 0.185), rock * 0.75); fc = mix(fc, vec3(0.84, 0.88, 0.94), snow); diffuseColor.rgb = fc; vec3 fs = texture2D(map, vMapUv).rgb; float town = smoothstep(0.02, 0.07, min(fs.r, fs.b)) * smoothstep(1100.0, 600.0, vP.y); float fd = length(vWay); vec2 fg = vP.xz / 95.0; vec2 fi = floor(fg); float fh = fract(sin(dot(fi, vec2(12.9898, 78.233))) * 43758.5453); vec2 fq = fract(fg) - 0.25 - 0.5 * vec2(fract(fh * 57.0), fract(fh * 91.0)); float fr = max(0.09, fd / 95.0 * 0.0011); farLit = town * step(0.62, fh) * smoothstep(fr, fr * 0.2, length(fq)) * uNight * (0.4 + fh); farLit += town * uNight * 0.01;`)
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += farLit * mix(vec3(1.0, 0.60, 0.26), vec3(1.0, 0.86, 0.66), fract(vP.x * 0.0137)) * 2.2;")
        .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(mat3(viewMatrix) * fn); vec3 nonPerturbedNormal = normal;");
    }, "alps");
    // Blocks of the grid: fine near the lake, coarser in the distance.
    this.far = new THREE.Group(); const B = 66, base = this.low ? 4 : 2;
    for (let r0 = 0; r0 < H - 1; r0 += B) for (let c0 = 0; c0 < W - 1; c0 += B) {
      const r1 = Math.min(H - 1, r0 + B), c1 = Math.min(W - 1, c0 + B), x = FE + (c0 + c1) * 62.5, z = FS + (r0 + r1) * 62.5, d = Math.max(0, Math.hypot(x / 1.6, z) - 20000), st = d === 0 ? 1 : base, nr = Math.ceil((r1 - r0) / st), nc = Math.ceil((c1 - c0) / st), P = new Float32Array((nr + 1) * (nc + 1) * 3), T = new Float32Array((nr + 1) * (nc + 1) * 2), I = []; let top = 0;
      for (let a = 0, i = 0; a <= nr; a++) for (let b = 0; b <= nc; b++, i++) { const r = Math.min(r1, r0 + a * st), c = Math.min(c1, c0 + b * st); P[i * 3] = FE + c * 125; P[i * 3 + 1] = h[r * W + c]; P[i * 3 + 2] = FS + r * 125; top = Math.max(top, P[i * 3 + 1]); T[i * 2] = c / (W - 1); T[i * 2 + 1] = r / (H - 1); if (a < nr && b < nc) { const k = nc + 1; I.push(i, i + k, i + 1, i + 1, i + k, i + k + 1); } }
      if (top < L.sea - 31) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.BufferAttribute(T, 2)); g.setAttribute("normal", new THREE.BufferAttribute(new Int8Array(P.length).map((_, i) => i % 3 === 1 ? 127 : 0), 3, true)); g.setIndex(I); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.renderOrder = 6; m.userData.cells = [Math.floor(c0 / 8), Math.ceil(c1 / 8), Math.floor(r0 / 8), Math.ceil(r1 / 8)]; this.far.add(m);
    }
    this.scene.add(this.far);
  }
  uMirror = { value: 0 };
  // ---- the lake, with the mountains upside down in it
  makeLake(b) {
    const [n, m] = new Uint32Array(b, 0, 2), k = L.rivers ? 3 : 2, p = new Float32Array(b, 8, n * k), P = L.rivers ? p : new Float32Array(n * 3); if (!L.rivers) for (let i = 0; i < n; i++) { P[i * 3] = p[i * 2]; P[i * 3 + 2] = p[i * 2 + 1]; }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, 8 + n * 4 * k, m), 1)); 
    this.rt = new THREE.WebGLRenderTarget(this.low ? 512 : 1024, this.low ? 256 : 512, { type: THREE.HalfFloatType }); this.mirror = new THREE.PerspectiveCamera(); this.mirrorScene = new THREE.Scene();
    const q = this.lake = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, ...S, tRef: { value: this.rt.texture }, uVP: { value: new THREE.Matrix4() }, uShut: { value: 1 } },
      vertexShader: "varying vec3 vP; uniform mat4 uVP; varying vec4 vR; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xyz; vR = uVP * vec4(vP, 1.0); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }",
      fragmentShader: `${AIR}\n${SKY}
uniform sampler2D tRef; varying vec3 vP; varying vec4 vR;
vec2 slope(vec2 p, float t) { vec2 s = vec2(0.0); float a = 1.0; for (int i = 0; i < 4; i++) { float e = 0.07; vec2 q = p + vec2(t * (0.5 + float(i) * 0.17), -t * 0.33); float n = vn(q); s += a * vec2(vn(q + vec2(e, 0)) - n, vn(q + vec2(0, e)) - n) / e; p = mat2(1.5, 1.1, -1.1, 1.5) * p; a *= 0.62; } return s; }
void main(){ vec3 way = vP - cameraPosition; float d = length(way); vec3 v = way / d;
  float gust = 0.45 + 0.75 * fbm(vP.xz * 0.0016 + uTime * 0.004); float near = 1.0 / (1.0 + d * 0.0035);
  vec2 s = slope(vP.xz * 0.42, uTime * 1.1) * 0.085 * near + slope(vP.xz * 0.052, uTime * 0.35) * 0.030 / (1.0 + d * 0.0006); s *= gust;
  vec3 n = normalize(vec3(-s.x, 1.0, -s.y)); float c = max(dot(-v, n), 0.02); float F = 0.02 + 0.98 * pow(1.0 - c, 5.0); F *= mix(1.0, 0.74, smoothstep(200.0, 4000.0, d));
  vec3 r = reflect(v, n); r.y = abs(r.y) + 0.01; r = normalize(r); vec2 uv = vR.xy / vR.w * 0.5 + 0.5; uv += vec2(s.x * 0.35, abs(s.y) * 0.5 + 0.012 * gust);
  vec4 m = texture2D(tRef, clamp(uv, 0.002, 0.998)); m += texture2D(tRef, clamp(uv + vec2(0.003, 0.012), 0.002, 0.998)); m += texture2D(tRef, clamp(uv + vec2(-0.003, 0.026), 0.002, 0.998)); m /= 3.0; vec3 ref = mix(clearSky(r), m.rgb, clamp(m.a, 0.0, 1.0));${L.rivers ? " ref *= mix(vec3(0.42, 0.50, 0.40), vec3(0.88, 0.94, 0.92), smoothstep(0.10, 0.55, r.y)); // trees and banks stand around a river" : ""}
  vec3 deep = ${L.rivers ? "mix(vec3(0.050, 0.075, 0.048), vec3(0.070, 0.098, 0.066), gust * 0.5)" : "mix(vec3(0.010, 0.060, 0.085), vec3(0.018, 0.105, 0.125), gust * 0.5)"} * (uSunHue * uPower * (0.12 + uSun.y * 0.55) + uAir * 0.55);
  vec3 k = mix(deep, ref, F);
  vec3 hv = normalize(uSun - v); float rough = 0.0035 + 0.012 * smoothstep(100.0, 6000.0, d) * gust; vec3 gn = normalize(vec3(-s.x * 1.3, 1.0, -s.y * 1.3)); float nh = max(dot(gn, hv), 0.0); float gl = exp((nh * nh - 1.0) / (rough * nh * nh)) / (rough * 12.0); k += uSunHue * uPower * gl * 0.05 * (0.1 + F) * mix(1.0, 0.5 + 1.2 * step(0.72, h21(floor(vP.xz * 1.5) + floor(uTime * 7.0))), near);
  gl_FragColor = vec4(throughAir(k, way), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` })); q.position.y = L.rivers ? 0 : LAKE; q.frustumCulled = false; q.renderOrder = 5; this.scene.add(q);
  }
  reflect(cam, every = 1) {
    if (this.turn = ((this.turn ?? -1) + 1) % every) return;
    if (cam.position.y < LAKE + 0.5 || !L.mirror(this.s ?? 0)) return; const m = this.mirror, r = this.r; m.projectionMatrix.copy(cam.projectionMatrix); m.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    _p.setFromMatrixPosition(cam.matrixWorld); _q.set(0, 0, -1).applyQuaternion(cam.quaternion).add(_p); _u.set(0, 1, 0).applyQuaternion(cam.quaternion); _p.y = 2 * LAKE - _p.y; _q.y = 2 * LAKE - _q.y; _u.y = -_u.y; _u.negate(); // looks up from under the water
    m.position.copy(_p); m.up.copy(_u); m.lookAt(_q); m.updateMatrixWorld(); m.matrixWorldInverse.copy(m.matrixWorld).invert(); this.lake.material.uniforms.uVP.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse);
    const env = this.scene.environment; this.mirrorScene.environment = env; this.mirrorLight ??= (() => { const l = new THREE.DirectionalLight(); this.mirrorScene.add(l, l.target); return l; })(); this.mirrorLight.color.copy(U.uSunHue.value); this.mirrorLight.intensity = S.uPower.value; this.mirrorLight.position.copy(U.uSun.value).multiplyScalar(100);
    this.scene.remove(this.far); this.mirrorScene.add(this.far); this.uMirror.value = 1; const seen = this.far.children.map((m) => m.visible); for (const m of this.far.children) m.visible = true; const tm = r.toneMapping, ac = r.getClearAlpha(); r.toneMapping = THREE.NoToneMapping; r.getClearColor(_k); r.setClearColor(0, 0); r.setRenderTarget(this.rt); r.clear(); r.render(this.mirrorScene, m); r.setRenderTarget(null); r.setClearColor(_k, ac); r.toneMapping = tm; this.far.children.forEach((m, i) => { m.visible = seen[i]; }); this.uMirror.value = 0; this.mirrorScene.remove(this.far); this.scene.add(this.far);
  }
  // ---- square kilometres
  grid(step) {
    if (this.grids[step]) return this.grids[step]; const m = KM / step, n = m + 1, P = new Float32Array((n * n + 4 * n) * 3); let i = 0; const put = (c, r, s) => { P[i++] = c * step - 500; P[i++] = s; P[i++] = r * step - 500; }; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) put(c, r, 0); for (let c = 0; c < n; c++) put(c, 0, 1); for (let c = 0; c < n; c++) put(c, m, 1); for (let r = 0; r < n; r++) put(0, r, 1); for (let r = 0; r < n; r++) put(m, r, 1);
    const at = (c, r) => r * n + c, index = (k) => { const I = []; for (let r = 0; r < m; r += k) for (let c = 0; c < m; c += k) { const a = at(c, r), b = at(Math.min(m, c + k), r), d = at(c, Math.min(m, r + k)), e = at(Math.min(m, c + k), Math.min(m, r + k)); I.push(a, d, b, b, d, e); } const s = n * n; for (let q = 0; q < m; q += k) { const w = Math.min(m, q + k); for (const [o, f] of [[0, (x) => at(x, 0)], [n, (x) => at(x, m)], [2 * n, (x) => at(0, x)], [3 * n, (x) => at(m, x)]]) I.push(f(q), f(w), s + o + q, f(w), s + o + w, s + o + q, f(q), s + o + q, f(w), f(w), s + o + q, s + o + w); } return new THREE.BufferAttribute(new Uint32Array(I), 1); };
    return this.grids[step] = { n, pos: new THREE.BufferAttribute(P, 3), lod: [index(1), index(2), index(5)] };
  }
  ground() {
    return this.groundMat ??= (() => { // one shader, many pictures
      const make = (map, hue, edge) => outdoors(new THREE.MeshLambertMaterial({ map }), (s) => {
        s.uniforms.tD = { value: this.detail }; if (hue) { s.uniforms.tHue = { value: hue }; s.uniforms.tE = { value: edge }; }
        s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aH; attribute vec2 aN; varying vec3 vP; varying vec3 vW;").replace("#include <beginnormal_vertex>", "vec3 objectNormal = normalize(vec3(aN.x, sqrt(max(0.05, 1.0 - dot(aN, aN))), aN.y));")
          .replace("#include <begin_vertex>", `vec3 transformed = vec3(position.x, aH - position.y * 45.0, position.z); vP = transformed; vW = (modelMatrix * vec4(transformed, 1.0)).xyz; if (vW.y < ${BED}.0) transformed.y -= distance(cameraPosition, vW) * 0.003;`).replace("#include <uv_vertex>", "#include <uv_vertex>\n vMapUv = position.xz / 1000.0 + 0.5;");
        s.fragmentShader = s.fragmentShader.replace("#include <clipping_planes_pars_fragment>", "#include <clipping_planes_pars_fragment>\nvarying vec3 vP; varying vec3 vW; uniform sampler2D tHue, tE;\n#define LAMPS\n" + (hue ? "#define CLEAN\n" : "") + GROUND).replace("#include <map_fragment>", `vec3 gc = texture2D(map, vMapUv).rgb; float gr = grassy(gc), pv = 1.0 - gr; gc = groundHue(gc);
          #ifdef CLEAN
          float fp = sqrt(length(dFdx(vP.xz)) * length(dFdy(vP.xz))), far = smoothstep(${this.low ? "0.8, 1.7" : "0.35, 0.85"}, fp); if (far < 1.0) { float pc; vec3 cc = cleanGround(vW.xz, texture2D(tHue, vMapUv).rgb, (texture2D(tE, vMapUv).r - 0.5) * 16.0, 0.0, pc); gc = mix(cc, gc, far); pv = mix(pc, pv, far); }
          #endif
          if (vW.y < ${BED}.0 + 0.5) gc = mix(vec3(0.16, 0.15, 0.12) * (0.5 + texture2D(tD, vP.xz * 0.31).g), gc, smoothstep(${BED}.15, ${BED}.5, vW.y)); diffuseColor.rgb = vW.y < ${BED}.5 ? gc : snowed(gc, vW.xz, pv); lamps = lampLight(vW, pv);`).replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += lamps * (diffuseColor.rgb + 0.02);");
      }, hue ? "ground" : "plain"); return { make }; })();
  }
  async open(q) {
    const t = q.t, fine = this.fine.has(t), [b, img, hue, edge] = await Promise.all([grab("t/" + t + ".bin"), picture("p/" + t + ".webp", this.low ? 768 : 2048), fine && picture("c/" + t + ".webp", this.low ? 256 : 2048), fine && picture("m/" + t + ".webp", this.low ? 512 : 2048)]); if (!this.tiles.has(t)) { for (const i of [img, hue, edge]) i?.close?.(); return; }
    const L = new DataView(b).getUint32(0, true), hd = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, L))), { n, pos } = this.grid(hd.step), D = new Int16Array(b, 4 + L, n * n), pad = (x) => (x + 3) & ~3; let off = 4 + L + pad(n * n * 2);
    const h = new Float32Array(n * n + 4 * n), N = new Int8Array(h.length * 2); let f = 0; for (let r = 0, i = 0; r < n; r++) { f += D[i]; let v = f; h[i++] = v / 20; for (let c = 1; c < n; c++) { v += D[i]; h[i++] = v / 20; } }
    for (let r = 0, i = 0; r < n; r++) for (let c = 0; c < n; c++, i++) { const a = c ? i - 1 : i, e = c < n - 1 ? i + 1 : i, u = r ? i - n : i, d = r < n - 1 ? i + n : i, x = (h[a] - h[e]) / ((e - a) * hd.step), z = (h[u] - h[d]) / ((d - u) / n * hd.step), l = 127 / Math.hypot(x, 1, z); N[i * 2] = x * l; N[i * 2 + 1] = z * l; }
    const cp = (o, g) => { for (let k = 0; k < n; k++) { const j = g(k); h[n * n + o * n + k] = h[j]; N[(n * n + o * n + k) * 2] = N[j * 2]; N[(n * n + o * n + k) * 2 + 1] = N[j * 2 + 1]; } }; cp(0, (k) => k); cp(1, (k) => n * (n - 1) + k); cp(2, (k) => k * n); cp(3, (k) => k * n + n - 1);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", pos); const low = h.slice(); this.strip.carve({ ...q, n, step: hd.step, h, low }); g.setAttribute("aH", new THREE.BufferAttribute(low, 1)); g.setAttribute("aN", new THREE.BufferAttribute(N, 2, true)); g.setIndex(this.grids[hd.step].lod[0]); let top = 0; for (const v of h) if (v > top) top = v; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, top / 2, 0), Math.hypot(720, top / 2 + 45));
    const map = tex(img), more = fine ? [tex(hue), tex(edge, false)] : []; const G = new THREE.Group(); G.position.set(q.x, hd.h0, q.z); const gm = new THREE.Mesh(g, this.ground().make(map, ...more)); gm.receiveShadow = true; G.add(gm); const o = { ...q, G, gm, h, n, step: hd.step, h0: hd.h0, map, more, lod: 0 };
    if (hd.b) {
      const v = new DataView(b, off), a = new Int16Array(hd.b * 8), src = new Int16Array(b, off, hd.b * 7), by = new Uint8Array(b, off, hd.b * 14); for (let i = 0, s = 0, d = 0; i < hd.b; i++, s += 7, d += 8) { a[d] = src[s]; a[d + 1] = src[s + 1]; a[d + 2] = src[s + 2]; a[d + 3] = by[s * 2 + 10] * 256 + by[s * 2 + 11] - 1024; a[d + 4] = src[s + 3]; a[d + 5] = src[s + 4]; a[d + 6] = by[s * 2 + 12]; }
      const top = o.top = new Float32Array(10000); // the highest roof in each 10 m square
      for (let i = 0; i < hd.b * 8; i += 24) { const c = (v) => Math.min(99, Math.max(0, Math.floor((v * 0.02 + 500) / 10))), y = Math.max(a[i + 1], a[i + 9], a[i + 17]) * 0.02 + hd.h0, c0 = c(Math.min(a[i], a[i + 8], a[i + 16])), c1 = c(Math.max(a[i], a[i + 8], a[i + 16])), r0 = c(Math.min(a[i + 2], a[i + 10], a[i + 18])), r1 = c(Math.max(a[i + 2], a[i + 10], a[i + 18])); for (let r = r0; r <= r1; r++) for (let q = c0; q <= c1; q++) if (top[r * 100 + q] < y) top[r * 100 + q] = y; }
      const ib = new THREE.InterleavedBuffer(a, 8), bg = new THREE.BufferGeometry(); bg.setAttribute("position", new THREE.InterleavedBufferAttribute(ib, 3, 0)); bg.setAttribute("aKind", new THREE.InterleavedBufferAttribute(ib, 1, 3)); bg.setAttribute("aWall", new THREE.InterleavedBufferAttribute(ib, 3, 4)); bg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3000, 0), 40000);
      const m = o.houses = new THREE.Mesh(bg, this.houseMat.make(map)); m.scale.setScalar(0.02); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = this.houseDepth ??= new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); G.add(m); off += pad(hd.b * 14);
    }
    if (hd.t) { o.trees = this.trees.tile(b, off, hd.t, hd.h0); G.add(o.trees); off += pad(hd.t * 12); }
    if (hd.v) { const s = new Int16Array(b, off, hd.v * 6), A = new Float32Array(hd.v * 3), B = new Float32Array(hd.v * 3); for (let i = 0; i < hd.v; i++) for (let k = 0; k < 3; k++) { A[i * 3 + k] = s[i * 6 + k] / 50; B[i * 3 + k] = s[i * 6 + 3 + k] / 50; } const vg = new THREE.InstancedBufferGeometry().copy(this.vineBox); vg.instanceCount = hd.v; vg.setAttribute("aA", new THREE.InstancedBufferAttribute(A, 3)); vg.setAttribute("aB", new THREE.InstancedBufferAttribute(B, 3)); vg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 40, 0), 760); const m = o.vines = new THREE.Mesh(vg, this.vineMat); m.receiveShadow = true; G.add(m); }
    G.traverse((m) => { m.updateMatrix(); m.matrixAutoUpdate = false; }); this.scene.add(G); this.tiles.set(t, o); this.cover(q, 255); this.trees.at.x = 1e9;
  }
  cover(q, v) {
    const d = this.mask.image.data; d[(q.e - L.farE) + (L.farN - 1 - q.n) * 132] = v; this.mask.needsUpdate = true;
    for (const m of this.far.children) { const [a, b, c, e] = m.userData.cells; let all = true; for (let r = c; r < e && all; r++) for (let k = a; k < b; k++) if (!d[r * 132 + k]) { all = false; break; } m.visible = !all; } // nothing to see under the near country
  }
  close(o) { this.scene.remove(o.G); this.cover(o, 0); o.gm.geometry.deleteAttribute("position"); o.gm.geometry.setIndex(null); o.gm.geometry.dispose(); for (const t of [o.map, ...o.more]) { t.image.close?.(); t.dispose(); } o.gm.material.dispose(); for (const m of [o.houses, o.vines]) m?.geometry.dispose(); o.houses?.material.dispose(); if (o.trees) { o.trees.geometry.dispose(); } }
  // Height of the ground or the water, or null where no tile is there yet.
  height(x, z) {
    const w = this.beside(x, z); if (w) return Math.max(BED, w);
    const o = this.tiles.get(`${Math.floor(x / KM) + L.e0}-${Math.floor(-z / KM) + L.n0}`); if (!o?.h) return null; const u = clamp((x - o.x + 500) / o.step, 0, o.n - 1.001), v = clamp((z - o.z + 500) / o.step, 0, o.n - 1.001), c = Math.floor(u), r = Math.floor(v), a = u - c, b = v - r, h = o.h, i = r * o.n + c;
    return Math.max(BED, o.h0 + (h[i] * (1 - a) + h[i + 1] * a) * (1 - b) + (h[i + o.n] * (1 - a) + h[i + o.n + 1] * a) * b);
  }
  roof(x, z) { const o = this.tiles.get(`${Math.floor(x / KM) + L.e0}-${Math.floor(-z / KM) + L.n0}`); return o?.top ? o.top[clamp(Math.floor((z - o.z + 500) / 10), 0, 99) * 100 + clamp(Math.floor((x - o.x + 500) / 10), 0, 99)] : 0; }
  // The same from the finer strip, for places near where we are.
  beside(x, z) { const { p, n, ds } = this.strip.line, i0 = Math.max(0, L.fwd(this.s ?? 0) / ds - 300 | 0), i1 = Math.min(n, i0 + 600); let b = 3600, k = -1; for (let i = i0; i < i1; i += 2) { const d = (p[i * 3] - x) ** 2 + (p[i * 3 + 2] - z) ** 2; if (d < b) { b = d; k = i; } } if (k < 0) return 0; const f = this.strip.frame(k * ds), dx = x - f[0], dz = z - f[2], o = dx * f[3] + dz * f[4], a = -dx * f[4] + dz * f[3]; return f[1] + this.strip.over(k * ds - dx * f[4] + dz * f[3], o); }
  // How much of the country round the eye is there, 0..1.
  ready(eye, r = 1500) { let a = 0, b = 0; for (const q of this.names) { if (Math.hypot(q.x - eye.x, q.z - eye.z) > r) continue; b++; if (this.tiles.get(q.t)?.G) a++; } return b ? a / b : 1; }
  nearTrees(d) { this.trees.near = d; this.trees.uNear.value = d; this.trees.at.x = 1e9; }
  // Next in line, without waiting for the next picture.
  pump() { while (this.busy < 6 && this.want.length) { const q = this.want.shift()[1]; if (this.tiles.has(q.t)) continue; this.busy++; this.tiles.set(q.t, {}); this.open(q).catch((e) => { console.warn(q.t, e); this.tiles.delete(q.t); }).finally(() => { this.busy--; this.pump(); }); } }
  update(eye, dir, s, gap = null) {
    this.trees.gap = gap;
    this.s = s; this.strip.update(s);
    const want = [], R = this.reach; for (const q of this.names) { const dx = q.x - eye.x, dz = q.z - eye.z, d = Math.hypot(dx, dz), o = this.tiles.get(q.t); if (o) { if (d > R + 1400 && o.G) { this.close(o); this.tiles.delete(q.t); } else if (o.G) { const l = d < 1500 ? 0 : d < 3200 ? 1 : 2; if (o.lod !== l) { o.lod = l; o.gm.geometry.setIndex(this.grids[o.step].lod[l]); } if (o.vines) o.vines.visible = d < 2300; if (o.houses) o.houses.castShadow = d < 900; } } else if (d < R) want.push([d - (dx * dir.x + dz * dir.z) * 0.45, q]); }
    want.sort((a, b) => a[0] - b[0]); this.want = want; this.pump(); const near = []; for (const o of this.tiles.values()) if (o.trees) near.push(o.trees); this.trees.update(eye, near); this.lake.material.uniforms.uShut.value = 1;
  }
}
const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _u = new THREE.Vector3(), _k = new THREE.Color();

function detail() { // seen from above, r: grass blades, g: grit and pebbles, b: tufts
  const n = 1024, d = new Uint8Array(n * n * 4), a = new Float32Array(n * n).fill(0.16), b = new Float32Array(n * n).fill(0.45), t0 = new Float32Array(n * n); let s = 9; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, M = n - 1;
  for (let i = 0; i < 2600; i++) { const x = R() * n, y = R() * n, r = 9 + R() * 26, v = R() * 1.6 - 0.8; for (let q = -r | 0; q <= r; q++) for (let p = -r | 0; p <= r; p++) { const e = 1 - (p * p + q * q) / (r * r); if (e > 0) { const k = ((y + q) & M) * n + ((x + p) & M); t0[k] += (v - t0[k]) * e * 0.7; } } }
  for (let i = 0; i < 74000; i++) { // the later, the higher in the sward and the lighter
    let x = R() * n, y = R() * n, an = R() * 6.283; const up = i / 74000, tu = t0[(y & M) * n + (x & M)], v = 0.10 + up * 0.52 + R() * 0.30 + tu * 0.16, l = 9 + R() * 17, bend = (R() - 0.5) * 0.09, w = R() < 0.5 ? 1 : 0;
    for (let k = 0; k < l; k++) { x += Math.cos(an); y += Math.sin(an); an += bend; const e = v * (0.62 + 0.5 * k / l), q = (y & M) * n; a[q + (x & M)] = e; if (w && k < l * 0.7) a[q + ((x + 1) & M)] = e * 0.86; } }
  for (let i = 0; i < 60000; i++) { const x = R() * n, y = R() * n, r = 0.8 + R() * R() * 4.2, v = 0.22 + R() * 0.62; for (let q = -r | 0; q <= r; q++) for (let p = -r | 0; p <= r; p++) if (p * p + q * q < r * r) b[((y + q) & M) * n + ((x + p) & M)] = v - (p + q) / r * 0.10; }
  for (let i = 0; i < n * n; i++) { d[i * 4] = clamp(a[i] * 255, 0, 255); d[i * 4 + 1] = clamp(b[i] * 255, 0, 255); d[i * 4 + 2] = clamp(128 + t0[i] * 110, 0, 255); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// Roofs keep the colour they have in the photograph; walls get windows, shutters and lights.
function houses() {
  const make = (map) => outdoors(new THREE.MeshStandardMaterial({ map, roughness: 0.85, flatShading: true, side: THREE.DoubleSide }), (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aKind; attribute vec3 aWall; varying vec3 vWall; varying float vType; flat varying float vHash; varying vec3 vP; flat varying vec3 vRoof;")
      .replace("#include <begin_vertex>", "vec3 transformed = position; float ak = aKind + 1024.0; vType = floor(ak / 256.0); vHash = (ak - vType * 256.0) / 255.0; vWall = vec3(aWall.xy / 200.0, aWall.z); vP = position * 0.02; { float rc = aWall.x < 0.0 ? aWall.x + 65536.0 : aWall.x; vRoof = pow(vec3(floor(rc / 2048.0) / 31.0, floor(mod(rc, 2048.0) / 32.0) / 63.0, mod(rc, 32.0) / 31.0), vec3(2.2)); }").replace("#include <uv_vertex>", "#include <uv_vertex>\n vMapUv = position.xz * 0.00002 + 0.5;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vWall; varying float vType; flat varying float vHash; varying vec3 vP; flat varying vec3 vRoof; float gGlass, gLit;
float hh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float box(vec2 p, vec2 a, vec2 b, vec2 w) { vec2 l = smoothstep(a - w, a + w, p), r = smoothstep(b + w, b - w, p); return l.x * l.y * r.x * r.y; }`)
      .replace("#include <map_fragment>", `gGlass = 0.0; gLit = 0.0; vec3 c; float dist = length(vWay);
  if (vType < 0.5) { // tiles in rows down the slope, or gravel where it is flat
    c = vRoof; float l = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(vec3(l), c, 1.2) / (1.0 + l * 0.6); vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); float up = abs(n.y);
    if (up < 0.985) { float sl = sqrt(1.0 - up * up); vec2 h = n.xz / sl; vec2 q = vec2(dot(vP.xz, vec2(-h.y, h.x)) / 0.30, vP.y / sl / 0.36), w = fwidth(q); float row = fract(q.y), col = fract(q.x + 0.5 * mod(floor(q.y), 2.0)); float k = smoothstep(0.55, 0.18, max(w.x, w.y));
      float t = (0.80 + 0.30 * row) * (1.0 - 0.45 * smoothstep(0.14 + w.y, 0.0, row)) * (1.0 - 0.22 * smoothstep(0.10 + w.x, 0.0, min(col, 1.0 - col))) * (0.90 + 0.2 * hh(floor(vec2(q.x + 0.5 * mod(floor(q.y), 2.0), q.y)))); c *= mix(0.93, t, k); }
    else { vec2 q = vP.xz / 1.2, w = fwidth(q), f = abs(fract(q) - 0.5); float k = smoothstep(0.5, 0.15, max(w.x, w.y)); c *= mix(1.0, (0.93 + 0.12 * hh(floor(q))) * (1.0 - 0.18 * smoothstep(0.48 - w.x, 0.5, max(f.x, f.y))), k); }
    c = mix(c, vec3(0.80, 0.83, 0.90), smoothstep(0.30, 0.62, up) * smoothstep(0.16, 0.42, hh(floor(vP.xz * 0.9)) * 0.10 + 0.30 + 0.25 * sin(vP.x * 0.21 + vHash * 40.0) * sin(vP.z * 0.17)) * 0.93);
  }
  else {
    float h1 = vHash, h2 = fract(vHash * 37.7), h3 = fract(vHash * 91.3), h4 = fract(vHash * 13.9);
    vec3 cream = mix(vec3(0.76, 0.70, 0.58), vec3(0.83, 0.81, 0.76), h2), warm = mix(vec3(0.80, 0.69, 0.52), vec3(0.76, 0.63, 0.55), h3), grey = mix(vec3(0.60, 0.59, 0.56), vec3(0.78, 0.78, 0.77), h2);
    c = h1 < 0.55 ? cream : h1 < 0.78 ? warm : grey;${L.brick ? `
    // the pink city: what the land register calls brick is brick, the rest is plaster in rose and sand, or concrete
    float brick = step(h1, 0.4314); { vec3 b = mix(vec3(0.72, 0.46, 0.36), vec3(0.79, 0.57, 0.46), h2) * (0.94 + 0.10 * h3); c = h1 < 0.4314 ? b : h1 < 0.7451 ? (h3 < 0.45 ? mix(vec3(0.85, 0.74, 0.62), vec3(0.83, 0.68, 0.58), h2) : mix(vec3(0.86, 0.80, 0.70), vec3(0.88, 0.85, 0.79), h2)) : grey; }` : ""} if (vType > 2.5) c = h1 < 0.6 ? grey : mix(vec3(0.42, 0.46, 0.50), vec3(0.76, 0.76, 0.74), h3);
    c = c * c * 0.92;${L.brick ? `
    if (brick > 0.5 && vType < 2.5) { vec3 bn = normalize(cross(dFdx(vP), dFdy(vP))); vec2 bq = vec2(dot(vP.xz, vec2(-bn.z, bn.x)) / 0.40, vP.y / 0.095), bw = fwidth(bq); bq.x += 0.5 * mod(floor(bq.y), 2.0); float bk = smoothstep(0.6, 0.25, max(bw.x, bw.y)); vec2 bf = fract(bq); float joint = max(smoothstep(0.80 - bw.y, 0.84 + bw.y, bf.y), smoothstep(0.95 - bw.x, 0.97 + bw.x, bf.x)); c *= mix(1.0, 0.86 + 0.28 * hh(floor(bq)), bk); c = mix(c, vec3(0.55, 0.49, 0.42), joint * bk * 0.75); }` : ""}
    vec2 p = vWall.xy, w = clamp(fwidth(p), 0.001, 0.6); float n = hh(floor(vP.xz * 0.4) + floor(vP.y)); c *= 0.94 + 0.09 * n; c *= mix(0.72, 1.0, smoothstep(-0.05, 0.35, p.y));
    if (vWall.x > -0.5 && p.y > 0.02) {
      vec2 id = floor(p), f = p - id; float top = step(id.y, vWall.z - 0.5), r = hh(id + vHash * 91.0), fade = smoothstep(0.55, 0.2, max(w.x, w.y)); float win = 0.0, frame = 0.0, shut = 0.0; vec2 a, b;
      if (vType < 1.5) { a = vec2(0.32, 0.34); b = vec2(0.68, 0.80); } else if (vType < 2.5) { a = h3 < 0.5 ? vec2(0.22, 0.30) : vec2(0.10, 0.36); b = h3 < 0.5 ? vec2(0.78, 0.82) : vec2(0.90, 0.84); } else { a = vec2(0.04, 0.58); b = vec2(0.96, 0.80); }
      if (id.y < 0.5 && vType < 2.5 && r > 0.72) a.y = 0.03;
      win = box(f, a, b, w * 0.6) * top; frame = box(f, a - vec2(0.03, 0.025), b + vec2(0.03, 0.025), w * 0.6) * top; float bar = 1.0 - smoothstep(0.012, 0.012 + w.x, abs(f.x - 0.5)); if (vType < 2.5) win *= 1.0 - bar * fade;
      float has = vType < 1.5 ? step(0.32, h4) : vType < 2.5 ? step(0.72, h4) : 0.0; float sw = (b.x - a.x) * 0.52; if (has > 0.5) { shut = (box(f, vec2(a.x - sw, a.y - 0.01), vec2(a.x - 0.012, b.y + 0.01), w * 0.6) + box(f, vec2(b.x + 0.012, a.y - 0.01), vec2(b.x + sw, b.y + 0.01), w * 0.6)) * top; }
      float mean = vType < 2.5 ? (b.x - a.x) * (b.y - a.y) : 0.2; win = mix(mean, win, fade) * mix(top, 1.0, fade); frame = mix(mean * 1.2, frame, fade);
      vec3 sc = h2 < 0.35 ? vec3(0.06, 0.16, 0.10) : h2 < 0.55 ? vec3(0.28, 0.055, 0.045) : h2 < 0.75 ? vec3(0.16, 0.20, 0.24) : vec3(0.21, 0.12, 0.065);
      c = mix(c, sc * (0.8 + 0.4 * smoothstep(0.0, 1.0, fract(f.y * 16.0)) * fade), shut * 0.95); c = mix(c, vec3(0.72, 0.71, 0.68), clamp(frame - win, 0.0, 1.0)); vec3 room = mix(vec3(0.015, 0.02, 0.026), vec3(0.16, 0.15, 0.13), step(0.6, r) * smoothstep(0.5, 0.2, abs(f.x - 0.5)) * 0.6); c = mix(c, room, win); gGlass = win;
      gLit = win * step(vType > 2.5 ? 0.8 : 0.52, fract(r * 7.7)) * (0.35 + 0.65 * r);
    }
  }
  diffuseColor.rgb = c;`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(roughness, 0.06, gGlass);")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += gLit * uNight * mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.82, 0.58), fract(vHash * 5.0)) * 0.85;");
  }, "house"); return { make };
}
function vineLeaf() { const c = document.createElement("canvas"); c.width = 512; c.height = 128; const g = c.getContext("2d"); let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; g.clearRect(0, 0, 512, 128);
  for (let i = 0; i < 900; i++) { const x = R() * 512, y = 14 + R() * 78 + (R() < 0.12 ? -10 : 0), r = 4 + R() * 7, v = 90 + R() * 110; g.fillStyle = `rgb(${v * 0.78 | 0},${v | 0},${v * 0.32 | 0})`; for (const o of [-512, 0, 512]) { g.beginPath(); g.ellipse(x + o, y, r, r * (0.55 + R() * 0.4), R() * 6, 0, 6.3); g.fill(); } } g.fillStyle = "rgb(82,66,48)"; for (let x = 20; x < 512; x += 85) { g.fillRect(x, 84, 5, 44); } g.fillStyle = "rgb(120,112,100)"; g.fillRect(250, 4, 5, 124);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function vineBox() { // two leafy sides, a top; x: along, y: up, z: across
  const P = [], T = [], N = [], q = (v, t, n) => { for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...v[i]); T.push(...t[i]); N.push(...n); } }, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; for (const z of [-0.2, 0.2]) q([[0, 0, z], [1, 0, z], [1, 1, z * 0.7], [0, 1, z * 0.7]], uv, [0, 0.45, Math.sign(z)]); q([[0, 0.86, -0.32], [1, 0.86, -0.32], [1, 0.9, 0.32], [0, 0.9, 0.32]], [[0, 0.45], [1, 0.45], [1, 0.85], [0, 0.85]], [0, 1, 0]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(T, 2)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); return g; }
function vines(map) { return outdoors(new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true }), (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 aA, aB; varying float vUp;").replace("#include <beginnormal_vertex>", "vec3 vd = aB - aA; float vl = length(vd.xz); vec3 vx = vec3(vd.x, 0.0, vd.z) / vl, vz = vec3(-vx.z, 0.0, vx.x); vec3 objectNormal = vz * normal.z + vec3(0.0, normal.y, 0.0);")
  .replace("#include <begin_vertex>", "vUp = position.y; vec3 transformed = mix(aA, aB, position.x) + vec3(0.0, position.y * 1.45, 0.0) + vz * position.z;").replace("#include <uv_vertex>", "vMapUv = vec2(uv.x * length((aB - aA).xz) / 5.6 + aA.x, uv.y);");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vUp;").replace("#include <map_fragment>", "vec4 vt = texture2D(map, vMapUv); vt.a *= 1.0 + length(vWay) * 0.012; diffuseColor = vec4(mix(vec3(0.34, 0.23, 0.15) * (0.35 + 1.3 * vt.g) * mix(0.45, 1.0, vUp), vec3(0.80, 0.83, 0.90), smoothstep(0.72, 0.95, vUp) * 0.8), vt.a);").replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;"); }, "vine"); }
