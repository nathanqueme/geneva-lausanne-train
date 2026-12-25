// Santa, his elves, the reindeer and the two carriages of the Santa Express. They are made by a small program (kit.wasm, from the game Santa Express)
// that knows how each of them moves; it gives rows of rounded solids, 20 numbers each, and this file draws them.
import * as THREE from "three";
import { get } from "../core.js";
import { skin, skinDepth } from "./skin.js";
import url from "./kit.wasm?url";

export const OURS = 3, DINER = 4, N = 20, ROUND = new Set([0, 5, 11, 13]);
export const SCENE = { welcome: 0, tree: 1, snowman: 2, fire: 3, herd: 4, sleigh: 5, pulled: 6, stall: 7, signal: 8, lamps: 9, crew: 10 };

export async function openKit() {
  let X, take = () => {}; const shapes = [], tapes = [];
  const f32 = (p, n) => new Float32Array(X.memory.buffer, Number(p), Number(n)), u32 = (p, n) => new Uint32Array(X.memory.buffer, Number(p), Number(n));
  const page = {
    page_mesh(s, p, n, q, m) {
      const a = f32(p, n), k = a.length / 6, P = new Float32Array(k * 3), D = new Float32Array(k * 3), g = new THREE.InstancedBufferGeometry();
      for (let i = 0; i < k; i++) { P.set(a.subarray(i * 6, i * 6 + 3), i * 3); D.set(a.subarray(i * 6 + 3, i * 6 + 6), i * 3); }
      g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(D, 3)); g.setAttribute("aRound", new THREE.BufferAttribute(new Uint8Array(k).fill(ROUND.has(s) ? 1 : 0), 1));
      g.setIndex(new THREE.BufferAttribute(k < 65536 ? new Uint16Array(u32(q, m)) : u32(q, m).slice(), 1)); shapes[s] = g;
    },
    page_rows: (layer, car, shape, p, n) => take(layer, car, shape, f32(p, n)), page_pcm: (id, p, n) => { tapes[id] = f32(p, n).slice(); },
  };
  const env = new Proxy(page, { get: (t, k) => t[k] ?? (() => 0), has: () => true }), bytes = await get(url);
  X = (await WebAssembly.instantiate(bytes, { env })).instance.exports; X.__wasm_call_ctors?.();
  const still = {}; take = (l, c, s, xs) => { (still[`${l}/${c}`] ??= []).push([s, xs.slice()]); }; const H = X.kit_open(); take = () => {};
  return {
    shapes, still,
    ride: (o) => X.kit_ride(H, o.clock, o.v, o.pull, o.gone, o.hour, o.night, o.under, o.whistle, o.hello ? 1 : 0),
    car(c, eye, look, half, within, view, each) { take = (l, k, s, xs) => each(s, xs); X.kit_car(H, c, eye.x, eye.y, eye.z, look.x, look.y, look.z, half, within, view); take = () => {}; },
    scene(kind, seed, clock, hello, eye, look, half, each) { take = (l, k, s, xs) => each(s, xs); X.kit_scene(H, 0, kind, seed, clock, hello, eye.x, eye.y, eye.z, look.x, look.y, look.z, half); take = () => {}; },
    // `early` makes a sound before it is wanted, as that takes a moment.
    early(id) { if (!tapes[id]) X.kit_sound(id); },
    sound(id) { if (!tapes[id]) X.kit_sound(id); const t = tapes[id]; tapes[id] = null; return t; },
  };
}

// Left becomes right: for a carriage whose window looks to the other side.
export function mirrored(xs) { const o = xs.slice(); for (let i = 0; i < o.length; i += N) for (const k of [0, 3, 6, 9]) o[i + k] = -o[i + k]; return o; }

// Many solids, sorted by shape: a mesh for each shape, all with one material.
export class Heap extends THREE.Group {
  constructor(kit, { indoors = false, glass = false, shadow = true } = {}) {
    super(); this.kit = kit; this.mat = skin({ indoors, glass }); this.sets = []; this.shadow = shadow && !glass; this.glass = glass; this.matrixAutoUpdate = false;
  }
  set(s) {
    let q = this.sets[s]; if (q) return q; const src = this.kit.shapes[s], g = new THREE.InstancedBufferGeometry(); g.index = src.index; for (const k of ["position", "normal", "aRound"]) g.setAttribute(k, src.attributes[k]);
    const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = this.shadow; m.receiveShadow = !this.glass; m.customDepthMaterial = skinDepth(); if (this.glass) m.renderOrder = 4; this.add(m);
    return this.sets[s] = q = { g, m, n: 0, room: 0, data: null, buf: null };
  }
  clear() { for (const q of this.sets) if (q) q.n = 0; }
  // Adds rows, through `at` (a Matrix4) if there is one, or mirrored.
  put(s, xs, at = null, mirror = false) {
    const q = this.set(s), n = xs.length / N; if (!n) return;
    if (q.n + n > q.room) { q.room = Math.ceil((q.n + n) * 1.4 + 8); const d = new Float32Array(q.room * N); if (q.data) d.set(q.data.subarray(0, q.n * N)); q.data = d; q.g.dispose(); q.buf = new THREE.InstancedInterleavedBuffer(d, N); q.buf.setUsage(THREE.DynamicDrawUsage); "ABCDE".split("").forEach((k, i) => q.g.setAttribute("i" + k, new THREE.InterleavedBufferAttribute(q.buf, 4, i * 4))); }
    const d = q.data; let o = q.n * N; d.set(xs, o);
    if (at) { const e = at.elements; for (let i = 0; i < n; i++, o += N) for (let k = 0; k < 12; k += 3) { const x = d[o + k], y = d[o + k + 1], z = d[o + k + 2], w = k ? 0 : 1; d[o + k] = e[0] * x + e[4] * y + e[8] * z + e[12] * w; d[o + k + 1] = e[1] * x + e[5] * y + e[9] * z + e[13] * w; d[o + k + 2] = e[2] * x + e[6] * y + e[10] * z + e[14] * w; } }
    else if (mirror) for (let i = 0; i < n; i++, o += N) for (let k = 0; k < 12; k += 3) d[o + k] = -d[o + k];
    q.n += n;
  }
  done() { for (const q of this.sets) if (q) { q.g.instanceCount = q.n; q.m.visible = q.n > 0; if (q.buf && q.n) { q.buf.clearUpdateRanges(); q.buf.addUpdateRange(0, q.n * N); q.buf.needsUpdate = true; } } }
  fill(list, mirror) { this.clear(); for (const [s, xs] of list ?? []) this.put(s, xs, null, mirror); this.done(); return this; }
}
