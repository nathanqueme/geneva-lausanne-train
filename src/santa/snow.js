// Snow in the air: flakes that stay where they are while we go by.
import * as THREE from "three";
import { U } from "../core.js";
export function makeSnow(scene, low) {
  const N = low ? 1500 : 3400, BOX = 44, g = new THREE.BufferGeometry(), P = new Float32Array(N * 3), K = new Float32Array(N); for (let i = 0; i < N; i++) { P[i * 3] = Math.random() * BOX; P[i * 3 + 1] = Math.random() * BOX; P[i * 3 + 2] = Math.random() * BOX; K[i] = Math.random(); }
  g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aK", new THREE.BufferAttribute(K, 1)); const uEye = { value: new THREE.Vector3() }, uSize = { value: 1 };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uEye, uSize },
    vertexShader: `attribute float aK; uniform float uTime, uSize; uniform vec3 uEye; varying float vA; void main(){ vec3 q = position + vec3(sin(uTime * 0.7 + aK * 40.0) * 0.7 + uTime * 0.5, -uTime * (0.9 + aK * 0.7), cos(uTime * 0.6 + aK * 60.0) * 0.7); q = mod(q - uEye, ${BOX}.0) - ${BOX / 2}.0; vec4 p = viewMatrix * vec4(q + cameraPosition, 1.0); float d = -p.z; vA = smoothstep(${BOX / 2}.0, 13.0, length(q)) * smoothstep(1.3, 3.2, d); gl_Position = projectionMatrix * p; gl_PointSize = max(1.5, uSize * (0.030 + 0.034 * aK) / max(d, 0.1)); }`,
    fragmentShader: `uniform float uNight; uniform vec3 uSunHue, uAir; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.18, r) * vA * 0.85; if (a < 0.01) discard; gl_FragColor = vec4(mix(uAir * 0.8 + uSunHue * 0.75, vec3(0.30, 0.33, 0.42), uNight * 0.8), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 1001; scene.add(o); const wrap = new THREE.Vector3();
  return { o, update(cam, px) { wrap.copy(cam.position); uEye.value.set(((wrap.x % BOX) + BOX) % BOX, ((wrap.y % BOX) + BOX) % BOX, ((wrap.z % BOX) + BOX) % BOX); uSize.value = px / Math.tan(cam.fov * Math.PI / 360) / 2; } };
}
