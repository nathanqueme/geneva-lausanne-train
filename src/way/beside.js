// Signals, kilometre plates, boxes, walls and fences beside the tracks.
import { rnd } from "../core.js";
import { canvas, picture } from "./geo.js";
import { frameAt } from "./stations.js";
import { L as WHERE } from "../lines.js";

const digits = "0123456789.km";
export const numbers = () => picture(canvas(1024, 128, (g) => { g.fillStyle = "#f4f4ef"; g.fillRect(0, 0, 1024, 128); g.fillStyle = "#15171a"; g.font = "700 108px 'Helvetica Neue',Helvetica,Arial,'Liberation Sans',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; [...digits].forEach((c, i) => g.fillText(c, 39 + i * 78, 70)); }));
const write = (p, m, text, x, y, z, h, back = false) => { const w = h * 0.6, k = back ? -1 : 1; [...text].forEach((c, i) => { const j = digits.indexOf(c); if (j >= 0) p.add(m, x + k * (i - (text.length - 1) / 2) * w, y, z, w / 2, h / 2, [j * 78 / 1024, 0, (j + 1) * 78 / 1024, 1], back); }); };

// Walls against the noise at a few built-up places: [from, to, side].
const WALLS = WHERE.rivers ? [] : [[4960, 5260, 1], [8900, 9180, 1], [14020, 14260, 1], [21060, 21380, 1], [26980, 27230, 1], [34120, 34330, 1], [46880, 47160, 1], [50520, 50800, 1], [55050, 55260, 1], [57150, 57420, 1], [58450, 58700, 1], [8780, 8860, -1], [49500, 49610, -1]];
const FENCES = WHERE.rivers ? [] : [[2300, 2700, -1], [6900, 7400, 1], [12500, 13100, -1], [15600, 16200, 1], [24400, 25000, 1], [30500, 31200, 1], [39500, 40200, 1], [44200, 44900, -1], [51100, 51600, 1]];

export class Beside {
  constructor(line, tracks, stations) {
    this.walls = WHERE.turn(WALLS); this.fences = WHERE.turn(FENCES); this.line = line; this.tracks = tracks; this.stations = stations; const S = this.signals = new Set();
    stations.reach.forEach(([a, b], i) => { if (b - a > 200 || i % 2) { S.add(Math.round(a - 70)); S.add(Math.round(b + 45)); } }); let last = 0; const all = [...S].sort((a, b) => a - b); for (const s of [...all, line.length]) { const n = Math.floor((s - last) / 1700); for (let k = 1; k < n; k++) S.add(Math.round((last + (s - last) * k / n) / 55) * 55 + 21); last = s; }
  }
  // The nearest free place beside our track: to the left if it can be.
  spot(s, d, min = 2.3) { const T = this.tracks.at(s, 30, true); for (const x of [d, -d]) if (T.every((t) => Math.abs(t.x - x) >= min) && !this.stations.onPlatform(s, x)) return x; for (const k of [1, -1]) { const e = k > 0 ? T.at(-1).x : T[0].x, x = e + k * d; if (Math.abs(x) < 14 && !this.stations.onPlatform(s, x)) return x; } return null; }
  build(a, b, { solid, plates, halo }, O, ground) {
    const { line } = this, swiss_ = !WHERE.rivers;
    for (const s of this.signals) {
      if (s < a || s >= b || s < 60 || s > line.length - 60) continue; const x = this.spot(s, 2.45, 2.2); if (x === null) continue; const M = frameAt(line, s, x, O, 0, Math.PI), h = 4.3; solid.at(M).paint("#8c918f", 0.6, 0.4); solid.bar([0, -1.1, -0.1], [0, h + 0.2, -0.1], 0.14); solid.paint("#a5a298", 0.95); solid.box(0, -0.6, 0, 0.5, 0.9, 0.5);
      // The dark shield with its lamps: three above, four small ones below.
      const plate = (y, w, H) => { const c = 0.16, o = [[-w + c, -H], [w - c, -H], [w, -H + c], [w, H - c], [w - c, H], [-w + c, H], [-w, H - c], [-w, -H + c]]; solid.paint("#f1f1ec", 0.5); fan(o, y, 0.05, 1); solid.paint("#17191b", 0.75); fan(o.map(([p, q]) => [p - Math.sign(p) * 0.045, q - Math.sign(q) * 0.045]), y, 0.07, 1); solid.paint("#53585a", 0.6, 0.3); fan(o, y, -0.02, -1); }, fan = (o, y, z, d) => { for (let i = 1; i + 1 < o.length; i++) { const q = [o[0], o[i], o[i + 1]].map(([p, r]) => [p, y + r, z]); d < 0 && q.reverse(); const n = q.map((p) => solid.v(...p, 0, 0, d)); solid.tri(...n); } };
      const lamp = (u, v, r, c, on) => { solid.paint("#0b0c0d", 0.6); solid.tube([u, v, 0.06], [u, v, 0.2], r * 1.25, 12, r * 1.3); solid.tube([u, v, 0.2], [u, v, 0.06], r * 1.2, 12); solid.paint(on ? c : "#2a2b2b", 0.3, 0, on ? 1 : 0); solid.tube([u, v, 0.05], [u, v, 0.1], r, 12, r * 0.92, true); if (on) { const e = M.elements; halo.push([e[0] * u + e[8] * 0.2 + e[12], v + e[13], e[2] * u + e[10] * 0.2 + e[14], 0.25, 1, 0.45]); } };
      plate(h, 0.4, 0.62); lamp(-0.14, h + 0.34, 0.075, "#08e858", true); lamp(0.14, h + 0.34, 0.075, "#ffa726", false); lamp(-0.14, h, 0.075, "#ff3526", false); lamp(0.14, h, 0.075, "#08e858", false); lamp(0, h - 0.34, 0.075, "#ffa726", false);
      if (s % 3 && swiss_) { plate(h - 1.35, 0.4, 0.36); lamp(-0.18, h - 1.2, 0.06, "#08e858", true); lamp(0.18, h - 1.2, 0.06, "#ffa726", false); lamp(-0.18, h - 1.5, 0.06, "#ffa726", false); lamp(0.18, h - 1.5, 0.06, "#08e858", true); }
      const y = this.spot(s + 6, 3.1, 2.7); if (y !== null) { solid.at(frameAt(line, s + 6, y, O, 0)); solid.paint("#a5a298", 0.95); solid.box(0, -0.62, 0, 0.75, 0.6, 1.7); solid.paint("#8f9b90", 0.65, 0.1); solid.box(0, 0.32, 0, 0.6, 1.3, 1.5); solid.paint("#7c877d", 0.65, 0.1); solid.box(0, 1.0, 0, 0.72, 0.07, 1.62); solid.box(-Math.sign(y) * 0.306, 0.35, 0, 0.012, 1.1, 0.03); }
    }
    // Plates every 500 m: where it counts from is in lines.js.
    const kms = [WHERE.km(a, line.length), WHERE.km(b, line.length)].sort((p, q) => p - q), swiss = WHERE.km(0, line.length) > 0;
    for (let k = Math.ceil(kms[0] / 500); k <= kms[1] / 500; k++) {
      const s = swiss ? line.length - k * 500 : k * 500; if (s < a || s >= b || s < 10) continue; const x = this.spot(s + 8, 2.4, 2.15); if (x === null) continue; const M = frameAt(line, s + 8, x, O, 0, Math.PI - Math.sign(x) * 0.5); solid.at(M).paint("#8c918f", 0.6, 0.4); solid.bar([0, -1, 0], [0, 1.25, 0], 0.07); solid.paint("#f4f4ef", 0.5); solid.box(0, 1.35, 0, 0.62, 0.36, 0.03); write(plates, M, (k / 2).toFixed(1), 0, 1.35, 0.02, 0.3); write(plates, M, (k / 2).toFixed(1), 0, 1.35, -0.02, 0.3, true);
    }
    // Short tunnels: a street or a road on a slab of concrete over the cutting.
    for (const [p, q] of WHERE.covers) for (let s = Math.max(p, Math.ceil((a - p) / 5) * 5 + p); s < Math.min(q, b); s += 5) {
      const T = this.tracks.at(s, 24).map((t) => t.x), l = Math.min(...T) - 3.6, r = Math.max(...T) + 3.6, M = frameAt(line, s + 2.5, 0, O, 0), w = r - l + 1.2, m = (l + r) / 2, first = s === p, last = s + 5 >= q; solid.at(M);
      solid.paint("#a39d92", 0.95); solid.box(m, 6.9, 0, w, 0.9, 5.2); for (const x of [l - 0.3, r + 0.3]) solid.box(x, 2.7, 0, 0.6, 7.9, 5.2);
      if (first || last) { solid.paint("#a8674f", 0.95); const z = first ? -2.75 : 2.75; solid.box(m, 7.15, z, w + 1.6, 1.7, 0.5); for (const x of [l - 0.7, r + 0.7]) solid.box(x, 2.7, z, 1.0, 7.9, 0.5); solid.paint("#c9bfae", 0.95); solid.box(m, 8.08, z, w + 2, 0.2, 0.8); }
      if ((s / 5 | 0) % 3 === 0) { solid.paint("#fff0d2", 0.4, 0, 0.9); solid.box(l + 0.1, 3.4, 0, 0.1, 0.12, 0.7); const e = M.elements; halo.push([e[0] * (l + 0.3) + e[12], e[13] + 3.4, e[2] * (l + 0.3) + e[14], 1, 0.84, 0.58]); }
    }
    const edge = (s, side) => { let e = 0; for (const t of this.tracks.at(s, 16)) if (t.x * side > e && t.x * side < e + 7) e = t.x * side; return e; };
    for (const [p, q, side] of this.walls) for (let s = Math.max(p, Math.ceil((a - p) / 5) * 5 + p); s < Math.min(q, b); s += 5) {
      const x = side * (Math.max(edge(s, side), edge(s + 5, side), edge(s + 2.5, side)) + 3.9), clear = (u) => this.tracks.room(u, x) > 2.6 && !this.stations.onPlatform(u, x); if (!clear(s) || !clear(s + 2.5) || !clear(s + 5)) continue;
      const M = frameAt(line, s, x, O, 0), N = frameAt(line, s + 5, x, O, 0).elements, m = M.elements, l = Math.hypot(N[12] - m[12], N[14] - m[14]), top = side < 0 ? 0.9 : 2.0; solid.at(M); solid.paint("#7d8688", 0.5, 0.5); solid.box(0, top / 2 - 0.45, 0, 0.16, top + 0.95, 0.16); solid.paint("#a9a59a", 0.95); solid.box(0, -0.5, l / 2, 0.13, 0.9, l - 0.12);
      const n = side < 0 ? 0 : 4; for (let i = 0; i < n; i++) { solid.paint(["#8a7a63", "#93836b", "#84745d", "#8e7f69"][(i + (s / 5 | 0)) % 4], 0.95); solid.box(0, 0.2 + i * 0.47, l / 2, 0.1, 0.44, l - 0.16); } if (n) { solid.paint("#7d8688", 0.5, 0.5); solid.box(0, 2.02, l / 2, 0.17, 0.06, l); } else { solid.paint("#8b9a92", 0.6); solid.box(0, 0.42, l / 2, 0.08, 0.86, l - 0.16); }
    }
    for (const [p, q, side] of this.fences) for (let s = Math.max(p, Math.ceil((a - p) / 5) * 5 + p); s < Math.min(q, b); s += 5) {
      const x = side * (edge(s + 2.5, side) + 7.5), M = frameAt(line, s, x, O, 0), N = frameAt(line, s + 5, x, O, 0), P = (e, d) => { const g = ground?.(e[12] + O.x, e[14] + O.z); return Number.isFinite(g) && Math.abs(g - O.y - e[13]) < 8 ? g - O.y : e[13] - 0.75; }; if (this.tracks.room(s, x) < 3.4 || this.tracks.room(s + 5, x) < 3.4) continue;
      const y0 = P(M.elements), y1 = P(N.elements), A = [M.elements[12], y0, M.elements[14]], B = [N.elements[12], y1, N.elements[14]], up = (v, h) => [v[0], v[1] + h, v[2]]; solid.at().paint("#8a7358", 0.95); solid.bar(up(A, -0.3), up(A, 1.15 + rnd(s, 3) * 0.05), 0.1); for (const h of [0.45, 0.95]) solid.bar(up(A, h), up(B, h), 0.03, 0.1);
    }
    solid.at();
  }
}
