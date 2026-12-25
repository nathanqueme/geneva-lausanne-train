// A second-class car (the upper deck, where there are two), built around our seat by the window on the lake side (-x). Heights from the floor of the deck.
import * as THREE from "three";
import { clamp, mix, smooth } from "../core.js";
import { Kit, place, box, rod, soft, limb, roundRect, plate, canvas, picture, saloonTrim } from "./paint.js";
import { FLOOR, SALOON, xAt } from "./body.js";
import { person } from "./people.js";
import { makeGlass } from "./glass.js";
import { L as WHERE } from "../lines.js";

const MOD = 1.95, N = 8, SILL = .69, HEAD = 1.535, ROW = .62, IN = .62, OUT = 1.055;
const wallX = (h) => h < .5 ? 1.305 : WHERE.train.deck > 1 ? xAt(FLOOR + Math.max(h, .56)) - .088 : 1.308 - (Math.max(h, .6) - .6) * .0792;
// What lies behind our seat is a mesh of its own, so it is skipped when we look ahead.
const half = (m) => m < 3 ? 0 : 1;
const mid = (m) => -SALOON + MOD * (m + .5);
export const C = { wall: 0xdfe0de, pale: 0xeeeeec, trim: 0x8d9296, dark: 0x2b2f34, cloth: 0x1f3d58, leather: 0x59646d, accent: 0xb3202a, floor: 0x5b5f63 };

function seatPair() {
  const k = new Kit(), cloth = { hex: C.cloth, rough: .95, tex: 1 }, shell = { hex: 0x4a5056, rough: .5 };
  for (const x of [-.235, .235]) {
    k.add(soft(.445, .125, .47, .045, (p) => { p.y += .012 * smooth(.10, .22, Math.abs(p.x)) - .010 * smooth(.12, -.1, p.z) - .02 * smooth(.15, .235, p.z); }, [2, 1, 2]), { ...cloth, uv: (p) => [(p.x + x) / .24, p.z / .24], at: place(x, .415, .045), shade: (p) => .72 + .28 * smooth(.35, .44, p.y) });
    // the back: a hollow for the back, wings at the sides
    const back = place(x, .46, -.175, -.215);
    k.add(soft(.445, .60, .095, .04, (p) => { p.y += .30; p.z += .020 * smooth(.11, .21, Math.abs(p.x)) * (p.z > 0 ? 1 : 0) + .016 * Math.exp(-((p.y - .17) ** 2) / .012) * (p.z > 0 ? 1 : 0); }, [2, 4, 1]), { ...cloth, uv: (p) => [(p.x + x) / .24, p.y / .24], at: back });
    k.add(soft(.36, .215, .085, .036, (p) => { p.y += .715; p.z += .022 * smooth(.08, .17, Math.abs(p.x)) * (p.z > 0 ? 1 : 0) + .006; }, [2, 1, 1]), { hex: C.leather, rough: .5, at: back });
    k.add(plate(roundRect(-.222, -.02, .222, .62, .05), .024, .008, 2), { ...shell, at: back.clone().multiply(place(0, 0, -.066)) }).add(plate(roundRect(-.17, .60, .17, .84, .05), .02, .008, 2), { ...shell, at: back.clone().multiply(place(0, 0, -.052)) });
    k.add(plate(roundRect(-.15, .30, .15, .50, .03), .012, 0, 2), { hex: 0x363b40, rough: .7, at: back.clone().multiply(place(0, 0, -.078)) });
  }
  // arm rests, foot and rail
  for (const x of [-.468, 0, .468]) k.add(soft(.045, .035, .30, .015, (p) => { p.y -= .012 * smooth(.05, .15, p.z); }, [1, 1, 2], 1), { hex: 0x24282c, rough: .55, at: place(x, .655, .0) }).add(limb([[x, .62, -.10], [x, .50, -.13]], [.014, .014], 6, 2), { hex: C.trim, rough: .35, metal: .7 });
  k.add(box(.92, .045, .34), { hex: 0x3a3f44, rough: .6, at: place(0, .335, .03) }).add(box(.09, .30, .22), { hex: 0x3a3f44, rough: .6, at: place(.18, .165, 0) }).add(box(.16, .02, .36), { hex: 0x3a3f44, rough: .6, at: place(.18, .012, .02) });
  // hand grip on the corner towards the aisle
  k.add(limb([[-.40, 1.20, -.355], [-.462, 1.27, -.37], [-.475, 1.17, -.352], [-.462, 1.05, -.325], [-.42, 1.03, -.32]], [.012, .013, .013, .013, .012], 6, 10), { hex: 0xc9ced1, rough: .25, metal: .8 });
  return k.build();
}

function room() {
  const k = new Kit(), K = [new Kit(), new Kit()], F = FLOOR, wall = { hex: C.wall, rough: .62 }, both = (f) => { f(1); f(-1); };
  // Window walls: a plate with a round-cornered opening for each window.
  for (let m = 0; m < N; m++) {
    const hw = MOD / 2, s = new THREE.Shape([[-hw, 0], [hw, 0], [hw, 1.66], [-hw, 1.66]].map((p) => new THREE.Vector2(...p))); s.holes.push(roundRect(-hw + .05, SILL, hw - .05, HEAD, .12, THREE.Path));
    const g = plate(s, .066, 0, 8), rim = new THREE.Shape(roundRect(-hw + .022, SILL - .028, hw - .022, HEAD + .028, .145).getPoints(8)); rim.holes.push(roundRect(-hw + .05, SILL, hw - .05, HEAD, .12, THREE.Path)); const r = plate(rim, .016, .007, 8), seal = new THREE.Shape(roundRect(-hw + .03, SILL - .02, hw - .03, HEAD + .02, .13).getPoints(8)); seal.holes.push(roundRect(-hw + .064, SILL + .014, hw - .064, HEAD - .014, .108, THREE.Path)); const b = plate(seal, .010, .003, 8);
    both((sg) => {
      const on = (g, d) => { const q = g.clone(), P = q.attributes.position, A = q.attributes.normal; for (let i = 0; i < P.count; i++) { const u = P.getX(i), h = P.getY(i), w = P.getZ(i), nu = A.getX(i), nh = A.getY(i), nw = A.getZ(i); P.setXYZ(i, sg * (wallX(h) + d - w), F + h, mid(m) + sg * u); A.setXYZ(i, -sg * nw, nh, sg * nu); } return q; };
      // drawn as seen from inside: thickness goes outwards
      K[half(m)].add(on(g, .066), { ...wall, shade: (p) => { const h = p.y - F; return h < SILL ? .70 + .30 * smooth(0, .55, h) : 1; } }); K[half(m)].add(on(r, .002), { hex: 0xb9bdbf, rough: .42 }); K[half(m)].add(on(b, .066), { hex: 0x0d0e10, rough: .7 });
      // heater along the floor, with slots, and a socket below the table
      if (m % 2 === 0) K[half(m)].add(box(.012, .018, MOD * 2 - .1), { hex: 0x4c5156, rough: .7, at: place(sg * 1.232, F + .175, mid(m) + hw) });
      K[half(m)].add(soft(.012, .075, .13, .005), { hex: 0xf4f4f2, rough: .4, at: place(sg * (wallX(.56) - .004), F + .585, mid(m) + .28) }).add(rod(.021, .004, 16), { hex: 0x33373b, rough: .5, at: place(sg * (wallX(.56) - .011), F + .585, mid(m) + .25, 0, 0, Math.PI / 2) }).add(rod(.021, .004, 16), { hex: 0x33373b, rough: .5, at: place(sg * (wallX(.56) - .011), F + .585, mid(m) + .31, 0, 0, Math.PI / 2) });
      // coat hook on the post
      const hx = wallX(1.40), hz = mid(m) + hw; K[half(m)].add(rod(.016, .01, 14), { hex: 0xc7cbce, rough: .25, metal: .8, at: place(sg * (hx - .004), F + 1.43, hz, 0, 0, Math.PI / 2) }).add(limb([[sg * hx, F + 1.43, hz], [sg * (hx - .035), F + 1.415, hz], [sg * (hx - .045), F + 1.445, hz]], [.006, .006, .007], 5, 4), { hex: 0xc7cbce, rough: .25, metal: .8 });
    });
  }
  // heater box, side cove, ceiling: one long section on each side
  const long = (pts, o, z0 = -SALOON, z1 = SALOON, bits = 1) => both((sg) => {
    const pos = [], nor = [], idx = [], n = pts.length;
    for (let j = 0; j <= bits; j++) for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; pos.push(sg * pts[i][0], F + pts[i][1], mix(z0, z1, j / bits)); nor.push(-sg * dy / l, dx / l, 0); }
    for (let j = 0; j < bits; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; if (sg > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); k.add(g, o);
  });
  long([[1.24, 0], [1.24, .24]], { hex: 0xa5aaad, rough: .6 }); long([[1.24, .24], [1.255, .262], [1.315, .27]], { hex: 0xb6babc, rough: .5 });
  const cove = []; for (let i = 0; i <= 10; i++) { const t = i / 10 * Math.PI / 2; cove.push([.80 + .425 * Math.cos(t), 1.655 + .245 * Math.sin(t)]); }
  long(cove, { hex: C.pale, rough: .7 }); long([[.80, 1.90], [.66, 1.918], [.50, 1.932], [.30, 1.944], [0, 1.95]], { hex: 0xf0f0ee, rough: .75 });
  // light strips with a slim frame, and the grille of the air between them
  long([[.735, 1.896], [.625, 1.910]], { hex: 0xfff3df, rough: .4, glow: 1.5 }, -SALOON + .1, SALOON - .1); for (const x of [.742, .618]) both((sg) => k.add(box(.012, .012, 2 * SALOON - .2), { hex: 0xc4c8ca, rough: .4, metal: .4, at: place(sg * x, F + (x > .7 ? 1.900 : 1.914), 0) }));
  for (const x of [-.09, -.03, .03, .09]) k.add(box(.022, .006, 2 * SALOON - .3), { hex: 0x7f858a, rough: .7, at: place(x, F + 1.946, 0) });
  for (let m = 0; m < N; m++) { k.add(rod(.05, .008, 16), { hex: 0xe2e4e4, rough: .5, at: place(.27, F + 1.943, mid(m) + .4) }).add(rod(.02, .010, 14), { hex: 0x5d6367, rough: .5, at: place(.27, F + 1.942, mid(m) + .4) }); both((sg) => k.add(box(.60, .003, .006), { hex: 0xb8bcbe, rough: .8, at: place(sg * .45, F + 1.934, mid(m) + MOD / 2, 0, 0, sg * -.045) })); }
  // luggage racks: two rails and a sheet of clear glass drawn as thin rods
  both((sg) => {
    const M = { hex: 0xbfc4c7, rough: .28, metal: .75 };
    for (const [x, y, r] of [[.925, 1.655, .013], [.985, 1.648, .006], [1.045, 1.645, .006], [1.105, 1.642, .006], [1.165, 1.640, .006]]) k.add(rod(r, 2 * SALOON - .3, 6), { ...M, at: place(sg * x, F + y, 0, Math.PI / 2) });
    for (let m = 0; m <= N; m++) k.add(limb([[sg * 1.225, F + 1.60, clamp(-SALOON + MOD * m, -SALOON + .16, SALOON - .16)], [sg * 1.08, F + 1.622, clamp(-SALOON + MOD * m, -SALOON + .16, SALOON - .16)], [sg * .925, F + 1.652, clamp(-SALOON + MOD * m, -SALOON + .16, SALOON - .16)]], [.016, .013, .011], 6, 4), M);
  });
  // bags on the racks
  const bag = (sg, z, w, h, d, hex) => { k.add(soft(d, h, w, .05, (p) => { p.y *= 1 - .10 * Math.cos(p.z * 5); }, [2, 1, 3]), { hex, rough: .85, tex: 2, uv: (p) => [(p.x + p.z) * 9, p.y * 9], at: place(sg * 1.045, F + 1.665 + h / 2, z, 0, .06) }).add(limb([[sg * .93, F + 1.665 + h * .62, z - .09], [sg * .90, F + 1.665 + h * .5, z], [sg * .93, F + 1.665 + h * .62, z + .09]], [.008, .009, .008], 6, 10), { hex: 0x22262a, rough: .7 }); };
  bag(1, .55, .44, .17, .25, 0x5e3a34); bag(1, 2.9, .38, .16, .24, 0x2f4d47); bag(-1, 2.55, .42, .17, .25, 0x33405c); bag(-1, 4.7, .36, .15, .24, 0xa8885a); bag(1, -3.0, .45, .17, .25, 0x39424b); bag(-1, -4.2, .40, .16, .24, 0x6d5a78);
  // floor
  k.quad([-1.25, F, SALOON], [1.25, F, SALOON], [1.25, F, -SALOON], [-1.25, F, -SALOON], { hex: C.floor, rough: .8, tex: 3, uv: (p) => [p.x / .6, p.z / .6] });
  k.quad([-.25, F + .002, SALOON], [.25, F + .002, SALOON], [.25, F + .002, -SALOON], [-.25, F + .002, -SALOON], { hex: 0x3f4449, rough: .75, tex: 3, uv: (p) => [p.x / .6, p.z / .6] });
  // end walls with a glass door
  for (const s of [1, -1]) {
    const q = new THREE.Shape([[-1.32, 0], [1.32, 0], [1.24, 1.66], [1.1, 1.82], [.8, 1.93], [-.8, 1.93], [-1.1, 1.82], [-1.24, 1.66]].map((p) => new THREE.Vector2(...p))); q.holes.push(roundRect(-.36, .02, .36, 1.80, .06, THREE.Path));
    k.add(plate(q, .04, 0, 5), { hex: 0xd2d5d6, rough: .6, at: place(0, F, s * SALOON - .02) }); const d = roundRect(-.37, .01, .37, 1.81, .06); d.holes.push(roundRect(-.29, .10, .29, 1.70, .05, THREE.Path)); k.add(plate(d, .03, .006, 5), { hex: 0x9ba1a5, rough: .35, metal: .5, at: place(0, F, s * SALOON - .015) });
    k.add(rod(.014, .5, 10), { hex: 0xd5d9db, rough: .2, metal: .8, at: place(.24, F + 1.0, s * (SALOON - .05)) });
    // the stairs behind it, only a warm shade
    k.quad(...(s > 0 ? [[.5, F, 1.2], [-.5, F, 1.2], [-.5, F + 1.85, 1.2], [.5, F + 1.85, 1.2]] : [[-.5, F, -1.2], [.5, F, -1.2], [.5, F + 1.85, -1.2], [-.5, F + 1.85, -1.2]]).map(([x, y, z]) => [x, y, s * SALOON + z]), { hex: 0x9a958c, rough: .8, glow: .25 });
    both((sg) => { k.add(plate(roundRect(-.13, -.17, .13, .17, .012), .012, .004, 3), { hex: 0xf3f3f1, rough: .5, at: place(sg * .74, F + 1.25, s * (SALOON - .022), 0, s > 0 ? Math.PI : 0) }); });
  }
  return [k, ...K];
}
// Table of a window place, our own one with a cup of coffee and a book.
function table(k, sg, z, ours) {
  const F = FLOOR, h = .745, w = .30, l = .56, x0 = wallX(h) + .004, s = new THREE.Shape(); s.moveTo(0, -l / 2); s.lineTo(w - .11, -l / 2); s.quadraticCurveTo(w, -l / 2, w, -l / 2 + .12); s.lineTo(w, l / 2 - .12); s.quadraticCurveTo(w, l / 2, w - .11, l / 2); s.lineTo(0, l / 2); s.closePath();
  const g = plate(s, .024, .006, 8), at = new THREE.Matrix4().makeBasis(new THREE.Vector3(-sg, 0, 0), new THREE.Vector3(0, 0, sg), new THREE.Vector3(0, 1, 0)).setPosition(sg * x0, F + h - .024, z);
  k.add(g, { hex: 0xcfc3b0, rough: .42, at }).add(soft(.03, .10, .30, .012), { hex: C.trim, rough: .35, metal: .6, at: place(sg * (x0 - .016), F + h - .075, z) });
  k.add(limb([[sg * (x0 - .01), F + h - .16, z], [sg * (x0 - .12), F + h - .07, z], [sg * (x0 - .20), F + h - .03, z]], [.013, .012, .011], 8, 8), { hex: C.trim, rough: .3, metal: .7 });
  if (!ours) return; const cx = sg * (x0 - .075), cz = z + .105, y = F + h;
  k.add(new THREE.LatheGeometry([[.0, .001], [.027, .001], [.0285, .006], [.0385, .098], [.040, .100]].map((p) => new THREE.Vector2(...p)), 28), { hex: 0xf4f1ea, rough: .7, at: place(cx, y, cz) });
  k.add(new THREE.LatheGeometry([[.0325, .030], [.0335, .030], [.0385, .076], [.0375, .076]].map((p) => new THREE.Vector2(...p)), 28), { hex: 0x9a6b43, rough: .9, tex: 2, uv: (p) => [Math.atan2(p.x, p.z) * 1.2, p.y * 9], at: place(cx, y, cz) });
  k.add(new THREE.LatheGeometry([[.0405, .097], [.0425, .099], [.0420, .104], [.0385, .106], [.0380, .113], [.0345, .114], [.0335, .1095], [0, .1095]].map((p) => new THREE.Vector2(...p)), 28), { hex: 0x2c2725, rough: .4, at: place(cx, y, cz) });
  const b = place(sg * (x0 - .185), y, z + .150, 0, -sg * .42);
  k.add(soft(.128, .017, .190, .003), { hex: 0xefe7d6, rough: .9, at: b.clone().multiply(place(-sg * .001, .0112, 0)) }).add(box(.132, .0022, .196), { hex: 0x1f4e57, rough: .5, at: b.clone().multiply(place(0, .0015, 0)) }).add(box(.0022, .0225, .196), { hex: 0x1f4e57, rough: .5, at: b.clone().multiply(place(.0665, .0112, 0)) });
  k.add(box(.018, .0006, .06), { hex: C.accent, rough: .8, at: b.clone().multiply(place(-.02, .0165, .115)) });
  k.book = b.multiply(place(0, .0212, 0));
}
const cover = () => picture(canvas(264, 392, (g, w, h) => {
  g.fillStyle = "#1f4e57"; g.fillRect(0, 0, w, h); const s = g.createLinearGradient(0, 0, 0, h * .62); s.addColorStop(0, "#f0c987"); s.addColorStop(1, "#e88f6a"); g.fillStyle = s; g.fillRect(18, 18, w - 36, h * .6);
  g.fillStyle = "#fff3d8"; g.beginPath(); g.arc(178, 92, 22, 0, 7); g.fill(); const hill = (y, c, a) => { g.fillStyle = c; g.beginPath(); g.moveTo(18, h * .6 + 18); for (let x = 18; x <= w - 18; x += 6) g.lineTo(x, y + a * (Math.sin(x * .031 + a) * .6 + Math.sin(x * .083 + y) * .4)); g.lineTo(w - 18, h * .6 + 18); g.fill(); };
  hill(150, "#8aa7a8", 26); hill(188, "#4d7c84", 16); g.fillStyle = "#2f6672"; g.fillRect(18, 214, w - 36, h * .6 + 18 - 214); g.fillStyle = "#fbf3e2"; g.beginPath(); g.moveTo(92, 226); g.lineTo(92, 180); g.lineTo(122, 222); g.closePath(); g.fill(); g.fillRect(80, 228, 46, 5);
  g.textAlign = "center"; g.font = "bold 31px Georgia, serif"; g.fillText(WHERE.train.deck > 1 ? "Le tour du lac" : "Au fil du canal", w / 2, 306); g.font = "17px Georgia, serif"; g.fillText("récits de voyage", w / 2, 340);
}));

// On the way back the whole car is seen as in a mirror, so that our seat is again on the side with the view; only writing must not be turned.
const SIDE = WHERE.side, mirror = new THREE.Matrix4().makeScale(-1, 1, 1), plain = (t) => { if (SIDE < 0) { t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; } return t; };
export function makeSaloon(inside) {
  const at = new THREE.Group(); at.matrixAutoUpdate = false; at.visible = false; inside.add(at);
  const [all, ...K] = room(), FACING = [1, 0, 0, 1, 0, 0, 1, 0], pairs = [[], []], spot = (m, sg, row, place) => { const face = FACING[m] && row ? -1 : 1, z = FACING[m] ? mid(m) + (row ? ROW : -ROW) : mid(m) + (row ? .365 : -.61); return { x: sg * (place ? OUT - .20 : IN - .24), z, face }; };
  for (let m = 0; m < N; m++) for (const sg of [1, -1]) {
    for (const row of [0, 1]) { const p = spot(m, sg, row, 1); pairs[half(m)].push(new THREE.Matrix4().makeRotationY(p.face > 0 ? 0 : Math.PI).setPosition(sg * .765, FLOOR, p.z)); }
    if (FACING[m]) table(K[half(m)], sg, mid(m), m === 3 && sg < 0);
    else for (const row of [0, 1]) { const p = spot(m, sg, row, 1); K[half(m)].add(soft(.36, .022, .19, .009), { hex: 0x3a3f44, rough: .5, at: place(sg * .765 + .23, FLOOR + .70, p.z - .335, Math.PI / 2 - .22 + Math.PI) }); }
  }
  const mesh = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = shadow; at.add(o); return o; };
  // people: module, side (+1 = across the aisle), row, by the window?, looks
  const sit = (m, sg, row, win, o) => { const p = spot(m, sg, row, win); person(K[half(m)], new THREE.Matrix4().makeRotationY(p.face > 0 ? 0 : Math.PI).setPosition(sg * (win ? 1.0 : .53), FLOOR, p.z + p.face * .02), o); };
  sit(3, 1, 0, 1, { near: 1, fem: true, skin: 0xe3b595, hair: 0x5a3520, style: "long", top: 0xb5653f, knit: 1, legs: 0x2f3d58, shoes: 0xe9e6e0, pose: "book", nod: .42, turn: .08, seed: 2, book: 0x7b2f3b, size: .97, collar: 0xb5653f });
  sit(3, 1, 1, 0, { near: 1, skin: 0x9c6a48, hair: 0x15100d, style: "short", top: 0x4d5f55, legs: 0x39404a, shoes: 0x3b2a20, pose: "phone", nod: .46, turn: -.10, seed: 5, phones: 0x22262a, hood: 0x4d5f55, knit: 1 });
  sit(4, -1, 0, 0, { fem: true, skin: 0xefc7a8, hair: 0xa87b45, style: "bun", top: 0x7f97a5, knit: 1, legs: 0x23262c, shoes: 0x5a3b2a, pose: "book", nod: .34, seed: 9, scarf: 0xd9cdb8, size: .96 });
  sit(4, 1, 1, 0, { skin: 0xdcae8d, hair: 0xb9b6b0, style: "bald", top: 0x3a4152, legs: 0x5a5348, shoes: 0x2a211b, pose: "paper", nod: .16, seed: 4, glasses: 0x2a2320, collar: 0xe7e7e3 });
  sit(4, 1, 0, 1, { fem: true, skin: 0x6b4430, hair: 0x120d0b, style: "curly", top: 0xd8b04a, knit: 1, legs: 0x2b3f5c, pose: "chin", turn: .75, nod: -.02, seed: 7, size: .97 });
  sit(5, -1, 1, 1, { far: 1, skin: 0xe6bb9b, hair: 0x2f2119, style: "cap", cap: 0x9c3a34, top: 0x30343c, knit: 1, legs: 0x47505c, pose: "lap", turn: -.85, nod: .02, seed: 3 });
  sit(5, 1, 0, 0, { far: 1, skin: 0xd2a07a, hair: 0x3b2a1e, style: "short", top: 0xe6e3db, legs: 0x39414f, pose: "table", nod: .36, seed: 11, size: 1.02, beard: 0x3b2a1e });
  sit(6, 1, 1, 1, { far: 1, fem: true, skin: 0xe9c0a2, hair: 0x7a3f22, style: "tail", top: 0x5d7f6b, legs: 0x2a2d33, pose: "phone", nod: .5, turn: -.05, seed: 6, size: .95 });
  sit(6, -1, 0, 0, { far: 1, skin: 0xc98f68, hair: 0x1d1613, style: "short", top: 0x8b2f36, legs: 0x31353d, pose: "phone", nod: .42, seed: 8, phones: 0xe9e9e6 });
  sit(1, 1, 1, 1, { far: 1, fem: true, skin: 0xe8bfa1, hair: 0xc9c5be, style: "short", top: 0x7a5a83, knit: 1, legs: 0x3c3c40, pose: "book", nod: .4, seed: 12, glasses: 0x6b4a2b, size: .95 });
  sit(1, -1, 0, 1, { far: 1, skin: 0x7a4e35, hair: 0x100c0a, style: "short", top: 0x46698a, legs: 0x2a2f38, pose: "chin", turn: -.7, seed: 13, collar: 0xdfe4e8 });
  const k = K[1];
  // a rucksack on the place opposite, by the aisle
  { const z = mid(3) + ROW - .02, b = place(-.545, FLOOR + .475, z, -.12, .1), R = { hex: 0x3d5a4c, rough: .9, tex: 2, uv: (p) => [(p.x + p.z) * 8, p.y * 8] }; k.add(soft(.29, .40, .17, .06, (p) => { p.y += .20; p.x *= 1 - .22 * smooth(.25, .42, p.y); }, [2, 3, 1], 3), { ...R, at: b }).add(soft(.22, .18, .07, .03, (p) => { p.y += .12; }, [2, 1, 1], 3), { ...R, hex: 0x34503f, at: b.clone().multiply(place(0, 0, -.10)) }).add(limb([[-.05, .39, 0], [0, .44, -.01], [.05, .39, 0]], [.008, .009, .008], 6, 10), { hex: 0xc8a064, rough: .7, at: b }); k.add(limb([[-.09, .215, -.137], [.09, .215, -.137]], [.004, .004], 5, 2), { hex: 0xcfd3d6, rough: .3, metal: .7, at: b }); }
  // the screen hangs from the ceiling over the aisle
  const SZ = mid(4) + .45; k.add(soft(.62, .30, .05, .014), { hex: 0x1b1e21, rough: .4, at: place(0, FLOOR + 1.755, SZ, .12) }).add(rod(.018, .10, 10), { hex: 0x9aa0a4, rough: .3, metal: .7, at: place(-.2, FLOOR + 1.93, SZ) }).add(rod(.018, .10, 10), { hex: 0x9aa0a4, rough: .3, metal: .7, at: place(.2, FLOOR + 1.93, SZ) });
  for (const q of [all, ...K]) mesh(q.build(), saloonTrim);
  const pair = seatPair(); for (const l of pairs) { const o = new THREE.InstancedMesh(pair, saloonTrim, l.length); l.forEach((m, i) => o.setMatrixAt(i, m)); o.castShadow = o.receiveShadow = true; at.add(o); }
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(.130, .193).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshStandardMaterial({ map: plain(cover()), roughness: .45 })); lid.applyMatrix4(k.book); lid.receiveShadow = true; at.add(lid);

  // Next stop on the screen, both sides.
  const cv = canvas(768, 360, () => {}), tex = plain(picture(cv)), scr = new THREE.MeshBasicMaterial({ map: tex, color: 0xd8d8d8 }); let shown = null;
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(.585, .274), scr); o.applyMatrix4(place(0, FLOOR + 1.755, SZ, .12).multiply(place(0, 0, s * .0262, 0, s > 0 ? 0 : Math.PI))); at.add(o); }
  function write(next, time) {
    const g = cv.getContext("2d"), W = 768, H = 360; g.fillStyle = "#10233f"; g.fillRect(0, 0, W, H); g.fillStyle = "#f4f6f8"; g.fillRect(0, 0, W, 78); g.textBaseline = "middle";
    g.fillStyle = "#c8101c"; g.beginPath(); g.roundRect(24, 16, 128, 46, 6); g.fill(); g.fillStyle = "#fff"; g.font = "bold 36px Arial, Helvetica, sans-serif"; g.textAlign = "center"; g.fillText(WHERE.train.name, 88, 41); g.textAlign = "left"; g.fillStyle = "#14202c"; g.font = "bold 38px Arial, Helvetica, sans-serif"; g.fillText(WHERE.train.dest, 176, 41); g.textAlign = "right"; g.fillText(time, W - 26, 41);
    g.textAlign = "left"; g.fillStyle = "#9fb6d2"; g.font = "32px Arial, Helvetica, sans-serif"; g.fillText("Prochain arrêt", 60, 132); g.fillStyle = "#fff"; let z = 76; do g.font = `bold ${z -= 2}px Arial, Helvetica, sans-serif`; while (g.measureText(next).width > W - 110 && z > 30); g.fillText(next, 58, 206);
    g.strokeStyle = "#5c7da6"; g.lineWidth = 7; g.beginPath(); g.moveTo(60, 300); g.lineTo(W - 60, 300); g.stroke(); for (let i = 0; i < 6; i++) { const x = 60 + i * (W - 120) / 5; g.fillStyle = i ? "#10233f" : "#c8101c"; g.strokeStyle = "#fff"; g.lineWidth = 5; g.beginPath(); g.arc(x, 300, i ? 11 : 15, 0, 7); g.fill(); g.stroke(); } tex.needsUpdate = true;
  }
  write("", "");

  // Lamps: soft light from the ceiling, warmer and stronger against the dark outside.
  const lamp = new THREE.HemisphereLight(0xfff1de, 0x4d4842, 1); at.add(lamp);
  const glass = makeGlass(at, [1, -1].map((sg) => [sg, mid(0) - MOD / 2, mid(N - 1) + MOD / 2]), wallX, SILL, HEAD, new THREE.Vector3(0, FLOOR + 1.25, mid(3) + .3));
  const eye = new THREE.Vector3(-.93 * SIDE, FLOOR + 1.215, mid(3) - ROW + .10), look = new THREE.Vector3(eye.x - SIDE, eye.y - .20, eye.z + .86);
  return {
    eye, look, show(on) { at.visible = on; },
    update(m, { night, next, time }) {
      at.matrix.copy(m); if (SIDE < 0) at.matrix.multiply(mirror); at.updateMatrixWorld(true); lamp.intensity = mix(1.9, 1.75, night); lamp.color.setRGB(1, mix(.95, .86, night), mix(.89, .68, night));
      if (shown !== next + time) { shown = next + time; write(next, time); } glass.update(inside, night);
    },
  };
}
