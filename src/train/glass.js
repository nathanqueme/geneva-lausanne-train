// Window panes of a room: clear, with a faint picture of the lit room in them. The picture is taken once into a cube, a side per frame.
import * as THREE from "three";
import { FLOOR } from "./body.js";

export function makeGlass(at, sides, wallX, sill, head, from) {
  const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cube = new THREE.CubeCamera(.05, 30, rt); cube.position.copy(from); at.add(cube);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { tRoom: { value: rt.texture }, uFrom: { value: from }, uReady: { value: 0 }, uDark: { value: 0 } },
    vertexShader: "varying vec3 vP, vN, vD; void main() { vP = position; vN = normal; vec4 m = modelViewMatrix * vec4(position, 1.0); vD = transpose(mat3(modelViewMatrix)) * m.xyz; gl_Position = projectionMatrix * m; }",
    fragmentShader: `uniform samplerCube tRoom; uniform vec3 uFrom; uniform float uReady, uDark; varying vec3 vP, vN, vD;
void main() {
  vec3 d = normalize(vD), n = normalize(vN); if (dot(d, n) > 0.0) n = -n; vec3 r = reflect(d, n);
  // to the wall that the mirrored ray meets, seen from the middle of the room
  vec3 lo = vec3(-1.27, ${FLOOR.toFixed(2)}, -7.8), hi = vec3(1.27, ${(FLOOR + 1.93).toFixed(2)}, 7.8), a = (hi - vP) / r, b = (lo - vP) / r, m = max(a, b); float t = min(min(m.x, m.y), min(m.z, 2.6));
  vec3 q = vP + r * max(t, 0.0) - uFrom, c = textureLod(tRoom, q, 0.6).rgb;
  float f = 0.052 + 0.60 * pow(1.0 - abs(dot(d, n)), 4.5);
  gl_FragColor = vec4(min(c, vec3(4.0)) * f * uReady * mix(0.07, 0.85, uDark), 0.03 + 0.4 * f * f);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const pos = [], nor = [], idx = []; for (const [sg, z0, z1] of sides) { const b = pos.length / 3; for (const [h, z] of [[sill - .03, z0], [sill - .03, z1], [head + .03, z1], [head + .03, z0]]) { pos.push(sg * (wallX(h) + .062), FLOOR + h, z); nor.push(-sg, 0, 0); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); const pane = new THREE.Mesh(g, mat); pane.renderOrder = 5; pane.frustumCulled = false; at.add(pane);
  let left = 6, seen = -1, scene = null, busy = false; const old = new THREE.Color();
  pane.onBeforeRender = (r) => {
    if (busy || left <= 0 || !scene) return; busy = true;
    if (cube.coordinateSystem !== r.coordinateSystem) { cube.coordinateSystem = r.coordinateSystem; cube.updateCoordinateSystem(); } cube.updateMatrixWorld(true);
    const to = r.getRenderTarget(), face = r.getActiveCubeFace(), mip = r.getActiveMipmapLevel(), auto = r.shadowMap.autoUpdate, tm = r.toneMapping, alpha = r.getClearAlpha(), clear = r.autoClear; r.getClearColor(old);
    r.shadowMap.autoUpdate = false; r.toneMapping = THREE.NoToneMapping; r.setClearColor(0, 0); r.autoClear = true; pane.visible = false; const i = 6 - left; rt.texture.generateMipmaps = i === 5; r.setRenderTarget(rt, i); r.render(scene, cube.children[i]);
    pane.visible = true; r.setRenderTarget(to, face, mip); r.shadowMap.autoUpdate = auto; r.toneMapping = tm; r.setClearColor(old, alpha); r.autoClear = clear; if (--left === 0) mat.uniforms.uReady.value = 1; busy = false;
  };
  return { update(s, night) { scene = s; mat.uniforms.uDark.value = night ** 1.6; if (Math.abs(night - seen) > .12) { seen = night; left = 6; } } };
}
