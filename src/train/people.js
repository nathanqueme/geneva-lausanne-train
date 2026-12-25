// Fellow passengers: calm sitting figures, busy with a book, a telephone or the view.
import * as THREE from "three";
import { smooth, clamp, rnd } from "../core.js";
import { Kit, place, box, rod, ball, soft, limb, rings, weld } from "./paint.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z), g2 = (dx, dy, a, b) => Math.exp(-(dx * dx) / a - (dy * dy) / b);
// Surface of the head in the direction d.
function headAt(d, fem) {
  const down = smooth(0, -0.95, d.y), front = smooth(-0.1, 0.7, d.z), p = V(d.x * 0.0745 * (1 - (fem ? 0.36 : 0.27) * down), d.y * 0.113, d.z * 0.095 * (1 - 0.30 * down * (1 - front)));
  p.z += front * (0.010 * down + 0.016 * g2(d.x, d.y + 0.17, 0.012, 0.026) + 0.003 * g2(d.x, d.y + 0.50, 0.06, 0.012) + 0.004 * g2(d.x, d.y + 0.82, 0.06, 0.04) - 0.007 * (g2(d.x - 0.36, d.y - 0.03, 0.03, 0.02) + g2(d.x + 0.36, d.y - 0.03, 0.03, 0.02)) + 0.004 * g2(d.x, d.y - 0.25, 0.3, 0.012));
  return p;
}
function dome(f, a = 26, b = 20) { const g = new THREE.SphereGeometry(1, a, b), P = g.attributes.position, d = V(0, 0, 0); for (let i = 0; i < P.count; i++) { const p = f(d.fromBufferAttribute(P, i).normalize()); P.setXYZ(i, p.x, p.y, p.z); } return weld(g); }
// Height of the hair line for each side of the head: forehead, temple, ear, neck.
const LINES = { short: [.62, .40, -.12, -.62], long: [.66, .42, -.30, -.70], bald: [1.3, 1.2, .10, -.55], cap: [.34, .30, .16, -.10], curly: [.60, .36, -.22, -.60] };
function hairShape(style, seed, a = 24, b = 18) {
  const L = LINES[style] ?? LINES.short, thick = { short: .013, long: .017, bald: .006, cap: .015, curly: .036 }[style] ?? .013;
  return dome((d) => {
    const az = Math.abs(Math.atan2(d.x, d.z)) / Math.PI * 3, i = Math.min(2, Math.floor(az)), t = az - i, y = L[i] + (L[i + 1] - L[i]) * t * t * (3 - 2 * t), on = smooth(-0.07, 0.10, d.y - y), p = headAt(d, false);
    let k = thick + (style === "cap" ? 0 : 0.004 * Math.sin(d.x * 19 + seed) * Math.cos(d.y * 13 + d.z * 9 + seed)); if (style === "curly") k += 0.007 * Math.sin(d.x * 31 + seed) * Math.sin(d.y * 29) * Math.sin(d.z * 33 + seed);
    if (style !== "cap" && style !== "bald") k += 0.008 * smooth(0.3, 0.9, d.y);
    return p.addScaledVector(d, -0.016 + (k + 0.016) * on);
  }, a, b);
}
const strands = (a, b, seed) => (p) => 0.86 + 0.16 * Math.sin(Math.atan2(p.x - a, p.z - b) * 34 + seed + p.y * 20) + 0.06 * Math.sin(p.y * 90);

// `at`: the floor under the hips, looking along +z. Sizes in metres.
export function person(kit, at, o) {
  const k = new Kit(), z = o.far ? .7 : o.near ? 1.6 : 1, e = (n) => Math.max(5, Math.round(n * z)), { skin = 0xe0b090, hair = 0x3a2618, style = "short", top = 0x39506b, legs = 0x2b303a, shoes = 0x23211f, fem = false, pose = "lap", turn = 0, nod = 0, seed = 1, knit = 0, bare = 0 } = o;
  const S = { hex: skin, rough: .62 }, T = { hex: top, rough: .9, tex: knit ? 2 : 0, uv: (p) => [(p.x + p.z * .7) * 5, p.y * 5] }, L = { hex: legs, rough: .88, tex: 2, uv: (p) => [(p.x + p.z) * 14, (p.y + p.z) * 14] }, w = fem ? .90 : 1.02;
  // trunk
  const lean = pose === "table" ? .05 : 0, B = [[.45, .02, .165, .125], [.50, .005, .186, .140], [.58, -.02, .182, .134], [.68, -.052, fem ? .150 : .168, .118], [.78, -.082, fem ? .155 : .170, .122], [.87, -.103, .176, fem ? .134 : .126], [.95, -.120, .190, .118], [1.005, -.134, .184, .100], [1.045, -.142, .148, .083], [1.075, -.145, .098, .070], [1.10, -.143, .066, .062]].map(([y, z, a, b]) => [y, z + lean * smooth(.5, 1.05, y), a * w, b]);
  k.add(rings(B, e(16), .88), { ...T, shade: (p) => .80 + .2 * smooth(.5, .8, p.y) + .03 * Math.sin(p.y * 52 + p.x * 14) * smooth(.95, .6, p.y) });
  const nz = -.138 + lean; k.add(limb([[0, 1.05, nz - .004], [0, 1.12, nz], [0, 1.20, nz + .014]], [.056, .051, .053], 10, 4), S);
  if (o.collar) k.add(new THREE.TorusGeometry(.066, .017, 6, 16), { hex: o.collar, rough: .9, at: place(0, 1.095, nz + .002, Math.PI / 2 - .2, 0, 0, [1.02, 1, 1]) });
  if (o.scarf) for (const [y, r] of [[1.085, .078], [1.115, .070]]) k.add(new THREE.TorusGeometry(r, .026, 7, 16), { hex: o.scarf, rough: .95, tex: 2, uv: (p) => [p.x * 6, p.z * 6], at: place(0, y, nz, Math.PI / 2 - .12, seed) });
  if (o.hood) k.add(soft(.27, .16, .10, .045, null, [2, 2, 1], 3), { hex: o.hood, rough: .92, tex: 2, uv: (p) => [p.x * 5, p.y * 5], at: place(0, 1.05, nz - .085, .25) });
  // legs
  const cross = pose === "phone" && fem;
  for (const s of [1, -1]) {
    const up = cross && s > 0, kn = up ? [.0, .63, .46] : [s * .115, .545, .47], an = up ? [-.10, .27, .60] : [s * .115, .12, .43 + (s > 0 ? .03 : 0)];
    k.add(limb([[s * .085, .525, .0], [s * .10, up ? .60 : .55, .22], kn, [kn[0] * .95 + an[0] * .05, kn[1] - .10, kn[2] + .025], [(kn[0] + an[0]) / 2, (kn[1] + an[1]) / 2 - .02, (kn[2] + an[2]) / 2 + .01], an], [.088, .080, .066, .062, .056, .045], e(10), e(14)), L);
    k.add(limb([an, [an[0], an[1] - .06, an[2] + .01]], [.036, .036], 8, 2), { hex: o.socks ?? 0x30333a, rough: .9 });
    const f = place(an[0], an[1] - .075, an[2] + .06, up ? .45 : 0, s * .12);
    k.add(soft(.088, .08, .26, .036, (p) => { p.y *= 1 - .35 * smooth(0, .13, p.z); p.x *= 1 - .18 * smooth(.02, .13, p.z) - .12 * smooth(0, -.12, p.z); }, [1, 1, 2]), { hex: shoes, rough: .55, at: f }).add(soft(.092, .024, .268, .010), { hex: o.sole ?? 0xd9d6cf, rough: .7, at: f.clone().multiply(place(0, -.036, 0)) });
  }
  // arms: from the shoulder over the elbow to the wrist, and a hand that goes on in the direction `to`
  const HAND = { book: [[.235, .735, .02], [.105, .80, .255], [-.35, .35, .7]], paper: [[.26, .80, .06], [.24, .93, .30], [-.1, .3, .8]], table: [[.25, .74, .06], [.10, .755, .31], [-.25, -.15, 1]], lap: [[.245, .73, -.03], [.075, .665, .205], [-.75, -.1, .6]], phone: [[.23, .745, .0], [.05, .835, .235], [-.35, .55, .6]], rest: [[.255, .75, .02], [.235, .70, .30], [-.1, -.35, 1]] };
  for (const s of [1, -1]) {
    let h = HAND[pose]; if (pose === "phone" && s < 0 || pose === "chin" && s > 0) h = HAND.lap; if (pose === "chin" && s < 0) h = [[.27, .74, .10], [.10, 1.03, .045], [-.35, .9, -.1]];
    const m = (p) => V(p[0] * s, p[1], p[2] + lean * .6), sh = V(s * .160 * w, 1.0, -.130 + lean), el = m(h[0]), wr = m(h[1]), to = V(h[2][0] * s, h[2][1], h[2][2]).normalize(), c = V(0, 0, 0).lerpVectors(sh, el, .5).add(V(s * .012, .005, -.008)), e2 = V(0, 0, 0).lerpVectors(el, wr, .12), fore = V(0, 0, 0).lerpVectors(el, wr, .55);
    k.add(limb([sh, c, el, e2, fore, wr].map((p) => p.clone()), [.066, .056, .050, .049, .044, bare ? .028 : .036], e(10), e(13)), bare ? S : { ...T, shade: (p) => .92 + .08 * Math.sin(p.y * 60 + p.z * 40) });
    if (bare) k.add(limb([sh, c, V(0, 0, 0).lerpVectors(sh, el, .75)], [.069, .062, .060], 12, 8), T);
    else k.add(limb([V(0, 0, 0).lerpVectors(fore, wr, .8), wr.clone().addScaledVector(to, .004)], [.037, .0365], 12, 2), { ...T, shade: () => .82 });
    const side = V(0, 0, 0).crossVectors(to, V(s, .2, 0)).normalize(); side.crossVectors(side, to).normalize(); const H = (q) => wr.clone().addScaledVector(to, q);
    k.add(limb([H(-.015), H(.02), H(.06), H(.10), H(.135).add(V(0, -.012, 0)), H(.158).add(V(0, -.026, 0))], [.024, .031, .038, .035, .029, .012], 8, e(9), .42, side), S);
    k.add(limb([H(.025).add(V(-s * .018, .012, 0)), H(.065).add(V(-s * .038, .026, 0)), H(.10).add(V(-s * .032, .030, 0))], [.014, .012, .008], 6, 3), S);
  }
  // head, turned about the top of the neck
  const at2 = place(0, 1.165, nz + .008, nod, turn).multiply(place(0, .088, .020)), at3 = at2.clone();
  k.add(dome((d) => headAt(d, fem), e(24), e(18)), { ...S, at: at2 }); const on = (x, y, out = 1.0) => { const z = Math.sqrt(Math.max(0, 1 - x * x - y * y)), p = headAt(V(x, y, z), fem); return p.multiplyScalar(out); };
  const lip = new THREE.Color(skin).lerp(new THREE.Color(0x8a2f2a), fem ? .42 : .24).getHex(), brow = new THREE.Color(hair).lerp(new THREE.Color(skin), .45).getHex();
  k.add(limb([on(-.25, -.47), on(-.10, -.49, 1.004), on(0, -.50, 1.004), on(.10, -.49, 1.004), on(.25, -.47)], [.001, .0038, .0042, .0038, .001], 5, 6), { hex: lip, rough: .5, at: at3 });
  for (const s of [1, -1]) {
    k.add(ball(1, 7), { ...S, at: at2.clone().multiply(place(s * .0735, -.004, -.006, 0, s * .35, 0, [.011, .031, .019])) });
    k.add(limb([on(s * .19, .02, 1.004), on(s * .34, -.025, 1.012), on(s * .50, .025, 1.006)], [.0014, .0026, .0014], 5, 6), { hex: 0x1c1512, rough: .8, at: at2 });
    k.add(limb([on(s * .17, .27, 1.0), on(s * .34, .315, 1.004), on(s * .56, .24, 1.0)], [.0022, .0034, .0012], 6, 8), { hex: brow, rough: .9, at: at2 });
  }
  if (o.beard) k.add(dome((d) => headAt(d, fem).addScaledVector(d, -.014 + .022 * smooth(-.16, -.36, d.y - .32 * (Math.abs(d.x) > .5 ? smooth(.5, 1, Math.abs(d.x)) : 0)) * smooth(-.15, .15, d.z) * (1 - g2(d.x, d.y + .49, .03, .004)))), { hex: o.beard, rough: .95, at: at2 });
  const H = { hex: hair, rough: .58, at: at2 };
  if (style === "cap") { k.add(hairShape("cap", seed, 20, 14), { hex: o.cap, rough: .95, tex: 2, uv: (p) => [Math.atan2(p.x, p.z) * .8, p.y * 7], at: at2 }); k.add(hairShape("short", seed, 18, 13), H); }
  else k.add(hairShape(style === "bun" || style === "tail" ? "long" : style, seed, e(24), e(18)), H);
  if (style === "long") k.add(rings([[-.30, -.075, .068, .026], [-.27, -.074, .086, .034], [-.18, -.064, .094, .043], [-.09, -.050, .092, .056], [-.01, -.034, .086, .066], [.05, -.022, .072, .066], [.08, -.018, .04, .04]], 20, .9), { ...H, at: at2.clone().multiply(place(0, 0, 0, -nod * .8)), shade: strandsIn(seed) });
  if (style === "bun") k.add(soft(.085, .075, .075, .036, (p) => p.multiplyScalar(1 + .04 * Math.sin(p.y * 160)), [1, 1, 1], 4), { ...H, at: at2.clone().multiply(place(0, .055, -.115)) });
  if (style === "tail") k.add(limb([[0, .045, -.095], [0, .040, -.135], [0, -.04, -.150], [.01, -.16, -.130]], [.018, .030, .028, .008], 10, 12), H).add(new THREE.TorusGeometry(.019, .006, 6, 12), { hex: 0xb8323a, rough: .8, at: at2.clone().multiply(place(0, .044, -.108)) });
  if (o.glasses) { for (const s of [1, -1]) k.add(new THREE.TorusGeometry(.021, .0018, 6, 20), { hex: o.glasses, rough: .3, metal: .3, at: at2.clone().multiply(place(s * .029, .003, .096, 0, s * .22, 0, [1.12, .92, 1])) }).add(limb([[s * .053, .006, .089], [s * .076, .008, .04], [s * .077, .0, -.012]], [.0018, .0018, .0018], 5, 4), { hex: o.glasses, rough: .3, at: at2 }); k.add(limb([[-.008, .006, .1], [0, .009, .102], [.008, .006, .1]], [.0017, .0017, .0017], 5, 4), { hex: o.glasses, rough: .3, at: at2 }); }
  if (o.phones) { const c = { hex: o.phones, rough: .4 }; k.add(limb([[-.092, .0, -.01], [-.090, .075, -.01], [-.05, .134, -.008], [0, .148, -.008], [.05, .134, -.008], [.090, .075, -.01], [.092, .0, -.01]], [.007, .007, .008, .009, .008, .007, .007], 6, 18), { ...c, at: at2 }); for (const s of [1, -1]) k.add(soft(.032, .078, .066, .015, null, [1, 1, 1]), { ...c, at: at2.clone().multiply(place(s * .092, -.004, -.008)) }).add(rod(.022, .034, 14), { hex: 0xb9bec2, rough: .3, metal: .6, at: at2.clone().multiply(place(s * .093, -.004, -.008, 0, 0, Math.PI / 2)) }); }
  // what they hold
  const pz = lean * .6;
  if (pose === "book") for (const s of [1, -1]) { k.add(box(.125, .004, .185), { hex: o.book ?? 0x2f6f62, rough: .6, at: place(s * .060, .888, .335 + pz, -.95, 0, s * .16) }); k.add(soft(.118, .014, .175, .006), { hex: 0xf3ecdc, rough: .9, at: place(s * .058, .896, .328 + pz, -.95, 0, s * .16) }); for (let i = 0; i < 9; i++) k.add(box(.088, .0006, .003), { hex: 0x8d877b, at: place(s * .058, .896, .328, -.95, 0, s * .16).multiply(place(0, .0074, -.066 + i * .0155)) }); }
  if (pose === "phone") k.add(soft(.074, .152, .009, .004), { hex: 0x15171a, rough: .3, at: place(.0, .925, .322, .62) }).add(box(.066, .140, .001), { hex: 0xbfd8f2, glow: .9, at: place(.0, .925, .322, .62).multiply(place(0, 0, -.0052)) });
  if (pose === "paper") for (const s of [1, -1]) k.add(news(s), { hex: 0xe4e0d6, rough: .95, at: place(0, 1.0, .37, .12) });
  if (pose === "table") k.add(soft(.32, .012, .22, .005), { hex: 0xa9adb1, rough: .35, metal: .7, at: place(0, .742, .40) }).add(soft(.32, .21, .008, .003), { hex: 0xa9adb1, rough: .35, metal: .7, at: place(0, .842, .535, .28) }).add(box(.30, .19, .001), { hex: 0xcfe0f4, glow: .8, at: place(0, .842, .530, .28) }).add(box(.27, .001, .10), { hex: 0x2a2c2f, at: place(0, .7487, .43) });
  kit.kit(k, o.size ? at.clone().scale(V(o.size, o.size, o.size)) : at);
}
const strandsIn = (seed) => { const f = strands(0, 0, seed); return (p) => clamp(f(p), .7, 1.05); };
// A page of a newspaper, bent a little, with grey blocks of text.
function news(s) {
  const n = 12, m = 32, g = new THREE.PlaneGeometry(.29, .40, n, m), P = g.attributes.position, C = [];
  for (let i = 0; i < P.count; i++) { const x = (P.getX(i) + .145) / .29, y = P.getY(i) / .4 + .5, r = Math.floor(y * m), col = (x * 4) % 1, on = x > .06 && x < .95 && y > .05 && y < .93; P.setXYZ(i, s * x * .29, P.getY(i), .03 * Math.sin(x * 2.6) * 1.2 + .02 * y * x); let c = 1; if (on && col > .08) c = y > .84 ? .25 : y > .5 && x > .5 ? .5 + .2 * rnd(Math.floor(x * 9), r >> 2) : r % 2 ? .62 : 1; C.push(c, c, c); }
  g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); const I = [...g.index.array], a = s > 0 ? I : I.map((_, i) => I[i - (i % 3) + [0, 2, 1][i % 3]]), k = P.count;
  const pos = [...P.array, ...P.array], col = [...C, ...C], idx = [...a, ...a.map((_, i) => k + a[i - (i % 3) + [0, 2, 1][i % 3]])], o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); o.setIndex(idx); o.computeVertexNormals(); return o;
}
