// How the train runs: traction, brakes, speed limits, stops and doors. No three.js in here, it also runs in node.
// While the train stands at a stop, `next` is that stop; when it leaves, `next` moves on to the following one.
// Doors: the side of the platform next to our track, measured in platforms.bin (Lausanne is the only one on the left).
// More than the contract: `at` of a stop is where the train's middle halts; `limit(s)` allowed speed in m/s;
// `accel` in m/s² (for the sound); `toNext` metres to go; `side` = where the doors open at `next`; `eta(i)` seconds until stop i; `wait` seconds until the doors
// close (Infinity before boarding: call `board()`); `events` = the last thing that happened, one of
// "chime" "close" "leave" "soon" "arrive" "open" "end", with `eventId` counting up.
const STOPS = { "Genève": "right", Coppet: "right", Nyon: "right", Gland: "right", Rolle: "right", Allaman: "right", Morges: "right", Renens: "right", Lausanne: "left" };
const KMH = 1 / 3.6, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const PULL = 0.9, BRAKE = 0.75, SLOW = 0.55, JERK = 0.6, DWELL = 35, FIRST = 40, STEP = 1 / 50, GRID = 5;
// The end of a stop is soft: the brake eases off at a constant jerk.
const V1 = 0.5 * BRAKE * BRAKE / JERK, D1 = BRAKE ** 3 / JERK ** 2 / 6;
const vStop = (d) => d <= 0 ? 0 : d < D1 ? 0.5 * JERK * Math.cbrt(6 * d / JERK) ** 2 : Math.sqrt(V1 * V1 + 2 * BRAKE * (d - D1));

export class Ride {
  constructor(line) {
    this.line = line; this._train = 150; this.fast = 1; this.start = 8 * 3600 + 12 * 60;
    this.places = Object.keys(STOPS).map((name) => line.stations.find((q) => q.name === name)).filter(Boolean);
    this.setLimits(); this.restart(); this.plan();
  }
  // Set by the train once it is built: all that depends on its length follows.
  get trainLength() { return this._train; }
  set trainLength(m) {
    if (m === this._train) return;
    this._train = m; this.setLimits(); if (this.stopped) this.s = this.halt(this.next); this.plan();
  }
  // Speed allowed at every 5 m: the line's own limit, less in curves, and less in time for the next lower one.
  setLimits() {
    const { p, n, ds, length } = this.line, m = Math.ceil(length / GRID) + 1, raw = new Float32Array(m), at = (name) => this.places.find((q) => q.name === name)?.at ?? 0;
    const turn = (i, k) => Math.atan2(p[k * 3] - p[i * 3], p[k * 3 + 2] - p[i * 3 + 2]), w = Math.round(130 / ds), coppet = at("Coppet"), morges = at("Morges"), end = at("Lausanne");
    for (let j = 0; j < m; j++) {
      const s = j * GRID, i = clamp(Math.round(s / ds), 0, n - 1), a = Math.max(0, i - w), b = Math.min(n - 1, i + w);
      let d = i > a && b > i ? turn(i, b) - turn(a, i) : 0; d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
      const curve = Math.sqrt(1.05 / Math.max(d / ((b - a) * ds / 2), 1e-6)), own = s < 700 ? 60 : s < 1500 ? 95 : s > end - 900 ? 60 : s > end - 2200 ? 95 : s > coppet && s < morges ? 160 : 140;
      raw[j] = Math.min(own, curve * 3.6);
    }
    // Limits come in steps of 5 km/h, hold for a while, and count until the last car is through.
    const far = Math.ceil((this.trainLength + 150) / GRID), pre = Math.ceil(150 / GRID), L = this.sign = new Float32Array(m);
    for (let j = 0; j < m; j++) { let v = 999; for (let k = Math.max(0, j - far); k <= Math.min(m - 1, j + pre); k++) v = Math.min(v, raw[k]); L[j] = Math.floor(v / 5) * 5 * KMH; }
    const V = this.curve = Float32Array.from(L, (v) => v - 0.4);
    for (let j = m - 2; j >= 0; j--) V[j] = Math.min(V[j], Math.sqrt(V[j + 1] ** 2 + 2 * SLOW * GRID));
  }
  look(A, s) { const u = clamp(s / GRID, 0, A.length - 1.001), i = Math.floor(u); return A[i] + (A[i + 1] - A[i]) * (u - i); }
  limit(s) { return this.sign[clamp(Math.floor(s / GRID), 0, this.sign.length - 1)]; }
  // The front stands half a train beyond the middle of the platform, but never past the end of the line.
  front(i) { return clamp(this.stops[i].at + this.trainLength / 2, this.trainLength, this.line.length - 8); }
  halt(i) { const s = this.stops[i]; return this._len === this.trainLength ? s.front : (this._len = this.trainLength, this.stops.forEach((q, k) => { q.front = this.front(k); }), s.front); }

  restart() {
    this.stops = this.places.map((q) => ({ name: q.name, at: q.at, side: STOPS[q.name] })); this._len = 0;
    this.next = 0; this.s = this.halt(0); this.v = this.accel = 0; this.doors = 1; this.stopped = true; this.done = false;
    this.wait = Infinity; this.time = 0; this.clock = this.start; this.eventId ??= 0; this.events = ""; this.told = false;
  }
  tell(what) { this.events = what; this.eventId++; }
  // Someone got on: the first departure is 40 s away.
  board() { if (this.wait === Infinity) this.wait = FIRST; }
  leave() { if (this.stopped && !this.done) { this.wait = Math.min(this.wait, 2.2); if (this.wait > 2) this.tell("chime"); } }
  jump(i) {
    if (i <= 0) { const c = this.clock; this.restart(); this.clock = c; this.board(); return; }
    i = Math.min(i, this.stops.length - 1); this.next = i; this.s = Math.max(this.trainLength, this.halt(i) - 900); this.done = this.stopped = this.told = false; this.doors = 0; this.accel = 0;
    this.v = Math.min(this.look(this.curve, this.s), vStop(900 - 25)); this.wait = 0;
  }
  get side() { return this.stops[this.next].side; }
  get toNext() { return this.stopped ? 0 : Math.max(0, this.halt(this.next) - this.s); }

  update(dt) {
    let t = Math.min(dt, 0.25) * this.fast;
    this.clock = (this.clock + t) % 86400; this.time += t;
    for (; t > 1e-6; t -= STEP) this.step(Math.min(t, STEP));
  }
  step(h) {
    if (this.stopped) {
      this.v = this.accel = 0;
      if (this.done) { this.doors = Math.min(1, this.doors + h / 2.4); return; }
      const w = this.wait; this.wait -= h;
      if (w > 4.5 && this.wait <= 4.5) this.tell("chime");
      if (w > 2 && this.wait <= 2) this.tell("close");
      this.doors = clamp(this.doors + (this.wait > 2 ? h : -h) / 2.4, 0, 1);
      if (this.wait < -1.5 && this.doors === 0) { this.stopped = false; this.told = false; this.next++; this.tell("leave"); }
      return;
    }
    const goal = this.halt(this.next), d = goal - this.s, v = this.v;
    if (!this.told && d < 1500) { this.told = true; this.tell("soon"); }
    if (d < 0.004 || (v < 0.012 && d < 0.12)) {
      this.v = this.accel = 0; this.stopped = true; this.wait = DWELL;
      if (this.next === this.stops.length - 1) { this.done = true; this.wait = Infinity; }
      this.tell(this.done ? "end" : "arrive"); return;
    }
    // Look a little ahead, because the brake needs time to build up.
    const ahead = v * 0.65 * clamp((d - 25) / 160, 0, 1), want = (x) => Math.min(this.look(this.curve, this.s + x), vStop(d - x)), slope = v > 0.3 ? (want(ahead + v * 0.1) - want(ahead)) / 0.1 : 0;
    const most = v < 13 ? PULL : PULL * 13 / v, near = d < 25 ? 0 : 1;
    const aim = near ? clamp(slope + (want(ahead) - v) * 0.9, -0.85, most) : clamp((vStop(Math.max(0, d - v * h)) - v) / h, -1, most);
    const j = (near ? JERK : 1.2) * h; this.accel += clamp(aim - this.accel, -j, j);
    this.v = Math.max(d > 0.01 ? 0.01 : 0, v + this.accel * h); this.s = Math.min(goal, this.s + (v + this.v) / 2 * h);
  }
  // Run it once in advance: gives the times of the stops.
  plan() {
    const m = Math.ceil(this.line.length / 50) + 1, T = this.table = new Float32Array(m), r = Object.create(this);
    r.restart(); r.wait = 2; r.tell = () => {}; let k = Math.ceil(r.s / 50); const from = r.s; r.time = 0;
    r.stops[0].leaves = 0;
    while (!r.done && r.time < 9000) {
      const was = r.stopped, n = r.next; r.step(STEP * 2); r.time += STEP * 2;
      while (k * 50 <= r.s && k < m) T[k++] = r.time;
      if (r.stopped && !was) this.stops[r.next].due = r.time;
      if (was && !r.stopped) this.stops[n].leaves = r.time;
    }
    while (k < m) T[k++] = r.time;
    this.total = r.time; this.from = from; this.dues = this.stops.map((q) => q.due ?? 0); this.goes = this.stops.map((q) => q.leaves ?? 0);
  }
  // Seconds from now until the train halts at stop i (0 when it is there or past it).
  eta(i) {
    if (i < this.next || (i === this.next && this.stopped)) return 0;
    if (this.stopped) return this.dues[i] - this.goes[this.next] + Math.max(0, Math.min(this.wait, FIRST));
    return Math.max(0, this.dues[i] - this.look5(this.s));
  }
  look5(s) { const u = clamp(s / 50, 0, this.table.length - 1.001), i = Math.floor(u); return this.table[i] + (this.table[i + 1] - this.table[i]) * (u - i); }
}
