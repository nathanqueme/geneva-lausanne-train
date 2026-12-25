// Puts it together: one line, one train, two scenes (the country, then the car we sit in on top), four ways to look.
import * as THREE from "three";
import { Line, U, clamp, mix, ease, smooth } from "./core.js";
import { Sky } from "./sky.js";
import { World } from "./world.js";
import { makeTrain } from "./train.js";
import { makeWay } from "./way.js";
import { Ride } from "./ride.js";
import { makeUI } from "./ui.js";
import { makeSound } from "./sound.js";
import { L } from "./lines.js";

const ask = new URLSearchParams(location.search), touch = matchMedia("(pointer: coarse)").matches, low = ask.has("low") || (touch && !ask.has("high")), auto = !ask.has("steps"), board = document.getElementById("board");
const canvas = document.getElementById("view"), r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: !auto });
r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = false; r.info.autoReset = false;
const outside = new THREE.Scene(), inside = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 1.2, 160000), sky = new Sky(r, outside, inside); sky.sun.shadow.mapSize.setScalar(low ? 1536 : 3072);
let ratio = Math.min(devicePixelRatio, 2);
const fit = () => { r.setPixelRatio(ratio); r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener("resize", fit); fit();

const label = board?.innerHTML; if (board) { board.disabled = true; board.textContent = "Laying the track…"; }
const line = await Line.load(), world = new World(r, outside, line, low); await world.load(); if (board) board.textContent = "Coupling the cars…";
const ride = new Ride(line), [train, way] = await Promise.all([makeTrain({ line, outside, inside }), makeWay({ line, outside, ground: (x, z) => world.height(x, z), low })]); ride.trainLength = train.length; way.sink?.(world.strip.h);
let view = ask.get("view") ?? "seat", time = ask.get("time") ?? "noon", now = 0; sky.set(time, true);
if (ask.has("s")) { ride.s = +ask.get("s"); }
const sound = makeSound(), ui = makeUI({ line, ride, sound, view, time, onView: (v) => { view = v; look.yaw = look.pitch = 0; cut = 1; }, onTime: (t) => { time = t; sky.set(t); }, onStart: () => { if (intro === null) return; intro = null; cut = 1; veil(1); const t0 = performance.now(), w = setInterval(() => { if ((world.ready(cam.position, 700) >= 1 && !world.strip.busy && performance.now() - t0 > 700) || performance.now() - t0 > 12000) { clearInterval(w); held = false; veil(0); } }, 100); held = auto; } });
// Behind the title a train runs along; whoever boards finds it at the first station.
let intro = ask.has("s") ? null : L.intro[0], held = false; const cloth = document.createElement("div"); cloth.style.cssText = "position:fixed;inset:0;background:#0f1d29;opacity:0;pointer-events:none;transition:opacity .45s;z-index:1"; canvas.after(cloth); const veil = (x) => { cloth.style.opacity = x; };

// Looking about: drag, wheel or two fingers.
const look = { yaw: 0, pitch: 0, far: 1, y: 0, p: 0, f: 1 }, hold = new Map(); let cut = 1, gap = 0;
canvas.addEventListener("pointerdown", (e) => { hold.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); gap = 0; });
canvas.addEventListener("pointermove", (e) => {
  const h = hold.get(e.pointerId); if (!h) return; const k = (view === "seat" || view === "cab" ? 0.0021 : 0.0045) * (cam.fov / 50); if (hold.size === 1) { look.yaw += (e.clientX - h[0]) * k; look.pitch += (e.clientY - h[1]) * k; }
  h[0] = e.clientX; h[1] = e.clientY; if (hold.size === 2) { const [a, b] = [...hold.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) look.far = clamp(look.far * gap / g, 0.45, 3); gap = g; }
});
for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, (e) => { hold.delete(e.pointerId); gap = 0; });
canvas.addEventListener("wheel", (e) => { e.preventDefault(); look.far = clamp(look.far * Math.exp(e.deltaY * 0.0011), 0.45, 3); }, { passive: false });

const eye = new THREE.Vector3(), to = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), f = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, "YXZ"), m = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0); let floor = 0;
function aimCamera(dt, s, view) {
  const k = cut ? 1 : ease(9, dt); look.y = mix(look.y, look.yaw, k); look.p = mix(look.p, look.pitch, k); look.f = mix(look.f, look.far, k); const tall = innerHeight > innerWidth; let fov = 50;
  if (view === "seat" || view === "cab") {
    const p = view === "seat" ? train.seat : train.cab, at = p.at; at.updateWorldMatrix(true, false); eye.copy(p.eye); to.copy(p.look).sub(p.eye);
    look.yaw = view !== "seat" ? clamp(look.yaw, -1.6, 1.6) : L.back ? clamp(look.yaw, -2.6, 1.35) : clamp(look.yaw, -1.35, 2.6); look.pitch = clamp(look.pitch, -0.8, 0.7);
    const yaw = Math.atan2(to.x, to.z) + look.y, pit = Math.asin(to.y / to.length()) + look.p; to.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)).add(eye);
    const v = clamp(ride.v / 40), t = now; eye.x += Math.sin(t * 5.1) * 0.0016 * v; eye.y += (Math.sin(t * 7.3) + Math.sin(t * 11.9) * 0.5) * 0.0016 * v; eye.applyMatrix4(at.matrixWorld); to.applyMatrix4(at.matrixWorld);
    cam.up.setFromMatrixColumn(at.matrixWorld, 1); fov = clamp((view === "seat" ? 56 : 54) * look.f, 24, 80) * (tall ? 1.25 : 1);
  } else {
    const mid = s - train.length * (view === "chase" ? 0.22 : 0.3); line.pos(mid, a); line.dir(mid, f); look.pitch = clamp(look.pitch, view === "chase" ? -0.12 : -0.35, 1.15);
    // Outside we see the train against the lake; from the air, the shore as well.
    const base = view === "chase" ? [2.55 * L.side, 0.17, 54] : [2.55 * L.side, 0.30, 330], yaw = Math.atan2(f.x, f.z) + base[0] - look.y + (view === "fly" ? Math.sin(now * 0.02) * 0.5 : Math.sin(now * 0.03) * 0.22), pit = base[1] + look.p + (tall && view === "chase" ? 0.1 : 0), d = base[2] * look.f * (tall ? 1.25 : 1) * (intro === null ? 1 : 0.62);
    b.set(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)); eye.copy(a).addScaledVector(b, d); to.copy(a); to.y += view === "chase" ? 5 : 0;
    const g0 = world.height(eye.x, eye.z); let g = g0; if (g !== null) for (let t = 0.3; t <= 1.04; t += 0.07) { const h = world.roof(mix(to.x, eye.x, t), mix(to.z, eye.z, t)); if (h) g = Math.max(g, Math.min(g0 + 55, to.y + (h + 2 - to.y) / Math.min(t, 1))); }
     floor = cut ? g ?? L.mid : mix(floor, g ?? floor, ease(2.5, dt)); eye.y = Math.max(eye.y, floor + 2.2, (g0 ?? L.mid) + 1.2); cam.up.copy(UP); fov = tall ? 58 : 42;
  }
  cam.position.copy(eye); cam.lookAt(to); if (Math.abs(cam.fov - fov) > 0.01) cam.fov = fov; cut = 0;
}
function draw() {
  r.info.reset(); const view = drawn; cam.near = view === "seat" || view === "cab" ? 0.9 : 1.2; cam.far = 160000; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); world.reflect(cam, auto && !cut && (view === "seat" || view === "cab") ? 3 : 1); r.setRenderTarget(null); r.clear(); r.render(outside, cam);
  if (view === "seat" || view === "cab") { r.clearDepth(); cam.near = 0.04; cam.far = 60; cam.updateProjectionMatrix(); r.shadowMap.autoUpdate = false; r.render(inside, cam); r.shadowMap.autoUpdate = true; }
}
const pad = (x) => String(Math.floor(x)).padStart(2, "0"), dir = new THREE.Vector3(); let drawn = view;
function step(dt) {
  now += dt; U.uTime.value = now; if (!held) ride.update(dt); if (intro !== null) intro = intro > L.intro[1] ? L.intro[0] : intro + dt * 24; const at = intro ?? ride.s, v = intro === null ? ride.v : 24, seen = intro === null ? view : "fly"; drawn = seen; const stop = ride.stops[ride.next], clock = `${pad(ride.clock / 3600 % 24)}:${pad(ride.clock / 60 % 60)}`, night = U.uNight.value;
  train.update(at, v, dt, { doors: intro === null ? ride.doors : 0, side: ride.side, view: seen, night, next: stop?.name ?? "", time: clock }); aimCamera(dt, at, seen); cam.getWorldDirection(dir);
  world.update(cam.position, dir, at, seen === "chase" ? { a: cam.position, b: to } : null); way.update(cam.position, at, v, dt, { night, clock: ride.clock }); sky.update(dt, a.copy(cam.position).addScaledVector(b.copy(dir).setY(0).normalize(), low ? 45 : 95), low ? 85 : 150);
  ui.update(dt, { s: ride.s, view }); sound.update(ride, dt, view);
}
// On a machine that is too slow there is less to see, but what is there stays sharp.
const LESS = [
  () => { world.strip.density = 0.5; world.nearTrees(low ? 55 : 95); }, () => { world.reach *= 0.75; sky.shadows(low ? 1024 : 2048); }, () => { world.strip.density = 0.2; world.nearTrees(45); }, () => { ratio = Math.min(ratio, 1.7); fit(); },
  () => { world.reach = Math.max(2000, world.reach * 0.7); sky.shadows(1024); }, () => { world.strip.density = 0; world.nearTrees(35); }, () => { ratio = Math.min(ratio, low ? 1.5 : 1.25); fit(); }];
const ENOUGH = low ? 1 / 27 : 1 / 42; // phones hold back to 30 pictures a second when they save power: that is not slowness
let last = performance.now(), level = 0, before = 0, idle = 0, times = [];
function pace(d) {
  if (d > 0.25 || document.visibilityState !== "visible" || held || intro !== null || level >= LESS.length) return; times.push(d); if (times.length < 100) return;
  const t = times.sort((a, b) => a - b)[60]; times = []; if (before && t > before * 0.94) idle++; else idle = 0; if (t < ENOUGH || idle >= 3) { before = 0; if (idle >= 3) level = 99; return; } before = t; LESS[level++](); // taking more away does not help: the screen itself is slow
}
function frame(t) { requestAnimationFrame(frame); const d = (t - last) / 1000; last = t; if (d <= 0) return; step(Math.min(d, 0.1)); draw(); pace(d); }
const open = () => { if (board && board.disabled) { board.disabled = false; board.innerHTML = label; } };
if (auto) { requestAnimationFrame(frame); const wait = setInterval(() => { if (world.ready(cam.position, 900) >= 1) { clearInterval(wait); open(); } }, 200); setTimeout(open, 15000); }
// For pictures in tests: ?steps, then await shot({...}).
else window.shot = async (o) => { if (o.view || o.s !== undefined) intro = null; if (o.view) { view = o.view; cut = 1; look.yaw = o.yaw ?? 0; look.pitch = o.pitch ?? 0; look.far = o.far ?? 1; } if (o.time) { sky.set(o.time, true); time = o.time; } if (o.s !== undefined) { ride.s = o.s; ride.v = o.v ?? 38; ride.stopped = false; } if (o.reach) world.reach = o.reach; const s0 = ride.s, v0 = ride.v, t0 = performance.now(); do { step(0.016); if (o.s !== undefined) { ride.s = s0; ride.v = v0; } if (o.doors !== undefined) ride.doors = o.doors; await new Promise((q) => setTimeout(q, 40)); } while ((world.busy || world.strip.busy || world.ready(cam.position, world.reach) < 1 || performance.now() - t0 < 1500) && performance.now() - t0 < 30000); cut = 1; step(0.016); const t1 = performance.now(); draw(); return { ms: performance.now() - t1, calls: r.info.render.calls, tris: r.info.render.triangles, s: ride.s, v: ride.v }; }, open(), window.game = { ride, world, train, way, sky, cam, step, draw, r }, window.ok = 1;
