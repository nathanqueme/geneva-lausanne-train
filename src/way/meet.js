// A train that comes the other way on the next track.
import * as THREE from "three";
import { mix, rnd, aim } from "../core.js";
import { Build } from "./geo.js";

const LONG = 25.2, GAP = 26, RED = "#c4161c", PALE = "#eceae4", GLASS = "#12181d";
function shell(b, nose) {
  const w = 1.4, H = 3.75, z0 = -LONG / 2, z1 = LONG / 2, ring = (z, k = 1, h = 1) => [[1.28, 0.62], [w, 0.8], [w, 2.75], [1.27, 3.25], [0.9, 3.62], [0.35, H], [-0.35, H], [-0.9, 3.62], [-1.27, 3.25], [-w, 2.75], [-w, 0.8], [-1.28, 0.62]].map(([x, y]) => [x * k, 0.62 + (y - 0.62) * h, z]);
  const R = nose ? [ring(z0), ring(z1 - 4.4), ring(z1 - 3.2, 0.985, 0.985), ring(z1 - 1.9, 0.93, 0.88), ring(z1 - 0.8, 0.83, 0.68), ring(z1 - 0.12, 0.68, 0.46), ring(z1, 0.55, 0.36)] : [ring(z0), ring(z1)];
  b.loft(R, (i, j) => { const top = j > 2 && j < 8; if (nose && i === 3 && j > 2 && j < 8) { b.paint(GLASS, 0.08, 0.4); return; } b.paint(nose && i > 1 ? RED : top ? "#8b9092" : j === 11 ? "#3a3e41" : PALE, 0.35, 0.1); });
  for (const [q, d] of [[R[0], -1], [R.at(-1), 1]]) { b.paint(d < 0 ? "#2c2f32" : RED, 0.6); const m = b.v(0, 1.4, q[0][2], 0, 0, d), I = q.map((p) => b.v(...p, 0, 0, d)); I.forEach((_, i) => { const n = I[(i + 1) % 12]; d > 0 ? b.tri(m, I[i], n) : b.tri(m, n, I[i]); }); }
  const end = nose ? z1 - 4.6 : z1 - 0.5;
  for (const d of [-1, 1]) {
    const side = (z, l, y, h, o) => b.box(d * (w + o), y, z, 0.02, h, l); b.paint(RED, 0.35, 0.1); side((z0 + end) / 2, end - z0 - 0.6, 1.02, 0.42, 0.004); b.paint(GLASS, 0.1, 0.3); side((z0 + end) / 2, end - z0 - 2.6, 2.12, 0.82, 0.004);
    b.paint("#ffe9c2", 0.4, 0, 0.55); for (let z = z0 + 2.4; z < end - 2; z += 2.05) { b.paint("#1d262c", 0.08, 0.3, 0); side(z + 0.8, 1.6, 2.12, 0.74, 0.012); b.paint("#caa971", 0.4, 0, 0.75); side(z + 0.8, 1.5, 2.4, 0.1, 0.014); }
    b.paint(RED, 0.4, 0.1); for (const z of [z0 + 1.2, end - 0.8]) { side(z, 1.3, 1.85, 2.1, 0.016); b.paint(GLASS, 0.1, 0.3); side(z, 0.8, 2.15, 0.85, 0.022); b.paint(RED, 0.4, 0.1); }
  }
  b.paint("#2b2e30", 0.9); b.box(0, 0.75, 0, 2.3, 0.5, LONG - 9); for (const z of [-9, 9]) { b.box(0, 0.55, z, 2.2, 0.35, 3.2); for (const k of [-1.25, 1.25]) b.tube([-0.8, 0.46, z + k], [0.8, 0.46, z + k], 0.46, 14, 0.46, true); }
  b.paint("#6e7476", 0.7); for (const z of [-6, 0, 5]) b.box(0, 3.85, z, 1.7, 0.28, 3.4);
  if (nose) { b.paint("#fffbe9", 0.2, 0, 1); for (const x of [-0.72, 0.72]) b.box(x, 1.4, z1 - 0.03, 0.3, 0.16, 0.12); b.box(0, 2.62, z1 - 0.78, 0.24, 0.1, 0.12); b.paint("#24282b", 0.7); b.box(0, 0.85, z1 - 0.1, 1.5, 0.3, 0.3); }
}
export class Meeting {
  constructor(line, tracks, scene, mat) {
    this.line = line; this.wait = 25;
    // The next track, every 20 m: how far to the left, and where it goes on without a break.
    const X = this.x = []; for (let s = 0; s < line.length; s += 20) { const T = tracks.at(s, 7.5).filter((t) => !t.t.own && Math.abs(t.x) > 3.3), last = X.at(-1); let b = null; for (const t of T) { const c = (last ? Math.abs(t.x - last.x) : 0) * 3 + Math.abs(t.x); if (!b || c < b.c) b = { c, x: t.x, y: t.y }; } X.push(b && { x: b.x, y: b.y - line.pos(s, _p).y, go: 0 }); }
    for (let i = 1; i < X.length; i++) if (X[i] && X[i - 1] && Math.abs(X[i].x - X[i - 1].x) < 1.1) X[i].go = X[i - 1].go + 1;
    const make = (nose, n) => { const b = new Build(); shell(b, nose); const m = new THREE.InstancedMesh(b.geometry(), mat, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.visible = false; scene.add(m); return m; }; this.mid = make(false, 7); this.end = make(true, 2); this.s = null;
  }
  put(s, out) { const u = Math.max(0, Math.min(this.x.length - 1.001, s / 20)), i = Math.floor(u), a = this.x[i], b = this.x[i + 1] ?? a; if (!a || !b) return null; this.line.frame(s, _m); const e = _m.elements, x = mix(a.x, b.x, u - i); return out.set(e[12] + e[0] * x, e[13] + mix(a.y, b.y, u - i), e[14] + e[2] * x); }
  // For tests: a train d metres ahead.
  call(s, d = 60) { const i = Math.floor((s + d) / 20), c = this.x[i]; if (c) { this.s = s + d; this.v = 36; this.n = 6; this.last = this.s - c.go * 20; } return c; }
  update(eye, s, v, dt) {
    if (this.s === null) {
      if ((this.wait -= dt) > 0) return; const V = 36, far = 1500, i = Math.floor((s + far) / 20), c = this.x[i], back = c ? c.go * 20 : 0, meet = far * V / (Math.max(v, 0) + V);
      // Only if the track goes on well past the place where we meet.
      if (!c || back < meet + 700) { this.wait = 3; return; } this.s = s + far; this.v = V; this.n = 5 + (Math.random() * 3 | 0); this.last = this.s - back;
    }
    this.s -= this.v * dt; const tail = this.s + (this.n + 2) * GAP; let ok = this.s > this.last + 5 && tail > s - 900 && this.s < s + 2500;
    if (ok) {
      const O = this.end.position; O.set(Math.round(eye.x / 500) * 500, 0, Math.round(eye.z / 500) * 500); this.mid.position.copy(O);
      for (let k = 0; k < this.n + 2; k++) { const c = this.s + (k + 0.5) * GAP, a = this.put(c - 9, _a), b = this.put(c + 9, _b); if (!a || !b) { ok = false; break; } const rear = k === this.n + 1; _d.subVectors(rear ? b : a, rear ? a : b).normalize(); _p.addVectors(a, b).multiplyScalar(0.5).sub(O); aim(_p, _d, _m); k === 0 || rear ? this.end.setMatrixAt(rear ? 1 : 0, _m) : this.mid.setMatrixAt(k - 1, _m); }
    }
    this.mid.visible = this.end.visible = ok; if (!ok) { this.s = null; this.wait = 60 + Math.random() * 80; return; }
    this.mid.count = this.n; this.mid.instanceMatrix.needsUpdate = this.end.instanceMatrix.needsUpdate = true;
  }
}
const _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _m = new THREE.Matrix4();
