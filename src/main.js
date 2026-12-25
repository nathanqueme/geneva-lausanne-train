// Puts it together: one line, one train, two scenes (the country, then the car we sit in on top), a film and three ways to look for oneself.
import * as THREE from "three";
import { Line, U, files, clamp, mix, ease, smooth } from "./core.js";
import { Sky } from "./sky.js";
import { World } from "./world.js";
import { makeTrain } from "./train.js";
import { makeWay } from "./way.js";
import { Ride } from "./ride.js";
import { makeUI } from "./ui.js";
import { makeSound } from "./sound.js";
import { L } from "./lines.js";
import { openKit, OURS } from "./santa/kit.js";
import { Scenes } from "./santa/scenes.js";
import { Film } from "./film.js";
import { TAPES } from "./santa/band.js";

const ask = new URLSearchParams(location.search), touch = matchMedia("(pointer: coarse)").matches, low = ask.has("low") || (touch && !ask.has("high")), auto = !ask.has("steps"), board = document.getElementById("board");
const canvas = document.getElementById("view"), r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: !auto });
r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.info.autoReset = false;
const outside = new THREE.Scene(), inside = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 1.2, 160000), sky = new Sky(r, outside, inside); sky.sun.shadow.mapSize.setScalar(low ? 2048 : 4096);
let ratio = Math.min(devicePixelRatio, low ? 2.5 : 2);
const fit = () => { r.setPixelRatio(ratio); r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener("resize", fit); fit();

// The bar on the title. It only moves forward: files first, then the country round the station, then a trial run of every picture.
const box = document.getElementById("load"), fill = document.querySelector("#load i"), say = document.querySelector("#load b"), what = document.querySelector("#load span"), nap = (ms = 0) => new Promise((q) => setTimeout(q, ms)); let loaded = 0;
const progress = (p, text) => { loaded = Math.max(loaded, Math.min(1, p)); const n = Math.round(loaded * 100); fill.style.transform = `scaleX(${loaded})`; say.textContent = n + "%"; box.setAttribute("aria-valuenow", n); if (text) what.textContent = text; };
const BOOT = 13, boot = setInterval(() => progress(0.25 * Math.min(1, files.done / BOOT)), 100); progress(0.01, "Laying the track");
const [line, kit] = await Promise.all([Line.load(), openKit()]), world = new World(r, outside, line, low); await world.load(); what.textContent = "Coupling the cars";
const ride = new Ride(line), [train, way] = await Promise.all([makeTrain({ line, outside, inside, kit, low }), makeWay({ line, outside, ground: (x, z) => world.height(x, z), low })]); ride.trainLength = train.length; way.sink?.(world.strip.h);
const VIEWS = ["seat", "cab", "chase", "film"]; let view = VIEWS.includes(ask.get("view")) ? ask.get("view") : "seat", time = ask.get("time") ?? "sunset", now = 0; sky.set(time, true);
if (ask.has("s")) { ride.s = +ask.get("s"); }
const scenes = new Scenes({ kit, line, outside, world, way, ride, low }), film = new Film({ line, world, train, scenes, ride });
// Behind the title the film already runs: the train stands at the first station, so whoever boards leaves at once.
let title = !ask.has("s");
const sound = makeSound(kit), ui = makeUI({ line, ride, sound, view, time, onView: (v) => { view = v; look.yaw = look.pitch = 0; look.far = 1; cut = 1; }, onTime: (t) => { time = t; sky.set(t); }, onStart: () => { if (!title) return; title = false; cut = 1; if (view === "film") film.begin(); else film.rewind(); } });

// Looking about: drag, wheel or two fingers.
const look = { yaw: 0, pitch: 0, far: 1, y: 0, p: 0, f: 1 }, hold = new Map(); let cut = 1, gap = 0;
canvas.addEventListener("pointerdown", (e) => { hold.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); gap = 0; });
canvas.addEventListener("pointermove", (e) => {
  const h = hold.get(e.pointerId); if (!h) return; const k = (view === "seat" || view === "cab" ? 0.0021 : 0.0045) * (cam.fov / 50); if (hold.size === 1) { look.yaw += (e.clientX - h[0]) * k; look.pitch += (e.clientY - h[1]) * k; }
  h[0] = e.clientX; h[1] = e.clientY; if (hold.size === 2) { const [a, b] = [...hold.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) look.far = clamp(look.far * gap / g, 0.45, 3); gap = g; }
});
for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, (e) => { hold.delete(e.pointerId); gap = 0; });
canvas.addEventListener("wheel", (e) => { e.preventDefault(); look.far = clamp(look.far * Math.exp(e.deltaY * 0.0011), 0.45, 3); }, { passive: false });

const outdoorsy = () => shown === "chase" || (shown === "film" && film.cabin === null);
const eye = new THREE.Vector3(), to = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), f = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, "YXZ"), m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0); let floor = 0, shown = view, fresh = 1;
function aimCamera(dt, s, view) {
  const k = cut ? 1 : ease(9, dt); look.y = mix(look.y, look.yaw, k); look.p = mix(look.p, look.pitch, k); look.f = mix(look.f, look.far, k); const tall = innerHeight > innerWidth; let fov = 50;
  if (view === "film") { film.update(dt, s, !ride.stopped, tall); eye.copy(film.eye); to.copy(film.look); cam.up.copy(UP); fov = film.fov * look.f; if (film.cut) { look.yaw = look.pitch = look.y = look.p = 0; look.far = look.f = 1; } else if (look.y || look.p) { to.sub(eye); const l = to.length(), yaw = Math.atan2(to.x, to.z) + look.y, pit = clamp(Math.asin(to.y / l) + look.p, -1.4, 1.4); to.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)).multiplyScalar(l).add(eye); } } else
  if (view === "seat" || view === "cab") {
    const p = view === "seat" ? train.seat : train.cab, at = p.at.isMatrix4 ? p.at : (p.at.updateWorldMatrix(true, false), p.at.matrixWorld), flip = at.determinant() < 0 ? -1 : 1; eye.copy(p.eye); to.copy(p.look).sub(p.eye);
    look.yaw = view !== "seat" ? clamp(look.yaw, -1.6, 1.6) : flip < 0 ? clamp(look.yaw, -2.7, 1.35) : clamp(look.yaw, -1.35, 2.7); look.pitch = clamp(look.pitch, -0.8, 0.7);
    const yaw = Math.atan2(to.x, to.z) + look.y * flip, pit = Math.asin(to.y / to.length()) + look.p; to.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)).add(eye);
    const v = clamp(ride.v / 40), t = now; eye.x += Math.sin(t * 5.1) * 0.0016 * v; eye.y += (Math.sin(t * 7.3) + Math.sin(t * 11.9) * 0.5) * 0.0016 * v; eye.applyMatrix4(at); to.applyMatrix4(at);
    cam.up.setFromMatrixColumn(at, 1); fov = clamp((view === "seat" ? 60 : 54) * look.f, 24, 80) * (tall ? 1.25 : 1);
  } else {
    const mid = s - train.length * 0.22; line.pos(mid, a); line.dir(mid, f); look.pitch = clamp(look.pitch, -0.12, 1.15);
    // Outside we see the train against the lake.
    const base = [2.55 * L.side, 0.17, 54], yaw = Math.atan2(f.x, f.z) + base[0] - look.y + Math.sin(now * 0.03) * 0.22, pit = base[1] + look.p + (tall ? 0.1 : 0), d = base[2] * look.f * (tall ? 1.25 : 1);
    b.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)); eye.copy(a).addScaledVector(b, d); to.copy(a); to.y += 5;
    const g0 = world.height(eye.x, eye.z); let g = g0; if (g !== null) for (let t = 0.3; t <= 1.04; t += 0.07) { const h = world.roof(mix(to.x, eye.x, t), mix(to.z, eye.z, t)); if (h) g = Math.max(g, Math.min(g0 + 55, to.y + (h + 2 - to.y) / Math.min(t, 1))); }
     floor = cut ? g ?? L.mid : mix(floor, g ?? floor, ease(2.5, dt)); eye.y = Math.max(eye.y, floor + 2.2, (g0 ?? L.mid) + 1.2); cam.up.copy(UP); fov = tall ? 58 : 42;
  }
  cam.position.copy(eye); cam.lookAt(to); if (Math.abs(cam.fov - fov) > 0.01) cam.fov = fov; if (cut || (view === "film" && film.cut)) fresh = 1; cut = 0;
}
function draw() {
  r.info.reset(); const within = !outdoorsy(); cam.near = within ? 0.9 : 1.2; cam.far = 160000; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); world.reflect(cam, auto && !fresh && within ? 3 : 1); fresh = 0; r.setRenderTarget(null); r.clear(); r.render(outside, cam);
  if (within) { r.clearDepth(); cam.near = 0.04; cam.far = 60; cam.updateProjectionMatrix(); r.shadowMap.autoUpdate = false; r.render(inside, cam); r.shadowMap.autoUpdate = true; }
}
const pad = (x) => String(Math.floor(x)).padStart(2, "0"), dir = new THREE.Vector3();
const room = () => shown === "seat" ? OURS : shown === "cab" ? "crew" : shown === "film" ? film.cabin : null;
function step(dt) {
  now += dt; U.uTime.value = now; ride.update(dt); const at = ride.s, v = ride.v; shown = title ? "film" : view; const stop = ride.stops[ride.next], clock = `${pad(ride.clock / 3600 % 24)}:${pad(ride.clock / 60 % 60)}`, night = U.uNight.value;
  // The camera of the film rides in the train, so the train goes first; what is in the room depends on the camera, so that comes last.
  train.update(at, v, dt, { doors: ride.doors, side: ride.side, cabin: room(), night, next: stop?.name ?? "", time: clock, clock: now }); const was = room(); aimCamera(dt, at, shown); cam.getWorldDirection(dir); cam.updateMatrixWorld();
  if (room() !== was || shown === "seat" || film.own) train.update(at, v, 0, { doors: ride.doors, side: ride.side, cabin: room(), own: shown === "seat" || film.own, night, next: stop?.name ?? "", time: clock, clock: now });
  kit.ride({ clock: now, v, pull: clamp(ride.accel / 0.9), gone: at, hour: ride.clock / 3600, night, under: 0, whistle: 0, hello: v < 8 }); train.furnish(cam); scenes.update(dt, cam, at, v);
  world.update(cam.position, dir, at, outdoorsy() ? { a: cam.position, b: to } : null); way.update(cam.position, at, v, dt, { night, clock: ride.clock }); sky.update(dt, a.copy(cam.position).addScaledVector(b.copy(dir).setY(0).normalize(), low ? 45 : 95), low ? 85 : 150);
  ui.update(dt, { s: ride.s, view }); sound.update(ride, dt, outdoorsy() ? "chase" : shown === "cab" || film.cabin === "crew" ? "cab" : "seat", scenes.sleigh?.d ?? 1e9);
}
// On a machine that is too slow there is less to see, but what is there stays sharp.
const LESS = [
  () => { ratio = Math.min(ratio, 2); fit(); }, () => { world.strip.density = 0.6; world.nearTrees(low ? 75 : 130); }, () => { world.reach *= 0.75; sky.shadows(low ? 1536 : 3072); }, () => { world.strip.density = 0.35; world.nearTrees(low ? 55 : 95); }, () => { ratio = Math.min(ratio, 1.7); fit(); },
  () => { world.reach = Math.max(2000, world.reach * 0.7); sky.shadows(1024); }, () => { world.strip.density = 0; world.nearTrees(35); }, () => { ratio = Math.min(ratio, low ? 1.5 : 1.25); fit(); }];
const ENOUGH = low ? 1 / 27 : 1 / 42; // phones hold back to 30 pictures a second when they save power: that is not slowness
let last = performance.now(), level = 0, before = 0, idle = 0, times = [];
function pace(d) {
  if (d > 0.25 || document.visibilityState !== "visible" || title || level >= LESS.length) return; times.push(d); if (times.length < 100) return;
  const t = times.sort((a, b) => a - b)[60]; times = []; if (before && t > before * 0.94) idle++; else idle = 0; if (t < ENOUGH || idle >= 3) { before = 0; if (idle >= 3) level = 99; return; } before = t; LESS[level++](); // taking more away does not help: the screen itself is slow
}
function frame(t) { requestAnimationFrame(frame); const d = (t - last) / 1000; last = t; if (d <= 0) return; step(Math.min(d, 0.1)); draw(); pace(d); }
const open = () => { document.body.classList.remove("loading"); board.disabled = false; };
// A drawing surface that was taken away (a phone does that to a page in the background) comes back empty: start afresh.
canvas.addEventListener("webglcontextlost", (e) => e.preventDefault()); canvas.addEventListener("webglcontextrestored", () => location.reload());
async function load() {
  clearInterval(boot); const heard = sound.load(), t0 = performance.now(), late = (s) => performance.now() - t0 > s * 1000;
  // The country, as far as one sees. On a very slow line what is near will do; the rest comes during the ride.
  for (;;) {
    step(0.001); way.build(ride.s, 30); const eye = cam.position, a = world.ready(eye, world.reach), b = world.strip.ready(), c = way.ready(ride.s), all = 0.7 * a + 0.15 * b + 0.15 * c; progress(0.25 + 0.5 * all, all < 0.35 ? "Raising the Alps" : all < 0.7 ? "Building the villages" : "Planting the trees");
    if (all >= 1 || (late(45) && world.ready(eye, 1200) >= 1 && b >= 1) || late(100)) break; await nap(15);
  }
  // Pictures to the graphics card, sheet music and instruments: a little at a time.
  const list = world.pictures(), jobs = [...list.map((t) => () => t.onUpdate && r.initTexture(t)), ...TAPES.map((id) => () => kit.early(id))]; let end = performance.now() + 30;
  for (let i = 0; i < jobs.length; i++) { jobs[i](); if (performance.now() > end) { progress(0.75 + 0.12 * i / jobs.length, i < list.length ? "Painting the fields" : "Tuning the band"); await nap(); end = performance.now() + 30; } }
  progress(0.87); await Promise.race([heard, nap(20000)]); progress(0.87, "Waking the elves"); await nap(); await Promise.race([Promise.all([r.compileAsync(outside, cam), r.compileAsync(inside, cam)]), nap(15000)]);
  // Each kind of picture is drawn once, unseen, so that nothing halts at the first cut.
  const was = [view, title], tour = [["film", "santa"], ["film", "diner"], ["film", "folk"], ["seat"], ["cab"], ["chase"], ["film", "leaving"], ["film", "high"], ["film", "platform"]]; title = false;
  for (const [i, [v, shot]] of tour.entries()) { view = v; cut = 1; if (shot) film.hold(shot, ride.s); step(0.001); draw(); progress(0.89 + 0.11 * (i + 1) / tour.length, "Waking the elves"); await nap(); }
  [view, title] = was; film.rewind(); cut = 1; step(0.001); draw(); progress(1, "All aboard"); await nap(350);
  world.many = 6; last = performance.now(); requestAnimationFrame(frame); open();
}
if (auto) await load();
// For pictures in tests: ?steps, then await shot({...}).
else window.shot = async (o) => { if (o.view || o.s !== undefined) title = false; if (o.view) { view = o.view; cut = 1; look.yaw = o.yaw ?? 0; look.pitch = o.pitch ?? 0; look.far = o.far ?? 1; } if (o.fly !== undefined) scenes.fly = o.fly; if (o.shot) { film.hold(o.shot, o.s ?? ride.s, o.side); } if (o.time) { sky.set(o.time, true); time = o.time; } if (o.s !== undefined) { ride.s = o.s; ride.v = o.v ?? 38; ride.stopped = false; } if (o.reach) world.reach = o.reach; const s0 = ride.s, v0 = ride.v, t0 = performance.now(); do { step(0.016); if (o.s !== undefined) { ride.s = s0; ride.v = v0; } if (o.doors !== undefined) ride.doors = o.doors; await new Promise((q) => setTimeout(q, 40)); } while ((world.busy || world.strip.busy || world.ready(cam.position, world.reach) < 1 || performance.now() - t0 < 1500) && performance.now() - t0 < 30000); cut = 1; step(0.016); const t1 = performance.now(); draw(); return { ms: performance.now() - t1, calls: r.info.render.calls, tris: r.info.render.triangles, s: ride.s, v: ride.v }; }, clearInterval(boot), open(), window.game = { ride, world, train, way, sky, cam, step, draw, r, film, scenes, kit, inside }, window.ok = 1;
