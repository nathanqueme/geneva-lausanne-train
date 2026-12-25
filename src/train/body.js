// The outside of the train: bodies, noses, bogies, doors, glass and signs. All in the frame of a car: +z ahead, +x left, y above the rail.
import * as THREE from "three";
import { outdoors, clamp, mix, rnd } from "../core.js";
import { L as WHERE } from "../lines.js";
import { Kit, place, box, rod, soft, limb, roundRect, plate, canvas, picture } from "./paint.js";

export const PITCH = 25, HALF = 12.2, BOGIE = 8.6, DOOR = 5.9, FLOOR = WHERE.train.deck > 1 ? 2.5 : 1.1, SALOON = 7.8, NOSE = 11.2;
// Two kinds of train: the double-deck one, and a lower one with a single deck, in the red and gold of Occitanie.
const LOW = WHERE.train.deck < 2, T = WHERE.train;
export const PAINT = { white: 0xe9ebec, red: LOW ? 0xb8141f : 0xbf0f1b, gold: 0xf2b41c, dark: 0x33383e, roof: 0xa3a9ae, well: 0x595f65, seal: 0x0b0c0e };
const DW = 0.66, BO = 1.78, TOP = LOW ? 3.90 : 4.62, DY = TOP - 4.62;
// Half of the cross-section, from the skirt to the middle of the roof; the second one is the low part of the roof with the equipment.
const SIDE = LOW ? [[1.345, .30], [1.38, .40], [1.40, .54], [1.40, .98], [1.40, 2.60], [1.40, 2.9], [1.396, 3.0], [1.36, 3.15], [1.31, 3.30], [1.23, 3.45], [1.10, 3.60], [.92, 3.73], [.68, 3.83], [.36, 3.885], [0, TOP]] : [[1.345, .30], [1.38, .40], [1.40, .54], [1.40, .98], [1.40, 2.60], [1.40, 3.0], [1.396, 3.10], [1.32, 4.06], [1.295, 4.18], [1.235, 4.30], [1.13, 4.41], [.97, 4.50], [.75, 4.565], [.4, 4.608], [0, TOP]];
const WELL = SIDE.map((p, i) => i < 8 ? p : [[1.305, 4.13], [1.27, 4.155], [1.22, 4.13], [1.20, 3.80], [.75, 3.79], [.4, 3.79], [0, 3.79]][i - 8]);
export const xAt = (y, P = SIDE) => { for (let i = 1; i < P.length; i++) if (y <= P[i][1]) return mix(P[i - 1][0], P[i][0], (y - P[i - 1][1]) / (P[i][1] - P[i - 1][1])); return 0; };
const TILT = Math.atan2(1.396 - 1.32, 0.96);

// Puts a flat drawing (u to the right of someone outside, v = height, w outwards) on the side `sg` (+1 left, -1 right).
function onSide(g, sg, z = 0) {
  const P = g.attributes.position, N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) {
    const u = P.getX(i), y = P.getY(i), w = P.getZ(i), a = y > 3.05 ? TILT : 0, nu = N.getX(i), ny = N.getY(i), nw = N.getZ(i);
    P.setXYZ(i, sg * (xAt(y) + w), y, z - sg * u); N.setXYZ(i, sg * (nw * Math.cos(a) - ny * Math.sin(a)), ny * Math.cos(a) + nw * Math.sin(a), -sg * nu);
  }
  return g;
}
const sheet = (x0, y0, x1, y1, r, w = 0.006) => { const g = new THREE.ShapeGeometry(roundRect(x0, y0, x1, y1, r), 6); g.translate(0, 0, w); return g; };

// Skin of the body between two places, following a section.
function skin(kit, P, za, zb, colour, skip, squeeze = [1, 1]) {
  const n = P.length - 1, S = P.slice(1).map((q, i) => { const dx = q[0] - P[i][0], dy = q[1] - P[i][1], l = Math.hypot(dx, dy); return [dy / l, -dx / l]; });
  const nor = (i, k) => { const a = S[clamp(i - 1, 0, n - 1)], b = S[clamp(i, 0, n - 1)], me = S[k]; if (a[0] * b[0] + a[1] * b[1] < 0.8) return me; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); return i === n ? [0, 1] : [x / l, y / l]; };
  for (let k = 0; k < n; k++) {
    if (skip?.(k)) continue;
    const c = colour(k), A = P[k], B = P[k + 1], na = nor(k, k), nb = nor(k + 1, k);
    for (const sg of [1, -1]) {
      const g = new THREE.BufferGeometry(), q = (p, z, s) => [sg * p[0] * s, p[1] - (1 - s) * 0.8 * (p[1] > 3 ? 1 : 0), z];
      g.setAttribute("position", new THREE.Float32BufferAttribute([...q(A, za, squeeze[0]), ...q(B, za, squeeze[0]), ...q(B, zb, squeeze[1]), ...q(A, zb, squeeze[1])], 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute([sg * na[0], na[1], 0, sg * nb[0], nb[1], 0, sg * nb[0], nb[1], 0, sg * na[0], na[1], 0], 3));
      g.setIndex(sg > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]); kit.add(g, c);
    }
  }
}
// A wall across the car at z between two sections, or closing one of them.
function step(kit, z, dir, o) { for (let i = 7; i < SIDE.length - 1; i++) for (const sg of [1, -1]) { const a = [sg * SIDE[i][0], SIDE[i][1], z], b = [sg * SIDE[i + 1][0], SIDE[i + 1][1], z], c = [sg * WELL[i + 1][0], WELL[i + 1][1], z], d = [sg * WELL[i][0], WELL[i][1], z]; if (sg * dir > 0) kit.quad(a, b, c, d, o); else kit.quad(d, c, b, a, o); } }
function wall(kit, P, z, dir, o, k = 1) { for (let i = 0; i < P.length - 1; i++) { const a = [P[i][0] * k, P[i][1], z], b = [P[i + 1][0] * k, P[i + 1][1] - (1 - k) * (P[i + 1][1] > 3 ? .8 : 0), z], c = [-b[0], b[1], z], d = [-a[0], a[1] - (1 - k) * (a[1] > 3 ? .8 : 0), z]; a[1] = d[1]; if (dir > 0) kit.quad(d, a, b, c, o); else kit.quad(a, d, c, b, o); } }

// The nose: how far it stands out in front of NOSE at height y and across at x.
const DEEP = LOW ? [[.30, 1.10], [.7, 1.24], [1.1, 1.29], [1.7, 1.28], [2.1, 1.20], [2.7, 1.00], [3.3, .80], [3.6, .66], [TOP, .5]] : [[.30, 1.10], [.7, 1.24], [1.1, 1.29], [1.7, 1.28], [2.1, 1.20], [2.7, 1.00], [3.3, .80], [3.9, .62], [4.4, .50], [TOP, .45]];
function deep(y) { let d = DEEP[0][1]; for (let i = 1; i < DEEP.length; i++) if (y >= DEEP[i - 1][0]) d = mix(DEEP[i - 1][1], DEEP[i][1], (Math.min(y, DEEP[i][0]) - DEEP[i - 1][0]) / (DEEP[i][0] - DEEP[i - 1][0])); return d * (y > 3.45 ? Math.max(0, 1 - ((y - 3.45) / (TOP - 3.45)) ** 2.4) ** (1 / 2.4) : 1); }
export const nose = (x, y) => NOSE + deep(y) * Math.max(0, 1 - Math.abs(x / Math.max(1e-4, xAt(y))) ** 3.2) ** (1 / 3.2);
function noseShape() {
  const ys = []; for (let i = 0; i <= 16; i++) ys.push(mix(.30, 3.4, i / 16)); for (let i = 1; i <= 14; i++) ys.push(mix(3.4, TOP - 0.0005, Math.sin(i / 14 * Math.PI / 2)));
  const m = 32, pos = [], uv = [], idx = [], nor = [];
  const at = (t, y) => { const s = Math.sin(t * Math.PI / 2), c = Math.cos(t * Math.PI / 2); return [xAt(y) * Math.sign(s) * Math.abs(s) ** (2 / 3.2), y, NOSE + deep(y) * Math.max(0, c) ** (2 / 3.2)]; };
  for (const y of ys) for (let i = 0; i <= m; i++) { const t = i / m * 2 - 1, p = at(t, y); pos.push(...p); uv.push(0.5 + p[0] / 2.9, (y - .25) / 4.4); }
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i, b = a + 1, c = a + m + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j < ys.length; j++) for (const i of [0, m]) { const sg = i ? 1 : -1, y = ys[j], e = .02, dx = xAt(Math.min(TOP, y + e)) - xAt(Math.max(.3, y - e)), dy = Math.min(TOP, y + e) - Math.max(.3, y - e), l = Math.hypot(dx, dy); N.setXYZ(j * (m + 1) + i, sg * dy / l, -dx / l, 0); }
  for (let i = 0; i <= m; i++) N.setXYZ((ys.length - 1) * (m + 1) + i, 0, 1, 0);
  return g;
}

// Paint of the nose, drawn in metres as seen from the front.
function nosePaint(what, front = true) {
  return picture(canvas(1024, Math.round(1024 * 4.4 / 2.9), (g, W, H) => {
    const k = W / 2.9, X = (x) => W / 2 + x * k, Y = (y) => H - (y - .25) * k, poly = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); g.closePath(); };
    const both = (f) => { f(1); f(-1); }, col = what === "colour", rm = what === "rough", li = what === "light";
    const RM = (r, m) => `rgb(0,${Math.round(r * 255)},${Math.round(m * 255)})`;
    const top = LOW ? 3.64 : 3.86;
    g.fillStyle = li ? "#000" : col ? LOW ? "#b8141f" : "#bf0f1b" : RM(.32, 0); g.fillRect(0, 0, W, H);
    if (!li) {
      g.fillStyle = col ? LOW ? "#f2b41c" : "#e9ebec" : RM(.35, 0); poly([[-1.6, 1.02], [1.6, 1.02], [1.6, 1.12], [-1.6, 1.12]]); g.fill();
      g.fillStyle = col ? "#33383e" : RM(.6, 0); poly([[-1.6, 0], [1.6, 0], [1.6, .54], [-1.6, .54]]); g.fill();
      // roof
      g.fillStyle = col ? "#a3a9ae" : RM(.6, 0); poly([[-1.6, LOW ? 3.68 : 4.3], [1.6, LOW ? 3.68 : 4.3], [1.6, 5], [-1.6, 5]]); g.fill();
      // black mask from side to side
      const mask = () => { g.beginPath(); g.moveTo(X(-1.6), Y(1.95)); g.lineTo(X(-1.36), Y(1.95)); g.bezierCurveTo(X(-1.2), Y(1.95), X(-1.1), Y(1.74), X(-.8), Y(1.74)); g.lineTo(X(.8), Y(1.74)); g.bezierCurveTo(X(1.1), Y(1.74), X(1.2), Y(1.95), X(1.36), Y(1.95)); g.lineTo(X(1.6), Y(1.95)); g.lineTo(X(1.6), Y(3.42)); g.lineTo(X(1.33), Y(3.42)); g.bezierCurveTo(X(1.22), Y(3.45), X(1.18), Y(top), X(.92), Y(top)); g.lineTo(X(-.92), Y(top)); g.bezierCurveTo(X(-1.18), Y(top), X(-1.22), Y(3.45), X(-1.33), Y(3.42)); g.lineTo(X(-1.6), Y(3.42)); g.closePath(); };
      g.fillStyle = col ? "#08090b" : RM(.10, 0); mask(); g.fill();
      // windscreen, a little lighter, with the desk and the seat behind it
      const glass = () => { g.beginPath(); g.moveTo(X(-.98), Y(1.98)); g.lineTo(X(.98), Y(1.98)); g.quadraticCurveTo(X(1.13), Y(1.99), X(1.12), Y(2.15)); g.lineTo(X(1.02), Y(3.2)); g.quadraticCurveTo(X(1.0), Y(3.34), X(.85), Y(3.35)); g.lineTo(X(-.85), Y(3.35)); g.quadraticCurveTo(X(-1.0), Y(3.34), X(-1.02), Y(3.2)); g.lineTo(X(-1.12), Y(2.15)); g.quadraticCurveTo(X(-1.13), Y(1.99), X(-.98), Y(1.98)); };
      g.save(); glass(); g.clip();
      const b = g.createLinearGradient(0, Y(3.35), 0, Y(1.98)); b.addColorStop(0, col ? "#101418" : RM(.05, 0)); b.addColorStop(1, col ? "#20272c" : RM(.05, 0)); g.fillStyle = b; g.fillRect(0, 0, W, H);
      if (col) { g.fillStyle = "#0a0c0e"; g.beginPath(); g.ellipse(X(0), Y(1.98), .95 * k, .26 * k, 0, 0, 7); g.fill(); g.fillStyle = "#14181b"; g.beginPath(); g.roundRect(X(-.24), Y(2.95), .48 * k, 1.0 * k, .09 * k); g.fill(); g.beginPath(); g.roundRect(X(-.14), Y(3.14), .28 * k, .2 * k, .06 * k); g.fill(); }
      g.restore(); g.lineWidth = .018 * k; g.strokeStyle = col ? "#000" : RM(.6, 0); glass(); g.stroke();
      // joints
      if (col) { g.strokeStyle = "rgba(20,0,0,.55)"; g.lineWidth = 2.4; both((s) => { g.beginPath(); g.moveTo(X(s * .62), Y(.54)); g.lineTo(X(s * .62), Y(1.22)); g.stroke(); }); g.beginPath(); g.roundRect(X(-.36), Y(1.24), .72 * k, .52 * k, .05 * k); g.stroke(); }
      // lamps in dark pods
      both((s) => { g.fillStyle = col ? "#0a0b0d" : RM(.08, 0); g.beginPath(); g.moveTo(X(s * .62), Y(1.30)); g.lineTo(X(s * 1.27), Y(1.36)); g.lineTo(X(s * 1.24), Y(1.60)); g.quadraticCurveTo(X(s * .95), Y(1.58), X(s * .60), Y(1.47)); g.closePath(); g.fill(); });
    }
    const lamp = (x, y, r, on, tail) => {
      if (li) { if (!on) return; const c = tail ? "150,0,4" : "255,246,226", b = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * k); b.addColorStop(0, `rgba(${tail ? "165,4,8" : "255,255,255"},1)`); b.addColorStop(.62, `rgba(${c},1)`); b.addColorStop(1, `rgba(${c},0)`); g.fillStyle = b; g.beginPath(); g.arc(X(x), Y(y), r * k, 0, 7); g.fill(); }
      else { g.fillStyle = col ? tail ? "#4c0d10" : "#9aa1a6" : RM(.12, col ? 0 : .6); g.beginPath(); g.arc(X(x), Y(y), r * k, 0, 7); g.fill(); if (col) { g.fillStyle = tail ? "#7a1518" : "#dfe5e8"; g.beginPath(); g.arc(X(x), Y(y), r * .55 * k, 0, 7); g.fill(); } }
    };
    for (const s of [1, -1]) { lamp(s * .80, 1.43, .072, front, false); lamp(s * .985, 1.455, .072, front, false); lamp(s * 1.13, 1.475, .045, !front, true); }
    lamp(0, LOW ? 3.74 : 3.98, LOW ? .055 : .07, front, false);
    if (li) { // line and place, in small lamps
      const t = canvas(178, 26, (q) => { q.fillStyle = "#ffb43c"; q.textBaseline = "middle"; q.font = "bold 21px Arial, Helvetica, sans-serif"; q.fillText(T.name, 3, 14); q.font = "21px Arial, Helvetica, sans-serif"; q.fillText(T.dest, 74, 14); });
      const d = t.getContext("2d").getImageData(0, 0, 178, 26).data, u = 1.42 * k / 178; for (let y = 0; y < 26; y++) for (let x = 0; x < 178; x++) { const a = d[(y * 178 + x) * 4 + 3] / 255; if (a > .3) { g.fillStyle = `rgba(255,186,70,${a})`; g.fillRect(X(-.71) + x * u, Y(LOW ? 3.605 : 3.72) + y * u, u * .84, u * .84); } }
    }
  }), { colour: what !== "rough" });
}

// The sides seen through the glass: rows of seats with elves and reindeer in them, painted once for both decks.
function crowd() {
  const W = 2048, H = 512, k = W / 15.6;
  return picture(canvas(W, H, (g) => {
    g.clearRect(0, 0, W, H);
    for (let deck = 0; deck < 2; deck++) for (let i = 0; i < 16; i++) {
      const base = (deck + 1) * 256, x = (Math.floor(i / 2) * 1.95 + (i % 2 ? 1.5 : .45)) * k, d = i % 2 ? -1 : 1, Y = (h) => base - h * k, R = (n) => rnd(i + deck * 40, n);
      g.fillStyle = "#2e6b3c"; g.beginPath(); g.moveTo(x - d * .1 * k, Y(.4)); g.lineTo(x - d * .30 * k, Y(1.2)); g.lineTo(x - d * .20 * k, Y(1.24)); g.lineTo(x + d * .06 * k, Y(.5)); g.lineTo(x + d * .4 * k, Y(.5)); g.lineTo(x + d * .4 * k, Y(.3)); g.closePath(); g.fill();
      g.fillStyle = "#f1e7cf"; g.beginPath(); g.roundRect(Math.min(x - d * .33 * k, x - d * .2 * k), Y(1.24), .13 * k, .2 * k, 6); g.fill();
      if (R(1) > .7) continue;
      // Elves with their pointed hats, and here and there a reindeer.
      const coat = ["#c62822", "#2f8f4a", "#2f6fc4", "#e2a52c", "#8a3aa8", "#26a093"][Math.floor(R(2) * 6)], hat = ["#2f8f4a", "#c62822", "#e2a52c", "#2f6fc4"][Math.floor(R(3) * 4)], deer = R(4) > .72, ball = (X, y, r, q = r) => { g.beginPath(); g.ellipse(x + d * X * k, Y(y), r * k, q * k, 0, 0, 7); g.fill(); };
      g.fillStyle = deer ? "#9a6236" : coat; ball(-.05, .74, .19, .27); g.strokeStyle = g.fillStyle; g.lineCap = "round"; g.lineWidth = .1 * k; g.beginPath(); g.moveTo(x, Y(.86)); g.lineTo(x + d * .24 * k, Y(R(5) > .5 ? 1.02 : .72)); g.stroke();
      if (deer) { ball(-.02, 1.14, .13, .14); ball(.12, 1.10, .11, .08); g.fillStyle = "#c62822"; ball(-.03, .97, .13, .04); ball(.22, 1.12, .035); g.strokeStyle = "#d3a672"; g.lineWidth = .03 * k; for (const e of [0, .07]) { g.beginPath(); g.moveTo(x + d * (e - .08) * k, Y(1.25)); g.lineTo(x + d * (e - .14) * k, Y(1.50)); g.moveTo(x + d * (e - .11) * k, Y(1.38)); g.lineTo(x + d * (e - .01) * k, Y(1.47)); g.stroke(); } }
      else { g.fillStyle = "#f0c3a0"; ball(-.02, 1.12, .14, .135); g.fillStyle = "#e88a78"; ball(.12, 1.11, .035); g.fillStyle = hat; g.beginPath(); g.moveTo(x - d * .17 * k, Y(1.2)); g.lineTo(x + d * .13 * k, Y(1.2)); g.lineTo(x - d * .08 * k, Y(1.62)); g.fill(); g.fillStyle = "#f4f1ea"; g.beginPath(); g.roundRect(x - .16 * k - d * .02 * k, Y(1.24), .32 * k, .07 * k, 6); g.fill(); }
      g.fillStyle = "#1d1512"; ball(deer ? .04 : .06, 1.16, .018);
    }
    // light from above
    g.globalCompositeOperation = "source-atop"; for (let deck = 0; deck < 2; deck++) { const b = g.createLinearGradient(0, deck * 256, 0, deck * 256 + 256); b.addColorStop(.25, "rgba(20,14,10,0)"); b.addColorStop(.55, "rgba(20,14,10,.12)"); b.addColorStop(1, "rgba(20,12,8,.6)"); g.fillStyle = b; g.fillRect(0, deck * 256, W, 256); }
  }));
}
// Dark glass with rooms behind it: a ray is followed to the seats, the far wall, the ceiling or the floor.
function glassPaint() {
  const pic = crowd();
  const m = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.05, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  return outdoors(m, (s) => {
    s.uniforms.uCrowd = { value: pic };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aRoom; varying vec4 vRoom; varying vec3 vLp, vLd;")
      .replace("#include <project_vertex>", "#include <project_vertex>\n vRoom = aRoom; vLp = position; vLd = transpose(mat3(modelViewMatrix)) * mvPosition.xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec4 vRoom; varying vec3 vLp, vLd; uniform sampler2D uCrowd;
vec4 rowOf(vec3 q, float fl, float turn) { float h = (q.y - fl) / 1.95; if (h < 0.01 || h > 0.99) return vec4(0.0); return texture2D(uCrowd, vec2(q.z * turn / 15.6 + 0.5 + vRoom.w, (fl > 2.0 ? 0.5 : 0.0) + h * 0.5), 0.7); }`)
      .replace("#include <emissivemap_fragment>", `
  vec3 d = normalize(vLd); float sx = sign(vLp.x), into = max(-d.x * sx, 0.04), fl = vRoom.x, ce = vRoom.y;
  float bar = abs(fract(vLp.z / vRoom.z) - 0.5) * vRoom.z; float pillar = smoothstep(0.075, 0.065, vRoom.z * 0.5 - bar);
  float far = 2.62 / into, tc = d.y > 0.0 ? (ce - vLp.y) / max(d.y, 1e-3) : (fl - vLp.y) / min(d.y, -1e-3);
  vec3 q = vLp + d * min(far, tc), room;
  float dusk = clamp(uNight * 1.3, 0.0, 1.0);
  if (tc < far) room = d.y > 0.0 ? vec3(0.50, 0.48, 0.44) + 2.2 * smoothstep(0.10, 0.06, abs(abs(q.x) - 0.6)) : vec3(0.10, 0.10, 0.11);
  else { float h = q.y - fl, w = smoothstep(0.60, 0.63, h) * smoothstep(1.52, 1.49, h) * smoothstep(0.07, 0.10, vRoom.z * 0.5 - abs(fract(q.z / vRoom.z) - 0.5) * vRoom.z);
    room = mix(vec3(0.50, 0.47, 0.43) * (0.22 + 0.62 * h), mix(uAir * 2.2, vec3(0.012, 0.015, 0.025), dusk), w); }
  float t2 = 1.95 / into, t1 = 0.40 / into; vec4 c;
  if (t2 < tc) { c = rowOf(vLp + d * t2, fl, -sx); room = mix(room, c.rgb * 0.45, c.a); }
  if (t1 < tc) { c = rowOf(vLp + d * t1, fl, sx); room = mix(room, c.rgb * 0.72, c.a); }
  room *= mix(vec3(0.16, 0.17, 0.18) * (0.5 + 0.5 * uHaze), vec3(1.02, 0.86, 0.64), dusk) * 0.8;
  totalEmissiveRadiance += room * (1.0 - pillar);`)
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n material.specularColor = material.specularColorBlended = vec3(0.115, 0.125, 0.13);");
  }, "rooms");
}

// Signs on the sides: one picture for colour and one for the lit destination display.
const SIGN = { dest: [0, 0, 1024, 120], two: [0, 128, 128, 128], one: [128, 128, 128, 128], bike: [256, 128, 128, 128], chair: [384, 128, 128, 128], num: [512, 128, 512, 64], volt: [512, 192, 64, 64], arrow: [576, 192, 256, 64], name: [0, 256, 512, 64], yellow: [600, 300, 16, 16], line: [700, 300, 16, 16], vent: [0, 336, 256, 128] };
function signs(light) {
  return picture(canvas(1024, 512, (g) => {
    g.clearRect(0, 0, 1024, 512); if (light) { g.fillStyle = "#000"; g.fillRect(0, 0, 1024, 512); }
    const at = (k, f) => { const [x, y, w, h] = SIGN[k]; g.save(); g.translate(x, y); f(w, h); g.restore(); };
    at("dest", (w, h) => {
      if (!light) { g.fillStyle = "#07080a"; g.fillRect(0, 0, w, h); }
      const t = canvas(256, 30, (q) => { q.fillStyle = "#fff"; q.textBaseline = "middle"; q.font = "bold 22px Arial, Helvetica, sans-serif"; q.fillText(T.name, 5, 16); q.font = "22px Arial, Helvetica, sans-serif"; q.fillText(T.dest, 78, 16); });
      const d = t.getContext("2d").getImageData(0, 0, 256, 30).data; for (let y = 0; y < 30; y++) for (let x = 0; x < 256; x++) { const a = d[(y * 256 + x) * 4 + 3] / 255; if (a > .3) { g.fillStyle = `rgba(255,184,66,${a})`; g.fillRect(x * 4, y * 4, 3.5, 3.5); } }
    });
    if (light) return;
    const text = (s, x, y, f, c = "#23282d") => { g.fillStyle = c; g.font = f; g.textBaseline = "middle"; g.fillText(s, x, y); };
    g.textAlign = "center"; at("two", () => text("2", 64, 70, "bold 122px Arial, Helvetica, sans-serif")); at("one", () => text("1", 64, 70, "bold 122px Arial, Helvetica, sans-serif")); g.textAlign = "left";
    at("num", () => text(T.number, 8, 34, "36px Arial, Helvetica, sans-serif")); at("name", () => text(T.title, 8, 34, "italic 44px Arial, Helvetica, sans-serif"));
    const tile = (f) => { g.fillStyle = "#1d5fa8"; g.beginPath(); g.roundRect(6, 6, 116, 116, 14); g.fill(); g.strokeStyle = g.fillStyle = "#fff"; g.lineWidth = 7; g.lineCap = g.lineJoin = "round"; f(); };
    at("bike", () => tile(() => { for (const x of [36, 92]) { g.beginPath(); g.arc(x, 78, 19, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(36, 78); g.lineTo(50, 48); g.lineTo(80, 48); g.lineTo(62, 78); g.lineTo(36, 78); g.moveTo(62, 78); g.lineTo(48, 44); g.moveTo(92, 78); g.lineTo(78, 38); g.lineTo(88, 36); g.stroke(); }));
    at("chair", () => tile(() => { g.beginPath(); g.arc(56, 27, 8, 0, 7); g.fill(); g.beginPath(); g.moveTo(57, 42); g.lineTo(60, 68); g.lineTo(82, 68); g.lineTo(92, 94); g.moveTo(59, 54); g.lineTo(78, 54); g.stroke(); g.beginPath(); g.arc(58, 78, 25, .5, 4.1); g.stroke(); }));
    at("volt", () => { g.fillStyle = "#f2c200"; g.beginPath(); g.moveTo(32, 4); g.lineTo(61, 58); g.lineTo(3, 58); g.closePath(); g.fill(); g.strokeStyle = "#111"; g.lineWidth = 3; g.stroke(); g.beginPath(); g.moveTo(36, 18); g.lineTo(25, 40); g.lineTo(36, 38); g.lineTo(29, 54); g.stroke(); });
    at("yellow", () => { g.fillStyle = "#f2bd18"; g.fillRect(-4, -4, 24, 24); }); at("line", () => { g.fillStyle = "rgba(20,24,28,.62)"; g.fillRect(-4, -4, 24, 24); });
    at("vent", (w, h) => { g.fillStyle = "#70777d"; g.fillRect(0, 0, w, h); for (let y = 4; y < h; y += 10) { g.fillStyle = "#2b3035"; g.fillRect(6, y, w - 12, 6); g.fillStyle = "#a9b0b5"; g.fillRect(6, y + 6, w - 12, 1.5); } });
  }));
}
function sign(list, name, sg, z, y, w, h) {
  const [X, Y, W, H] = SIGN[name], g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; g.translate(0, y, name === "dest" ? 0.012 : 0.004); onSide(g, sg, z);
  for (let i = 0; i < 4; i++) u.setXY(i, (X + .5 + u.getX(i) * (W - 1)) / 1024, 1 - (Y + .5 + (1 - u.getY(i)) * (H - 1)) / 512);
  list.push(g);
}
function join(list, extra) {
  const pos = [], nor = [], uv = [], idx = []; let b = 0;
  for (const g of list) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); for (const i of g.index.array) idx.push(b + i); b += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  if (extra) g.setAttribute("aRoom", new THREE.Float32BufferAttribute(extra, 4)); return g;
}

function body(end) {
  const k = new Kit(), wells = LOW ? [] : [[-11.7, -8.6], end ? [8.0, 10.9] : [8.6, 11.7]], z0 = -HALF + .12, z1 = end ? NOSE : HALF - .12;
  const C = { body: { hex: PAINT.white, rough: .34 }, red: { hex: PAINT.red, rough: .32 }, skirt: { hex: PAINT.dark, rough: .55 }, roof: { hex: PAINT.roof, rough: .62 }, well: { hex: PAINT.well, rough: .8 } };
  const cuts = [z0, z1, ...wells.flat()]; for (const s of [1, -1]) { cuts.push(s * DOOR - DW, s * DOOR + DW, s * BOGIE - BO, s * BOGIE + BO); } if (end) cuts.push(9.75);
  cuts.sort((a, b) => a - b);
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2; if (b - a < 1e-4) continue;
    const low = wells.some((w) => m > w[0] && m < w[1]), door = Math.abs(Math.abs(m) - DOOR) < DW, gap = Math.abs(Math.abs(m) - BOGIE) < BO, tip = end && m > 9.75;
    skin(k, low ? WELL : SIDE, a, b, (j) => j < 2 ? C.skirt : tip ? j >= 9 ? low ? C.well : C.roof : C.red : j >= (low ? 10 : 9) ? low ? C.well : C.roof : C.body, (j) => door && j >= 2 && j < 4 || gap && j < 3);
  }
  for (const [a, b] of wells) { step(k, a, 1, C.well); step(k, b, -1, C.well); }
  // rounded ends, end walls, bellows of the gangway
  for (const s of end ? [-1] : [-1, 1]) {
    skin(k, SIDE, s < 0 ? -HALF : HALF - .12, s < 0 ? -HALF + .12 : HALF, (j) => j < 2 ? C.skirt : j >= 9 ? C.roof : C.body, null, s < 0 ? [.965, 1] : [1, .965]);
    wall(k, SIDE, s * HALF, s, { hex: 0x4a4f55, rough: .7 }, .965);
    for (let i = 0; i < 5; i++) k.add(plate(roundRect(-.82, .75, .82, 3.75, .22), .06, .02, 3), { hex: i % 2 ? 0x0d0e10 : 0x24272b, rough: .85, at: place(0, 0, s * (HALF + .03 + i * .062) - .03, 0, 0, 0, [i % 2 ? .95 : 1, 1, 1]) });
    for (const x of [-1.15, 1.15]) k.add(limb([[x, 1.0, s * HALF], [x * .97, .72, s * (HALF + .2)], [x * .97, .78, s * (HALF + .42)]], [.028, .028, .028], 6, 8), { hex: 0x101113, rough: .7 });
    k.add(box(.3, .24, .45), { hex: 0x2a2c2e, rough: .6, at: place(0, .95, s * (HALF + .15)) });
  }
  // underside, and dark walls around the bogies
  const U0 = { hex: 0x17191b, rough: .9 };
  k.quad([-1.34, .31, -6.82], [1.34, .31, -6.82], [1.34, .31, 6.82], [-1.34, .31, 6.82], { ...U0 });
  for (const s of [1, -1]) {
    const a = s * (BOGIE - BO), b = s * (BOGIE + BO), P = [[-1.37, .3], [1.37, .3], [1.37, .98], [-1.37, .98]].map((p) => p);
    for (const [z, d] of [[a, s], [b, -s]]) { const q = P.map(([x, y]) => [x, y, z]); if (d > 0) k.quad(...q, U0); else k.quad(q[1], q[0], q[3], q[2], U0); }
    k.quad([-1.39, .975, Math.min(a, b)], [1.39, .975, Math.min(a, b)], [1.39, .975, Math.max(a, b)], [-1.39, .975, Math.max(a, b)], U0);
    // entrance: floor, ceiling, walls and yellow poles, seen when the doors are open
    const da = s * DOOR - DW, db = s * DOOR + DW, y0 = .54, y1 = 2.6, X = 1.38, wl = { hex: 0xb9bcbd, rough: .6, glow: .42 };
    k.quad([-X, y0, db], [X, y0, db], [X, y0, da], [-X, y0, da], { hex: 0x3c4044, rough: .7, glow: .5 }).quad([-X, y1, da], [X, y1, da], [X, y1, db], [-X, y1, db], { hex: 0xfff0d8, rough: .6, glow: 1 });
    k.quad([-X, y0, da], [X, y0, da], [X, y1, da], [-X, y1, da], wl).quad([X, y0, db], [-X, y0, db], [-X, y1, db], [X, y1, db], wl);
    for (const sg of [1, -1]) {
      for (const z of [da + .07, db - .07]) k.add(rod(.018, 1.5, 8), { hex: 0xf0b400, rough: .35, at: place(sg * 1.16, 1.45, z) });
      k.add(box(.1, .05, 2 * DW), { hex: 0x9aa0a4, rough: .35, metal: .7, at: place(sg * 1.40, .505, s * DOOR) });
      k.add(onSide(plate(frame(-DW - .035, .5, DW + .035, 2.64, .09, .035), .012, 0, 4), sg, s * DOOR), { hex: 0x1a1c1f, rough: .5 });
      // little lamp above the door
      k.add(onSide(sheet(-.05, 2.68, .05, 2.71, .01, .008), sg, s * DOOR), { hex: 0xffa020, glow: .5 });
    }
  }
  // the band along the side of the lower train
  if (LOW) for (const sg of [1, -1]) for (const [a, b] of [[-11.95, -DOOR - DW - .06], [-DOOR + DW + .06, DOOR - DW - .06], [DOOR + DW + .06, end ? 9.75 : 11.95]]) for (const [y0, y1, hex] of [[1.06, 1.40, PAINT.red], [1.43, 1.50, PAINT.gold]]) k.add(onSide(sheet(sg > 0 ? -b : a, y0, sg > 0 ? -a : b, y1, .001, .003), sg), { hex, rough: .34 });
  // joints between the panels
  const seam = (z, y0, y1) => { for (const sg of [1, -1]) k.add(onSide(sheet(-.005, y0, .005, y1, .001, .0025), sg, z), { hex: 0x5c6166, rough: .8 }); };
  for (const z of [-2.6, 0, 2.6]) seam(z, .56, 1.12); for (const z of [-10.7, -7.55, 7.55, ...(end ? [] : [10.7])]) seam(z, 1.0, 2.98);
  // roof: air conditioning, ducts, resistors
  const R = { hex: 0x8d9499, rough: .6 }, D = { hex: 0x30353a, rough: .7 };
  for (const z of end ? [-5.4, 1.2, 5.6] : [-5.2, 0, 5.2]) {
    k.add(soft(1.7, .16, 2.3, .06), { ...R, at: place(0, 4.63 + DY, z) });
    for (const x of [-.42, .42]) { k.add(rod(.31, .02, 20), { ...D, at: place(x, 4.712 + DY, z - .55) }); k.add(rod(.09, .035, 10), { ...R, at: place(x, 4.715 + DY, z - .55) }); for (let i = 0; i < 3; i++) k.add(box(.6, .012, .012), { ...R, at: place(x, 4.727 + DY, z - .55, 0, i * Math.PI / 3) }); }
    for (let i = 0; i < 8; i++) k.add(box(1.4, .014, .05), { ...D, at: place(0, 4.713 + DY, z + .15 + i * .11) });
  }
  for (const x of [-.98, .98]) k.add(rod(.022, 16.4, 6), { hex: 0x3b4045, rough: .6, at: place(x, LOW ? 3.71 : 4.53, end ? -.3 : 0, Math.PI / 2) });
  for (const [a, b] of wells) {
    const c = (a + b) / 2, front = end && c > 0;
    if (front) pantograph(k, c); else {
      k.add(soft(1.9, .56, 1.5, .05), { hex: 0x8b9297, rough: .55, at: place(0, 4.12, c - .6) }); k.add(soft(1.6, .42, .95, .05), { hex: 0x767d83, rough: .55, at: place(.1, 4.03, c + .85) });
      for (let i = 0; i < 7; i++) k.add(box(1.92, .025, .02), { ...D, at: place(0, 3.95 + i * .055, c - 1.352) });
      for (let i = 0; i < 9; i++) k.add(box(.02, .34, .07), { ...D, at: place(.955, 4.12, c - 1.15 + i * .135) }).add(box(.02, .34, .07), { ...D, at: place(-.955, 4.12, c - 1.15 + i * .135) });
      for (const x of [-.5, 0, .5]) k.add(rod(.05, .2, 8), { hex: 0x7a3b2a, rough: .35, at: place(x + .1, 4.33, c + .85) });
      k.add(limb([[-.5, 4.42, c + .85], [.1, 4.45, c + .85], [.7, 4.42, c + .85]], [.016, .016, .016], 6, 6), { hex: 0xb07a4a, rough: .4, metal: .8 });
    }
  }
  if (end) {
    // black band of the cab, its side door, mirrors' cameras, steps, coupler, plough and wipers
    const g = new THREE.Shape([[-NOSE - .001, 1.95], [-NOSE - .001, 3.42], [-10.05, 3.42], [-9.8, 1.95]].map((p) => new THREE.Vector2(...p)));
    for (const sg of [1, -1]) {
      const s = sg > 0 ? g : new THREE.Shape(g.getPoints().map((p) => new THREE.Vector2(-p.x, p.y)).reverse()), h = new THREE.ShapeGeometry(s); h.translate(0, 0, .004); k.add(onSide(cutUp(h), sg), { hex: 0x08090b, rough: .10 });
      k.add(onSide(plate(frame(-.33, 2.14, .33, 3.02, .08, .018), .010, 0, 4), sg, 10.72), { hex: 0x000000, rough: .6 });
      k.add(onSide(sheet(-.31, 2.16, .31, 3.00, .07, .008), sg, 10.72), { hex: 0x161b1f, rough: .05 });
      k.add(limb([[sg * 1.415, 1.55, 10.3], [sg * 1.45, 1.6, 10.3], [sg * 1.45, 2.45, 10.3], [sg * 1.415, 2.5, 10.3]], [.014, .014, .014, .014], 6, 10), { hex: 0xc9cdd0, rough: .3, metal: .8 });
      k.add(onSide(sheet(sg > 0 ? -NOSE : 9.75, 1.02, sg > 0 ? -9.75 : NOSE, 1.12, .001, .003), sg), { hex: LOW ? PAINT.gold : PAINT.white, rough: .35 });
      k.add(soft(.16, .09, .13, .03), { hex: 0x0c0d0f, rough: .3, at: place(sg * (LOW ? 1.45 : 1.43), LOW ? 2.95 : 3.32, 10.95) });
      const w = (x, y) => [x, y, nose(x, y) + .02]; k.add(limb([w(sg * .2, 1.92), w(sg * .42, 2.25), w(sg * .62, 2.62)], [.012, .011, .009], 6, 6), { hex: 0x050506, rough: .5 }).add(limb([w(sg * .5, 2.2), w(sg * .63, 2.6), w(sg * .74, 3.0)], [.012, .013, .009], 6, 8), { hex: 0x050506, rough: .5 });
    }
    k.add(soft(.62, .4, .3, .06), { hex: 0x141618, rough: .6, at: place(0, .98, 12.44) });
    k.add(soft(.34, .3, .5, .04), { hex: 0x777d82, rough: .38, metal: .75, at: place(0, .98, 12.66) }); k.add(rod(.075, .06, 14), { hex: 0x1c1e20, rough: .5, at: place(.07, 1.0, 12.92, Math.PI / 2) }); k.add(box(.07, .12, .07), { hex: 0x9ba1a5, rough: .35, metal: .8, at: place(-.1, .97, 12.92) });
    k.add(plate(new THREE.Shape([[-1.2, .16], [1.2, .16], [1.28, .42], [-1.28, .42]].map((p) => new THREE.Vector2(...p))), .08, .015), { hex: 0x24272a, rough: .6, at: place(0, 0, 12.05, -.18) });
    wallLow(k);
  }
  return k.build();
}
// Splits long thin faces that cross the bend of the wall at y = 3.05.
function cutUp(g) { const P = g.attributes.position, q = [0, 1, 2, 3].map((i) => [P.getX(i), P.getY(i), P.getZ(i)]).sort((a, b) => a[1] - b[1]), lo = q.slice(0, 2).sort((a, b) => a[0] - b[0]), hi = q.slice(2).sort((a, b) => a[0] - b[0]), pos = [], idx = [], ys = [0, .7143, .7823, 1]; for (const t of ys) for (let i = 0; i < 2; i++) pos.push(mix(lo[i][0], hi[i][0], t), mix(lo[i][1], hi[i][1], t), lo[i][2]); for (let i = 0; i < 3; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); o.setIndex(idx); return o; }
function frame(x0, y0, x1, y1, r, w) { const s = roundRect(x0, y0, x1, y1, r); s.holes.push(roundRect(x0 + w, y0 + w, x1 - w, y1 - w, Math.max(.01, r - w), THREE.Path)); return s; }
function wallLow(k) { k.quad([-1.3, .31, 10.38], [1.3, .31, 10.38], [1.2, .31, 12.1], [-1.2, .31, 12.1], { hex: 0x17191b, rough: .9 }); }

// Pantograph raised to the wire, 5.5 m above the rail.
function pantograph(k, z) {
  const S = { hex: 0x70777c, rough: .45, metal: .5 }, I = { hex: 0x7a3426, rough: .3 };
  for (const x of [-.5, .5]) for (const q of [-.55, .55]) { k.add(rod(.055, .24, 10), { ...I, at: place(x, 3.92, z + q) }); for (let i = 0; i < 3; i++) k.add(rod(.085, .018, 12), { ...I, at: place(x, 3.85 + i * .07, z + q) }); }
  k.add(box(1.1, .06, .08), { ...S, at: place(0, 4.07, z - .55) }).add(box(1.1, .06, .08), { ...S, at: place(0, 4.07, z + .55) }).add(box(.08, .06, 1.2), { ...S, at: place(-.5, 4.07, z) }).add(box(.08, .06, 1.2), { ...S, at: place(.5, 4.07, z) });
  const foot = [0, 4.16, z + .5], knee = [0, 4.80, z - .72];
  k.add(rod(.05, .5, 10), { ...S, at: place(0, 4.16, z + .5, 0, 0, Math.PI / 2) }).add(limb([foot, knee], [.055, .042], 8, 2), S).add(rod(.04, .24, 10), { ...S, at: place(0, 4.80, z - .72, 0, 0, Math.PI / 2) });
  for (const x of [-1, 1]) k.add(limb([[x * .1, 4.80, z - .72], [x * .34, 5.40, z + .18]], [.022, .018], 6, 2), S);
  k.add(limb([[.09, 4.12, z + .2], [.09, 4.70, z - .78]], [.014, .014], 6, 2), S).add(rod(.05, .5, 10), { hex: 0x3a3f43, rough: .5, at: place(-.22, 4.18, z + .1, Math.PI / 2) });
  for (const q of [-.17, .17]) k.add(limb([[-.92, 5.29, z + .18 + q], [-.74, 5.43, z + .18 + q], [-.5, 5.465, z + .18 + q], [.5, 5.465, z + .18 + q], [.74, 5.43, z + .18 + q], [.92, 5.29, z + .18 + q]], [.012, .018, .024, .024, .018, .012], 6, 16), { hex: 0x2a2c2e, rough: .55 });
  k.add(box(.05, .04, .4), { ...S, at: place(-.36, 5.41, z + .18) }).add(box(.05, .04, .4), { ...S, at: place(.36, 5.41, z + .18) });
  k.add(soft(1.1, .34, .62, .05), { hex: 0x868d92, rough: .55, at: place(.1, 3.98, z - 1.08) });
  k.add(limb([[-.5, 4.07, z - .55], [-.75, 4.25, z - .9], [-.8, 4.05, z - 1.35]], [.014, .014, .014], 6, 8), { hex: 0xb07a4a, rough: .4, metal: .8 });
}

function bogie() {
  const k = new Kit(), F = { hex: 0x3a3f43, rough: .7 }, D = { hex: 0x1d1f21, rough: .8 };
  for (const x of [-1.02, 1.02]) {
    k.add(limb([[x, .52, -1.55], [x, .60, -1.0], [x, .52, -.5], [x, .50, .5], [x, .60, 1.0], [x, .52, 1.55]], [.07, .09, .10, .10, .09, .07], 7, 10), F);
    for (const s of [1, -1]) {
      k.add(box(.2, .24, .3), { ...D, at: place(x, .46, s * 1.25) }).add(rod(.1, .05, 14), { hex: 0x8b9195, rough: .4, metal: .6, at: place(x + Math.sign(x) * .12, .46, s * 1.25, 0, 0, Math.PI / 2) });
      k.add(rod(.085, .24, 12), { hex: 0x585f64, rough: .5, at: place(x, .70, s * 1.0) }).add(rod(.03, .52, 8), { hex: 0x9a7a28, rough: .4, at: place(x + Math.sign(x) * .13, .62, s * .52, s * .7) });
      k.add(box(.14, .12, .3), { ...D, at: place(x * .78, .5, s * .72) });
    }
    k.add(rod(.27, .2, 18), { hex: 0x131416, rough: .75, at: place(x * .98, .78, 0) }).add(rod(.2, .06, 16), { ...F, at: place(x * .98, .91, 0) });
    k.add(box(.1, .05, .5), { hex: 0x55595d, rough: .6, at: place(x + Math.sign(x) * .06, .30, 0) });
  }
  k.add(box(2.0, .2, .6), { ...F, at: place(0, .56, 0) }).add(soft(.7, .5, .7, .08, null, [1, 1, 1], 1), { ...D, at: place(.25, .5, .72) }).add(soft(.7, .5, .7, .08, null, [1, 1, 1], 1), { ...D, at: place(-.25, .5, -.72) });
  return k.build();
}
function axle() {
  const k = new Kit(), T = Math.PI / 2; k.add(rod(.085, 1.9, 12), { hex: 0x4b4744, rough: .6, metal: .3, at: place(0, 0, 0, 0, 0, T) });
  for (const x of [-.75, .75]) {
    const o = Math.sign(x); k.add(new THREE.CylinderGeometry(.46, .46, .125, 28, 1, true), { hex: 0xc9ccce, rough: .22, metal: .95, at: place(x + o * .01, 0, 0, 0, 0, T) }).add(rod(.49, .03, 28), { hex: 0x9a9b9b, rough: .35, metal: .9, at: place(x - o * .06, 0, 0, 0, 0, T) });
    k.add(new THREE.RingGeometry(.38, .46, 28, 1), { hex: 0x8b8f91, rough: .4, metal: .8, at: place(x + o * .073, 0, 0, 0, o * T) }).add(new THREE.CircleGeometry(.385, 24), { hex: 0x4a413a, rough: .75, metal: .1, at: place(x + o * .068, 0, 0, 0, o * T) });
    k.add(rod(.27, .02, 18), { hex: 0x83888b, rough: .35, metal: .8, at: place(x + o * .08, 0, 0, 0, 0, T) }).add(rod(.11, .08, 14), { hex: 0x3b3835, rough: .7, at: place(x + o * .1, 0, 0, 0, 0, T) });
    for (let i = 0; i < 6; i++) k.add(rod(.018, .1, 4), { hex: 0x202020, at: place(x + o * .1, Math.cos(i * Math.PI / 3) * .19, Math.sin(i * Math.PI / 3) * .19, 0, 0, T) });
  }
  return k.build();
}
// One leaf of a door, drawn on the left side of the car: u from 0 (its closing edge) to its width.
function leaf() {
  const k = new Kit(), w = DW - .008, g = plate(roundRect(.004, .56, w, 2.585, .03), .035, .008, 3); k.add(g, { hex: PAINT.red, rough: .32, at: place(0, 0, -.022) });
  const glass = sheet(.12, 1.28, w - .10, 2.40, .09, .016); k.add(plate(frame(.105, 1.265, w - .085, 2.415, .10, .018), .005, 0, 5), { hex: 0x060607, rough: .5, at: place(0, 0, .013) }); k.add(glass, { hex: 0x10161a, rough: .04 });
  k.add(sheet(.004, .57, .03, 2.575, .004, .0145), { hex: 0x0a0a0b, rough: .8 });
  k.add(rod(.034, .012, 18), { hex: 0xd5d9db, rough: .3, metal: .6, at: place(.072, 1.18, .018, Math.PI / 2) }).add(rod(.022, .014, 14), { hex: 0x2fbf5a, glow: 1, at: place(.072, 1.18, .02, Math.PI / 2) });
  // inner face
  k.add(sheet(.01, .57, w - .01, 2.575, .03, 0), { hex: 0xb9bcbd, rough: .6, glow: .3, at: place(w, 0, -.024, 0, Math.PI) });
  k.add(sheet(.10, 1.28, w - .12, 2.40, .09, 0), { hex: 0x0b0e12, rough: .05, at: place(w, 0, -.026, 0, Math.PI) });
  return k;
}
export { DW };

export function makeBodies() {
  const g = { mid: body(false), end: body(true), nose: noseShape(), bogie: bogie(), axle: axle(), leaf: [1, -1].map((x) => new Kit().kit(leaf(), new THREE.Matrix4().makeScale(x, 1, 1)).build()) };
  const bands = (end) => {
    const list = [], room = [], put = (z0, z1, y0, y1, r, R) => { for (const sg of [1, -1]) { const s = onSide(sheet(sg > 0 ? -z1 : z0, y0, sg > 0 ? -z0 : z1, y1, r, .005), sg); list.push(s); for (let i = 0; i < s.attributes.position.count; i++) room.push(...R); } };
    if (LOW) { const R = (o) => [FLOOR, 3.0, 1.95, o]; put(-4.95, 4.95, 1.80, 2.64, .13, R(0)); put(-11.6, -7.15, 1.80, 2.64, .13, R(.11)); put(7.15, end ? 9.4 : 11.6, 1.80, 2.64, .13, R(.47)); return join(list, room); }
    put(-SALOON, SALOON, 3.13, 4.03, .13, [FLOOR, 4.45, 1.95, 0]); put(-4.88, 4.88, 1.22, 2.16, .13, [.55, 2.42, 1.95, .31]);
    put(-11.7, -8.0, 1.86, 2.78, .13, [1.24, 3.25, 1.85, .11]); if (!end) put(8.0, 11.7, 1.86, 2.78, .13, [1.24, 3.25, 1.85, .47]);
    return join(list, room);
  };
  g.glassMid = bands(false); g.glassEnd = bands(true);
  g.signs = Array.from({ length: T.cars }, (_, n) => {
    const l = [], first = !LOW && n === 1, end = n === 0 || n === T.cars - 1;
    for (const sg of [1, -1]) {
      for (const s of [1, -1]) {
        sign(l, "dest", sg, s * 3.9, LOW ? 2.83 : 2.42, 1.75, .205); sign(l, first ? "one" : "two", sg, s * (DOOR + DW + .24), 2.2, .3, .3);
        if (!first) sign(l, n % 2 ? "bike" : "chair", sg, s * (DOOR + DW + .24), 1.8, .24, .24);
        if (!LOW) sign(l, "volt", sg, s * (BOGIE - .1) , 1.14, .09, .09);
      }
      sign(l, "num", sg, 0, .74, 1.4, .175); if (end) { sign(l, "num", sg, 9.0, LOW ? .78 : 1.45, .9, .1125); }
      if (first) sign(l, "yellow", sg, 0, 4.115, 15.6, .055);
      if (LOW) continue;
      sign(l, "vent", sg, end ? 8.6 : 7.2, 2.82, end ? .9 : .5, .3); if (!end) sign(l, "vent", sg, -7.2, 2.82, .5, .3);
    }
    return join(l);
  });
  // glow around the lamps
  const halo = (tail) => join((tail ? [[1.13, 1.475, .30], [-1.13, 1.475, .30]] : [[.89, 1.445, .62], [-.89, 1.445, .62], [0, LOW ? 3.74 : 3.98, .42]]).map(([x, y, r]) => { const q = new THREE.PlaneGeometry(2 * r, 2 * r); q.translate(x, y, nose(x, y) + .06 + r * .1); return q; }));
  g.haloFront = halo(false); g.haloBack = halo(true);
  const skinMat = (front) => outdoors(new THREE.MeshStandardMaterial({ map: M.colour, roughnessMap: M.rough, metalnessMap: M.rough, metalness: 1, roughness: 1, emissive: 0xffffff, emissiveMap: nosePaint("light", front) }), (s) => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance *= 1.7 + uNight * 2.0;"); }, "nose");
  const M = { colour: nosePaint("colour"), rough: nosePaint("rough") };
  const dot = picture(canvas(128, 128, (c) => { const b = c.createRadialGradient(64, 64, 0, 64, 64, 64); b.addColorStop(0, "rgba(255,255,255,.95)"); b.addColorStop(.12, "rgba(255,255,255,.5)"); b.addColorStop(.35, "rgba(255,255,255,.13)"); b.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = b; c.fillRect(0, 0, 128, 128); }));
  const glow = (hex) => outdoors(new THREE.MeshBasicMaterial({ map: dot, color: hex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), (s) => { s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "outgoingLight *= 0.03 + 1.3 * uNight;\n#include <opaque_fragment>").replace("gl_FragColor.rgb = throughAir(gl_FragColor.rgb, vWay);", "gl_FragColor.a *= exp(-length(vWay) * uHaze * 3e-5);"); }, "halo");
  g.mat = { glass: glassPaint(), front: skinMat(true), back: skinMat(false), haloFront: glow(0xfff0d0), haloBack: glow(0x9c0208),
    signs: outdoors(new THREE.MeshStandardMaterial({ map: signs(false), emissive: 0xffffff, emissiveMap: signs(true), emissiveIntensity: 1.5, transparent: true, depthWrite: false, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), null, "") };
  return g;
}
