// Platforms cut from the plans, with roofs, signs, clocks, benches, lamps and people.
import * as THREE from "three";
import { clamp, mix, rnd } from "../core.js";
import { Build, canvas, hue, picture } from "./geo.js";
import { person } from "./people.js";

const STEP = 5, EDGE = 1.62, TOP = 0.55, BLUE = "#0b2f86", GREAT = { "Genève": 1, Lausanne: 1, Nyon: 1, Morges: 1, Renens: 1 };
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Vector3();

export function readPlatforms(near, buf) {
  const v = new DataView(buf), out = [];
  for (let o = 0; o < buf.byteLength;) { const n = v.getUint16(o, true), p = new Float32Array(buf.slice(o + 4, o + 4 + n * 12)); o += 4 + n * 12; const { s, x } = near.along(p); let a = 1e9, b = -1e9, m = 0; for (let i = 0; i < n; i++) { a = Math.min(a, s[i]); b = Math.max(b, s[i]); m += x[i] / n; } if (b - a > 45 && Math.abs(m) < 60) out.push({ p, n, a, b }); }
  return out;
}

export class Stations {
  constructor(line, tracks, polygons) {
    this.line = line; this.tracks = tracks; this.poly = polygons; this.made = new Map();
    this.reach = line.stations.map((st) => { let a = 1e9, b = -1e9; for (const p of polygons) if (p.b > st.at - 480 && p.a < st.at + 480 && Math.abs((p.a + p.b) / 2 - st.at) < 420) { a = Math.min(a, p.a); b = Math.max(b, p.b); } return [Math.floor(a / STEP) * STEP, Math.ceil(b / STEP) * STEP]; });
  }
  // The stations with something between a and b.
  between(a, b) { return this.reach.flatMap(([p, q], i) => q > a && p < b ? [this.get(i)] : []); }
  get(i) { let s = this.made.get(i); if (!s) this.made.set(i, s = this.make(i)); return s; }
  onPlatform(s, x) { for (const st of this.between(s - 1, s + 1)) for (const r of st.runs) { const c = section(r, s); if (c && x > c.a && x < c.b) return true; } return false; }
  // Where the posts of a hall stand at s: [right, left].
  hall(s) { for (const st of this.between(s - 1, s + 1)) for (const h of st.halls) if (s >= h.a && s <= h.b) { const p = section(h.hi, s), q = section(h.lo, s); if (p && q) return [(q.a + q.b) / 2, (p.a + p.b) / 2]; } }
  cut(poly, s) {
    const c = this.line.pos(s, _p), d = this.line.dir(s, _d), l = Math.hypot(d.x, d.z), dx = d.x / l, dz = d.z / l, { p, n } = poly, X = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = p[i * 3] - c.x, az = p[i * 3 + 2] - c.z, bx = p[j * 3] - c.x, bz = p[j * 3 + 2] - c.z, u = ax * dx + az * dz, v = bx * dx + bz * dz; if ((u <= 0) === (v <= 0)) continue; const t = u / (u - v), qx = ax + (bx - ax) * t, qz = az + (bz - az) * t, x = qx * dz - qz * dx; if (Math.abs(x) < 70) X.push(x); }
    X.sort((a, b) => a - b); const out = []; for (let i = 0; i + 1 < X.length; i += 2) out.push([X[i], X[i + 1]]); return out;
  }
  make(i) {
    const st = this.line.stations[i], [s0, s1] = this.reach[i], poly = this.poly.filter((p) => p.b > s0 - 1 && p.a < s1 + 1), last = i === this.line.stations.length - 1, gap = this.tracks.gap, runs = []; let open = [];
    for (let s = s0; s <= s1; s += STEP) {
      const rails = this.tracks.at(s, 75).map((t) => t.x); let P = poly.flatMap((p) => p.a <= s && p.b >= s ? this.cut(p, s) : []).sort((a, b) => a[0] - b[0]); const J = [];
      for (const [a, b] of P) { const l = J.at(-1); if (l && (a <= l[1] || (a - l[1] < 6 && !rails.some((r) => r > l[1] - 0.5 && r < a + 0.5)))) l[1] = Math.max(l[1], b); else J.push([a, b]); }
      for (const r of rails) for (let k = J.length; k--;) { const [a, b] = J[k]; if (r - EDGE >= b || r + EDGE <= a) continue; const cut = []; if (r - EDGE > a) cut.push([a, r - EDGE]); if (r + EDGE < b) cut.push([r + EDGE, b]); J.splice(k, 1, ...cut); }
      const now = J.filter(([a, b]) => b - a > 1.5).map(([a, b]) => {
        let ta = 0, tb = 0; if (last && s > gap[0] + 4 && s < gap[1] - 4 && a > 3 && a < 9) a = EDGE;
        for (const r of rails) { if (r <= a && a - r < 3.3) { a = r + EDGE; ta = 1; } if (r >= b && r - b < 3.3) { b = r - EDGE; tb = 1; } }
        return { s, a, b, ta, tb };
      }), next = [];
      for (const c of now) { let best = null, o = 0.5; for (const r of open) { const e = r.sec.at(-1), w = Math.min(e.b, c.b) - Math.max(e.a, c.a); if (e.s === s - STEP && w > o) { o = w; best = r; } } if (best) best.sec.push(c); else { best = { sec: [c] }; runs.push(best); } next.push(best); }
      open = next;
    }
    const good = runs.filter((r) => r.sec.length > 7 && r.sec.filter((c) => c.ta || c.tb).length > r.sec.length * 0.3);
    for (const r of good) {
      r.s0 = r.sec[0].s; r.s1 = r.sec.at(-1).s; for (let k = 0; k < 3; k++) for (let j = 1; j + 1 < r.sec.length; j++) { const [p, c, q] = [r.sec[j - 1], r.sec[j], r.sec[j + 1]]; if (!c.ta) c.a = Math.min((p.a + 2 * c.a + q.a) / 4, c.b - 1.5); if (!c.tb) c.b = Math.max((p.b + 2 * c.b + q.b) / 4, c.a + 1.5); }
      r.wide = r.sec.reduce((t, c) => t + c.b - c.a, 0) / r.sec.length; r.x = r.sec.reduce((t, c) => t + (c.a + c.b) / 2, 0) / r.sec.length;
    }
    good.sort((p, q) => q.x - p.x); good.forEach((r, k) => { r.id = k; r.first = 1 + good.slice(0, k).reduce((n, q) => n + (q.sides = q.sides ?? sides(q)), 0); r.sides = sides(r); });
    const me = { ...st, id: i, runs: good, great: !!GREAT[st.name] }; furnish(me); return me;
  }
}
const sides = (r) => (r.sec.filter((c) => c.ta).length > r.sec.length / 3 ? 1 : 0) + (r.sec.filter((c) => c.tb).length > r.sec.length / 3 ? 1 : 0);
export function section(r, s) { const u = (s - r.s0) / STEP; if (u < 0 || u > r.sec.length - 1) return null; const i = Math.min(r.sec.length - 2, Math.floor(u)), t = u - i, p = r.sec[i], q = r.sec[i + 1]; return { a: mix(p.a, q.a, t), b: mix(p.b, q.b, t), ta: p.ta && q.ta, tb: p.tb && q.tb }; }

// Decides what stands where: { k: kind, s, x, r: run, ... }.
function furnish(st) {
  const I = st.items = []; st.roofs = []; st.halls = [];
  for (const r of st.runs) {
    const mid = (r.s0 + r.s1) / 2, len = r.s1 - r.s0, big = st.great && r.wide > 3.4 && len > 150, some = r.wide > 2.9 && len > 100, c = big ? [r.s0 + len * 0.1, r.s1 - len * 0.1] : some && /Coppet|Gland|Rolle|Allaman|Versoix|Malley|Prex|Sécheron|Jean/.test(st.name) ? [mid - 32, mid + 32] : null, add = (k, s, x, more) => { const q = section(r, s); if (q && s > r.s0 + 2 && s < r.s1 - 2) I.push({ k, s, x, r, ...more }); };
    const at = (s, t = 0.5) => { const q = section(r, s); return q ? mix(q.a + (q.ta ? 1.5 : 0.4), q.b - (q.tb ? 1.5 : 0.4), t) : 0; }, one = r.sides < 2, back = one ? (r.sec[r.sec.length >> 1].ta ? 0.93 : 0.07) : 0.5;
    if (c) { c[0] = Math.ceil(c[0] / 10) * 10; c[1] = Math.floor(c[1] / 10) * 10; st.roofs.push({ r, a: c[0], b: c[1], back }); }
    const roofed = (s) => c && s > c[0] - 1 && s < c[1] + 1; let n = 0;
    for (let s = r.s0 + 11; s < r.s1 - 6; s += 22) if (!roofed(s)) add("lamp", s, at(s, back), { one, turn: back > 0.5 ? -1 : 1 });
    for (let s = r.s0 + 25; s < r.s1 - 10; s += 45, n++) { const u = c ? Math.round(s / 10) * 10 : s; add("sign", u, at(u, roofed(u) ? 0.5 : back), { hung: roofed(u) }); }
    for (const s of c ? [mix(c[0], c[1], 0.27), mix(c[0], c[1], 0.76)] : [mid + 4]) { const u = c ? Math.round((s - 2) / 10) * 10 + 2 : s; add("clock", u, at(u, roofed(u) ? 0.5 : back), { hung: roofed(u) }); }
    if (c) for (let u = c[0] + 13; u < c[1] - 5; u += big ? 60 : 40) add("number", u, at(u), { n: r.first });
    if (!c) for (const s of len > 170 ? [mid - 35, mid + 30] : [mid - 14]) add("shelter", s, at(s, back), { back, one });
    for (let s = r.s0 + 18, k = 0; s < r.s1 - 8; s += 14, k++) {
      const u = Math.round(s / 10) * 10 + 5, x = at(u, back); if (r.wide < 2.6) continue; const w = rnd(k, st.id * 7 + r.id);
      if (w < 0.5) add("bench", u + 1.4, x, { one, turn: back > 0.5 ? -1 : 1 }); else if (w < 0.68) add("bins", u + 1.2, x); else if (w < 0.82 && r.wide > 4.5) add("planter", u + 1.5, x); else if (w > 0.94 && r.wide > 4) add("snacks", u + 1.6, x, { turn: back > 0.5 ? -1 : 1 });
    }
    add("tickets", Math.round(mid / 10) * 10 + 7.6, at(mid, back), { turn: back > 0.5 ? -1 : 1 });
    if (st.great && r.wide > 4) add("screen", Math.round(mid / 10) * 10 + 2, at(mid), {});
    // People: more in the middle, near the track, some in pairs.
    const num = Math.round(len * (st.great ? 0.16 : 0.05) * (Math.abs(r.x) < 16 ? 1 : 0.45));
    for (let k = 0; k < num; k++) {
      const q = (j) => rnd(k * 17 + j, st.id * 31 + r.id), s = mid + (q(1) + q(2) - 1) * len * 0.44, e = section(r, s); if (!e) continue;
      const left = e.tb && (!e.ta || q(3) < 0.5), x = left ? e.b - 1.75 - q(4) * Math.max(0, (e.b - e.a) * 0.32 - 0.9) : e.ta ? e.a + 1.75 + q(4) * Math.max(0, (e.b - e.a) * 0.32 - 0.9) : mix(e.a, e.b, 0.3 + 0.4 * q(4));
      if (x < e.a + 0.5 || x > e.b - 0.5) continue; const face = (left ? 1 : -1) * 1.5708 + (q(5) - 0.5) * 2.2; add("person", s, x, { face, id: k * 131 + st.id * 977 + r.id * 13 });
      if (q(6) < 0.22) { add("person", s + 0.75, x + (q(8) - 0.5) * 0.3, { face: 3.1416 + (q(7) - 0.5) * 0.8, id: k * 131 + 7919 + st.id }); I.at(-2).face = (q(7) - 0.5) * 0.8; }
    }
  }
  // A great hall over the middle tracks of the two end stations.
  if (st.name === "Genève" || st.name === "Lausanne") {
    const wide = st.runs.filter((r) => r.wide > 3.4 && r.s1 - r.s0 > 200), a = wide.filter((r) => r.x > 0).at(-1), left = a ?? null, right = wide.filter((r) => r.x < 0);
    const lo = right[Math.min(right.length - 1, left ? 1 : 1)], hi = left ?? right[0]; if (hi && lo && hi !== lo) st.halls.push({ a: Math.round(st.at / 10) * 10 - 90, b: Math.round(st.at / 10) * 10 + 90, hi, lo });
  }
}

export const frameAt = (line, s, x, O, y = TOP, turn = 0) => { line.frame(s, _m); const e = _m.elements, l = Math.hypot(e[0], e[2]), a = e[0] / l, c = e[2] / l, C = Math.cos(turn), S = Math.sin(turn), px = e[12] + a * x - O.x, py = e[13] + y - O.y, pz = e[14] + c * x - O.z; return new THREE.Matrix4().set(a * C + c * S, 0, -c * C + a * S, px, 0, 1, 0, py, c * C - a * S, 0, a * C + c * S, pz, 0, 0, 0, 1); };

// ---- the plate of a station: name, numbers, departures, all on one picture ----
const FONT = "'Helvetica Neue',Helvetica,Arial,'Liberation Sans',sans-serif";
export function plate(st) {
  return picture(canvas(1024, 512, (g) => {
    g.fillStyle = BLUE; g.fillRect(0, 0, 1024, 512); g.fillStyle = "#fff"; g.textBaseline = "middle"; g.textAlign = "center";
    let f = 132; do g.font = `700 ${f -= 4}px ${FONT}`; while (g.measureText(st.name).width > 940); g.fillText(st.name, 512, 100); g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 5; g.strokeRect(7, 7, 1010, 178);
    for (let i = 1; i <= 8; i++) { const x = (i - 1) * 128; g.fillStyle = BLUE; g.fillRect(x, 192, 128, 128); g.fillStyle = "#fff"; g.font = `700 104px ${FONT}`; g.fillText(i, x + 64, 262); }
    // Departures and a poster (no brand).
    g.fillStyle = "#0c1c4a"; g.fillRect(0, 320, 512, 192); g.textAlign = "left"; g.font = `600 27px ${FONT}`;
    [["08.12", "RE33", "Lausanne"], ["08.21", "IR", "Genève-Aéroport"], ["08.27", "IC", "Zürich HB"], ["08.42", "RE33", "Vevey"], ["08.51", "S", "Coppet"]].forEach(([t, k, d], i) => { const y = 342 + i * 37; if (i % 2) { g.fillStyle = "#142a66"; g.fillRect(0, y - 18, 512, 37); } g.fillStyle = "#ffffff"; g.fillText(t, 14, y + 1); g.fillStyle = "#d8232a"; g.fillRect(112, y - 14, 84, 28); g.fillStyle = "#fff"; g.fillText(k, 120, y + 2); g.fillText(d, 214, y + 1); });
    const p = g.createLinearGradient(512, 320, 512, 512); p.addColorStop(0, "#8fc4e8"); p.addColorStop(0.5, "#e9f2f4"); p.addColorStop(0.52, "#3f86b5"); p.addColorStop(1, "#1f5f92"); g.fillStyle = p; g.fillRect(512, 320, 256, 192); g.fillStyle = "#6c86a3"; g.beginPath(); g.moveTo(512, 418); for (const [x, y] of [[550, 380], [590, 400], [640, 352], [690, 396], [730, 376], [768, 418]]) g.lineTo(x, y); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(620, 372); g.lineTo(640, 352); g.lineTo(662, 374); g.lineTo(640, 368); g.fill(); g.fillStyle = "#c94f3a"; g.beginPath(); g.moveTo(600, 470); g.lineTo(600, 424); g.lineTo(636, 470); g.fill(); g.fillStyle = "#fff"; g.fillRect(590, 473, 56, 6);
    g.fillStyle = "#c8262c"; g.fillRect(768, 320, 256, 192); g.fillStyle = "#fff"; g.font = `700 40px ${FONT}`; g.textAlign = "center"; g.fillText("Billets", 896, 372); g.fillStyle = "#dfe8f2"; g.fillRect(808, 404, 176, 84); g.fillStyle = BLUE; g.font = `600 26px ${FONT}`; g.fillText("Tickets", 896, 446);
  }));
}
// A picture mesh: quads with uv only.
export class Plates {
  constructor() { this.P = []; this.N = []; this.T = []; this.I = []; }
  // Centre and half size in the frame m, facing local +z; uv box in the picture (0..1, v from the top).
  add(m, x, y, z, w, h, [a, b, c, d] = [0, 0, 1, 1], back = false) {
    const e = m.elements, n = this.P.length / 3, k = back ? -1 : 1; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = x + i * w * k, q = y + j * h; this.P.push(e[0] * p + e[4] * q + e[8] * z + e[12], e[1] * p + e[5] * q + e[9] * z + e[13], e[2] * p + e[6] * q + e[10] * z + e[14]); this.N.push(e[8] * k, e[9] * k, e[10] * k); this.T.push(i < 0 ? a : c, 1 - (j < 0 ? d : b)); }
    this.I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  mesh(mat, O) { if (!this.I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.T, 2)); g.setIndex(this.I); const m = new THREE.Mesh(g, mat); m.position.copy(O); m.matrixAutoUpdate = false; m.updateMatrix(); return m; }
}

// ---- what is built ----
export function buildPlatforms(st, a, b, { tar, solid }, line, O) {
  for (const r of st.runs) for (let i = 0; i + 1 < r.sec.length; i++) {
    const p = r.sec[i], q = r.sec[i + 1]; if (p.s < a || p.s >= b) continue; const F = frameAt(line, p.s, 0, O, 0), G = frameAt(line, q.s, 0, O, 0), at = (M, x, y) => { const e = M.elements; return [e[0] * x + e[12], e[13] + y, e[2] * x + e[14]]; };
    const k = 10 + (p.ta && q.ta ? 1 : 0) + (p.tb && q.tb ? 2 : 0); tar.at().paint("#77767a"); const V = (c, M, x) => { tar.w = [x - c.a, c.s, k, c.b - c.a]; return tar.v(...at(M, x, TOP), 0, 1, 0); };
    tar.face(V(p, F, p.a), V(q, G, q.a), V(q, G, q.b), V(p, F, p.b));
    solid.lit = 0.25; solid.at().paint("#aaa69d", 0.92); const wall = (x, y, side, z0 = -0.15, z1 = -1.25) => { const A = at(F, x, z0), B = at(G, y, z0), C = at(G, y + side * 0.03, z1), D = at(F, x + side * 0.03, z1); side > 0 ? solid.quad(A, D, C, B) : solid.quad(A, B, C, D); };
    // An overhanging edge stone, then the wall.
    wall(p.b - 0.14, q.b - 0.14, 1, TOP - 0.16); wall(p.a + 0.14, q.a + 0.14, -1, TOP - 0.16); solid.paint("#c3c0b6", 0.9); wall(p.b, q.b, 1, TOP, TOP - 0.16); wall(p.a, q.a, -1, TOP, TOP - 0.16);
    const cap = (M, c, d) => { solid.paint("#aaa69d", 0.92); const A = at(M, c.a, TOP), B = at(M, c.b, TOP), C = at(M, c.b, -1.25), D = at(M, c.a, -1.25); d ? solid.quad(D, C, B, A) : solid.quad(A, B, C, D); }; if (!i) cap(F, p, 0); if (i + 2 === r.sec.length) cap(G, q, 1);
    solid.lit = 0;
  }
}
const GREY = "#4d565b", PALE = "#dfe2e0";
export function buildRoofs(st, a, b, { solid, glass, halo }, line, O) {
  solid.lit = 0.55;
  for (const { r, a: s0, b: s1, back } of st.roofs) for (let s = Math.max(s0, a); s < Math.min(s1, b); s += 10) {
    const p = section(r, s), q = section(r, s + 10), c = section(r, s + 5); if (!p || !q || !c) continue; const in_ = (e) => [e.a + (e.ta ? 0.34 : 0.1), e.b - (e.tb ? 0.34 : 0.1)], F = frameAt(line, s, 0, O), G = frameAt(line, s + 10, 0, O), M = frameAt(line, s + 5, 0, O), at = (m, x, y) => { const e = m.elements; return [e[0] * x + e[12], e[13] + y, e[2] * x + e[14]]; };
    let [pa, pb] = in_(p), [qa, qb] = in_(q), [ca, cb] = in_(c); const lim = 4.8, mid = (u, v) => mix(u, v, back), clip = (u, v) => { const m = mid(u, v); return [Math.max(u, m - lim), Math.min(v, m + lim)]; }; [pa, pb] = clip(pa, pb); [qa, qb] = clip(qa, qb); [ca, cb] = clip(ca, cb);
    const pm = mid(pa, pb), qm = mid(qa, qb), cm = mid(ca, cb), H = 3.45, R = 3.95;
    // Two thin wings that rise to the edges, a band of glass in each.
    for (const [u, v, d] of [[pa, qa, -1], [pb, qb, 1]]) {
      const lu = Math.abs(u - pm), lv = Math.abs(v - qm); if (lu < 0.5) continue; const P = (m, x0, l, t, y) => at(m, x0 + d * l * t, mix(H, R, t * Math.min(1, l / 3)) + y), slab = (t0, t1) => { const Q = [P(F, pm, lu, t0, 0.14), P(G, qm, lv, t0, 0.14), P(G, qm, lv, t1, 0.14), P(F, pm, lu, t1, 0.14)], U = [P(F, pm, lu, t0, 0), P(G, qm, lv, t0, 0), P(G, qm, lv, t1, 0), P(F, pm, lu, t1, 0)]; solid.paint("#9aa19f", 0.75); d > 0 ? solid.quad(...Q) : solid.quad(...Q.reverse()); solid.paint(PALE, 0.8); d > 0 ? solid.quad(...U.reverse()) : solid.quad(...U); };
      slab(0, 0.42); slab(0.72, 1); glass.quad(P(F, pm, lu, 0.42, 0.1), P(G, qm, lv, 0.42, 0.1), P(G, qm, lv, 0.72, 0.1), P(F, pm, lu, 0.72, 0.1));
      solid.paint("#c9cdcb", 0.5, 0.3); solid.bar(P(F, pm, lu, 1, 0.05), P(G, qm, lv, 1, 0.05), 0.06, 0.24, true); solid.paint(GREY, 0.5, 0.5); for (const t of [0.42, 0.72]) solid.bar(P(F, pm, lu, t, 0.02), P(G, qm, lv, t, 0.02), 0.06, 0.1);
      const l = Math.abs((d > 0 ? cb : ca) - cm), arm = (t, y) => at(M, cm + d * l * t, mix(H, R, t * Math.min(1, l / 3)) + y); solid.bar(arm(0, -0.16), arm(0.97, -0.05), 0.11, 0.2, true); solid.paint("#fff3da", 0.5, 0, 0.85); const w = (t) => [P(F, pm, lu, t, -0.012), P(G, qm, lv, t, -0.012)]; const [A, B] = w(0.3), [C, D] = w(0.33); d > 0 ? solid.quad(D, B, A, C) : solid.quad(C, A, B, D);
    }
    solid.at(M).paint(GREY, 0.45, 0.5); solid.tube([cm, 0, 0], [cm, H - 0.05, 0], 0.1, 10); solid.paint("#3a4145", 0.6, 0.3); solid.tube([cm, 0, 0], [cm, 0.12, 0], 0.17, 10, 0.15, true); solid.at();
    halo.push([...at(F, pm, H - 0.3), 1, 0.85, 0.6]);
  }
  for (const h of st.halls) for (let s = Math.max(h.a, a); s <= Math.min(h.b, b - 1); s += 10) {
    const rib = (u) => { const p = section(h.hi, u), q = section(h.lo, u); if (!p || !q) return null; const A = (p.a + p.b) / 2, B = (q.a + q.b) / 2, M = frameAt(line, u, 0, O), e = M.elements; return { M, A, B, at: (t, y = 0) => { const x = mix(A, B, t); return [e[0] * x + e[12], e[13] + 7.2 + 6.2 * Math.sin(Math.PI * t) ** 0.8 + y, e[2] * x + e[14]]; } }; }, p = rib(s); if (!p) continue; const n = 18;
    solid.at().paint("#5b7068", 0.5, 0.45); for (let i = 0; i < n; i++) { const u = i / n, v = (i + 1) / n; solid.bar(p.at(u), p.at(v), 0.2, 0.12); solid.bar(p.at(u, -0.75), p.at(v, -0.75), 0.16, 0.1); solid.bar(p.at(u, i % 2 ? 0 : -0.75), p.at(v, i % 2 ? -0.75 : 0), 0.06); }
    solid.at(p.M); for (const x of [p.A, p.B]) { solid.paint("#5b7068", 0.5, 0.45); solid.tube([x, 0, 0], [x, 7.3, 0], 0.16, 10); solid.paint("#8b887f", 0.9); solid.box(x, 0.3, 0, 0.62, 0.6, 0.62, false); for (const d of [-1, 1]) { solid.paint("#5b7068", 0.5, 0.45); solid.bar([x, 5.6, 0], [x, 7.15, d * 1.6], 0.09); } } solid.at();
    const q = s + 10 <= h.b && rib(s + 10); if (!q) continue;
    for (let i = 0; i <= n; i++) { const u = i / n; solid.bar(p.at(u, 0.06), q.at(u, 0.06), i % 3 ? 0.05 : 0.12, 0.1); if (i < n) { const v = (i + 1) / n, Q = [p.at(u, 0.12), p.at(v, 0.12), q.at(v, 0.12), q.at(u, 0.12)]; if (i % 6 === 2 || i % 6 === 3) { solid.paint("#7c8583", 0.7, 0.2); solid.sheet(...Q); solid.paint("#5b7068", 0.5, 0.45); } else glass.quad(...Q); } }
    for (const t of [0.25, 0.5, 0.75]) { const l = p.at(t, -0.95); solid.paint("#fff1d6", 0.4, 0, 0.9); solid.box(...l, 0.5, 0.1, 0.5); solid.paint("#5b7068", 0.5, 0.45); halo.push([...l, 1, 0.86, 0.62]); }
  }
  solid.lit = 0;
}

// Things that are seen from afar as well.
export function buildPosts(st, a, b, { solid, glass, halo, plates, clocks }, line, O) {
  solid.lit = 0.6;
  for (const it of st.items) {
    if (it.s < a || it.s >= b) continue; const { k, s, x } = it, M = k === "person" ? null : frameAt(line, s, x, O); if (!M) continue; solid.at(M);
    if (k === "lamp") {
      solid.paint(GREY, 0.45, 0.5); solid.tube([0, 0, 0], [0, 5, 0], 0.07, 8, 0.045); solid.tube([0, 0, 0], [0, 0.5, 0], 0.1, 8, 0.1, true);
      for (const d of it.one ? [it.turn] : [-1, 1]) { solid.paint(GREY, 0.45, 0.5); solid.bar([0, 4.95, 0], [d * 1.05, 5.08, 0], 0.05); solid.box(d * 0.95, 5.1, 0, 0.75, 0.07, 0.22, false); solid.paint("#fff0d2", 0.4, 0, 0.9); solid.box(d * 0.95, 5.055, 0, 0.62, 0.03, 0.16); const e = M.elements; halo.push([e[0] * d + e[12], e[13] + 5, e[2] * d + e[14], 1, 0.84, 0.58]); }
    } else if (k === "sign") {
      const y = it.hung ? 2.95 : 2.75, S = frameAt(line, s, x, O, TOP, Math.PI / 2); solid.paint(GREY, 0.45, 0.5); if (it.hung) for (const z of [-1.1, 1.1]) solid.bar([0, y, z], [0, 3.5, z], 0.04); else for (const z of [-1.45, 1.45]) solid.bar([0, 0, z], [0, y + 0.36, z], 0.08, 0.08, true);
      solid.paint("#0a2a78", 0.4); solid.box(0, y, 0, 0.07, 0.58, 3.04); plates.add(S, 0, y, 0.045, 1.52, 0.29, [0, 0, 1, 0.375]); plates.add(S, 0, y, -0.045, 1.52, 0.29, [0, 0, 1, 0.375], true);
    } else if (k === "clock") {
      const y = it.hung ? 2.98 : 3.3; solid.paint(GREY, 0.45, 0.5); if (it.hung) solid.bar([0, y, 0], [0, 3.5, 0], 0.05); else solid.tube([0, 0, 0], [0, y - 0.3, 0], 0.07, 8, 0.05); solid.paint("#2c3135", 0.4, 0.4); solid.tube([0, y, -0.075], [0, y, 0.075], 0.37, 24, 0.37, true); clocks.add(M, 0, y, 0.082, 0.345, 0.345); clocks.add(M, 0, y, -0.082, 0.345, 0.345, undefined, true);
    } else if (k === "number") {
      solid.paint(GREY, 0.45, 0.5); solid.bar([0, 2.9, 0], [0, 3.5, 0], 0.05); solid.paint("#0a2a78", 0.4); const two = it.r.sides > 1, n = Math.min(8, it.n); solid.box(0, 2.72, 0, two ? 1.12 : 0.56, 0.52, 0.06); const uv = (i) => [(i - 1) / 8, 0.375, i / 8, 0.625];
      for (const back of [false, true]) { const z = back ? -0.036 : 0.036; if (two) { plates.add(M, 0.28, 2.72, z, 0.25, 0.25, uv(n), back); plates.add(M, -0.28, 2.72, z, 0.25, 0.25, uv(Math.min(8, n + 1)), back); } else plates.add(M, 0, 2.72, z, 0.25, 0.25, uv(n), back); }
    } else if (k === "shelter") {
      // A small house of glass, its back to the far side of the platform.
      const d = it.back > 0.5 ? -1 : 1, L = 3.2, w = it.one ? 1.5 : 1.3, x0 = it.one ? 0 : -w / 2 * d, X = (t) => x0 + d * t; solid.paint(GREY, 0.45, 0.5); for (const z of [-L, 0, L]) { solid.bar([X(0), 0, z], [X(0), 2.45, z], 0.08); solid.bar([X(0), 2.45, z], [X(w), 2.55, z], 0.07, 0.1, true); } for (const z of [-L, L]) solid.bar([X(w * 0.8), 0, z], [X(w * 0.8), 2.52, z], 0.06);
      solid.paint("#8f9694", 0.7); const T = (t, z, y) => [X(t), y + 0.1 * t / w, z]; { const Q = [T(-0.2, -L - 0.3, 2.62), T(-0.2, L + 0.3, 2.62), T(w + 0.25, L + 0.3, 2.62), T(w + 0.25, -L - 0.3, 2.62)], U = Q.map(([p, q, r]) => [p, q - 0.12, r]); if (d < 0) { Q.reverse(); U.reverse(); } solid.quad(...Q); solid.paint(PALE, 0.8); solid.quad(...U.slice().reverse()); solid.paint(GREY, 0.5, 0.4); for (let i = 0; i < 4; i++) solid.quad(Q[i], U[i], U[(i + 1) % 4], Q[(i + 1) % 4]); }
      const e = M.elements, g = (p) => [e[0] * p[0] + e[8] * p[2] + e[12], e[13] + p[1], e[2] * p[0] + e[10] * p[2] + e[14]]; glass.quad(...[[X(0), 0.15, -L], [X(0), 0.15, L], [X(0), 2.4, L], [X(0), 2.4, -L]].map(g)); for (const z of [-L, L]) glass.quad(...[[X(0), 0.15, z], [X(w * 0.8), 0.15, z], [X(w * 0.8), 2.4, z], [X(0), 2.4, z]].map(g));
      solid.paint("#9a7048", 0.7); for (const t of [0.22, 0.36, 0.5]) solid.box(X(t), 0.46, 0, 0.1, 0.04, L * 1.4); solid.paint(GREY, 0.5, 0.5); for (const z of [-L * 0.6, 0, L * 0.6]) solid.bar([X(0.36), 0, z], [X(0.36), 0.44, z], 0.06, 0.3); solid.paint("#fff3da", 0.5, 0, 0.8); solid.box(X(w * 0.5), 2.47, 0, 0.08, 0.03, L * 1.4); halo.push([...g([X(w * 0.5), 2.4, 0]), 1, 0.88, 0.66]);
    }
  }
  solid.lit = 0; solid.at();
}
// Things to be seen from close by only.
export function* buildSmall(st, a, b, { solid, folk, plates }, line, O) {
  solid.lit = 0.55; folk.lit = 0.55; let n = 0;
  for (const it of st.items) {
    if (it.s < a || it.s >= b) continue; const { k, s, x, turn = 1 } = it;
    if (k === "person") { folk.at(frameAt(line, s, x, O, TOP, it.face)); person(folk, it.id); if (++n % 4 === 0) yield; continue; }
    const M = frameAt(line, s, x, O, TOP, turn * Math.PI / 2); solid.at(M);
    if (k === "bench") {
      for (const d of it.one ? [1] : [1, -1]) { solid.paint("#a1764c", 0.7); for (let i = 0; i < 4; i++) solid.box(0, 0.45, d * (0.12 + i * 0.11), 1.9, 0.035, 0.09); for (let i = 0; i < 3; i++) solid.box(0, 0.6 + i * 0.12, d * (0.07 - i * 0.025), 1.9, 0.09, 0.03); }
      solid.paint(GREY, 0.45, 0.5); for (const u of [-0.7, 0.7]) { solid.bar([u, 0, 0.1], [u, 0.43, 0.1], 0.05); solid.bar([u, 0, it.one ? 0.42 : -0.1], [u, 0.43, it.one ? 0.42 : -0.1], 0.05); solid.bar([u, 0.4, it.one ? 0 : -0.45], [u, 0.4, 0.48], 0.05, 0.05, true); solid.bar([u, 0.4, 0.05], [u, 0.92, 0], 0.04, 0.04, true); }
      if (rnd(it.s | 0, 5) < 0.5) { folk.at(frameAt(line, s, x, O, TOP, turn * Math.PI / 2)); const e = folk.e = folk.e.slice(), q = rnd(it.s | 0, 6) - 0.5; for (const i of [0, 2]) e[12 + i] += e[i] * q + e[8 + i] * 0.2; person(folk, (it.s | 0) * 3 + st.id, true); yield; }
    } else if (k === "bins") { ["#2f6fae", "#c6a12c", "#5f6a70"].forEach((c, i) => { solid.paint("#c4c8c6", 0.4, 0.6); solid.box((i - 1) * 0.42, 0.5, 0, 0.38, 0.95, 0.4); solid.paint(c, 0.5); solid.box((i - 1) * 0.42, 1.03, 0, 0.38, 0.12, 0.4); solid.paint("#1b1d1f", 0.6); solid.box((i - 1) * 0.42, 0.86, 0, 0.24, 0.1, 0.41); }); }
    else if (k === "planter") {
      solid.paint("#8d8a83", 0.95); solid.box(0, 0.26, 0, 1.5, 0.52, 0.55); solid.paint("#3a2f25", 1); solid.box(0, 0.53, 0, 1.38, 0.02, 0.43);
      for (let i = 0; i < 46; i++) { const u = (rnd(i, it.s | 0) - 0.5) * 1.3, v = (rnd(i, 71) - 0.5) * 0.4, h = 0.16 + rnd(i, 72) * 0.26, r = rnd(i, 73) * 3.14, c = Math.cos(r) * 0.09, w = Math.sin(r) * 0.09; solid.paint(["#4f7a35", "#3e6a2e", "#6a8d3d"][i % 3], 0.9); solid.sheet([u - c, 0.52, v - w], [u + c, 0.52, v + w], [u + c * 0.6 + 0.03, 0.52 + h, v + w * 0.6], [u - c * 0.6 + 0.03, 0.52 + h, v - w * 0.6]); if (i % 3 === 0) { solid.paint(["#e2574c", "#f2c14b", "#f4f1ea", "#b05fb0"][(it.s | 0) % 4], 0.8); solid.box(u, 0.54 + h, v, 0.07, 0.05, 0.07); } }
    } else if (k === "tickets") { solid.paint("#b3272d", 0.45); solid.box(0, 0.95, 0, 0.8, 1.9, 0.5); solid.paint("#3a3f43", 0.5, 0.3); solid.box(0, 0.06, 0, 0.86, 0.12, 0.56); plates.add(M, 0, 1.35, 0.256, 0.36, 0.42, [0.75, 0.625, 1, 1]); }
    else if (k === "snacks") { solid.paint("#2d3237", 0.45); solid.box(0, 0.95, 0, 0.95, 1.9, 0.75); solid.paint("#cfe6ef", 0.15, 0, 0.7); solid.box(-0.1, 1.12, 0.36, 0.62, 1.3, 0.04); for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { solid.paint(["#d8402f", "#f0b429", "#2f7fc1", "#55a04a", "#e8e4da", "#8c4a9a"][(i * 3 + j * 5) % 6], 0.5, 0, 0.35); solid.box(-0.34 + i * 0.12, 0.62 + j * 0.25, 0.385, 0.08, 0.16, 0.02); } }
    else if (k === "screen") { solid.at(frameAt(line, s, x, O)); solid.paint(GREY, 0.45, 0.5); for (const u of [-0.8, 0.8]) solid.bar([u, 2.9, 0], [u, 3.5, 0], 0.04); solid.paint("#20252a", 0.4); solid.box(0, 2.62, 0, 1.9, 0.74, 0.12); const m = frameAt(line, s, x, O); plates.add(m, 0, 2.62, 0.066, 0.92, 0.345, [0, 0.625, 0.5, 1]); plates.add(m, 0, 2.62, -0.066, 0.92, 0.345, [0, 0.625, 0.5, 1], true); }
  }
  solid.lit = folk.lit = 0; solid.at(); folk.at();
}
