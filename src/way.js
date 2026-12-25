// The railway and the roads near it, built in parts of 275 m around the camera and taken down behind it.
import * as THREE from "three";
import { clamp, grab } from "./core.js";
import { Build, makeMaterials } from "./way/geo.js";
import { Near, Tracks, Wires, PART, SPAN, buildBed, buildDeck, buildMasts, buildRails, hangWires, placeSleepers, sleeperGeometry } from "./way/tracks.js";
import { Plates, Stations, buildPlatforms, buildPosts, buildRoofs, buildSmall, frameAt, plate, readPlatforms } from "./way/stations.js";
import { Beside, numbers } from "./way/beside.js";
import { Roads, Traffic } from "./way/roads.js";
import { Meeting } from "./way/meet.js";
import { L as WHERE } from "./lines.js";

export async function makeWay({ line, outside, ground, low = false }) {
  const PATCH = 60; // sleepers are drawn in patches of so many metres: with their bolts close by, plain further on, not at all far away
  const AHEAD = low ? 8 : 11, BEHIND = low ? 3 : 4, NEAR = low ? 230 : 300;
  const [railsBin, platBin, roadBin] = await Promise.all(["rails.bin", "platforms.bin", "roads.bin"].map(grab));
  const near = new Near(line), tracks = new Tracks(line, near, railsBin), stations = new Stations(line, tracks, readPlatforms(near, platBin)), roads = new Roads(line, near, tracks, roadBin), beside = new Beside(line, tracks, stations);
  const M = makeMaterials(), digits = M.board(numbers()), sleeper = [sleeperGeometry(true), sleeperGeometry(false)], boards = new Map(), parts = new Map(), root = new THREE.Group(); outside.add(root);
  const board = (st) => { let m = boards.get(st.id); if (!m) boards.set(st.id, m = M.board(plate(st))); return m; };
  const traffic = new Traffic(roads, outside, low ? 90 : 130), meeting = new Meeting(line, tracks, outside, M.paint);
  const uNight = { on: false };

  // Built step by step; every `yield` is a place to stop for this frame.
  function* far(c, P) {
    const a = c * PART, b = Math.min(line.length, a + PART), O = P.O, bed = new Build(true, 2048), tar = new Build(true, 2048), solid = new Build(false, 8192), glass = new Build(), wires = new Wires(), halo = [], own = tracks.parts[c], add = (m) => m && P.far.add(m);
    for (let i = 0; i < own.length; i++) { buildBed(bed, own[i], O); if (own[i][0].bridge) buildDeck(solid, own[i], O); if (WHERE.wires(a)) hangWires(wires, own[i], O); if (i % 4 === 3) yield; }
    add(bed.mesh(M.bed, O)); add(wires.mesh(M.wire, O, M.uHigh)); yield;
    for (let s = Math.ceil(a / SPAN) * SPAN; s < b && WHERE.wires(s); s += SPAN) { buildMasts(solid, tracks, (x) => stations.onPlatform(s, x), s, frameAt(line, s, 0, O, 0), stations.hall(s)); yield; }
    const mix = { solid, tar, glass, halo };
    for (const st of stations.between(a, b)) { yield; const plates = new Plates(), clocks = new Plates(), all = { ...mix, plates, clocks }; buildPlatforms(st, a, b, mix, line, O); yield; buildRoofs(st, a, b, mix, line, O); yield; buildPosts(st, a, b, all, line, O); add(plates.mesh(board(st), O)); add(clocks.mesh(M.clock, O)); }
    yield; const km = new Plates(); beside.build(a, b, { solid, plates: km, halo }, O, ground); add(km.mesh(digits, O)); yield;
    let n = 0; for (const p of roads.parts[c]) { roads.build(p, mix, O, ground); if ((n += p[2] - p[1]) > 25) { n = 0; yield; } }
    add(tar.mesh(M.tar, O)); yield; add(solid.mesh(M.paint, O, true)); yield; const g = glass.mesh(M.glass, O); if (g) { g.renderOrder = 2; g.receiveShadow = false; add(g); }
    if (halo.length) { const q = new THREE.BufferGeometry(); q.setAttribute("position", new THREE.Float32BufferAttribute(halo.flatMap((h) => h.slice(0, 3)), 3)); q.setAttribute("color", new THREE.Float32BufferAttribute(halo.flatMap((h) => h.slice(3)), 3)); const m = new THREE.Points(q, M.halo); m.position.copy(O); m.renderOrder = 4; m.visible = uNight.on; P.halo = m; add(m); }
  }
  function* close(c, P) {
    const a = c * PART, b = Math.min(line.length, a + PART), O = P.O, solid = new Build(false, 8192), G = P.near = new THREE.Group(), S = [{}, {}], put = (l) => (x, z) => l[Math.floor(x / PATCH) + "/" + Math.floor(z / PATCH)] ??= []; let n = 0; P.beds = []; G.visible = false; P.far.add(G);
    for (const p of tracks.parts[c]) { if (Math.min(Math.abs(p[0].x[p[1]]), Math.abs(p[0].x[p[2]])) > 55) continue; buildRails(solid, p, O); const x = Math.abs(p[0].x[p[1]]); if (x < 34) placeSleepers(p, O, put(S[x < 11 ? 0 : 1])); if (++n % 2 === 0) yield; }
    for (const i of [0, 1]) for (const l of Object.values(S[i])) { const m = new THREE.InstancedMesh(sleeper[1], M.sleeper, l.length / 16); m.instanceMatrix.array.set(l); m.position.copy(O); m.receiveShadow = true; m.computeBoundingSphere(); G.add(m); P.beds.push({ m, fine: !i, at: m.boundingSphere.center.clone().add(O), r: m.boundingSphere.radius }); } yield;
    for (const st of stations.between(a, b)) { const plates = new Plates(); yield* buildSmall(st, a, b, { solid, plates }, line, O); const m = plates.mesh(board(st), O); if (m) G.add(m); }
    yield; const m = solid.mesh(M.paint, O); if (m) G.add(m); G.visible = true;
  }
  const free = (c) => { const P = parts.get(c); root.remove(P.far); P.far.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !sleeper.includes(o.geometry)) o.geometry.dispose(); }); parts.delete(c); };
  const bare = (P) => { P.near.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !sleeper.includes(o.geometry)) o.geometry.dispose(); }); P.far.remove(P.near); P.near = P.nearJob = P.beds = null; P.nearDone = false; };

  let first = true;
  function build(s, ms) {
    const at = clamp(Math.floor(s / PART), 0, tracks.count - 1), end = performance.now() + ms, dist = (c) => Math.max(0, c * PART - s, s - (c + 1) * PART);
    for (const c of [...parts.keys()]) if (c > at + AHEAD + 1 || c < at - BEHIND - 1) free(c); else { const P = parts.get(c); if (P.near && dist(c) > NEAR + 120) bare(P); }
    for (;;) {
      // What matters most now: the nearest part that is not done.
      let job = null, best = 1e9; for (let c = Math.max(0, at - BEHIND); c <= Math.min(tracks.count - 1, at + AHEAD); c++) { const P = parts.get(c), d = dist(c) * (c < at ? 1.6 : 1); if (!P || !P.done) { if (d < best) { best = d; job = [c, P, 0]; } } else if (dist(c) < NEAR && !P.nearDone && d + 150 < best) { best = d + 150; job = [c, P, 1]; } }
      if (!job) return true; let [c, P, close_] = job;
      if (!P) { const O = line.pos((c + 0.5) * PART); O.set(Math.round(O.x), Math.round(O.y), Math.round(O.z)); parts.set(c, P = { O, far: new THREE.Group(), done: false }); root.add(P.far); P.job = far(c, P); }
      if (close_ && !P.nearJob) { P.nearJob = close(c, P); P.nearDone = false; }
      const g = close_ ? P.nearJob : P.job; while (!g.next().done) if (performance.now() > end) return false;
      if (close_) P.nearDone = true; else P.done = true; if (performance.now() > end) return false;
    }
  }
  // How much of it stands, 0..1.
  const ready = (s) => { const at = clamp(Math.floor(s / PART), 0, tracks.count - 1); let a = 0, b = 0; for (let c = Math.max(0, at - BEHIND); c <= Math.min(tracks.count - 1, at + AHEAD); c++) { b++; if (parts.get(c)?.done) a++; } return a / b; };
  let was = 0;
  return {
    root, tracks, stations, beside, roads, traffic, meeting, build, ready, sink: (heights) => tracks.sink(heights, stations),
    update(eye, s, v, dt, { night = 0, clock } = {}) {
      if (clock !== undefined) M.uClock.value = clock % 86400;
      // After a jump more time may be taken, so that nothing is missing for long.
      const jump = first || Math.abs(s - was) > 900; build(s, jump ? 60 : 3.5); first = false; was = s;
      if (night > 0.04 !== uNight.on) { uNight.on = night > 0.04; for (const P of parts.values()) if (P.halo) P.halo.visible = uNight.on; }
      for (const P of parts.values()) if (P.beds) for (const { m, fine, at, r } of P.beds) { const d = at.distanceTo(eye) - r; m.geometry = sleeper[fine && d < 22 ? 0 : 1]; m.visible = d < 380; }
      traffic.update(eye, s, dt); if (WHERE.meet) meeting.update(eye, s, v, dt);
    },
  };
}
