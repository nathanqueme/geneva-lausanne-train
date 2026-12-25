// The train, six double-deck cars or three lower ones, that follow the line. Inside it is the Santa Express: his carriage and the dining car; and there is the driver's cab.
import * as THREE from "three";
import { U, aim, smooth } from "./core.js";
import { makeBodies, PITCH, BOGIE, DOOR, DW, NOSE } from "./train/body.js";
import { paint, ghost } from "./train/paint.js";
import { makeCab } from "./train/cab.js";
import { Cabins } from "./santa/cabin.js";
import { OURS as SANTA, DINER } from "./santa/kit.js";
import { L as WHERE } from "./lines.js";

const CARS = WHERE.train.cars, OURS = WHERE.train.ours, WHEEL = 0.46;

export async function makeTrain({ line, outside, inside, kit, low }) {
  const length = CARS * PITCH, B = makeBodies(), M = B.mat, cars = [];
  const mesh = (g, m, to, shadow = false) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = shadow; o.matrixAutoUpdate = false; to.add(o); return o; };
  for (let i = 0; i < CARS; i++) {
    const at = new THREE.Object3D(), turn = new THREE.Group(), end = i === 0 || i === CARS - 1; at.matrixAutoUpdate = false; at.add(turn); if (i === CARS - 1) turn.rotation.y = Math.PI;
    const c = { at, turn, end, shell: mesh(end ? B.end : B.mid, paint, turn, true), glass: mesh(end ? B.glassEnd : B.glassMid, M.glass, turn), signs: mesh(B.signs[i], M.signs, turn) };
    c.signs.renderOrder = 2;
    if (end) { c.nose = mesh(B.nose, i ? M.back : M.front, turn, true); c.halo = mesh(i ? B.haloBack : B.haloFront, i ? M.haloBack : M.haloFront, turn); c.halo.renderOrder = 3; }
    outside.add(at); cars.push(c);
  }
  // Wheels, bogies and door leaves: one mesh each, measured from the middle of the train.
  const hub = new THREE.Object3D(); hub.matrixAutoUpdate = false; outside.add(hub);
  const many = (g, n) => { const o = new THREE.InstancedMesh(g, paint, n); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 85); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; hub.add(o); return o; };
  const bogies = many(B.bogie, CARS * 2), axles = many(B.axle, CARS * 4), leaves = [many(B.leaf[0], CARS * 4), many(B.leaf[1], CARS * 4)];
  bogies.castShadow = axles.castShadow = false;
  // The lamps of the front light the track at night.
  const beam = new THREE.SpotLight(0xfff1d6, 0, 260, 0.36, 1, 1.4); beam.visible = false; outside.add(beam, beam.target);

  const rooms = new Cabins(kit, inside, low), cab = makeCab(inside), homes = { [SANTA]: OURS, [DINER]: Math.min(CARS - 1, OURS + 1), crew: 0 }, sit = new THREE.Vector3(), room = new THREE.Matrix4(), cabinFrame = (c) => rooms.frame(cars[homes[c]].at.matrix, room), seat = { get at() { return cabinFrame(SANTA); }, eye: new THREE.Vector3(-0.98, 2.41, -1.40), look: new THREE.Vector3(-1.98, 2.27, -0.42) }, drive = { at: cars[0].at, eye: cab.eye, look: cab.look };
  const m = new THREE.Matrix4(), q = new THREE.Matrix4(), t = new THREE.Matrix4(), back = new THREE.Matrix4(), f = new THREE.Vector3(), r = new THREE.Vector3(), d = new THREE.Vector3(), rock = new THREE.Matrix4(), none = new THREE.Matrix4().makeScale(0, 0, 0);
  // Also right for the tail behind the first metre of the line.
  const pos = (s, o) => { line.pos(s, o); if (s < 0) o.addScaledVector(line.dir(0, d), s); return o; };
  const frame = (s, o) => { pos(s + 0.5, f); pos(s - 0.5, r); d.subVectors(f, r).normalize(); return aim(f.add(r).multiplyScalar(0.5), d, o); };
  let roll = 0, last = null, hidden = false;

  function update(s, v = 0, dt = 0, { doors = 0, side = "right", cabin = null, own = false, clock = 0, cam = null, night = U.uNight.value, next = "", time = "" } = {}) {
    roll = (roll + (last === null ? 0 : s - last) / WHEEL) % (Math.PI * 2); last = s;
    const lively = Math.min(1, v / 30), away = cabin === null ? -1 : homes[cabin];
    frame(s - length / 2, hub.matrix); back.copy(hub.matrix).invert(); hub.matrixWorldNeedsUpdate = true;
    cars.forEach((c, i) => {
      const mid = s - PITCH * (i + 0.5); pos(mid + BOGIE, f); pos(mid - BOGIE, r); d.subVectors(f, r).normalize(); aim(f.clone().add(r).multiplyScalar(0.5), d, m);
      // It leans and nods a very little as it runs.
      const x = mid * 0.043 + i; rock.makeRotationZ(lively * 0.0016 * (Math.sin(x) + 0.6 * Math.sin(x * 2.7))); rock.elements[13] = lively * 0.004 * Math.sin(x * 1.9 + 1);
      c.at.matrix.multiplyMatrices(m, rock); c.at.matrixWorldNeedsUpdate = true; c.at.updateMatrixWorld(true);
      const gone = i === away; c.shell.material = gone ? ghost : paint; c.glass.visible = c.signs.visible = !gone; if (c.nose) c.nose.visible = c.halo.visible = !gone;
      for (let b = 0; b < 2; b++) {
        frame(mid + (b ? -BOGIE : BOGIE), q).premultiply(back); bogies.setMatrixAt(i * 2 + b, q);
        for (let a = 0; a < 2; a++) { t.makeRotationX(roll); t.setPosition(0, WHEEL, a ? -1.25 : 1.25); axles.setMatrixAt(i * 4 + b * 2 + a, t.premultiply(q)); }
      }
      m.copy(c.at.matrix).premultiply(back); let n = i * 4; const w = side === "left" ? 1 : -1;
      for (const e of [1, -1]) for (const sg of [1, -1]) {
        const o = sg === w ? doors : 0, slide = (DW - 0.05) * smooth(0.18, 1, o), x = 1.388 + 0.055 * smooth(0, 0.2, o);
        for (const k of [0, 1]) { t.makeBasis(f.set(0, 0, -sg), r.set(0, 1, 0), d.set(sg, 0, 0)).setPosition(sg * x, 0, e * DOOR - sg * (k ? -slide : slide)); leaves[k].setMatrixAt(n, gone ? none : t.premultiply(m)); }
        n++;
      }
    });
    for (const o of [bogies, axles, ...leaves]) o.instanceMatrix.needsUpdate = true; hub.updateMatrixWorld(true);
    beam.visible = night > 0.15 && !hidden; if (beam.visible) { beam.intensity = 250 * night; beam.position.set(0, 2.6, NOSE - 6).applyMatrix4(cars[0].at.matrix); beam.target.position.set(0, -0.3, NOSE + 36).applyMatrix4(cars[0].at.matrix); beam.target.updateMatrixWorld(); }
    if (hidden) return; now = { cabin, own, night, next, time, v, dt, s, doors, clock, hello: ride_(v) };
  }
  // Once the camera is where it will be: the room round it, and who is in there.
  let now = null; const ride_ = (v) => 1 - smooth(4, 14, v);
  function furnish(cam) {
    const { cabin, own, night } = now, c = cabin; rooms.show(c); cab.show(c === "crew"); if (c === null) return; const at = cars[homes[c]].at.matrix;
    if (c === "crew") { cab.update(at, now); rooms.updateCrew(at, cam, now.clock, now.hello); sit.copy(cab.eye); } else { rooms.update(c, at, cam, own, night); sit.set(0, 2.4, 0); }
    shade(at, c);
  }
  // The sun of the inner scene throws the shadows of the window frames.
  // The car around us does not change, so its shadows are drawn again only when the train has turned against the sun; else the old ones are carried along.
  let sun = null, wait = false, whose = null; const kept = new THREE.Matrix4(), taken = new THREE.Matrix4(), way = new THREE.Vector3(), old = new THREE.Vector3();
  function shade(at, front) {
    sun ??= inside.children.find((o) => o.isDirectionalLight); if (!sun) return; const sh = sun.shadow;
    if (!sun.castShadow) { sun.castShadow = true; sh.autoUpdate = false; sh.mapSize.setScalar(low ? 1024 : 2048); const c = sh.camera; c.left = c.bottom = -10.5; c.right = c.top = 10.5; c.near = 1; c.far = 60; sh.bias = -0.0006; sh.normalBias = 0.012; sh.radius = 3; c.updateProjectionMatrix(); }
    f.copy(sit).applyMatrix4(at); sun.target.position.copy(f); sun.position.copy(f).addScaledVector(U.uSun.value, 30); sun.target.updateMatrixWorld();
    if (wait && !sh.needsUpdate) { kept.copy(sh.matrix).multiply(taken); wait = false; }
    way.copy(U.uSun.value).transformDirection(back.copy(at).invert());
    if (whose !== front || way.dot(old) < 0.999985) { if (!wait) { whose = front; old.copy(way); taken.copy(at); sh.needsUpdate = wait = true; } }
    if (!wait) sh.matrix.multiplyMatrices(kept, back);
  }
  const hide = (on = true) => { hidden = on; hub.visible = !on; for (const c of cars) c.at.visible = !on; };
  return { length, update, furnish, seat, cab: drive, cabinFrame, hide };
}
