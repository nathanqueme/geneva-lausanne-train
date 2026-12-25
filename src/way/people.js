// People who wait: made of a few smooth skins, each one different, none of them strange.
import { mix, rnd } from "../core.js";

const SKIN = ["#e8bd9b", "#dca982", "#c98f68", "#9c6644", "#6f452d", "#f0cbb0"], HAIR = ["#2a1d15", "#4a3222", "#7a5534", "#b08a55", "#1a1614", "#8b8a88", "#6d2f1c"];
const TOP = ["#27374d", "#7a2f36", "#3f5b4a", "#c8b48e", "#4b4f57", "#8a6a4a", "#d9d4c8", "#2f6b86", "#b5523a", "#5a4a72", "#e0b13f", "#23262b"], LEGS = ["#22293a", "#33363c", "#4a5568", "#6b5d4b", "#1d1f24", "#8a8272"], BAG = ["#b03a35", "#2d4f7c", "#3b3f45", "#5d7a52", "#c9973c", "#6b3f63"];
const of = (a, r) => a[Math.min(a.length - 1, r * a.length | 0)];
const ring = (x, y, z, w, d, n = 8, tilt = 0) => Array.from({ length: n }, (_, i) => { const t = i / n * 6.28318, c = Math.cos(t), s = -Math.sin(t); return [x + c * w, y + s * d * tilt, z + s * d]; });
// Rings upwards; [x, y, z, half width, half depth].
const skin = (b, R, pick, n) => b.loft(R.map((r) => ring(...r, n)), pick);
const bone = (b, P, n = 6) => {
  // A limb through points [x, y, z, radius].
  b.loft(P.map(([x, y, z, r], i) => {
    const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)], d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], l = Math.hypot(...d) || 1, D = d.map((v) => v / l), k = Math.abs(D[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1];
    let u = [k[1] * D[2] - k[2] * D[1], k[2] * D[0] - k[0] * D[2], k[0] * D[1] - k[1] * D[0]]; const m = Math.hypot(...u); u = u.map((v) => v / m); const v = [D[1] * u[2] - D[2] * u[1], D[2] * u[0] - D[0] * u[2], D[0] * u[1] - D[1] * u[0]];
    return Array.from({ length: n }, (_, j) => { const t = j / n * 6.28318, p = Math.cos(t) * r, q = Math.sin(t) * r; return [x + u[0] * p + v[0] * q, y + u[1] * p + v[1] * q, z + u[2] * p + v[2] * q]; });
  }));
};

// Stands at the origin of the frame set in `b`, looking along +z.
export function person(b, id, seated = false) {
  const r = (k) => rnd(id, 40 + k), child = r(0) < 0.07 && !seated, woman = r(1) < 0.5, H = child ? 0.68 + r(2) * 0.12 : woman ? 0.9 + r(2) * 0.08 : 0.96 + r(2) * 0.09, wide = mix(0.92, 1.12, r(3)), skinHue = of(SKIN, r(4)), hair = of(HAIR, r(5)), top = of(TOP, r(6)), legs = of(LEGS, r(7)), dress = woman && r(8) < 0.28, coat = !dress && r(9) < 0.3, lean = (r(10) - 0.5) * 0.05;
  const keep = b.v, seat = seated ? -0.42 : 0; b.v = function (x, y, z, ...n) { b.w = [id % 97, Math.max(0, y + seat) * (seated ? 0 : 1), 0, 0]; return keep.call(b, x * H, (y + seat) * H, z * H, ...n); };
  const S = wide * (woman ? 0.92 : 1), step = 0.09 + r(11) * 0.04, fwd = (r(12) - 0.5) * 0.12;
  b.paint(dress ? skinHue : legs, 0.85);
  for (const k of [-1, 1]) {
    const x = k * step, z = k * fwd;
    if (seated) bone(b, [[x, 0.92, 0, 0.09], [x, 0.9, 0.2, 0.085], [x, 0.88, 0.42, 0.07], [x, 0.7, 0.46, 0.06], [x, 0.5, 0.45, 0.045]]);
    else bone(b, [[x * 0.95, 0.9, 0, 0.095 * S], [x, 0.7, z * 0.3, 0.082 * S], [x, 0.49, z * 0.6 + 0.012, 0.062 * S], [x, 0.3, z * 0.9 - 0.008, 0.056 * S], [x, 0.07, z, 0.044]]);
  }
  b.paint(of(["#26211d", "#efece4", "#6b4630", "#30343c"], r(13)), 0.7); const base = seated ? 0.42 : 0, fz = seated ? 0.46 : 0;
  for (const k of [-1, 1]) { const x = k * step, z = (seated ? 0 : k * fwd) + fz; b.loft([[0, 1], [0.045, 1], [0.09, 0.72]].map(([y, q]) => [[0.045, -0.07], [0.048, 0.06], [0.035, 0.15], [0, 0.175], [-0.035, 0.15], [-0.048, 0.06], [-0.045, -0.07], [0, -0.09]].map(([u, v]) => [x + u * q, base + y, z + (q < 1 ? Math.min(v, 0.05) : v)]).reverse())); }
  const pants = [[0, 0.86, 0, 0.135 * S, 0.1], [0, 0.95, 0, 0.158 * S, 0.112]]; b.paint(dress ? top : legs, 0.85); if (!dress && !coat) skin(b, [...pants, [0, 1.0, 0, 0.155 * S, 0.11]]);
  // The upper body with a hem, a waist, a chest and sloping shoulders.
  b.paint(top, 0.88); const waist = woman ? 0.128 : 0.146, hem = dress ? [[0, 0.52, 0, 0.225, 0.19], [0, 0.75, 0, 0.19, 0.15]] : coat ? [[0, 0.6, 0, 0.185 * S, 0.14], [0, 0.8, 0, 0.176 * S, 0.128]] : [[0, 0.925, 0, 0.166 * S, 0.12]];
  if (seated && (dress || coat)) hem.length = 0, hem.push([0, 0.88, 0, 0.17, 0.13]);
  skin(b, [...hem, [0, 0.98, 0, 0.163 * S, 0.12], [lean * 0.4, 1.1, 0, waist * S + (coat ? 0.015 : 0), 0.103], [lean, 1.27, 0.008, (woman ? 0.152 : 0.176) * S, woman ? 0.122 : 0.118], [lean, 1.37, 0, (woman ? 0.16 : 0.186) * S, 0.104], [lean, 1.43, -0.005, (woman ? 0.13 : 0.152) * S, 0.082], [lean, 1.475, -0.005, 0.068, 0.062], [lean, 1.49, 0, 0.052, 0.052]], null, 10);
  // Arms: hanging, a hand in the pocket, or holding a phone.
  const pose = r(14), sh = (woman ? 0.158 : 0.183) * S, sleeve = r(15) < 0.3 ? 0 : 1; let hold = null;
  for (const k of [-1, 1]) {
    const phone = pose < 0.36 && k > 0, pocket = !phone && (pose > 0.7 || (pose > 0.5 && k > 0)), a = [lean + k * sh, 1.4, -0.005, 0.05], e = phone ? [k * (sh + 0.045), 1.14, 0.03, 0.041] : pocket ? [k * (sh + 0.1), 1.13, -0.05, 0.043] : [k * (sh + 0.045), 1.13, -0.015, 0.041], h = phone ? [k * 0.09, 1.2, 0.24, 0.027] : pocket ? [k * (0.155 * S), 0.96, 0.05, 0.034] : [k * (sh + 0.045), 0.89, 0.04, 0.03];
    b.paint(top, 0.88); bone(b, [[a[0] - k * 0.03, 1.425, -0.005, 0.03], a, [(a[0] + e[0]) / 2, 1.27, 0, 0.048], sleeve ? e : [mix(a[0], e[0], 0.62), 1.24, 0, 0.05]]);
    if (!sleeve) { b.paint(skinHue, 0.6); bone(b, [[(a[0] + e[0]) / 2, 1.27, 0, 0.036], e, h]); } else bone(b, [e, [mix(e[0], h[0], 0.8), mix(e[1], h[1], 0.8), mix(e[2], h[2], 0.8), 0.036]]);
    if (!pocket) { b.paint(skinHue, 0.6); const q = (t) => [0, 1, 2].map((i) => e[i] + (h[i] - e[i]) * t); bone(b, [[...q(0.78), 0.025], [...q(1), 0.036], [...q(1.2), 0.034], [...q(1.34), 0.014]]); }
    if (phone) { b.paint("#15171a", 0.2, 0, 0.5); b.quad([k * 0.09 - 0.035, 1.215, 0.3], [k * 0.09 + 0.035, 1.215, 0.3], [k * 0.09 + 0.035, 1.34, 0.35], [k * 0.09 - 0.035, 1.34, 0.35]); b.quad([k * 0.09 - 0.035, 1.34, 0.35], [k * 0.09 + 0.035, 1.34, 0.35], [k * 0.09 + 0.035, 1.215, 0.3], [k * 0.09 - 0.035, 1.215, 0.3]); } else if (!pocket) hold = [k * (sh + 0.045), 0.84, 0.05, k];
  }
  // Head and neck, hair with a soft edge, a hint of eyes and nose.
  const nod = pose < 0.36 ? 0.03 : 0, X = lean; b.paint(skinHue, 0.6); skin(b, [[X, 1.46, 0, 0.05, 0.05], [X, 1.53, 0.004, 0.047, 0.05], [X, 1.545, 0.02 + nod, 0.05, 0.066], [X, 1.58, 0.022 + nod, 0.066, 0.086], [X, 1.65, 0.014 + nod, 0.076, 0.096], [X, 1.71, 0.008 + nod, 0.073, 0.092], [X, 1.76, 0, 0.05, 0.062], [X, 1.775, 0, 0.012, 0.016]], null, 12);
  b.loft([[X, 1.66, 0.1], [X, 1.628, 0.118], [X, 1.615, 0.1]].map(([x, y, z], i) => ring(x, y, z + nod, [0.006, 0.014, 0.006][i], [0.008, 0.012, 0.006][i], 5)));
  b.paint("#2b211c", 0.4); for (const k of [-1, 1]) { const x = X + k * 0.03, z = 0.1055 + nod; b.quad([x - 0.009, 1.657, z], [x + 0.009, 1.657, z], [x + 0.008, 1.667, z - 0.001], [x - 0.008, 1.667, z - 0.001]); }
  const hat = r(16); b.paint(hair, 0.75); const long = woman && r(17) < 0.65, bald = !woman && r(17) < 0.12;
  if (!bald) skin(b, [...(long ? [[X, 1.4, -0.055, 0.075, 0.045], [X, 1.5, -0.045, 0.085, 0.06]] : []), [X, 1.585, -0.032 + nod, 0.071, 0.064], [X, 1.66, -0.022 + nod, 0.085, 0.083], [X, 1.71, -0.008 + nod, 0.085, 0.099], [X, 1.76, -0.006 + nod, 0.066, 0.08], [X, 1.793, -0.006 + nod, 0.026, 0.034], [X, 1.797, -0.006 + nod, 0.004, 0.005]], null, 10);
  if (hat < 0.14) { b.paint(of(BAG, r(18)), 0.95); skin(b, [[X, 1.69, 0.002 + nod, 0.09, 0.106], [X, 1.735, nod, 0.09, 0.106], [X, 1.79, nod - 0.005, 0.066, 0.078], [X, 1.82, nod - 0.01, 0.02, 0.024], [X, 1.822, nod - 0.01, 0.003, 0.003]], null, 10); }
  // What they carry.
  const c = r(19), bag = of(BAG, r(20));
  if (c < 0.3) { b.paint(bag, 0.85); b.loft([[-0.105, 1], [-0.2, 1], [-0.25, 0.72]].map(([z, q]) => [[-0.13, 1.03], [0.13, 1.03], [0.15, 1.15], [0.13, 1.4], [0.06, 1.45], [-0.06, 1.45], [-0.13, 1.4], [-0.15, 1.15]].map(([x, y]) => [X + x * q, 1.22 + (y - 1.22) * q, z]).reverse())); b.quad([X - 0.095, 1.37, -0.25], [X + 0.095, 1.37, -0.25], [X + 0.095, 1.07, -0.25], [X - 0.095, 1.07, -0.25]); for (const k of [-1, 1]) b.bar([X + k * 0.095, 1.44, -0.06], [X + k * 0.1, 1.2, 0.125], 0.035, 0.012); }
  else if (c < 0.6 && !seated) {
    // A suitcase on wheels beside them.
    const x = (hold?.[3] ?? 1) * 0.36, z = 0.08, h = 0.5 + r(21) * 0.18; b.paint(bag, 0.45); b.loft([[0.06, 0.93], [0.09, 1], [h, 1], [h + 0.03, 0.92]].map(([y, q]) => [[0.17, 0.09], [0.19, 0.06], [0.19, -0.06], [0.17, -0.1], [-0.17, -0.1], [-0.19, -0.06], [-0.19, 0.06], [-0.17, 0.09]].map(([u, v]) => [x + v * q, y, z + u * q]).reverse()));
    b.box(x, h + 0.028, z, 0.15, 0.012, 0.32, false); b.paint("#2a2c2f", 0.5, 0.4); for (const u of [-0.08, 0.08]) b.bar([x, h, z + u], [x, h + 0.36, z + u], 0.014); b.bar([x, h + 0.36, z - 0.09], [x, h + 0.36, z + 0.09], 0.024, 0.024, true); for (const u of [-0.13, 0.13]) for (const v of [-0.06, 0.06]) b.tube([x + v - 0.012, 0.03, z + u], [x + v + 0.012, 0.03, z + u], 0.03, 8, 0.03, true);
  } else if (c < 0.78 && hold) { b.paint(bag, 0.8); const [x, y, z, k] = hold; b.box(x + k * 0.03, y - 0.27, z, 0.1, 0.26, 0.32); for (const u of [-0.07, 0.07]) b.bar([x + k * 0.03, y - 0.15, z + u], [x + k * 0.01, y + 0.02, z + u * 0.3], 0.012); }
  b.v = keep; b.w = [0, 0, 0, 0];
}
