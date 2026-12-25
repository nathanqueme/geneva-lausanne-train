// The two carriages we can sit in: Santa's own, where we have his seat by the window, and the dining car next to it.
import * as THREE from "three";
import { Heap, OURS, DINER } from "./kit.js";
import { L as WHERE } from "../lines.js";

const LONG = 20, PARTS = 5, FLOOR = 1.15;
export const LIFT = WHERE.train.deck > 1 ? 1.35 : 0; // the upper deck, where there is one
const FLIP = new THREE.Matrix4().makeScale(-1, 1, 1), UP = new THREE.Matrix4().makeTranslation(0, LIFT, 0);

// What never moves is cut into lengths, so that what is behind us is not drawn.
class Car extends THREE.Group {
  constructor(kit, c, scene, low) {
    super(); this.c = c; this.kit = kit; this.matrixAutoUpdate = false; this.visible = false; scene.add(this); this.busy = new Heap(kit, { indoors: true }); this.panes = new Heap(kit, { glass: true }).fill(kit.still[`1/${c}`]);
    this.add(this.busy); const cut = Array.from({ length: PARTS }, () => []);
    for (const layer of [0, 2]) for (const [s, xs] of kit.still[`${layer}/${c}`] ?? []) for (let i = 0; i < xs.length; i += 20) {
      // Under the floor and on the roof nobody sees anything from in here.
      const big = Math.max(xs[i + 12], xs[i + 13], xs[i + 14]); if (xs[i + 1] + big < FLOOR - 0.05 || xs[i + 1] - big > 3.95 || (low && big < 0.010)) continue;
      const long = big > 1.6, k = long ? 0 : Math.min(PARTS - 1, Math.max(0, Math.floor((xs[i + 2] / LONG + 0.5) * PARTS))), to = long ? (this.long ??= []) : cut[k]; (to[s] ??= []).push(...xs.subarray(i, i + 20));
    }
    const heap = (list) => new Heap(kit, { indoors: true }).fill(list.flatMap((xs, s) => xs ? [[s, new Float32Array(xs)]] : []));
    this.add(heap(this.long ?? [])); cut.forEach((list, k) => { const h = heap(list), ball = new THREE.Sphere(new THREE.Vector3(0, FLOOR + 1.3, ((k + 0.5) / PARTS - 0.5) * LONG), LONG / PARTS / 2 + 1.75); for (const q of h.sets) if (q) { q.g.boundingSphere = ball; q.m.frustumCulled = true; } this.add(h); }); this.add(this.panes);
  }
}
export class Cabins {
  constructor(kit, inside, low) {
    this.kit = kit; this.cars = { [OURS]: new Car(kit, OURS, inside, low), [DINER]: new Car(kit, DINER, inside, low) }; this.back = new THREE.Matrix4(); this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
    this.crew = new Heap(kit, { shadow: true }); inside.add(this.crew); this.crew.visible = false;
    this.sky = new THREE.HemisphereLight(0xfff0dc, 0x6a5038, 1); inside.add(this.sky); this.tick = 0;
    this.lamps = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffa860, 0, 7, 1.6); inside.add(l); return l; });
  }
  // Where a point of the carriage is, given in v4's own measures: x to the lake is always negative.
  frame(at, out = new THREE.Matrix4()) { out.multiplyMatrices(at, UP); if (WHERE.side < 0) out.multiply(FLIP); return out; }
  show(c) { for (const k in this.cars) this.cars[k].visible = +k === c; this.crew.visible = c === "crew"; this.sky.visible = c === OURS || c === DINER; }
  update(c, at, cam, own, night) {
    const car = this.cars[c]; this.frame(at, car.matrix); car.matrixWorldNeedsUpdate = true; car.updateMatrixWorld(true); this.back.copy(car.matrixWorld).invert();
    this.a.copy(cam.position).applyMatrix4(this.back); cam.getWorldDirection(this.b).add(cam.position).applyMatrix4(this.back); const half = Math.tan(cam.fov * Math.PI / 360) * Math.max(1, cam.aspect);
    car.busy.clear(); this.kit.car(c, this.a, this.b, half, c, own ? 0 : 6, (s, xs) => car.busy.put(s, xs)); car.busy.done(); this.sky.intensity = 0.3 + 0.35 * night;
    this.lamps.forEach((l, i) => { l.intensity = 0.8 + 5 * night; l.position.set(0, 3.2, (i - 1) * 5.4).applyMatrix4(car.matrixWorld); });
  }
  // An elf and a reindeer beside the driver.
  updateCrew(at, cam, clock, hello) {
    for (const l of this.lamps) l.intensity = 0; this.crew.matrix.makeTranslation(0.92, 1.72, 12.15).premultiply(at); this.crew.matrixWorldNeedsUpdate = true; this.crew.updateMatrixWorld(true); this.back.copy(this.crew.matrix).invert(); this.a.copy(cam.position).applyMatrix4(this.back); cam.getWorldDirection(this.b).add(cam.position).applyMatrix4(this.back);
    this.crew.clear(); this.kit.scene(10, 3, clock, hello, this.a, this.b, 0.7, (s, xs) => this.crew.put(s, xs)); this.crew.done();
  }
}
