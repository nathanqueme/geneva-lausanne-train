// Who is out there: elves, reindeer, children and a yeti, on the platforms and in the snow beside the track, and a sleigh over the water.
import * as THREE from "three";
import { Heap, SCENE } from "./kit.js";
import { U, aim, rnd, clamp, smooth } from "../core.js";
import { section } from "../way/stations.js";
import { L } from "../lines.js";

const STEP = 420, FAR = 300, TOP = 0.55, PITCH = 25;
const FIELD = ["snowman", "signal", "herd", "fire", "tree", "pulled", "snowman", "stall", "herd", "signal"], GOES = { herd: 5.5, pulled: 4.5 }, WIDE = { snowman: 4, signal: 2, herd: 4, fire: 5, tree: 4, pulled: 3, stall: 4 };

const _s = new THREE.Vector3();
// What a camp fire throws on the snow at night.
function fireLight() {
  const g = new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: "varying vec2 vU; void main(){ vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform float uNight, uTime; varying vec2 vU; void main(){ float r = dot(vU, vU), k = max(0.0, exp(-r * 5.0) - 0.0067) * uNight * (0.85 + 0.10 * sin(uTime * 9.0) + 0.06 * sin(uTime * 14.7)); gl_FragColor = vec4(vec3(1.0, 0.42, 0.12) * k * 0.9, 1.0); }" }), o = new THREE.Mesh(g, m); o.renderOrder = 8; o.visible = false; return o;
}
export class Scenes {
  constructor({ kit, line, outside, world, way, ride, low }) {
    Object.assign(this, { kit, line, world, way, ride }); this.low = low; this.heap = new Heap(kit); outside.add(this.heap); this.glow = fireLight(); outside.add(this.glow); this.spots = new Map(); this.origin = new THREE.Vector3(); this.clock = 0; this.fly = -14;
    this.at = new THREE.Matrix4(); this.back = new THREE.Matrix4(); this.rel = new THREE.Matrix4(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); this.p = new THREE.Vector3(); this.d = new THREE.Vector3(); this.turn = new THREE.Matrix4(); this.sleigh = null; this.near = 1e9;
  }
  // Platforms: everything stands where our carriage stops, on the side the doors open.
  station(i) {
    const q = this.ride.stops[i], mid = this.ride.halt(i) - PITCH * (L.train.ours + 0.5), out = [], st = this.way.stations.between(q.at - 1, q.at + 1)[0]; if (!st) return out;
    const all = st.runs.map((r) => [r, section(r, mid)]).filter(([, c]) => c && ((c.a > 0 && c.a < 4) || (c.b < 0 && c.b > -4)));
    for (const [r, c] of all) {
      const sg = c.a > 0 ? 1 : -1, put = (kind, ds, deep, seed = 0, size = 1) => { const e = section(r, mid + ds); if (!e) return; const edge = sg > 0 ? e.a : -e.b, w = e.b - e.a; if (w < 2.6) return; const x = sg * (edge + Math.min(deep, w - 1.5)); out.push({ kind, s: mid + ds, x, y: TOP, size, seed: seed + i * 7, sg }); };
      const w = c.b - c.a; // The roofs over the platforms are low, so the tree there is a small one.
      put("welcome", 1, 2.3, 1); put("welcome", -30, 2.2, 4); put("lamps", -26, Math.min(3.6, w * 0.5)); if (w > 5) { put("tree", -8, 3.8, 3, 0.48); put("stall", -17, 4.2, 1); } else put("signal", -10, 2.2); put("tree", 30, Math.min(4, w * 0.6), 9, 0.42); put("welcome", 40, 2.4, 2); put("signal", 62, 2.4, 3);
    }
    return out;
  }
  // Is there a road here?
  road(s, x, wide) {
    const P = this.way.roads.parts, c = Math.floor(s / 275); for (let k = Math.max(0, c - 1); k <= Math.min(P.length - 1, c + 1); k++) for (const [r, a, b] of P[k]) for (let i = a; i < b; i++) {
      const s0 = r.s[i] - s, x0 = r.x[i] - x, ds = r.s[i + 1] - s - s0, dx = r.x[i + 1] - x - x0, t = clamp(-(s0 * ds + x0 * dx) / (ds * ds + dx * dx || 1)); if (Math.hypot(s0 + ds * t, x0 + dx * t) < wide + r.half + 0.5) return true; }
    return false;
  }
  // The country between them: a free piece of level ground, on the lake side if there is one.
  field(k) {
    const { line, world } = this, seed = k * 13 + 5, name = FIELD[((k % 10) + 10) % 10], wide = WIDE[name];
    for (let n = 0; n < 10; n++) {
      const s = (k + 0.15 + 0.7 * rnd(seed, n)) * STEP, sg = (n < 8 ? -1 : 1) * L.side, x = sg * (7 + wide + 4 * rnd(seed, n + 20)); if (s < 300 || s > line.length - 300 || this.ride.stops.some((q) => Math.abs(q.at - s) < 330)) continue;
      line.frame(s, this.at); const e = this.at.elements, l = Math.hypot(e[0], e[2]), ax = e[0] / l, az = e[2] / l; let ok = true, lo = 1e9, hi = -1e9;
      for (const [u, v] of [[0, 0], [-wide, 0], [wide, 0], [0, -wide * 0.8], [0, wide * 0.6]]) { const X = e[12] + ax * (x + v) - az * u, Z = e[14] + az * (x + v) + ax * u, h = world.height(X, Z); if (h === null) return null; if (world.roof(X, Z) || (h < L.lake + 0.8 && !L.rivers)) { ok = false; break; } lo = Math.min(lo, h); hi = Math.max(hi, h); }
      if (!ok || hi - lo > 1.3 || lo < e[13] - 4.5 || hi > e[13] + 2.2) continue; if (this.way.tracks.at(s, 40).some((t) => Math.abs(t.x - x) < wide + 3) || this.road(s, x, wide)) continue;
      return [{ kind: name, s, x, y: null, size: 1, seed: seed % 97, sg }];
    }
    return [];
  }
  put(kind, at, seed, hello, cam, half) {
    const { heap, rel, back, kit, a, b } = this; rel.copy(at); rel.elements[12] -= this.origin.x; rel.elements[13] -= this.origin.y; rel.elements[14] -= this.origin.z; back.copy(at).invert(); a.copy(cam.position).applyMatrix4(back); cam.getWorldDirection(b).add(cam.position).applyMatrix4(back);
    kit.scene(SCENE[kind], seed, this.clock, hello, a, b, half, (s, xs) => heap.put(s, xs, rel));
  }
  update(dt, cam, s, v) {
    this.clock += dt; const { heap, origin, at, line, p, d } = this, eye = cam.position, half = Math.tan(cam.fov * Math.PI / 360) * Math.max(1, cam.aspect), k0 = Math.floor(s / STEP), mid = s - PITCH * (L.train.ours + 0.5); this.near = 1e9; let n = 0;
    if (origin.distanceTo(eye) > 400) origin.set(Math.round(eye.x), Math.round(eye.y), Math.round(eye.z)); heap.matrix.makeTranslation(origin.x, origin.y, origin.z); heap.matrixWorldNeedsUpdate = true; heap.clear(); this.glow.visible = false;
    for (const key of this.spots.keys()) if (typeof key === "number" && Math.abs(key - k0) > 6) this.spots.delete(key);
    const list = []; for (let k = k0 - 2; k <= k0 + 3; k++) { let q = this.spots.get(k); if (q === undefined) { q = this.field(k); if (q) this.spots.set(k, q); } if (q) list.push(...q); }
    this.ride.stops.forEach((q, i) => { if (Math.abs(q.at - s) > 800) return; const key = "st" + i; if (!this.spots.has(key)) this.spots.set(key, this.station(i)); list.push(...this.spots.get(key)); });
    for (const q of list) {
      let u = q.s; const far = Math.abs(u - mid), go = GOES[q.kind]; if (far > FAR + 100) { q.t = undefined; continue; }
      if (go) { if (q.t === undefined && far > 240) continue; q.t = (q.t ?? 0) + dt; if (q.t > 20) continue; u += go * q.t - 30; }
      line.pos(u, p); line.dir(u, d); const l = Math.hypot(d.x, d.z), x = p.x + d.z / l * q.x, z = p.z - d.x / l * q.x, y = q.y === null ? this.world.height(x, z) : p.y + q.y; if (y === null) continue; if (Math.hypot(x - eye.x, z - eye.z) > (this.low ? 170 : FAR)) continue;
      // They face the track; what runs, runs along it.
      if (go) { d.set(d.x, 0, d.z).normalize(); const h = this.world.height(x + d.x * 3, z + d.z * 3); if (h !== null) d.y = clamp((h - y) / 3, -0.3, 0.3); } else d.set(-q.sg * d.z / l, 0, q.sg * d.x / l); aim(this.b.set(x, y - (q.y === null ? 0.04 : 0), z).clone(), d, at);
      if (q.kind === "fire" && U.uNight.value > 0.1) { this.glow.visible = true; this.glow.position.set(x, y + 0.22, z); }
      if (q.size !== 1) at.scale(_s.setScalar(q.size)); this.put(q.kind, at, q.seed, smooth(150, 60, far), cam, half); this.near = Math.min(this.near, Math.hypot(x - eye.x, z - eye.z)); n++;
    }
    // The sleigh comes from behind on the open side, keeps up with us for a while and flies on.
    this.fly += dt; const LAST = 34, EVERY = 95; if (this.fly > EVERY) this.fly = 0; this.sleigh = null;
    if (this.fly >= 0 && this.fly < LAST) {
      const t = this.fly / LAST, u = mid - 70 + 150 * smooth(0, 1, t) + 60 * Math.max(0, t - 0.8) * 5, side = -L.side, x = side * (26 + 30 * (1 - Math.sin(Math.PI * t))), up = 7.5 + 22 * (1 - Math.sin(Math.PI * Math.min(1, t * 1.05))) + 1.2 * Math.sin(this.clock * 0.9);
      line.pos(clamp(u, 0, line.length), p); line.dir(clamp(u, 0, line.length), d); const l = Math.hypot(d.x, d.z), X = p.x + d.z / l * x, Z = p.z - d.x / l * x; let y = p.y + up; for (const o of [0, 25]) y = Math.max(y, (this.world.height(X + d.x * o, Z + d.z * o) ?? 0) + 7, (this.world.roof(X + d.x * o, Z + d.z * o) || 0) + 7); this.high = this.high === undefined || t < 0.03 ? y : this.high + (y - this.high) * Math.min(1, dt * 1.2);
      d.y = 0.10 * Math.cos(this.clock * 0.9); d.normalize(); aim(this.b.set(X, this.high, Z).clone(), d, at); this.put("sleigh", at, 1, 1, cam, half); this.sleigh = { at: at.clone(), d: Math.hypot(X - eye.x, Z - eye.z) };
    }
    heap.done(); return n;
  }
}
