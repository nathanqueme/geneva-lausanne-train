// The camera when it is left to itself. One picture after the other, cut by the train as a film of a train is: every so many metres, or seconds when it stands.
import * as THREE from "three";
import { clamp, mix } from "./core.js";
import { OURS, DINER } from "./santa/kit.js";
import { L } from "./lines.js";

const REEL = 7.5, PITCH = 25;
const RUN = ["pass", "santa", "bird", "seat", "chimney", "diner", "high", "sleigh", "wheels", "folk", "wide", "roofs", "cab", "far"];
const STAND = ["platform", "santa", "door", "folk"];

export class Film {
  constructor({ line, world, train, scenes, ride }) { Object.assign(this, { line, world, train, scenes, ride }); this.n = -1; this.t = 99; this.eye = new THREE.Vector3(); this.look = new THREE.Vector3(); this.f = new THREE.Matrix4(); this.anchor = 0; this.lift = 0; this.cabin = null; this.fov = 45; this.i = 0; this.open = 0; this.was = null; }
  // From the first departure: Santa at his window, the train leaving the platform, and off.
  begin() { this.begun = true; this.open = 3; this.t = 99; this.i = 0; }
  // One picture, held for as long as one likes: for tests, and to draw everything once before the ride.
  hold(shot, s, side = 1) { Object.assign(this, { shot, side, i: 0, t: 0, open: 0, long: 1e9, was: !this.ride.stopped, anchor: s + 20, lift: undefined }); }
  rewind() { Object.assign(this, { n: -1, t: 99, i: 0, open: 0, was: null, long: 9 }); }
  next(moving) {
    this.t = 0; this.cut = true; this.n++; const s = this.ride.s, v = this.ride.v;
    if (this.open) { this.shot = ["santa", "leaving", "roofs"][3 - this.open--]; } else if (!moving) this.shot = STAND[this.i++ % STAND.length]; else { this.shot = RUN[this.i++ % RUN.length]; if (this.shot === "sleigh" && !(this.scenes?.sleigh)) { if (this.scenes && v > 8) this.scenes.fly = 5; else this.shot = "bird"; } }
    this.long = this.shot === "platform" || this.shot === "seat" ? 9 : this.shot === "santa" && this.open === 2 ? 4.2 : REEL; this.side = this.n % 2 ? 1 : -1; this.lift = 0; this.anchor = this.shot === "pass" ? s + v * 3.4 + 12 : this.shot === "leaving" ? s + 16 : s + v * this.long * 0.45;
    // Outside we would rather look at the lake than away from it.
    if (["bird", "high", "far", "pass", "wide"].includes(this.shot) && this.n % 3) this.side = -this.sea;
  }
  get sea() { return -L.side; }
  put(at, x, y, z, to) { return to.set(x, y, z).applyMatrix4(at); }
  update(dt, s, moving, tall) {
    this.t += dt; this.cut = false; if (this.t > this.long || this.long === undefined || (moving !== this.was && this.was !== null && !this.open)) this.next(moving); this.was = moving;
    const { line, train, eye, look, f, side, shot } = this, u = clamp(this.t / this.long), mid = s - train.length / 2, len = train.length, sea = this.sea; this.cabin = null; let free = true, fov = 44; const on = (z) => line.frame(clamp(z, 0, line.length), f), pt = (z, y = 2.2) => { line.pos(clamp(z, 0, line.length), look); look.y += y; return look; };
    const room = (c, e, l, a) => { const m = train.cabinFrame(c); this.put(m, ...e, eye); this.put(m, ...l, look); this.cabin = c; free = false; fov = a; }, F = 1.15;
    if (shot === "santa") room(OURS, [0.62, F + 1.42, -0.35 - 0.35 * u], [-1.05, F + 1.0, -1.42], 46);
    else if (shot === "seat") { room(OURS, [-0.98, F + 1.26, -1.40], [-1.98, F + 1.12, -0.75 + 0.35 * u], 56); this.own = true; }
    else if (shot === "folk") room(OURS, [0.05, F + 1.62, 5.6 - 0.8 * u], [-0.12, F + 1.05, -2.0], 58);
    else if (shot === "diner") room(DINER, [0.0, F + 1.60, -6.2 + 0.8 * u], [0.05, F + 1.10, 3.0], 58);
    else if (shot === "cab") { free = false; const at = train.cab; at.at.updateWorldMatrix(true, false); eye.copy(at.eye).applyMatrix4(at.at.matrixWorld); look.copy(at.look).applyMatrix4(at.at.matrixWorld); this.cabin = "crew"; fov = 58; }
    else if (shot === "wheels") { on(s - PITCH * 1.2 + 3 * u); this.put(f, 3.3 * side, 1.15, -3, eye); this.put(f, 1.2 * side, 1.25, 11, look); fov = 46; free = false; }
    else if (shot === "roofs") { on(s - len + 14 + 8 * u); this.put(f, 2.6 * sea, 7.6 + 1.2 * u, -10, eye); on(s + 25); this.put(f, 0, 3.4, 0, look); fov = 55; }
    else if (shot === "chimney") { on(s + 26 - 4 * u); this.put(f, -5.5 * sea, 3.4, 0, eye); on(s - 30); this.put(f, 0, 2.4, 0, look); fov = 40; }
    else if (shot === "bird") { on(s - 46 + 52 * u); this.put(f, side * (32 - 7 * u), 15, 0, eye); pt(mid + 22); fov = 48; }
    else if (shot === "pass") { on(this.anchor); this.put(f, side * 9, 1.9, 0, eye); pt(clamp(this.anchor, s - len * 0.6, s - 6), 2.4); fov = 46; }
    else if (shot === "leaving") { free = false; const z = this.anchor - len * 0.45; on(z); this.put(f, this.platform() * 3.4, 2.5, 0, eye); on(z - 16); this.put(f, this.platform() * 1.5, 2.1, 0, look); fov = 50; }
    else if (shot === "high") { on(this.anchor + 40); this.put(f, side * 60, 42 - 9 * u, 0, eye); pt(mid); fov = 52; }
    else if (shot === "far") { on(this.anchor); this.put(f, side * 150, 24, -20, eye); pt(mid + 10); fov = 27; }
    else if (shot === "wide") { on(mid - 90 + 40 * u); this.put(f, -sea * 38, 24, 0, eye); on(s + 120); this.put(f, sea * 70, 6, 0, look); fov = 52; }
    else if (shot === "sleigh") { const q = this.scenes?.sleigh; on(s - 50 + 14 * u); this.put(f, -sea * 11, 8.5, -26, eye); if (q) look.setFromMatrixPosition(q.at); else pt(s + 20); look.lerp(line.pos(mid + 40, _p), 0.35); fov = 50; }
    else if (shot === "door") { const z = this.ours(s); free = false; on(z - 24 + 3 * u); this.put(f, this.platform() * 2.6, 2.5, 0, eye); on(z - 6); this.put(f, this.platform() * 3.0, 1.8, 0, look); fov = 48; }
    else { const a = 0.6 * Math.sin(this.t * 0.09 + this.n), z = this.ours(s); free = false; on(z + 9.5 + 1.5 * a); this.put(f, this.platform() * (2.9 + 0.5 * a), 2.35 + 0.2 * a, 0, eye); on(z - 6); this.put(f, this.platform() * 2.9, tall && !this.begun ? 0.2 : 2.2, 0, look); fov = 52; }
    // Out of doors it climbs until nothing stands between.
    if (free) { const w = this.world, clear = (up) => { for (let i = 1; i < 11; i++) { const t = i / 11.5, x = mix(eye.x, look.x, t), z = mix(eye.z, look.z, t), y = mix(eye.y + up, look.y, t); if (Math.max(w.height(x, z) ?? 0, w.roof(x, z) || 0) > y - 0.3) return false; } return true; }, g = w.height(eye.x, eye.z); if (this.cut || this.lift === undefined) { this.lift = g === null ? 0 : Math.max(0, Math.max(g, w.roof(eye.x, eye.z) || 0) + 1.8 - eye.y); for (let k = 0; k < 8 && !clear(this.lift); k++) this.lift += 5; } eye.y += this.lift; if (g !== null) eye.y = Math.max(eye.y, g + 1.5); }
    this.fov = tall ? fov * 1.28 : fov; if (shot !== "seat") this.own = false; return this;
  }
  ours(s) { return s - PITCH * (L.train.ours + 0.5); }
  platform() { return this.ride.stops[this.ride.stopped ? this.ride.next : Math.max(0, this.ride.next - 1)].side === "left" ? 1 : -1; }
}
const _p = new THREE.Vector3();
