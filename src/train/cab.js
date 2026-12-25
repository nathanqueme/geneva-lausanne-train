// The driver's cab: a wide windscreen, the desk with its screens, levers and wipers. Heights above the rail, as for the car.
import * as THREE from "three";
import { clamp, mix, smooth } from "../core.js";
import { Kit, place, box, rod, soft, limb, roundRect, plate, canvas, picture, trim } from "./paint.js";
import { NOSE } from "./body.js";
import { L as WHERE } from "../lines.js";

const TOP = WHERE.train.deck > 1 ? 200 : 160; // km/h at the end of the dial
export function makeCab(inside) {
  const at = new THREE.Group(); at.matrixAutoUpdate = false; at.visible = false; inside.add(at);
  const k = new Kit(), D = { hex: 0x24282c, rough: .75 }, P = { hex: 0x3a4046, rough: .7 }, B = { hex: 0x121416, rough: .6 }, both = (f) => { f(1); f(-1); };
  const glassAt = place(0, 2.02, NOSE + 1.12, -.36), lean = (g, o, x = 0, y = 0, z = 0, ...r) => k.add(g, { ...o, at: glassAt.clone().multiply(place(x, y, z, ...r)) });
  // Windscreen: a dark frame with one large round-cornered opening, leaning back.
  const hole = (e, r, Q = THREE.Path) => { const s = new Q(), a = 1.13 - e, b = 1.02 - e, h0 = -.02 + e, h1 = 1.40 - e; s.moveTo(-a + r, h0); s.lineTo(a - r, h0); s.quadraticCurveTo(a, h0, a - .008, h0 + r); s.lineTo(b, h1 - r); s.quadraticCurveTo(b - .01, h1, b - r, h1); s.lineTo(-b + r, h1); s.quadraticCurveTo(-b + .01, h1, -b, h1 - r); s.lineTo(-a + .008, h0 + r); s.quadraticCurveTo(-a, h0, -a + r, h0); return s; };
  const outer = roundRect(-1.42, -.5, 1.42, 1.95, .05); outer.holes.push(hole(0, .16)); lean(plate(outer, .05, .0, 8), D);
  const rim = new THREE.Shape(hole(-.03, .18, THREE.Shape).getPoints(8)); rim.holes.push(hole(.012, .15)); lean(plate(rim, .035, .012, 8, 2), B, 0, 0, -.022);
  // roof, side walls with a window each, rear wall
  k.quad([-1.4, 3.42, 11.86], [1.4, 3.42, 11.86], [1.4, 3.42, 9.7], [-1.4, 3.42, 9.7], { hex: 0x4b5157, rough: .85 });
  both((sg) => {
    const s = new THREE.Shape([[9.7, .9], [12.34, .9], [12.34, 2.05], [11.82, 3.45], [9.7, 3.45]].map((p) => new THREE.Vector2(...p))), w = (Q, e) => { const q = new Q(); q.moveTo(10.55 + e, 2.12 + e); q.lineTo(11.75 - e, 2.12 + e); q.quadraticCurveTo(11.9 - e, 2.12 + e, 11.86 - e, 2.24 + e); q.lineTo(11.55 - e, 3.02 - e); q.quadraticCurveTo(11.5 - e, 3.14 - e, 11.36 - e, 3.14 - e); q.lineTo(10.55 + e, 3.14 - e); q.quadraticCurveTo(10.43 + e, 3.14 - e, 10.43 + e, 3.02 - e); q.lineTo(10.43 + e, 2.24 + e); q.quadraticCurveTo(10.43 + e, 2.12 + e, 10.55 + e, 2.12 + e); return q; };
    s.holes.push(w(THREE.Path, 0)); const f = new THREE.Shape(w(THREE.Shape, -.025).getPoints(6)); f.holes.push(w(THREE.Path, .01));
    const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)); k.add(plate(s, .05, 0, 6), { ...P, at: M.clone().setPosition(sg * 1.33 + .025, 0, 0) }).add(plate(f, .075, .01, 6), { ...B, at: M.clone().setPosition(sg * 1.33 + .0375, 0, 0) });
    k.add(limb([[sg * 1.27, 1.9, 10.3], [sg * 1.22, 1.95, 10.3], [sg * 1.22, 2.75, 10.3], [sg * 1.27, 2.8, 10.3]], [.014, .014, .014, .014], 7, 12), { hex: 0xb9bfc3, rough: .3, metal: .8 });
  });
  k.quad([1.4, .9, 9.75], [-1.4, .9, 9.75], [-1.4, 3.45, 9.75], [1.4, 3.45, 9.75], P); k.quad([-1.4, 1.35, 12.6], [1.4, 1.35, 12.6], [1.4, 1.35, 9.7], [-1.4, 1.35, 9.7], B);
  // rolled-up blind
  k.add(rod(.022, 1.9, 14), { hex: 0x2d3237, rough: .7, at: place(0, 3.36, 11.80, 0, 0, Math.PI / 2) }).add(box(1.86, .05, .004), { hex: 0x6b6f68, rough: .9, at: place(0, 3.33, 11.80, -.36) }).add(rod(.008, 1.86, 8), { hex: 0xb9bfc3, rough: .3, metal: .7, at: place(0, 3.305, 11.812, 0, 0, Math.PI / 2) });
  // desk: a bent top with a raised hood that holds the screens
  const top = new THREE.Shape(); top.moveTo(-1.28, 12.35); top.lineTo(-1.28, 11.02); top.quadraticCurveTo(-1.26, 10.94, -1.16, 10.96); top.bezierCurveTo(-.86, 11.02, -.70, 11.40, -.40, 11.46); top.quadraticCurveTo(0, 11.50, .40, 11.46); top.bezierCurveTo(.70, 11.40, .86, 11.02, 1.16, 10.96); top.quadraticCurveTo(1.26, 10.94, 1.28, 11.02); top.lineTo(1.28, 12.35); top.closePath();
  k.add(plate(top, .05, .015, 14, 2), { hex: 0x33393e, rough: .6, at: new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)).setPosition(0, 2.02, 0) });
  const hood = (x, w, turn, z) => { const m = place(x, 2.205, z, .62, turn); k.add(soft(w, .30, .06, .018), { hex: 0x191c1f, rough: .65, at: m }); k.add(soft(w + .05, .018, .13, .008), { hex: 0x15181a, rough: .85, at: m.clone().multiply(place(0, .158, -.045)) }); return m; };
  const S = [[.50, .44, -.32, 11.70], [0, .48, 0, 11.77], [-.50, .44, .32, 11.70]].map(([x, w, t, z]) => hood(x, w, t, z));
  k.add(soft(2.56, .12, .55, .05, (p) => { p.y += .02 * Math.cos(p.x * 1.6); }, [8, 1, 2]), { hex: 0x1d2023, rough: .9, at: place(0, 2.03, 12.12, -.08) });
  // traction lever, brake lever, buttons, telephone, paper
  const lever = (x, z, hex, a) => { k.add(soft(.12, .03, .30, .012), { ...B, at: place(x, 2.03, z) }).add(box(.014, .006, .24), { hex: 0x000000, at: place(x, 2.046, z) }).add(limb([[x, 2.03, z + a], [x, 2.09, z + a * 1.25], [x, 2.135, z + a * 1.5]], [.011, .010, .012], 8, 6), { hex: 0xc3c8cb, rough: .25, metal: .85 }).add(soft(.085, .036, .04, .017), { hex, rough: .4, at: place(x, 2.15, z + a * 1.6) }); };
  lever(.86, 11.28, 0x15171a, .05); lever(-.86, 11.28, 0xa81820, -.02);
  const BT = [0xe9e9e6, 0x2f9c4e, 0xe0a51e, 0x2d66b3, 0xe9e9e6, 0xc22a2a]; for (const sg of [1, -1]) for (let i = 0; i < 6; i++) k.add(soft(.032, .016, .032, .005, null, [1, 1, 1], 1), { hex: BT[(i + (sg > 0 ? 0 : 3)) % 6], rough: .4, glow: i === 1 ? .7 : .12, at: place(sg * (1.03 + (i % 3) * .055), 2.03, 11.24 + (i > 2 ? .07 : 0)) });
  k.add(rod(.045, .03, 18, .04), { hex: 0xe0b400, rough: .5, at: place(-1.12, 2.03, 11.12) }).add(rod(.034, .05, 18, .030), { hex: 0xc01820, rough: .4, at: place(-1.12, 2.06, 11.12) });
  k.add(soft(.055, .045, .21, .018, (p) => { p.y += .012 * smooth(.04, .09, Math.abs(p.z)) * -1; }, [1, 1, 4]), { hex: 0x111315, rough: .5, at: place(1.12, 2.055, 11.52, 0, .2) }).add(limb([[1.12, 2.05, 11.62], [1.18, 2.03, 11.72], [1.10, 2.03, 11.78], [1.2, 2.03, 11.86]], [.006, .006, .006, .006], 5, 14), B);
  k.add(box(.21, .003, .28), { hex: 0xeeece4, rough: .9, at: place(-.60, 2.026, 11.50, 0, .55) }); for (let i = 0; i < 12; i++) k.add(box(.15 - .04 * (i % 3), .0006, .006), { hex: 0x77756e, at: place(-.60, 2.026, 11.50, 0, .55).multiply(place(.01 * (i % 3), .0019, -.11 + i * .02)) });
  // wipers outside the glass, and the lamp for reading
  for (const x of [.62, -.42]) { lean(limb([[x, -.03, .085], [x - .22, .035, .08], [x - .50, .085, .07]], [.011, .009, .007], 6, 6), B); lean(limb([[x - .86, .045, .062], [x - .5, .075, .060], [x - .14, .085, .062]], [.006, .009, .006], 5, 8), B); }
  const mesh = new THREE.Mesh(k.build(), trim); mesh.castShadow = mesh.receiveShadow = true; at.add(mesh);
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(hole(0, .16, THREE.Shape)), new THREE.MeshStandardMaterial({ color: 0x000000, roughness: .04, transparent: true, opacity: .05, side: THREE.DoubleSide })); pane.applyMatrix4(glassAt); pane.position.z += .02; at.add(pane);

  // Three screens on one canvas.
  const cv = canvas(1536, 384, () => {}), tex = picture(cv), scr = new THREE.MeshBasicMaterial({ map: tex }); tex.generateMipmaps = true;
  S.forEach((m, i) => { const g = new THREE.PlaneGeometry(.375, .25), u = g.attributes.uv; for (let j = 0; j < 4; j++) u.setX(j, (i + u.getX(j)) / 3); const o = new THREE.Mesh(g, scr); o.applyMatrix4(m.clone().multiply(place(0, -.004, -.0312, 0, Math.PI))); at.add(o); });
  let wait = 0, was = "", lastV = 0, pull = 0;
  function draw(v, o) {
    const g = cv.getContext("2d"), F = (n, b = "") => `${b} ${n}px Arial, Helvetica, sans-serif`, kmh = v * 3.6; g.fillStyle = "#0b1016"; g.fillRect(0, 0, 1536, 384); g.textBaseline = "middle";
    // left: line and state of the train
    g.textAlign = "left"; g.fillStyle = "#8fa3b8"; g.font = F(26); g.fillText(WHERE.train.name, 30, 40); g.fillStyle = "#fff"; g.font = F(26, "bold"); g.fillText(WHERE.train.title, 112, 40);
    g.fillStyle = "#8fa3b8"; g.font = F(24); g.fillText("Prochain arrêt", 30, 108); g.fillStyle = "#ffd166"; g.font = F(46, "bold"); { let z = 46; while (g.measureText(o.next).width > 440 && z > 22) g.font = F(z -= 2, "bold"); } g.fillText(o.next || "–", 30, 156); g.fillStyle = "#8fa3b8"; g.font = F(24); g.fillText("Heure", 30, 232); g.fillStyle = "#fff"; g.font = F(60, "bold"); g.fillText(o.time || "", 30, 286);
    g.strokeStyle = "#2b3a49"; g.lineWidth = 2; for (const y of [72, 200, 336]) { g.beginPath(); g.moveTo(30, y); g.lineTo(482, y); g.stroke(); }
    // middle: speed
    const cx = 768, cy = 206, R = 158, an = (q) => (135 + 270 * clamp(q / TOP)) * Math.PI / 180; g.lineCap = "butt"; g.strokeStyle = "#26323e"; g.lineWidth = 14; g.beginPath(); g.arc(cx, cy, R, an(0), an(TOP)); g.stroke(); g.strokeStyle = "#e9eef2"; g.lineWidth = 14; g.beginPath(); g.arc(cx, cy, R, an(0), an(kmh)); g.stroke();
    for (let q = 0; q <= TOP; q += 10) { const a = an(q), l = q % 20 ? 12 : 22; g.strokeStyle = "#cfd8df"; g.lineWidth = q % 20 ? 2 : 4; g.beginPath(); g.moveTo(cx + Math.cos(a) * (R - 12), cy + Math.sin(a) * (R - 12)); g.lineTo(cx + Math.cos(a) * (R - 12 - l), cy + Math.sin(a) * (R - 12 - l)); g.stroke(); if (q % 40 === 0) { g.fillStyle = "#cfd8df"; g.font = F(24); g.textAlign = "center"; g.fillText(q, cx + Math.cos(a) * (R - 56), cy + Math.sin(a) * (R - 56)); } }
    const a = an(kmh); g.strokeStyle = "#fff"; g.lineCap = "round"; g.lineWidth = 8; g.beginPath(); g.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44); g.lineTo(cx + Math.cos(a) * (R - 22), cy + Math.sin(a) * (R - 22)); g.stroke(); g.fillStyle = "#1b2530"; g.beginPath(); g.arc(cx, cy, 52, 0, 7); g.fill(); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = F(46, "bold"); g.fillText(Math.round(kmh), cx, cy + 3); g.fillStyle = "#8fa3b8"; g.font = F(20); g.fillText("km/h", cx, cy + 92);
    // right: pull and brake, voltage, doors
    const bar = (x, t, val, hex) => { g.fillStyle = "#8fa3b8"; g.font = F(22); g.textAlign = "center"; g.fillText(t, x + 32, 40); g.fillStyle = "#1a242e"; g.fillRect(x, 66, 64, 250); g.fillStyle = hex; g.fillRect(x, 316 - 250 * val, 64, 250 * val); g.strokeStyle = "#51606e"; g.lineWidth = 2; g.strokeRect(x, 66, 64, 250); for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(x + 64, 66 + i * 50); g.lineTo(x + 76, 66 + i * 50); g.stroke(); } };
    bar(1070, "Traction", clamp(pull), "#38b36a"); bar(1190, "Frein", clamp(-pull), "#e09a2b"); g.textAlign = "left"; const row = (y, t, w, hex) => { g.fillStyle = "#8fa3b8"; g.font = F(22); g.fillText(t, 1310, y); g.fillStyle = hex; g.font = F(32, "bold"); g.fillText(w, 1310, y + 36); };
    row(54, WHERE.train.deck > 1 ? "Ligne" : "Moteur", WHERE.train.volts, "#fff"); row(142, "Portes", o.doors > .01 ? "ouvertes" : "fermées", o.doors > .01 ? "#ffd166" : "#5fd08a"); row(230, "Phares", o.night > .15 ? "allumés" : "jour", "#fff"); tex.needsUpdate = true;
  }
  const lamp = new THREE.HemisphereLight(0xe8eef4, 0x3a3f44, .5); at.add(lamp);
  return {
    eye: new THREE.Vector3(0, 2.86, 10.78), look: new THREE.Vector3(0, 2.52, 13.4), show(on) { at.visible = on; },
    update(m, o) {
      at.matrix.copy(m); at.updateMatrixWorld(true); lamp.intensity = mix(1.0, .15, o.night); scr.color.setScalar(mix(.9, .30, o.night));
      if (o.dt > 0) { pull += (clamp((o.v - lastV) / o.dt, -1.2, 1.2) - pull) * Math.min(1, o.dt * 4); lastV = o.v; } wait -= o.dt;
      const now = `${Math.round(o.v * 3.6)}|${Math.round(pull * 12)}|${o.next}|${o.time}|${o.doors > .01}|${o.night > .15}`; if (now !== was && wait <= 0) { was = now; wait = .12; draw(o.v, o); }
    },
  };
}
