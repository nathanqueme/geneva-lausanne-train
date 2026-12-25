// Where every track is, seen from our line; ballast, rails, sleepers, masts and wires.
import * as THREE from "three";
import { clamp, mix, smooth, rnd } from "../core.js";
import { Build } from "./geo.js";
import { L as WHERE } from "../lines.js";

export const PART = 275, SPAN = 55;

// Metres along and to the left of our line for points of the world.
export class Near {
  constructor(line) {
    this.line = line; const { p, n } = line, d = this.d = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, x = p[b] - p[a], z = p[b + 2] - p[a + 2], l = Math.hypot(x, z); d[i * 2] = x / l; d[i * 2 + 1] = z / l; }
  }
  find(x, z, i = -1) {
    const { p, n } = this.line, q = (k) => (p[k * 3] - x) ** 2 + (p[k * 3 + 2] - z) ** 2; let best = 1e18;
    if (i < 0) { for (let k = 0; k < n; k += 12) { const e = q(k); if (e < best) { best = e; i = k; } } }
    best = q(i);
    for (let w = 16; w;) { let go = 0; for (const k of [i - w, i + w]) if (k >= 0 && k < n) { const e = q(k); if (e < best) { best = e; go = k; } } if (go) i = go; else w >>= 1; }
    return i;
  }
  // Fills s and x for a list of xyz points.
  along(P) {
    const n = P.length / 3, s = new Float32Array(n), x = new Float32Array(n), { p, ds } = this.line, d = this.d; let i = -1;
    for (let k = 0; k < n; k++) { i = this.find(P[k * 3], P[k * 3 + 2], i); const a = P[k * 3] - p[i * 3], b = P[k * 3 + 2] - p[i * 3 + 2]; s[k] = i * ds + a * d[i * 2] + b * d[i * 2 + 1]; x[k] = a * d[i * 2 + 1] - b * d[i * 2]; }
    return { s, x };
  }
}
// Cuts a way into the parts of the line it runs beside.
export function share(parts, way, count) {
  const { s, n } = way; let from = 0, c = clamp(Math.floor(s[0] / PART), 0, count - 1);
  for (let i = 1; i < n; i++) { const e = i < n - 1 ? clamp(Math.floor(s[i] / PART), 0, count - 1) : -1; if (e !== c) { parts[c].push([way, from, i]); from = i; c = e; } }
}

export class Tracks {
  constructor(line, near, buf) {
    this.line = line; this.near = near; this.count = Math.ceil(line.length / PART); this.parts = Array.from({ length: this.count }, () => []); this.all = [];
    const v = new DataView(buf), p = line.p;
    const own = { p, n: line.n, own: true, id: 0, s: Float32Array.from({ length: line.n }, (_, i) => i * line.ds), x: new Float32Array(line.n) }; this.all.push(own);
    for (let o = 0; o < buf.byteLength;) {
      const n = v.getUint16(o, true), f = v.getUint16(o + 2, true), P = new Float32Array(buf.slice(o + 4, o + 4 + n * 12)); o += 4 + n * 12;
      const t = { p: P, n, bridge: !!(f & 1), id: this.all.length, ...near.along(P) }, y = new Float32Array(n);
      // Beside us the tracks lie as high as ours.
      for (let i = 0; i < n; i++) {
        const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), q = clamp(t.s[i] / line.ds, 0, line.n - 1.001), k = Math.floor(q), our = mix(p[k * 3 + 1], p[k * 3 + 4], q - k), dy = P[i * 3 + 1] - our, dist = Math.abs(t.x[i]), even = Math.abs(t.x[b] - t.x[a]) < 0.3 * Math.abs(t.s[b] - t.s[a]);
        const w = even && dist < 9 ? 1 : Math.abs(dy) < 3.4 ? 1 - smooth(9, 34, dist) : 0; y[i] = our + dy * (1 - w);
      }
      for (let r = 0; r < 3; r++) for (let i = 1; i < n - 1; i++) y[i] = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4;
      for (let i = 0; i < n; i++) P[i * 3 + 1] = y[i];
      this.all.push(t);
    }
    // In Lausanne our train stands between two through tracks: the one on the left makes room for the platform.
    const end = line.stations.find((q) => q.name === WHERE.gap)?.at; this.gap = end === undefined ? [1e9, 1e9] : WHERE.back ? [end - 290, end + 185] : [end - 185, end + 290];
    for (const t of this.all) if (!t.own) for (const u of this.trim(t)) share(this.parts, u, this.count); else share(this.parts, t, this.count);
  }
  trim(t) {
    const [a, b] = this.gap, off = (i) => t.s[i] > a && t.s[i] < b && t.x[i] * WHERE.side > 0.8 && t.x[i] * WHERE.side < 6.2, out = [];
    let i = 0; if (!t.s.some((_, k) => off(k))) return [t];
    while (i < t.n) { while (i < t.n && off(i)) i++; let j = i; while (j < t.n && !off(j)) j++; if (j - i > 1) out.push({ ...t, p: t.p.slice(i * 3, j * 3), s: t.s.slice(i, j), x: t.x.slice(i, j), n: j - i, stopA: i > 0, stopB: j < t.n }); i = j; }
    return out;
  }
  // The tracks that cross the plane at s: x to the left, y in the world.
  at(s, lim = 60, any = false) {
    const c = clamp(Math.floor(s / PART), 0, this.count - 1), out = [];
    for (let k = Math.max(0, c - 1); k <= Math.min(this.count - 1, c + 1); k++) for (const [t, a, b] of this.parts[k]) {
      if (t.own) { if (k === c) out.push({ x: 0, y: this.line.pos(s, _p).y, t }); continue; }
      for (let i = a; i < b; i++) { const p = t.s[i], q = t.s[i + 1]; if ((p <= s) === (q <= s)) continue; const u = (s - p) / (q - p), x = mix(t.x[i], t.x[i + 1], u); if (Math.abs(x) < lim && (any || Math.abs(t.x[i + 1] - t.x[i]) < 0.35 * Math.abs(q - p))) out.push({ x, y: mix(t.p[i * 3 + 1], t.p[i * 3 + 4], u), t }); }
    }
    return out.sort((a, b) => a.x - b.x);
  }
  // Lowers the strip of ground beside our line (heights over our rail, a row every 4 m, `cols` across 128 m) under all tracks and platforms.
  sink(h, stations, cols = 43, step = 4, half = 64) {
    const rows = h.length / cols, w = half * 2 / (cols - 1), rail = (s) => { const q = clamp(s / this.line.ds, 0, this.line.n - 1.001), i = Math.floor(q); return mix(this.line.p[i * 3 + 1], this.line.p[i * 3 + 4], q - i); };
    const low = (s, a, b, top) => { if (WHERE.back) { s = this.line.length - s; [a, b] = [-b, -a]; } for (let r = Math.max(0, Math.ceil(s / step - 1)); r <= Math.min(rows - 1, s / step + 1); r++) for (let c = Math.max(0, Math.ceil((a + half) / w)); c <= Math.min(cols - 1, (b + half) / w); c++) if (h[r * cols + c] > top) h[r * cols + c] = top; };
    for (const t of this.all) { if (t.own || t.bridge) continue; for (let i = 0; i + 1 < t.n; i++) { const m = Math.ceil(Math.abs(t.s[i + 1] - t.s[i]) / 2) + 1; for (let j = 0; j <= m; j++) { const s = mix(t.s[i], t.s[i + 1], j / m), x = mix(t.x[i], t.x[i + 1], j / m); if (Math.abs(x) > half + 4 || s < 0 || s > this.line.length) continue; const y = mix(t.p[i * 3 + 1], t.p[i * 3 + 4], j / m) - rail(s); if (y > -4 && y < 4) low(s, x - 4.8, x + 4.8, y - 0.78); } } }
    for (let k = 0; k < stations.reach.length; k++) for (const r of stations.get(k).runs) for (const q of r.sec) low(q.s, q.a - 1, q.b + 1, 0.2);
  }
  // How far x is from the nearest track at s.
  room(s, x) { let d = 1e9; for (const t of this.at(s, 1e4, true)) d = Math.min(d, Math.abs(t.x - x)); return d; }
}
const _p = new THREE.Vector3();

// Points of a part of a way every `step` metres at most, smooth: [x, y, z, sideX, sideZ, metres along, line s, line x], seen from O.
export function finer([t, a, b], step, O) {
  const { p, n } = t, out = []; let run = t.s[a];
  for (let i = a; i < b; i++) {
    const A = Math.max(0, i - 1) * 3, B = i * 3, C = B + 3, D = Math.min(n - 1, i + 2) * 3, len = Math.hypot(p[C] - p[B], p[C + 2] - p[B + 2]); if (len < 0.01) continue;
    const m = Math.max(1, Math.ceil(len / step)), f = (k, u) => p[B + k] + 0.5 * u * (p[C + k] - p[A + k] + u * (2 * p[A + k] - 5 * p[B + k] + 4 * p[C + k] - p[D + k] + u * (3 * (p[B + k] - p[C + k]) + p[D + k] - p[A + k])));
    const g = (k, u) => 0.5 * (p[C + k] - p[A + k]) + u * (2 * p[A + k] - 5 * p[B + k] + 4 * p[C + k] - p[D + k]) + 1.5 * u * u * (3 * (p[B + k] - p[C + k]) + p[D + k] - p[A + k]);
    for (let j = 0; j <= m; j++) { if (j === m && i < b - 1) break; const u = j / m, dx = g(0, u), dz = g(2, u), l = Math.hypot(dx, dz) || 1; out.push([f(0, u) - O.x, f(1, u) - O.y, f(2, u) - O.z, dz / l, -dx / l, run + len * u, mix(t.s[i], t.s[i + 1], u), mix(t.x[i], t.x[i + 1], u)]); }
    run += len;
  }
  return out;
}

const BED = [[-3.1, -1.35], [-1.78, -0.215], [-0.8, -0.2], [0.8, -0.2], [1.78, -0.215], [3.1, -1.35]];
export function buildBed(b, part, O) {
  const t = part[0], R = finer(part, 6, O), low = (t.id % 7) * 0.004 * (t.own ? 0 : 1); b.paint("#ffffff");
  const wide = t.bridge ? BED.map(([x, y], i) => i % 5 ? [x, y] : [Math.sign(x) * 1.95, -1.1]) : BED;
  let old = null;
  for (const r of R) {
    const row = wide.map(([x, y], i) => { b.w = [x, r[5], 1, 0]; const e = i === 0 || i === 5 ? 0.7 : i === 1 || i === 4 ? 0.35 : 0, k = Math.sign(x) * e; return b.v(r[0] + r[3] * x, r[1] + y - low, r[2] + r[4] * x, r[3] * k, 1 - e * 0.4, r[4] * k); });
    if (old) for (let i = 0; i < 5; i++) b.face(old[i], row[i], row[i + 1], old[i + 1]); old = row;
  }
}
// The concrete under a track that goes over a bridge.
export function buildDeck(b, part, O) {
  const R = finer(part, 8, O); b.paint("#a9a69c", 0.9);
  strip(b, R, [[-2.05, -0.12], [-2.45, -0.12], [-2.45, -1.7], [2.45, -1.7], [2.45, -0.12], [2.05, -0.12]]);
}
// Pulls an open outline (x to the left, y up; turning with the clock seen from behind) along points.
export function strip(b, R, shape, pick) {
  for (let i = 0; i + 1 < R.length; i++) { const p = R[i], q = R[i + 1]; for (let j = 0; j + 1 < shape.length; j++) { pick?.(j); const [x, y] = shape[j], [u, v] = shape[j + 1]; b.quad([p[0] + p[3] * x, p[1] + y, p[2] + p[4] * x], [p[0] + p[3] * u, p[1] + v, p[2] + p[4] * u], [q[0] + q[3] * u, q[1] + v, q[2] + q[4] * u], [q[0] + q[3] * x, q[1] + y, q[2] + q[4] * x]); } }
}
const RAIL = [[-0.07, -0.168], [-0.012, -0.145], [-0.01, -0.05], [-0.036, -0.036], [-0.034, -0.004], [-0.026, 0], [0.026, 0], [0.034, -0.004], [0.036, -0.036], [0.01, -0.05], [0.012, -0.145], [0.07, -0.168]].reverse();
const FEW = [[0.06, -0.168], [0.03, -0.12], [0.036, 0], [-0.036, 0], [-0.03, -0.12], [-0.06, -0.168]];
export function buildRails(b, part, O) {
  if (part[0].stopA || part[0].stopB) stops(b, part, O);
  const R = finer(part, 4, O).filter((r) => part[0].own || Math.abs(r[7]) > 0.05);
  if (Math.abs(part[0].x[part[1]]) > 12) { for (const side of [-0.7525, 0.7525]) strip(b, R, FEW.map(([x, y]) => [x + side, y]), (j) => j === 2 ? b.paint("#c9cacb", 0.3, 1) : b.paint("#5d4638", 0.85, 0.2)); return; }
  for (const side of [-0.7525, 0.7525]) strip(b, R, RAIL.map(([x, y]) => [x + side, y]), (j) => j === 5 ? b.paint("#c9cacb", 0.3, 1) : j === 4 || j === 6 ? b.paint("#b3b4b4", 0.35, 0.9) : b.paint("#5d4638", 0.85, 0.2));
}
function stops(b, [t, i, j], O) {
  for (const [on, k, way] of [[t.stopA, 0, 1], [t.stopB, t.n - 1, -1]]) {
    if (!on || k < i || k > j) continue; const m = k + way, p = t.p, dx = p[m * 3] - p[k * 3], dz = p[m * 3 + 2] - p[k * 3 + 2], l = Math.hypot(dx, dz);
    b.at(new THREE.Matrix4().makeBasis(new THREE.Vector3(dz / l, 0, -dx / l), new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / l, 0, dz / l)).setPosition(p[k * 3] - O.x, p[k * 3 + 1] - O.y, p[k * 3 + 2] - O.z));
    b.paint("#c23a2e", 0.5); b.box(0, 1.0, 0.6, 2.5, 0.34, 0.2); b.paint("#f2f2ee", 0.5); for (const x of [-0.8, 0, 0.8]) b.box(x, 1.0, 0.72, 0.4, 0.34, 0.02); b.paint("#5a5f62", 0.5, 0.6); for (const x of [-0.75, 0.75]) { b.bar([x, -0.1, 0.6], [x, 1.1, 0.6], 0.16); b.bar([x, -0.1, -1.2], [x, 0.95, 0.5], 0.14); } b.at();
  }
}
export function sleeperGeometry(fine) {
  const b = new Build(); b.paint("#a8a297", 0.95);
  const Q = [[-1.3, 0.11, -0.185], [-0.55, 0.12, -0.162], [-0.3, 0.1, -0.185], [0.3, 0.1, -0.185], [0.55, 0.12, -0.162], [1.3, 0.11, -0.185]].filter((q, i) => fine || i !== 2 && i !== 3);
  b.loft(Q.map(([x, w, y]) => (fine ? [[x, -0.36, w + 0.03], [x, y - 0.02, w + 0.008], [x, y, w - 0.014], [x, y, -w + 0.014], [x, y - 0.02, -w - 0.008], [x, -0.36, -w - 0.03]] : [[x, -0.36, w + 0.03], [x, y, w], [x, y, -w], [x, -0.36, -w - 0.03]]).reverse()), null, true);
  for (const s of [-1, 1]) b.quad([s * 1.3, -0.42, 0.14 * s], [s * 1.3, -0.42, -0.14 * s], [s * 1.3, -0.185, -0.1 * s], [s * 1.3, -0.185, 0.1 * s]);
  b.paint("#3f3d3a", 0.6, 0.5); if (fine) for (const x of [-0.7525, 0.7525]) for (const k of [-1, 1]) { const u = x + k * 0.105, h = 0.0375, y = -0.13, o = -0.165, d = 0.06; b.quad([u - h, y, -d], [u - h, y, d], [u + h, y, d], [u + h, y, -d]); b.quad([u - h, o, -d], [u - h, y, -d], [u + h, y, -d], [u + h, o, -d]); b.quad([u - h, o, d], [u + h, o, d], [u + h, y, d], [u - h, y, d]); }
  return b.geometry();
}
// put(x, z): the list for the sleepers around that place.
export function placeSleepers(part, O, put) {
  const [t] = part, m = _m, R = finer(part, 3, O), low = (t.id % 9) * 0.003; if (R.length < 2) return; let k = Math.ceil(R[0][5] / 0.6 - 0.5);
  for (let i = 0; i + 1 < R.length; i++) {
    const p = R[i], q = R[i + 1], len = q[5] - p[5];
    for (; (k + 0.5) * 0.6 < q[5]; k++) {
      const u = ((k + 0.5) * 0.6 - p[5]) / len; if (u < 0) continue; const x = mix(p[7], q[7], u); if (!t.own && Math.abs(x) < 1.5) continue;
      const a = mix(p[3], q[3], u), c = mix(p[4], q[4], u), sl = (q[1] - p[1]) / len, y = mix(p[1], q[1], u) - low - rnd(k, t.id) * 0.004;
      put(mix(p[0], q[0], u), mix(p[2], q[2], u)).push(a, 0, c, 0, 0, 1, 0, 0, -c, sl, a, 0, mix(p[0], q[0], u), y, mix(p[2], q[2], u), 1);
    }
  }
}
const _m = new THREE.Matrix4();

// ---- the overhead line ----
const zig = (s) => (Math.abs(((s / SPAN) % 2 + 2) % 2 - 1) * 2 - 1) * 0.2, sag = (s) => { const t = (s / SPAN) - Math.floor(s / SPAN); return 7.1 - 3.2 * t * (1 - t); };
export class Wires {
  constructor() { this.P = []; this.R = []; this.I = []; }
  run(pts, w) {
    const n0 = this.P.length / 3;
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; for (const s of [-1, 1]) { this.P.push(...p); this.R.push(d[0] / l, d[1] / l, d[2] / l, s * w); } });
    for (let i = 0; i + 1 < pts.length; i++) { const k = n0 + i * 2; this.I.push(k, k + 1, k + 3, k, k + 3, k + 2); }
  }
  mesh(mat, O, uHigh) {
    if (!this.I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute("run", new THREE.BufferAttribute(new Float32Array(this.R), 4)); g.setIndex(this.I);
    const m = new THREE.Mesh(g, mat); m.position.copy(O); m.renderOrder = 3; m.matrixAutoUpdate = false; m.updateMatrix(); m.onBeforeRender = (r) => { uHigh.value = r.getDrawingBufferSize(_v).y; }; return m;
  }
}
const _v = new THREE.Vector2();
export function hangWires(w, part, O) {
  const t = part[0], turn = t.s[part[2]] >= t.s[part[1]] ? 1 : -1; let top = [], low = [], k = null; const flush = () => { if (top.length > 1) { w.run(low, 0.009); w.run(top, 0.008); } top = []; low = []; };
  for (const r of finer(part, 7, O)) {
    const [x, y, z, a, c, , s, off] = r, e = Math.abs(off) < 46 && (t.own || Math.abs(off) > 0.12); if (!e) { flush(); continue; }
    const j = zig(s) * turn; low.push([x + a * j, y + 5.5, z + c * j]); top.push([x + a * j * 0.3, y + sag(s), z + c * j * 0.3]);
    const d = Math.floor(s / (SPAN / 8)); if (k !== null && d !== k) w.run([low.at(-1), top.at(-1)], 0.004); k = d;
  }
  flush();
}

const STEEL = "#87938b", DARK = "#5f6a64";
function mast(b, x, h, y0 = -1.1) {
  b.paint("#a5a298", 0.95); b.box(x, y0 + 0.45, 0, 0.62, 0.9, 0.62, false); b.paint(STEEL, 0.55, 0.45);
  for (const k of [-0.1, 0.1]) b.box(x + k, (h + y0 + 0.9) / 2, 0, 0.022, h - y0 - 0.9, 0.2); b.box(x, (h + y0 + 0.9) / 2, 0, 0.18, h - y0 - 0.9, 0.016, false);
}
function pot(b, a, c) { b.paint("#6d4a38", 0.35); const m = [0, 1, 2].map((i) => (a[i] + c[i]) / 2); b.tube(a, c, 0.035, 6); for (let i = 1; i < 6; i++) { const t = i / 6, p = [0, 1, 2].map((k) => a[k] + (c[k] - a[k]) * t), q = [0, 1, 2].map((k) => a[k] + (c[k] - a[k]) * (t + 0.05)); b.tube(p, q, 0.075, 7, 0.06, true); } return m; }
// The arm that holds the wires of the track at x (rail height y), from a post at xm.
function arm(b, xm, x, y, s) {
  const d = Math.sign(x - xm), z = zig(s), L = Math.abs(x - xm), at = (l, h) => [xm + d * l, y + h, 0]; b.paint(DARK, 0.5, 0.5);
  const i0 = 0.16, i1 = 0.6; pot(b, at(i0, 6.95), at(i1, 6.98)); pot(b, at(i0, 5.9), at(i1, 6.02)); b.paint(STEEL, 0.45, 0.6);
  b.tube(at(i1, 6.98), at(L, 7.1), 0.026, 5); b.tube(at(i1, 6.02), at(L - 0.12, 7.06), 0.03, 5);
  const f = Math.min(L - 0.35, 1.25), r = z * d > 0 ? -1 : 1; b.tube(at(f * 0.75 + 0.1, 6.2), at(L + (r > 0 ? 0.75 : 0.1), 5.98), 0.02, 5); b.tube(at(L + (r > 0 ? 0.7 : -0.75), 5.98), [x + z, y + 5.53, 0], 0.012, 4);
}
export function buildMasts(b, tracks, platforms, s, frame, hall) {
  const near = tracks.at(s, 44), y0 = near.find((t) => t.t.own)?.y ?? 0, T = []; for (const t of near) if (Math.abs(t.y - y0) < 2.6 && (!T.length || t.x - T.at(-1).x > 1.7)) T.push({ x: t.x, y: t.y - y0 }); else if (t.t.own && T.length) T[T.length - 1] = { x: 0, y: 0 };
  if (!T.length) return; b.at(frame); const groups = [[T[0]]]; for (const t of T.slice(1)) t.x - groups.at(-1).at(-1).x > 15 || hall?.some((h) => h < t.x && h > groups.at(-1).at(-1).x) ? groups.push([t]) : groups.at(-1).push(t);
  const free = (x) => Math.min(...near.map((t) => Math.abs(t.x - x))) > 2.1, foot = (x) => platforms(x) ? 0.05 : -1.1;
  // On a platform the post stands well behind the edge.
  const out = (x, d) => { let p = x + d * 2.9; if (platforms(p)) p = x + d * 3.7; return p; };
  for (const g of groups) {
    const a = g[0].x, c = g.at(-1).x, mine = g.some((t) => t.x === 0);
    if (g.length <= 2 && c - a < 6.2 && !(hall && a > hall[0] && c < hall[1])) {
      let side = mine || a > 0 ? 1 : -1; if (!free(out(side > 0 ? c : a, side))) side = -side; const xm = out(side > 0 ? c : a, side); if (!free(xm)) continue;
      if (g.length === 1) { mast(b, xm, 7.9, foot(xm)); arm(b, xm, a, g[0].y, s); continue; }
      const far = side > 0 ? a : c, end = far + side * -0.4; mast(b, xm, 9.1, foot(xm)); b.paint(STEEL, 0.5, 0.5);
      b.bar([xm, 7.75, 0.09], [end, 7.75, 0.09], 0.07, 0.16, true); b.bar([xm, 7.75, -0.09], [end, 7.75, -0.09], 0.07, 0.16, true); b.tube([xm, 8.95, 0], [mix(xm, end, 0.72), 7.85, 0], 0.022, 5); b.tube([xm, 8.95, 0], [mix(xm, end, 0.36), 7.85, 0], 0.018, 5);
      for (const t of g) { const xp = t.x + side * 1.55; if (Math.abs(xp - xm) < 1.6) { arm(b, xm, t.x, t.y, s); continue; } b.paint(STEEL, 0.5, 0.5); b.bar([xp, 7.8, 0], [xp, 5.7, 0], 0.09, 0.09, true); arm(b, xp, t.x, t.y, s); }
      continue;
    }
    // In a hall the beam hangs between its posts.
    const inside = hall && a > hall[0] && c < hall[1];
    const legs = inside ? [...hall] : [out(a, -1), out(c, 1)].filter(free); let last = a; for (let i = 1; !inside && i < g.length; i++) { const u = g[i - 1].x, v = g[i].x; if (v - u > 5.6 && (u - last > 9 || v - u > 8) && c - u > 5) { legs.push((u + v) / 2); last = u; } }
    legs.sort((p, q) => p - q); const l = Math.min(legs[0], a - 1.5), r = Math.max(legs.at(-1), c + 1.5); if (!inside) for (const x of legs) mast(b, x, 8.35, foot(x));
    b.paint(STEEL, 0.5, 0.5); for (const z of [-0.16, 0.16]) { b.bar([l, 8.3, z], [r, 8.3, z], 0.07, 0.07, true); b.bar([l, 7.65, z], [r, 7.65, z], 0.07, 0.07, true); }
    const n = Math.round((r - l) / 1.3); for (let i = 0; i < n; i++) { const p = mix(l, r, i / n), q = mix(l, r, (i + 1) / n); for (const z of [-0.16, 0.16]) b.bar([p, i % 2 ? 8.3 : 7.65, z], [q, i % 2 ? 7.65 : 8.3, z], 0.03); }
    for (const t of g) { const k = legs.reduce((m, x) => Math.abs(x - t.x) < Math.abs(m - t.x) ? x : m), d = k > t.x ? 1 : -1; if (Math.abs(k - t.x) < 3.3) { arm(b, k, t.x, t.y, s); continue; } b.paint(STEEL, 0.5, 0.5); b.bar([t.x + d * 1.5, 7.7, 0], [t.x + d * 1.5, 5.75, 0], 0.09, 0.09, true); arm(b, t.x + d * 1.5, t.x, t.y, s); }
  }
}
