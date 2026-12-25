// Half a million real trees: cards turned to the eye far away, leaves and branches close by.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { outdoors, U, rnd } from "./core.js";

const KINDS = 5; // 0..2 broad crowns, 3 fir, 4 slim poplar or bush
function leaves() {
  const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.scale(2, 2); let k = 0; const R = () => rnd(k++, 77);
  g.fillStyle = "rgba(150,165,110,0.004)"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 520; i++) {
    const a = R() * 6.283, d = Math.sqrt(R()) * 104, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = 6 + R() * 7, v = 120 + i * 0.14 + R() * 50; g.save(); g.translate(x, y); g.rotate(R() * 6.283); g.fillStyle = `rgb(${v * 0.92 | 0},${v | 0},${v * 0.62 | 0})`;
    g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.62, l, 0); g.quadraticCurveTo(0, l * 0.62, -l, 0); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// One tree: 1 high, crown 1 in radius; the size comes from the real tree.
function model(kind) {
  const P = [], N = [], T = [], L = []; let k = kind * 1000; const R = () => rnd(k++, 5);
  const quad = (c, u, v, n, leaf) => { const q = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; for (const [a, b] of q) { P.push(c.x + u.x * a + v.x * b, c.y + u.y * a + v.y * b, c.z + u.z * a + v.z * b); N.push(n.x, n.y, n.z); T.push(a * 0.5 + 0.5, b * 0.5 + 0.5); L.push(leaf); } };
  const fir = kind === 3, slim = kind === 4, lo = fir ? 0.1 : slim ? 0.08 : 0.2 + kind * 0.04, count = fir ? 210 : slim ? 170 : 360;
  for (let i = 0; i < count; i++) {
    let y, r, a = R() * 6.283, n, size;
    if (fir) { const t = i / count; y = 0.09 + t * 0.89; r = (1 - t) * (0.75 + 0.35 * R()) * (0.55 + 0.45 * Math.abs(Math.sin(t * 34))); a = i * 2.399; size = 0.3 * (1.15 - t); n = new THREE.Vector3(Math.cos(a), 0.55, Math.sin(a)); }
    else { // clumps, so the crown has lumps and gaps
      const j = Math.floor(R() * 14), ca = rnd(j, kind * 9 + 1) * 6.283, cy = rnd(j, kind * 9 + 2) * 1.5 - 0.62, cr = Math.sqrt(Math.max(0, 1 - cy * cy)) * 0.62, q = new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(0.5 * Math.cbrt(R() * 0.75 + 0.25));
      const c = new THREE.Vector3(Math.cos(ca) * cr + q.x, cy * 0.66 + q.y, Math.sin(ca) * cr + q.z); r = Math.hypot(c.x, c.z); a = Math.atan2(c.z, c.x); y = lo + (1 - lo) * (0.5 + 0.47 * THREE.MathUtils.clamp(c.y, -1, 1)); size = 0.19 + R() * 0.12; n = c.clone(); n.y = n.y * 0.9 + 0.32;
    }
    n.normalize(); const c = new THREE.Vector3(Math.cos(a) * r * 0.86, y, Math.sin(a) * r * 0.86), f = new THREE.Vector3(R() - 0.5, R() * 0.7 - 0.2, R() - 0.5).addScaledVector(n, 0.6).normalize(), u = new THREE.Vector3().crossVectors(f, new THREE.Vector3(R() - 0.5, 1, R() - 0.5)).normalize(), v = new THREE.Vector3().crossVectors(u, f);
    const sy = fir ? 0.22 : slim ? 0.21 : 0.42; u.multiplyScalar(size); v.multiplyScalar(size); u.y *= sy; v.y *= sy; const deep = THREE.MathUtils.clamp(0.22 + r * 0.42 + (y - lo) * 0.52, 0.22, 1); quad(c, u, v, n, deep);
  }
  const wood = (a, b, r0, r1) => { const d = b.clone().sub(a).normalize(), x = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), z = new THREE.Vector3().crossVectors(d, x); for (let i = 0; i < 5; i++) { const p = [i, i + 1].map((j) => { const t = j / 5 * 6.283; return x.clone().multiplyScalar(Math.cos(t)).addScaledVector(z, Math.sin(t)); }), at = (q, c, r) => new THREE.Vector3(c.x + q.x * r, c.y + q.y * r * 0.25, c.z + q.z * r), v = [at(p[0], a, r0), at(p[1], a, r0), at(p[1], b, r1), at(p[0], b, r1)]; for (const j of [0, 1, 2, 0, 2, 3]) { P.push(v[j].x, v[j].y, v[j].z); const n = j === 0 || j === 3 ? p[0] : p[1]; N.push(n.x, n.y, n.z); T.push(0.5, 0.5); L.push(-1); } } };
  wood(new THREE.Vector3(0, -0.04, 0), new THREE.Vector3(0.02, fir ? 0.9 : 0.55, 0), 0.075, fir ? 0.01 : 0.04);
  if (!fir) for (let i = 0; i < 6; i++) { const a = i * 1.05 + kind, h = lo + 0.05 + i * 0.05; wood(new THREE.Vector3(0.01, h, 0), new THREE.Vector3(Math.cos(a) * 0.6, h + 0.24, Math.sin(a) * 0.6), 0.035, 0.012); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(T, 2)); g.setAttribute("aLeaf", new THREE.Float32BufferAttribute(L, 1)); return g;
}
const TINT = /* glsl */`
vec3 leafHue(vec3 c, float h) { // the photograph's colour, but in good light
  c = pow(c, vec3(2.2)); float l = max(dot(c, vec3(0.3, 0.6, 0.1)), 0.012); vec3 q = clamp(c / l, 0.45, 1.7); q.b = min(q.b, 0.62);
  vec3 g = mix(vec3(0.052, 0.088, 0.020), vec3(0.098, 0.128, 0.034), h); return mix(g, q * dot(g, vec3(0.3, 0.6, 0.1)), 0.42) * mix(0.75, 1.25, clamp(l * 9.0, 0.0, 1.0)) * 2.9; }`;

export class Trees {
  constructor(renderer, scene, low) {
    this.low = low; this.near = low ? 70 : 130; this.leaf = leaves(); this.models = [...Array(KINDS)].map((_, i) => model(i)); this.at = new THREE.Vector3(1e9, 0, 0);
    this.uNear = { value: this.near }; this.gap = null; this.atlas(renderer);
    // Close by.
    this.max = low ? 200 : 700; this.sets = this.models.map((m) => {
      const g = m.clone(); g.setAttribute("aHue", new THREE.InstancedBufferAttribute(new Float32Array(this.max * 4), 4)); const mat = this.closeMat ??= this.makeClose();
      const q = new THREE.InstancedMesh(g, mat, this.max); q.count = 0; q.frustumCulled = false; q.castShadow = true; q.receiveShadow = true; q.customDepthMaterial = this.closeDepth ??= this.makeDepth(); scene.add(q); return q;
    });
    this.card = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0); this.farMat = this.makeFar();
  }
  sway(s) { s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aLeaf; attribute vec4 aHue; varying float vLeaf; varying vec4 vHue;" + (s.vertexShader.includes("uniform float uTime") ? "" : "uniform float uTime;"))
    .replace("#include <begin_vertex>", "vec3 transformed = position; vLeaf = aLeaf; vHue = aHue; { float w = max(position.y - 0.15, 0.0); vec3 o = instanceMatrix[3].xyz; transformed.xz += vec2(sin(uTime * 1.3 + o.x + position.y * 3.0), cos(uTime * 1.1 + o.z + position.x * 4.0)) * w * 0.022; }"); }
  makeClose() {
    const m = new THREE.MeshStandardMaterial({ map: this.leaf, roughness: 0.82, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true });
    return outdoors(m, (s) => { this.sway(s); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vLeaf; varying vec4 vHue;" + TINT)
      .replace("#include <map_fragment>", `if (vLeaf < 0.0) diffuseColor = vec4(0.105, 0.082, 0.06, 1.0); else { vec4 t = texture2D(map, vMapUv); vec3 fn = normalize(cross(dFdx(vWay), dFdy(vWay))); float flat_ = abs(dot(fn, normalize(vWay))); diffuseColor = vec4(mix(t.rgb * leafHue(vHue.rgb, vHue.a) * vLeaf * vec3(0.74, 0.56, 0.62), vec3(0.80, 0.83, 0.90) * mix(0.75, 1.0, vLeaf), 0.12 + 0.66 * smoothstep(0.35, 0.85, abs(fn.y))), t.a * 1.25 * smoothstep(0.10, 0.36, flat_)); }`)
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; float faceDirection = 1.0;")
      .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n if (vLeaf > 0.0) { reflectedLight.directDiffuse += uSunHue * 0.35 * uPowerT * pow(max(dot(normalize(vWay), uSun), 0.0), 3.0) * diffuseColor.rgb; }")
      .replace("varying float vLeaf;", "varying float vLeaf; const float uPowerT = 1.2;"); }, "tree");
  }
  makeDepth() { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.leaf, alphaTest: 0.4, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { this.sway(s); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vLeaf;").replace("#include <map_fragment>", "diffuseColor.a = vLeaf < 0.0 ? 1.0 : texture2D(map, vMapUv).a * 1.25;"); }; return m; }
  // Pictures of the models, taken once.
  atlas(r) {
    const w = 256, h = 512, o = { samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }, make = () => new THREE.WebGLRenderTarget(w * KINDS, h, o); this.tCol = make(); this.tNor = make();
    const cam = new THREE.OrthographicCamera(-1, 1, 1, 0, -3, 3), sc = new THREE.Scene(), mat = (n) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: this.leaf } }, vertexShader: "attribute float aLeaf; varying float l; varying vec2 u; varying vec3 n; void main(){ l = aLeaf; u = uv; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position * vec3(0.94, 0.98, 0.94), 1.0); }",
      fragmentShader: `uniform sampler2D map; varying float l; varying vec2 u; varying vec3 n; void main(){ vec4 t = l < 0.0 ? vec4(0.10, 0.075, 0.09, 1.0) : texture2D(map, u) * vec4(vec3(l), 1.25); if (t.a < 0.42) discard; gl_FragColor = ${n ? "vec4(normalize(n) * 0.5 + 0.5, 1.0)" : "vec4(sqrt(t.rgb), 1.0)"}; }` });
    const a = mat(0), b = mat(1), old = r.getRenderTarget(), cc = new THREE.Color(); r.getClearColor(cc); const ca = r.getClearAlpha(), ac = r.autoClear; r.autoClear = false;
    for (const [t, m, k] of [[this.tCol, a, 0x6f7a55], [this.tNor, b, 0x80c080]]) { r.setRenderTarget(t); r.setClearColor(k, 0); t.scissorTest = false; t.viewport.set(0, 0, w * KINDS, h); r.clear(); this.models.forEach((g, i) => { const q = new THREE.Mesh(g, m); sc.clear(); sc.add(q); t.viewport.set(i * w, 0, w, h); t.scissor.set(i * w, 0, w, h); t.scissorTest = true; r.setRenderTarget(t); r.render(sc, cam); }); t.scissorTest = false; t.viewport.set(0, 0, w * KINDS, h); }
    r.setRenderTarget(old); r.setClearColor(cc, ca); r.autoClear = ac;
  }
  makeFar() {
    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaToCoverage: true });
    return outdoors(m, (s) => {
      s.uniforms.tCol = { value: this.tCol.texture }; s.uniforms.tNor = { value: this.tNor.texture }; s.uniforms.uNear = this.uNear;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aAt; attribute vec4 aHue; attribute vec2 aSize; uniform float uNear; varying vec2 vU; varying vec4 vHue; varying vec3 vSide; varying vec3 vBack; varying vec3 vRise;")
        .replace("#include <begin_vertex>", `vec3 o = (modelMatrix * vec4(aAt.xyz, 1.0)).xyz, eye = inverse(viewMatrix)[3].xyz, to = eye - o; float d = length(to); vec3 f = normalize(vec3(to.x, 0.0, to.z) + 1e-5), sd = vec3(f.z, 0.0, -f.x); float tilt = clamp(to.y / max(d, 1.0), 0.0, 0.95) * 0.8;
          float kind = floor(aSize.y), flip = fract(aSize.y) > 0.25 ? 1.0 : -1.0; vU = vec2((clamp(uv.x, 0.02, 0.98) + kind) / ${KINDS}.0, uv.y); vHue = aHue; vec3 up = normalize(vec3(0.0, 1.0, 0.0) * (1.0 - tilt) - f * tilt);
          vSide = sd * flip; vBack = f; vRise = up; vec3 transformed = aAt.xyz + sd * position.x * flip * aSize.x + up * position.y * mix(aAt.w, min(aAt.w, aSize.x * 2.0), tilt) + vec3(0.0, tilt * aAt.w * 0.5, 0.0); if (d < uNear) transformed = vec3(0.0, -1e5, 0.0);`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tCol, tNor; varying vec2 vU; varying vec4 vHue; varying vec3 vSide; varying vec3 vBack; varying vec3 vRise;" + TINT)
        .replace("#include <map_fragment>", "vec4 t = texture2D(tCol, vU); float cv = smoothstep(0.34, 0.34 + max(fwidth(t.a), 0.02), t.a); if (cv <= 0.0) discard; t.rgb /= t.a; diffuseColor = vec4(t.rgb * t.rgb * leafHue(vHue.rgb, vHue.a), cv); { vec4 sq = texture2D(tNor, vU); float su = sq.y / max(sq.a, 0.05) * 2.0 - 1.0; diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.74, 0.56, 0.62), vec3(0.80, 0.83, 0.90), 0.16 + 0.66 * smoothstep(0.05, 0.75, su)); }")
        .replace("#include <normal_fragment_begin>", "vec4 tq = texture2D(tNor, vU); vec3 tn = tq.xyz / max(tq.a, 0.05) * 2.0 - 1.0; vec3 normal = normalize(mat3(viewMatrix) * (vSide * tn.x + vec3(0, 1, 0) * tn.y + vBack * abs(tn.z))); vec3 nonPerturbedNormal = normal;");
    }, "far");
  }
  // One tile's trees. b: 12 bytes each, see tools/tiles.py.
  tile(buf, off, n, h0) {
    const v = new DataView(buf, off), at = new Float32Array(n * 4), hue = new Uint8Array(n * 4), size = new Float32Array(n * 2);
    for (let i = 0, q = 0; i < n; i++, q += 12) {
      const h = v.getUint8(q + 6) / 5, r = v.getUint8(q + 7) / 12, k = rnd(i, n); at[i * 4] = v.getUint16(q, true) / 65 - 500; at[i * 4 + 1] = v.getInt16(q + 4, true) / 50; at[i * 4 + 2] = v.getUint16(q + 2, true) / 65 - 500; at[i * 4 + 3] = h;
      hue[i * 4] = v.getUint8(q + 8); hue[i * 4 + 1] = v.getUint8(q + 9); hue[i * 4 + 2] = v.getUint8(q + 10); hue[i * 4 + 3] = k * 255; const kind = v.getUint8(q + 11) ? 3 : r < h * 0.23 ? 4 : Math.floor(k * 2.999); size[i * 2] = r * 1.06; size[i * 2 + 1] = kind + (k * 7 % 1 > 0.5 ? 0.5 : 0);
    }
    const g = new THREE.InstancedBufferGeometry(); g.index = this.card.index; g.attributes.position = this.card.attributes.position; g.attributes.uv = this.card.attributes.uv; g.attributes.normal = this.card.attributes.normal; g.instanceCount = n;
    g.setAttribute("aAt", new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute("aHue", new THREE.InstancedBufferAttribute(hue, 4, true)); g.setAttribute("aSize", new THREE.InstancedBufferAttribute(size, 2)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 100, 0), 800);
    const m = new THREE.Mesh(g, this.farMat); m.userData = { at, hue, size, n }; return m;
  }
  update(eye, meshes, force) {
    if (!force && this.at.distanceTo(eye) < 12) return; this.at.copy(eye); const g = this.gap, c = new Int32Array(KINDS), R = this.near + 14, m = _m; 
    for (const q of meshes) {
      const p = q.parent.position, { at, hue, size, n } = q.userData; if (Math.abs(p.x - eye.x) > 500 + R || Math.abs(p.z - eye.z) > 500 + R) continue; const ex = eye.x - p.x, ey = eye.y - p.y - q.position.y, ez = eye.z - p.z;
      for (let i = 0; i < n; i++) { const x = at[i * 4] - ex, z = at[i * 4 + 2] - ez; if (x * x + z * z > R * R) continue; if (g && between(at[i * 4] + p.x, at[i * 4 + 2] + p.z, size[i * 2], g)) continue; const y = at[i * 4 + 1] - ey; if (x * x + y * y + z * z > R * R) continue;
        const k = Math.floor(size[i * 2 + 1]), s = this.sets[k], j = c[k]; if (j >= this.max) continue; c[k]++; const a = hue[i * 4 + 3] / 255 * 40, ca = Math.cos(a) * size[i * 2], sa = Math.sin(a) * size[i * 2]; m.set(ca, 0, sa, at[i * 4] + p.x, 0, at[i * 4 + 3], 0, at[i * 4 + 1] + p.y + q.position.y, -sa, 0, ca, at[i * 4 + 2] + p.z, 0, 0, 0, 1); s.setMatrixAt(j, m); s.geometry.attributes.aHue.setXYZW(j, hue[i * 4] / 255, hue[i * 4 + 1] / 255, hue[i * 4 + 2] / 255, hue[i * 4 + 3] / 255); }
    }
    this.sets.forEach((s, i) => { s.count = c[i]; s.instanceMatrix.needsUpdate = true; s.geometry.attributes.aHue.needsUpdate = true; });
  }
}
const _m = new THREE.Matrix4();
function between(x, z, r, { a, b }) { const dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < r + 3 + 9 * (1 - t); }
