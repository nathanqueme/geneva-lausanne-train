// The driver's cab: the eye in the middle of the train, looking down the track, and one straight window round the picture. It takes the shape of the screen, so it is the same rectangle on a phone, upright or lying, and on a tablet.
import * as THREE from "three";
import { NOSE } from "./body.js";

const EYE = new THREE.Vector3(0, 2.9, NOSE), DOWN = 0.05, AWAY = 1; // where the eye is, how far it looks down, how far away the window is
export function makeCab(inside) {
  const at = new THREE.Group(), rest = new THREE.Matrix4().makeRotationX(DOWN).setPosition(EYE); at.matrixAutoUpdate = false; at.visible = false; inside.add(at);
  const skin = (hex) => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide })), wall = skin(0x2a2d31), edge = skin(0x7d858c), seal = skin(0x08090a), all = [wall, edge, seal], hue = all.map((o) => o.material.color.clone()); at.add(...all);
  const rect = (Q, w, h, r) => { const s = new Q(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.absarc(w - r, -h + r, r, -Math.PI / 2, 0); s.lineTo(w, h - r); s.absarc(w - r, h - r, r, 0, Math.PI / 2); s.lineTo(-w + r, h); s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI); s.lineTo(-w, -h + r); s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5); return s; };
  const fov = (tall) => tall ? 67 : 54; let was = "";
  function shape(aspect) {
    const size = innerWidth + "/" + innerHeight; if (size === was) return; was = size; const h = Math.tan(fov(aspect < 1) * Math.PI / 360) * AWAY, w = h * aspect, dot = 2 * h / innerHeight, rim = 11 * dot, r = 36 * dot; // so many points of the screen
   
    const ring = (o, i, z) => { const s = o === null ? rect(THREE.Shape, 9, 9, 0.1) : rect(THREE.Shape, w - rim * o, h - rim * o, r - rim * (o - 1)); s.holes.push(rect(THREE.Path, w - rim * i, h - rim * i, r - rim * (i - 1))); return new THREE.ShapeGeometry(s, 16).translate(0, 0, z); };
    [[null, 0.86, AWAY], [0.86, 0.96, AWAY], [0.96, 1.22, AWAY]].forEach(([o, i, z], k) => { all[k].geometry.dispose(); all[k].geometry = ring(o, i, z); });
  }
  return {
    eye: EYE, look: new THREE.Vector3(0, -Math.tan(DOWN), 1).add(EYE), fov, show(on) { at.visible = on; },
    update(m, night, aspect) { shape(aspect); at.matrix.multiplyMatrices(m, rest); at.updateMatrixWorld(true); all.forEach((o, i) => o.material.color.copy(hue[i]).multiplyScalar(1 - 0.75 * night)); },
  };
}
