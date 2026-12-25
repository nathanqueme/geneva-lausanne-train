// Roads, bridges and the cars on them.
import * as THREE from "three";
import { U, clamp, mix, smooth, outdoors, rnd } from "../core.js";
import { Build, finish } from "./geo.js";
import { PART, share, strip } from "./tracks.js";

export class Roads {
  constructor(line, near, tracks, buf) {
    this.line = line; this.tracks = tracks; this.parts = Array.from({ length: tracks.count }, () => []); this.all = []; this.knots = new Map(); const v = new DataView(buf), key = (r, i) => Math.round(r.p[i * 3] * 2) + "," + Math.round(r.p[i * 3 + 2] * 2);
    for (let o = 0; o < buf.byteLength;) {
      const n = v.getUint16(o, true), f = v.getUint8(o + 2), w = v.getUint8(o + 3) / 10, p = new Float32Array(buf.slice(o + 4, o + 4 + n * 12)); o += 4 + n * 12;
      const r = { p, n, cls: f & 7, bridge: !!(f & 8), w, half: w / 2, id: this.all.length, ...near.along(p), len: new Float32Array(n), lift: new Float32Array(n) }; for (let i = 1; i < n; i++) r.len[i] = r.len[i - 1] + Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 2] - p[i * 3 - 1]);
      this.all.push(r); for (const e of [0, n - 1]) { const k = key(r, e); (this.knots.get(k) ?? this.knots.set(k, []).get(k)).push([r, e]); }
    }
    this.ends = (r, e) => this.knots.get(key(r, e)).filter(([q]) => q !== r);
    const rail = (s) => { const q = clamp(s / line.ds, 0, line.n - 1.001), i = Math.floor(q); return mix(line.p[i * 3 + 1], line.p[i * 3 + 4], q - i); };
    for (const r of this.all) {
      const { p, n } = r;
      if (r.bridge) continue;
      // The way up to a bridge starts at its height.
      for (const e of [0, n - 1]) { const b = this.ends(r, e).find(([q]) => q.bridge); if (!b) continue; const d = b[0].p[b[1] * 3 + 1] - p[e * 3 + 1]; if (Math.abs(d) > 0.05 && Math.abs(d) < 9) for (let i = 0; i < n; i++) p[i * 3 + 1] += d * (1 - smooth(0, clamp(Math.abs(d) * 14, 20, 90), Math.abs(r.len[i] - r.len[e]))); }
      // A road that meets the tracks at their height goes under them.
      for (let i = 0; i < n; i++) if (Math.abs(r.x[i]) < 34) { const y = rail(r.s[i]), a = Math.abs(r.x[i]); if (p[i * 3 + 1] > y - 4.6 && p[i * 3 + 1] < y + 4) { const over = r.x.some((x, k) => k && x * r.x[k - 1] < 0 && Math.abs(r.s[k] - r.s[i]) < 45); if (over || a < 5) { r.dips = true; const k = 1 - smooth(8, 26, a); p[i * 3 + 1] = mix(p[i * 3 + 1], Math.min(p[i * 3 + 1], y - 6.6), k); } } }
    }
    for (const r of this.all) { r.side = new Float32Array(n2(r)); for (let i = 0; i < r.n; i++) { const a = Math.max(0, i - 1) * 3, b = Math.min(r.n - 1, i + 1) * 3, x = r.p[b] - r.p[a], z = r.p[b + 2] - r.p[a + 2], l = Math.hypot(x, z) || 1; r.side[i * 2] = z / l; r.side[i * 2 + 1] = -x / l; } share(this.parts, r, tracks.count); }
  }
  // Points of a part as `strip` likes them.
  points([r, a, b], O, lift = 0) { const R = []; for (let i = a; i <= b; i++) R.push([r.p[i * 3] - O.x, r.p[i * 3 + 1] - O.y + lift, r.p[i * 3 + 2] - O.z, r.side[i * 2], r.side[i * 2 + 1], r.len[i], r.s[i], r.x[i]]); return R; }
  build(part, { tar, solid, glass }, O, ground) {
    const [r, a, b] = part, R = this.points(part, O), h = r.half, G = (x, z, d) => { const g = ground?.(x + O.x, z + O.z); return Number.isFinite(g) ? g - O.y : d; }, k = r.cls === 3 ? 2 : r.cls ? 1 : 3; let old = null;
    if (r.w < 1 || !R.length) return;
    // Never under the ground: the whole width is lifted, and the cars with it.
    R.forEach((p, i) => { if (r.dips && Math.abs(p[7]) < 26) return; const up = Math.max(...[h, 0, -h].map((u) => G(p[0] + p[3] * u, p[2] + p[4] * u, -1e9))) + 0.05 - p[1]; if (up > 0 && up < 3) { p[1] += up; r.lift[a + i] = up; } });
    if (r.lift[a] || r.lift[b]) for (let k = 0; k < 2; k++) for (let i = 1; i + 1 < R.length; i++) { const m = (R[i - 1][1] + R[i + 1][1]) / 2; if (m > R[i][1]) { r.lift[a + i] += m - R[i][1]; R[i][1] = m; } }
    tar.at().paint(r.cls === 3 ? "#6d6d70" : "#747373");
    for (let i = 0; i < R.length; i++) {
      const p = R[i], row = [h, 0, -h].map((u) => { tar.w = [u, p[5], k, h]; return tar.v(p[0] + p[3] * u, p[1] + 0.09, p[2] + p[4] * u, 0, 1, 0); });
      if (old) { tar.face(old[1], row[1], row[0], old[0]); tar.face(old[2], row[2], row[1], old[1]); } old = row;
    }
    if (!r.bridge) {
      // Soft shoulders, so that the edge never floats.
      const gap = Math.max(...R.map((p) => p[1] - G(p[0], p[2], p[1]))); solid.at().paint(gap > 0.7 ? "#6f7a4c" : "#6d6a5f", 1); for (let i = 0; i + 1 < R.length; i++) for (const d of [1, -1]) { const p = R[i], q = R[i + 1], e = (t) => { const f = Math.max(0.5, t[1] - G(t[0], t[2], t[1]) + 0.6), o = d * (h + Math.min(f * 1.3, 7)); return [[t[0] + t[3] * d * h, t[1] + 0.08, t[2] + t[4] * d * h], [t[0] + t[3] * o, t[1] - f, t[2] + t[4] * o]]; }, [A, B] = e(p), [C, D] = e(q); d > 0 ? solid.quad(A, C, D, B) : solid.quad(B, D, C, A); }
      if (r.cls === 3) this.rail(solid, R, [h + 0.25, -h - 0.25], 4); return;
    }
    // A bridge: a plate with an edge beam, a railing, posts under it where no track is.
    const t = r.cls ? 1.05 : 0.75, H = h + 0.55; solid.at().paint("#b3b0a6", 0.9); strip(solid, R, [[h - 0.05, 0.09], [h - 0.05, 0.3], [H, 0.3], [H, -0.35], [H - 0.35, -0.45], [h * 0.55, -t], [-h * 0.55, -t], [-H + 0.35, -0.45], [-H, -0.35], [-H, 0.3], [-h + 0.05, 0.3], [-h + 0.05, 0.09]]);
    if (r.cls === 3) this.rail(solid, R, [h - 0.1, -h + 0.1], 4, 0.3);
    solid.at().paint("#6f7b78", 0.5, 0.5); for (const u of [H - 0.2, -H + 0.2]) {
      const P = (p, y) => [p[0] + p[3] * u, p[1] + 0.3 + y, p[2] + p[4] * u]; for (let i = 0; i + 1 < R.length; i++) { const p = R[i], q = R[i + 1]; for (const y of [0.35, 0.68]) solid.bar(P(p, y), P(q, y), 0.03, 0.05); solid.bar(P(p, 1.05), P(q, 1.05), 0.07, 0.06); const m = Math.max(1, Math.round((q[5] - p[5]) / 2)); for (let j = 0; j < m; j++) { const c = p.map((v, n) => mix(v, q[n], j / m)); solid.bar(P(c, 0), P(c, 1.05), 0.05); } }
    }
    const last = r.len[r.n - 1], post = (d, wide) => {
      let i = 1; while (i < r.n - 1 && r.len[i] < d) i++; if (i - 1 < a || i - 1 >= b) return; const f = clamp((d - r.len[i - 1]) / (r.len[i] - r.len[i - 1] || 1)), p = R[i - 1 - a].map((v, n) => mix(v, R[i - a][n], f)), y1 = p[1] - t + 0.1, y0 = Math.min(y1 - 1, G(p[0], p[2], y1 - 6)) - 0.8;
      if (y1 - y0 < 2.2 || (Math.abs(p[7]) < 60 && this.tracks.room(p[6], p[7]) < (wide ? 3.1 : 2.6 + (h > 4 ? h * 0.6 : 0.4)))) return; solid.paint("#a7a499", 0.92);
      if (wide) solid.bar([p[0] + p[3] * h, (y0 + y1) / 2, p[2] + p[4] * h], [p[0] - p[3] * h, (y0 + y1) / 2, p[2] - p[4] * h], 0.9, y1 - y0, true); else for (const u of h > 3 ? [-h * 0.5, h * 0.5] : [0]) solid.tube([p[0] + p[3] * u, y0, p[2] + p[4] * u], [p[0] + p[3] * u, y1, p[2] + p[4] * u], 0.42, 12);
    };
    post(0.6, true); post(last - 0.6, true); const m = Math.round(last / 19); for (let i = 1; i < m; i++) post(last * i / m, false);
    // Where nothing continues it, the deck runs out into the ground.
    for (const [e, i, d] of [[0, a, -1], [r.n - 1, b, 1]]) if (i === e && !this.ends(r, e).length) { const p = R[i - a], x = -p[4] * d, z = p[3] * d, Q = [0, 14].map((l) => [p[0] + x * l, p[1] - l * 0.11, p[2] + z * l, p[3], p[4], p[5] + l * d]); if (d < 0) Q.reverse(); let o = null; tar.paint("#747373"); for (const q of Q) { const row = [h, -h].map((u) => { tar.w = [u, q[5], k, h]; return tar.v(q[0] + q[3] * u, q[1] + 0.09, q[2] + q[4] * u, 0, 1, 0); }); if (o) tar.face(o[1], row[1], row[0], o[0]); o = row; } solid.paint("#77805a", 1); strip(solid, Q, [[h + 4, -3.4], [h, 0.06]]); strip(solid, Q, [[-h, 0.06], [-h - 4, -3.4]]); }
  }
  rail(b, R, sides, gap, y = 0) {
    b.at().paint("#a9b0b2", 0.4, 0.7);
    for (const u of sides) { const d = -Math.sign(u), P = (p, h, o = 0) => [p[0] + p[3] * (u + o), p[1] + y + h, p[2] + p[4] * (u + o)]; for (let i = 0; i + 1 < R.length; i++) { const p = R[i], q = R[i + 1]; for (const [h0, o0, h1, o1] of [[0.45, 0, 0.53, 0.07 * d], [0.53, 0.07 * d, 0.6, 0.02 * d], [0.6, 0.02 * d, 0.68, 0.07 * d], [0.68, 0.07 * d, 0.76, 0]]) b.sheet(P(p, h0, o0), P(q, h0, o0), P(q, h1, o1), P(p, h1, o1)); const m = Math.max(1, Math.round((q[5] - p[5]) / gap)); for (let j = 0; j < m; j++) { const c = p.map((v, n) => mix(v, q[n], j / m)); b.bar(P(c, -0.2, -0.06 * d), P(c, 0.74, -0.06 * d), 0.06, 0.1); } } }
  }
}
const n2 = (r) => r.n * 2;

// ---- cars ----
const GLASS = "#1b242b", BLACK = "#17191b";
function wheels(b, zs, w, r = 0.33) { for (const z of zs) for (const d of [-1, 1]) { b.paint("#191a1b", 0.9); b.tube([d * (w - 0.2), r, z], [d * w, r, z], r, 14, r, true); b.paint("#b9bec2", 0.35, 0.7); b.tube([d * w, r, z], [d * (w + 0.012), r, z], r * 0.62, 10, r * 0.55, true); } }
// Half outlines per place along the car: [z, half width below, half width at the belt, bottom, belt height]; and a cabin of glass [z, half width, height] over it.
function car(b, { body, cabin, belt, wheel, w, lights, r = 0.33 }) {
  const PAINT = "#ffffff", side = (z, a, c, y0, y1) => [[a * 0.9, y0], [a, y0 + 0.1], [c * 1.01, (y0 + y1) * 0.52], [c, y1 - 0.1], [c * 0.93, y1 - 0.015], [c * 0.5, y1 + 0.015], [-c * 0.5, y1 + 0.015], [-c * 0.93, y1 - 0.015], [-c, y1 - 0.1], [-c * 1.01, (y0 + y1) * 0.52], [-a, y0 + 0.1], [-a * 0.9, y0]].map(([x, y]) => [x, y, z]);
  const paint = () => { b.paint(PAINT, 0.28, 0.25); b.f[3] = 255; }; paint(); b.loft(body.map((q) => side(...q)), (i, j) => { if (j === 11 || j === 0 || j === 10) b.paint(BLACK, 0.8); else paint(); });
  for (const [q, d] of [[side(...body[0]), 0], [side(...body.at(-1)), 1]]) { paint(); const m = b.v(0, (q[0][1] + q[5][1]) / 2, q[0][2], 0, 0, d ? 1 : -1), I = q.map((p) => b.v(...p, 0, 0, d ? 1 : -1)); I.forEach((_, i) => { const n = I[(i + 1) % 12]; d ? b.tri(m, I[i], n) : b.tri(m, n, I[i]); }); }
  const top = ([z, a, y]) => { const lo = belt - 0.03, t = clamp((y - lo) / 0.6), n = mix(a, a * 0.8, t); return [[a, lo], [n + 0.015, y - 0.06], [n * 0.86, y - 0.005], [n * 0.4, y + 0.02], [-n * 0.4, y + 0.02], [-n * 0.86, y - 0.005], [-n - 0.015, y - 0.06], [-a, lo]].map(([x, h]) => [x, Math.max(lo, h), z]); };
  b.loft(cabin.map(top), (i, j) => { if (j === 7) return false; const roof = j > 0 && j < 6 && i > 0 && i < cabin.length - 2; roof ? paint() : b.paint(GLASS, 0.08, 0.3); }, true);
  // Pillars.
  paint(); for (let i = 1; i < cabin.length - 1; i++) for (const d of [0, 7]) { const T = top(cabin[i]), p = T[d], q = T[d ? 6 : 1], o = d ? -0.012 : 0.012; b.bar([p[0] + o, p[1], p[2]], [q[0] + o, q[1], q[2]], 0.02, 0.09); }
  wheels(b, wheel, w, r); b.paint(BLACK, 0.95); for (const z of wheel) for (const d of [-1, 1]) b.tube([d * (w - 0.24), r + 0.02, z], [d * (w - 0.012), r + 0.02, z], r + 0.075, 14, r + 0.075, true);
  const [f, k, yf, yb, wf] = lights; b.paint("#fdf8e8", 0.2, 0, 0.94); for (const d of [-1, 1]) b.box(d * wf, yf, f, 0.36, 0.13, 0.05); b.paint("#c3151b", 0.3, 0, 0.8); for (const d of [-1, 1]) b.box(d * wf, yb, -k, 0.3, 0.15, 0.05); b.paint("#e8e8e4", 0.5); b.box(0, 0.42, f + 0.02, 0.5, 0.11, 0.02); b.box(0, 0.5, -k - 0.02, 0.5, 0.11, 0.02);
}
const SHAPES = [
  // A small one, a saloon, an estate, a high one.
  (b) => car(b, { w: 0.86, belt: 0.92, wheel: [1.25, -1.2], lights: [1.93, 1.9, 0.66, 0.78, 0.55], body: [[-1.92, 0.72, 0.7, 0.32, 0.8], [-1.84, 0.82, 0.8, 0.26, 0.92], [-1.2, 0.86, 0.86, 0.24, 0.95], [0.4, 0.87, 0.87, 0.24, 0.95], [1.1, 0.86, 0.84, 0.24, 0.9], [1.75, 0.8, 0.74, 0.26, 0.76], [1.95, 0.66, 0.6, 0.32, 0.64]], cabin: [[-1.88, 0.72, 0.94], [-1.5, 0.76, 1.4], [-0.7, 0.78, 1.48], [0.15, 0.78, 1.45], [1.12, 0.74, 0.93]] }),
  (b) => car(b, { w: 0.9, belt: 0.9, wheel: [1.42, -1.4], lights: [2.27, 2.3, 0.64, 0.8, 0.6], body: [[-2.32, 0.72, 0.74, 0.34, 0.82], [-2.22, 0.86, 0.84, 0.26, 0.92], [-1.4, 0.9, 0.9, 0.22, 0.94], [0.5, 0.91, 0.91, 0.22, 0.93], [1.3, 0.9, 0.86, 0.22, 0.86], [2.05, 0.84, 0.78, 0.26, 0.74], [2.3, 0.68, 0.62, 0.32, 0.62]], cabin: [[-1.85, 0.74, 0.92], [-1.05, 0.77, 1.36], [-0.3, 0.79, 1.43], [0.3, 0.79, 1.4], [1.3, 0.76, 0.88]] }),
  (b) => car(b, { w: 0.91, belt: 0.94, wheel: [1.42, -1.38], lights: [2.27, 2.3, 0.66, 0.86, 0.6], body: [[-2.32, 0.76, 0.78, 0.34, 0.86], [-2.24, 0.87, 0.86, 0.26, 0.96], [-1.4, 0.91, 0.91, 0.22, 0.97], [0.5, 0.92, 0.92, 0.22, 0.96], [1.3, 0.9, 0.87, 0.22, 0.89], [2.05, 0.84, 0.79, 0.26, 0.76], [2.3, 0.68, 0.62, 0.32, 0.64]], cabin: [[-2.26, 0.78, 0.96], [-1.95, 0.79, 1.4], [-0.9, 0.8, 1.49], [0.25, 0.8, 1.45], [1.25, 0.77, 0.91]] }),
  (b) => car(b, { w: 0.94, belt: 1.06, r: 0.37, wheel: [1.4, -1.35], lights: [2.17, 2.2, 0.82, 0.98, 0.62], body: [[-2.22, 0.78, 0.8, 0.42, 0.98], [-2.12, 0.9, 0.88, 0.34, 1.08], [-1.3, 0.94, 0.94, 0.3, 1.1], [0.5, 0.95, 0.95, 0.3, 1.09], [1.3, 0.93, 0.9, 0.3, 1.02], [2.0, 0.87, 0.82, 0.34, 0.92], [2.2, 0.72, 0.66, 0.42, 0.78]], cabin: [[-2.14, 0.8, 1.08], [-1.85, 0.82, 1.58], [-0.9, 0.83, 1.68], [0.2, 0.83, 1.64], [1.15, 0.8, 1.04]] }),
  // A van, a lorry with a box, an articulated lorry.
  (b) => { car(b, { w: 0.98, belt: 1.15, r: 0.36, wheel: [1.75, -1.55], lights: [2.7, 2.72, 0.85, 1.1, 0.68], body: [[-2.72, 0.96, 0.96, 0.4, 1.15], [-2.68, 0.98, 0.98, 0.32, 1.18], [1.2, 0.99, 0.99, 0.3, 1.18], [2.1, 0.96, 0.94, 0.3, 1.14], [2.6, 0.9, 0.84, 0.36, 1.0], [2.73, 0.74, 0.7, 0.42, 0.86]], cabin: [[-2.7, 0.97, 1.2], [-2.66, 0.97, 2.2], [0.4, 0.97, 2.28], [1.35, 0.95, 2.2], [2.2, 0.9, 1.15]] }); b.paint("#ffffff", 0.35, 0.1); b.f[3] = 255; b.box(0, 1.64, -1.25, 1.93, 0.96, 2.86); },
  (b) => { lorryCab(b, 2.6); b.paint("#e9e9e4", 0.5); b.box(0, 2.2, -1.4, 2.45, 2.6, 6.3); b.paint("#ffffff", 0.45); b.f[3] = 255; for (const d of [-1, 1]) b.box(d * 1.232, 2.35, -1.4, 0.012, 1.0, 5.0); b.paint("#2a2c2e", 0.9); b.box(0, 0.75, -1.0, 0.9, 0.3, 7); wheels(b, [2.9, -3.0], 1.2, 0.48); tail(b, -4.56); },
  (b) => { lorryCab(b, 6.6); b.paint("#f0efe9", 0.5); b.box(0, 2.45, -1.3, 2.5, 2.85, 13.2); b.paint("#ffffff", 0.45); b.f[3] = 255; for (const d of [-1, 1]) b.box(d * 1.256, 2.7, -1.6, 0.012, 1.3, 9.6); b.paint("#2a2c2e", 0.9); b.box(0, 0.85, -0.6, 1.0, 0.3, 14.4); b.paint("#55595c", 0.8); for (const d of [-1, 1]) b.box(d * 1.18, 0.75, -0.2, 0.05, 0.6, 6); wheels(b, [6.9, 3.6, -4.0, -5.2, -6.4], 1.22, 0.48); tail(b, -7.92); },
];
function tail(b, z) { b.paint("#c3151b", 0.3, 0, 0.8); for (const d of [-1, 1]) b.box(d * 0.95, 0.95, z, 0.4, 0.16, 0.04); b.paint("#2a2c2e", 0.9); b.box(0, 0.7, z + 0.08, 2.3, 0.16, 0.1); }
function lorryCab(b, z) {
  const S = (a, y0, y1, w) => [[w * 0.96, y0], [w, y0 + 0.1], [w, y1 - 0.2], [w * 0.88, y1], [-w * 0.88, y1], [-w, y1 - 0.2], [-w, y0 + 0.1], [-w * 0.96, y0]].map(([x, y]) => [x, y, a]), P = () => { b.paint("#ffffff", 0.35, 0.15); b.f[3] = 255; }; P();
  const R = [S(z - 0.55, 0.5, 3.0, 1.2), S(z + 0.9, 0.45, 3.05, 1.22), S(z + 1.35, 0.45, 2.9, 1.2), S(z + 1.62, 0.5, 2.3, 1.14)]; b.loft(R); const q = R.at(-1), m = b.v(0, 1.4, q[0][2], 0, 0, 1), I = q.map((p) => b.v(...p, 0, 0, 1)); I.forEach((_, i) => b.tri(m, I[i], I[(i + 1) % 8])); const k = R[0], n = b.v(0, 1.4, k[0][2], 0, 0, -1), J = k.map((p) => b.v(...p, 0, 0, -1)); J.forEach((_, i) => b.tri(n, J[(i + 1) % 8], J[i]));
  b.paint(GLASS, 0.08, 0.3); b.quad([-1.05, 1.62, z + 1.66], [1.05, 1.62, z + 1.66], [1.0, 2.55, z + 1.545], [-1.0, 2.55, z + 1.545]); for (const d of [-1, 1]) { b.box(d * 1.215, 2.0, z + 0.75, 0.03, 0.72, 0.85); b.paint(BLACK, 0.6); b.box(d * 1.38, 2.05, z + 1.45, 0.2, 0.6, 0.1); b.paint(GLASS, 0.08, 0.3); } b.paint("#26292c", 0.7); b.box(0, 0.62, z + 1.6, 2.25, 0.34, 0.16); b.box(0, 1.2, z + 1.63, 1.6, 0.4, 0.05); b.paint("#fdf8e8", 0.2, 0, 0.94); for (const d of [-1, 1]) b.box(d * 0.88, 0.78, z + 1.69, 0.38, 0.17, 0.04);
}
const LOADS = ["#f1f0ea", "#c23a30", "#2f6fa8", "#d9a321", "#3f8757", "#e4e6e6"].map((h) => new THREE.Color(h)), HUES = ["#e9eaea", "#e9eaea", "#1c1e21", "#1c1e21", "#8d9398", "#5b6167", "#5b6167", "#1f3a63", "#8f1f24", "#2d5a86", "#b7a988", "#39503f", "#c9cdd0"], LONG = [3.9, 4.6, 4.6, 4.4, 5.5, 9.2, 16], FAR = 1500;

export class Traffic {
  constructor(roads, scene, many = 130) {
    this.roads = roads; this.cars = []; this.mix = []; this.part = -1;
    // The last byte of `fin` says where the colour of the car goes; the lamps shine when it is dark.
    const mat = outdoors(new THREE.MeshStandardMaterial({ vertexColors: true }), (s) => {
      finish(s); s.vertexShader = s.vertexShader.replace("#include <color_vertex>", "vColor = color; \n#ifdef USE_INSTANCING_COLOR\n vColor.rgb *= mix(vec3(1.0), sqrt(instanceColor.rgb), fin.w);\n#endif");
      s.fragmentShader = s.fragmentShader.replace(" * vFin.w * uNight", " * 0.04 * uNight");
    }, "car"); this.group = new THREE.Group(); scene.add(this.group);
    this.meshes = SHAPES.map((f, i) => { const b = new Build(); f(b); const m = new THREE.InstancedMesh(b.geometry(), mat, i > 4 ? 26 : 60); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.setColorAt(0, new THREE.Color()); this.group.add(m); return m; });
    for (let i = 0; i < many; i++) this.cars.push({ on: null, id: i, hue: new THREE.Color(HUES[rnd(i, 3) * HUES.length | 0]) });
  }
  pick(c) {
    // Roads with much traffic are chosen more often.
    if (!this.mix.length) return; let r = Math.random() * this.mix.at(-1).t; const e = this.mix.find((m) => m.t >= r) ?? this.mix[0], [w, a, b] = e.part; c.on = w; c.way = w.cls === 3 || Math.random() < 0.5 ? 1 : -1; c.at = mix(w.len[a], w.len[b], Math.random()); const slow = Math.random();
    c.kind = w.cls === 3 ? (slow < 0.09 ? 6 : slow < 0.14 ? 5 : slow < 0.24 ? 4 : Math.random() * 4 | 0) : slow < 0.04 ? 5 : slow < 0.14 ? 4 : Math.random() * 4 | 0; c.tone = c.kind > 4 ? LOADS[Math.random() * 6 | 0] : c.hue; c.fast = w.cls === 3 && c.kind < 5 && Math.random() < 0.45; this.pace(c);
    for (const o of this.cars) if (o !== c && o.on === w && o.way === c.way && o.fast === c.fast && Math.abs(o.at - c.at) < 9 + (LONG[c.kind] + LONG[o.kind]) / 2) { c.on = null; return; }
  }
  pace(c) { const w = c.on, h = w.half; c.v = w.cls === 3 ? (c.fast ? 32 : 24.5) : w.cls === 2 ? 14 : 13; c.off = w.cls === 3 ? (c.fast ? 3.1 : -0.55) : -h * 0.5; }
  next(c) {
    const w = c.on, e = c.way > 0 ? w.n - 1 : 0, g = (r, i, d) => { const j = clamp(i + d, 0, r.n - 1), x = (r.p[j * 3] - r.p[i * 3]) * (j === i ? 0 : 1), z = r.p[j * 3 + 2] - r.p[i * 3 + 2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; }, a = g(w, e, -c.way); let best = null, top = 0.45;
    for (const [r, i] of this.roads.ends(w, e)) { const d = i ? -1 : 1; if (r.cls === 3 && d < 0) continue; if (w.cls === 3 !== (r.cls === 3)) continue; const q = g(r, i, d), k = -(q[0] * a[0] + q[1] * a[1]) + Math.random() * 0.1; if (k > top) { top = k; best = [r, d]; } }
    if (!best) { c.on = null; return; } const over = c.way > 0 ? c.at - w.len[w.n - 1] : -c.at; c.on = best[0]; c.way = best[1]; c.at = c.way > 0 ? over : c.on.len[c.on.n - 1] - over; this.pace(c);
  }
  update(eye, s, dt) {
    const part = clamp(Math.floor(s / PART), 0, this.roads.parts.length - 1), fresh = Math.abs(part - this.part) > 3;
    if (part !== this.part) { this.part = part; let t = 0; this.mix = []; for (let k = Math.max(0, part - 4); k < Math.min(this.roads.parts.length, part + 7); k++) for (const p of this.roads.parts[k]) { if (p[0].cls < 1) continue; const l = p[0].len[p[2]] - p[0].len[p[1]]; t += l * [0, 1, 1.8, 5][p[0].cls]; this.mix.push({ part: p, t }); } this.want = Math.min(this.cars.length, t / 90); }
    dt = Math.min(dt, 0.2); for (const m of this.meshes) m.count = 0;
    for (const c of this.cars) {
      if (fresh) c.on = null; if (!c.on) { if (c.id < this.want) this.pick(c); if (!c.on) continue; c.new = !fresh; }
      c.at += c.v * c.way * dt; if (c.at < 0 || c.at > c.on.len[c.on.n - 1]) { this.next(c); if (!c.on) continue; }
      const r = c.on; let i = c.i ?? 0; if (i > r.n - 2) i = 0; while (i < r.n - 2 && r.len[i + 1] < c.at) i++; while (i > 0 && r.len[i] > c.at) i--; c.i = i; const t = clamp((c.at - r.len[i]) / (r.len[i + 1] - r.len[i] || 1)), a = i * 3, b = a + 3, p = r.p, o = c.off * c.way, sx = mix(r.side[i * 2], r.side[i * 2 + 2], t), sz = mix(r.side[i * 2 + 1], r.side[i * 2 + 3], t), x = mix(p[a], p[b], t) + sx * o, y = mix(p[a + 1] + r.lift[i], p[b + 1] + r.lift[i + 1], t) + 0.1, z = mix(p[a + 2], p[b + 2], t) + sz * o, d = Math.hypot(x - eye.x, z - eye.z);
      if (d > FAR || (c.new && d < 160)) { c.on = null; continue; } c.new = false;
      const m = this.meshes[c.kind], n = m.count; if (n >= m.instanceMatrix.count) continue; const e = m.instanceMatrix.array, k = n * 16, l = r.len[i + 1] - r.len[i] || 1, w = c.way, fx = -sz * w, fz = sx * w, up = (p[b + 1] - p[a + 1]) / l * w;
      e[k] = sx * w; e[k + 1] = 0; e[k + 2] = sz * w; e[k + 3] = 0; e[k + 4] = -fx * up; e[k + 5] = 1; e[k + 6] = -fz * up; e[k + 7] = 0; e[k + 8] = fx; e[k + 9] = up; e[k + 10] = fz; e[k + 11] = 0; e[k + 12] = x - this.group.position.x; e[k + 13] = y - this.group.position.y; e[k + 14] = z - this.group.position.z; e[k + 15] = 1; m.setColorAt(n, c.tone); m.count++;
    }
    for (const m of this.meshes) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
}
