// What the solids of kit.js are made of: wood, plush, brass, fur, snow, by the number in their row. Made on the spot, so it is sharp from any distance.
import * as THREE from "three";
import { outdoors, U } from "../core.js";

export const ROOM = { uUnder: { value: 0 } };
let noise = null;
function picture() {
  if (noise) return noise; const S = 256, px = new Uint8Array(S * S * 4);
  for (let c = 0; c < 2; c++) {
    const sum = new Float32Array(S * S); let amp = 1, all = 0, seed = 91 + c * 57; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let cell = 8; cell <= 128; cell *= 2, amp *= 0.52) { const g = Float32Array.from({ length: cell * cell }, rnd), k = cell / S; all += amp; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const a = x * k, b = y * k, i = a | 0, j = b | 0; let u = a - i, v = b - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const i1 = (i + 1) % cell, j1 = (j + 1) % cell; sum[y * S + x] += amp * ((g[j * cell + i] * (1 - u) + g[j * cell + i1] * u) * (1 - v) + (g[j1 * cell + i] * (1 - u) + g[j1 * cell + i1] * u) * v); } }
    for (let i = 0; i < S * S; i++) px[i * 4 + c] = Math.max(0, Math.min(255, ((sum[i] / all - 0.5) * 1.9 + 0.5) * 255));
  }
  for (let i = 0; i < S * S; i++) { px[i * 4 + 2] = px[((i * 7 + 1931) % (S * S)) * 4 + 1]; px[i * 4 + 3] = 255; }
  noise = new THREE.DataTexture(px, S, S); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.anisotropy = 8; noise.needsUpdate = true; return noise;
}
const ROWS = /* glsl */`
attribute vec4 iA, iB, iC, iD, iE; attribute float aRound;`;
const SHAPED = /* glsl */`
float ib = min(iD.w, min(iD.x, min(iD.y, iD.z))); vec3 il = aRound > 0.5 ? position * (iD.xyz - ib) + normal * ib : position * iD.xyz;
mat3 im = mat3(iA.w, iB.xy, iB.zw, iC.x, iC.yzw);`;
const SURF = /* glsl */`
uniform sampler2D tNoise; uniform float uUnder; varying vec3 vC, vL, vLN, vCN; flat varying vec4 vHue, vHalf;
float sRough = 0.45, sMetal = 0.0, sSheen = 0.0; vec3 sGlow = vec3(0.0), sBump = vec3(0.0);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 along() { vec3 a = abs(vLN); return a.y > a.x && a.y > a.z ? (vHalf.x > vHalf.z ? vL.zx : vL.xz) : a.x > a.z ? (vHalf.y > vHalf.z ? vL.zy : vL.yz) : (vHalf.y > vHalf.x ? vL.xy : vL.yx); }
vec2 face(vec3 l, vec3 n) { vec3 a = abs(n); return a.y > a.x && a.y > a.z ? l.xz : a.x > a.z ? l.zy : l.xy; }
vec3 surf() {
  int mat = int(vHue.w + 0.5); vec3 c = vHue.rgb; float far = length(vWay), dusk = max(uNight, uUnder); vec2 q = face(vL, vLN);
  if (mat == 32 || mat == 2) {
    vec2 w = along(); float fine = smoothstep(9.0, 2.0, far), wide = mat == 2 ? 0.34 : 0.62, plank = floor(w.x / wide), at = fract(w.x / wide), id = hash(vec2(plank, 3.0) + floor(vHalf.xy * 9.0)), cell = floor(w.y / 2.6 + id * 4.0);
    float a = texture2D(tNoise, vec2(w.x * 1.6 + id * 7.0, w.y * 0.10 + id)).r, b = texture2D(tNoise, vec2(w.x * 7.5 + id, w.y * 0.32)).g;
    if (mat == 2) { c *= mix(0.62, 1.30, a) * (0.80 + 0.38 * hash(vec2(plank, cell))); float seam = smoothstep(0.0, 0.045, at) * smoothstep(1.0, 0.955, at); c *= mix(mix(0.30, 1.0, seam), 0.93, smoothstep(20.0, 90.0, far)); sRough = 0.6; }
    else { float ring = 0.5 + 0.5 * sin((a * 9.0 + w.x * 14.0) * 3.1416); c *= (0.70 + 0.44 * a + (0.16 * ring + 0.22 * (b - 0.5)) * fine) * (0.90 + 0.18 * id); c.gb *= mix(vec2(0.90, 0.80), vec2(1.0), a); sRough = 0.24 + 0.10 * b; }
  } else if (mat == 33) {
    float nap = texture2D(tNoise, q * 2.1).r, near = smoothstep(7.0, 2.5, far); vec2 b = q / vec2(0.22, 0.20); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 f = fract(b) - 0.5;
    float big = step(0.17, min(max(vHalf.x, vHalf.z), max(vHalf.y, min(vHalf.x, vHalf.z)))) * step(vHalf.w + 0.03, 0.5) * step(abs(vLN.y), 0.95), r = length(f), tuft = big * near;
    c *= 0.76 + 0.44 * nap; c *= 1.0 - tuft * 0.55 * smoothstep(0.24, 0.02, r) - tuft * 0.16 * smoothstep(0.10, 0.0, abs(abs(f.x) - abs(f.y))); c *= 1.0 + 0.10 * sin(q.x * 115.0) * smoothstep(3.2, 1.0, far); sSheen = 1.0; sRough = 0.85;
  } else if (mat == 34 || mat == 12) { sMetal = 1.0; sRough = 0.24 + 0.12 * texture2D(tNoise, vL.xz * 2.0 + vL.y * 0.7).g; c = mix(c, c * c, 0.25) * 1.08; }
  else if (mat == 35) { sRough = 0.16; c *= 0.94 + 0.12 * texture2D(tNoise, q * 0.4).r; }
  else if (mat == 36) { sGlow = c * (0.16 + 2.4 * dusk); c = mix(c * 0.62, c * 0.2, dusk); sRough = 0.15; }
  else if (mat == 38 || mat == 39) { float a = texture2D(tNoise, vL.xz * 0.9 + vL.y * 0.53).r, d = texture2D(tNoise, vL.xy * 2.3 + vL.z * 1.7).g; c *= 0.58 + 0.62 * a + 0.30 * d; sBump = (vec3(a, d, a) - 0.5) * 0.9; sRough = 0.9; }
  else if (mat == 40) { float b = texture2D(tNoise, vec2(vL.x + vL.z, vL.y * 2.6) * 1.4).r, a = texture2D(tNoise, vL.xz * 0.9).g; c *= 0.62 + 0.45 * a + 0.42 * b; c = mix(c, vec3(0.86, 0.89, 0.96), smoothstep(0.45, 0.65, vCN.y)); sRough = 0.88; }
  else if (mat == 42) {
    vec2 h = face(vHalf.xyz, vLN), e = h - abs(q); float edge = min(e.x, e.y), near = smoothstep(4.0, 1.2, far); c *= 0.84 + 0.26 * texture2D(tNoise, q * 1.3).r; c *= 1.0 + 0.16 * near * sin(q.x * 420.0) * sin(q.y * 420.0);
    if (min(h.x, h.y) > 0.25) c = mix(c, vec3(0.80, 0.56, 0.25), 0.65 * clamp(smoothstep(0.012, 0.004, abs(edge - 0.075)) + smoothstep(0.022, 0.012, abs(edge - 0.12)), 0.0, 1.0)); sSheen = 0.5; sRough = 0.95;
  } else if (mat == 44) { float a = texture2D(tNoise, vL.xz * 1.9 + vL.y * 1.3).r; c = c * (0.70 + 0.55 * a) + 0.006; sRough = 0.34 + 0.25 * a; }
  else if (mat == 45) { float a = texture2D(tNoise, q * 0.9 + vec2(0.0, -uTime * 0.10)).r, b = texture2D(tNoise, q * 2.3 + vec2(uTime * 0.05, -uTime * 0.16)).g, heat = smoothstep(0.25, 0.80, a * 0.6 + b * 0.5); sGlow = mix(vec3(0.75, 0.07, 0.01), vec3(4.2, 1.8, 0.4), heat * heat) * c * (0.88 + 0.12 * sin(uTime * 9.0 + sin(uTime * 5.3) * 2.0)); c = vec3(0.03); }
  else if (mat == 1 || mat == 20) { c *= 0.92 + 0.08 * texture2D(tNoise, vC.xz * 0.9).r; sBump = (vec3(texture2D(tNoise, vL.xz * 1.1).r, 0.5, texture2D(tNoise, vL.zy * 1.1).g) - 0.5) * 0.25; sRough = 0.8; }
  else if (mat == 3) { c *= 0.86 + 0.14 * smoothstep(0.0, 0.2, fract(vL.y * 3.4)); sRough = 0.7; }
  else if (mat == 4) { float s = vHalf.x > vHalf.y * 1.4 ? vL.x * 1.3 + (vL.y + vL.z) * 0.6 : vL.y * 1.35 + atan(vL.z, vL.x) / 6.2831853, e = abs(fract(s) - 0.5) * 2.0, w = 0.02 + far * 0.01; c = mix(vec3(0.72, 0.02, 0.03), vec3(0.95), smoothstep(0.5 - w, 0.5 + w, e)); sRough = 0.25; }
  else if (mat == 5) { sGlow = c * 2.4 * (0.88 + 0.12 * sin(uTime * 2.0 + dot(floor(vC * 2.0), vec3(2.1, 1.0, 1.7)))) * mix(0.55, 1.0, dusk); c *= 0.4; }
  else if (mat == 6) { vec2 b = q / vec2(0.30, 0.105); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 f = fract(b); float m = min(smoothstep(0.0, 0.06, f.x) * smoothstep(1.0, 0.94, f.x), smoothstep(0.0, 0.13, f.y) * smoothstep(1.0, 0.87, f.y)); c = mix(vec3(0.42, 0.36, 0.31), c * (0.62 + 0.80 * hash(floor(b))), m); sRough = 0.85; }
  else if (mat == 8) { c *= 0.86 + 0.28 * texture2D(tNoise, vL.xy * 2.3 + vL.z * 1.7).g; sSheen = 0.55; sRough = 0.95; }
  else if (mat == 9) { float b = min(vHalf.x, vHalf.z) * 0.17; vec2 a = abs(vL.xz); if (min(a.x, a.y) < b && (abs(vLN.y) > 0.5 || (abs(vLN.x) > 0.5 ? a.y : a.x) < b)) { c = vec3(1.0, 0.63, 0.17); sRough = 0.3; sMetal = 0.6; } else sRough = 0.45; }
  else if (mat == 11) { float a = texture2D(tNoise, vL.xz * 1.5 + vL.y * 2.0).g, t = texture2D(tNoise, vL.xz * 0.6 + vL.y * 0.13).r; c *= 0.55 + 0.95 * a; c = mix(c, vec3(0.86, 0.89, 0.97), smoothstep(0.62, 0.86, t * 0.62 + 0.62 * vCN.y) * 0.9); sRough = 0.92; }
  else if (mat == 22) { float a = texture2D(tNoise, vL.xy * vec2(2.6, 0.16)).r; c *= 0.55 + 0.9 * a; sRough = 0.85; }
  else if (mat == 7 || mat == 10 || mat == 26) sRough = 0.12;
  return c;
}`;
const shapes = (s, normal) => {
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>" + ROWS + (normal ? "\nvarying vec3 vC, vL, vLN, vCN; flat varying vec4 vHue, vHalf;" : ""));
  if (normal) s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", SHAPED + "\nvec3 iln = normalize(aRound > 0.5 ? normal : normal / iD.xyz), objectNormal = im * iln;").replace("#include <begin_vertex>", "vec3 transformed = iA.xyz + im * il; vC = transformed; vCN = objectNormal; vL = il; vLN = iln; vHue = iE; vHalf = iD;");
  else s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", SHAPED + "\nvec3 transformed = iA.xyz + im * il;");
};
export function skin({ indoors = false, glass = false }) {
  const m = new THREE.MeshStandardMaterial(glass ? { color: 0xbcd0d8, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.10, depthWrite: false, side: THREE.DoubleSide } : { side: THREE.DoubleSide });
  return outdoors(m, (s) => {
    shapes(s, true); if (glass) return; Object.assign(s.uniforms, ROOM, { tNoise: { value: picture() } });
    if (indoors) s.fragmentShader = s.fragmentShader.replace("gl_FragColor.rgb = throughAir(gl_FragColor.rgb, vWay);", "");
    s.fragmentShader = s.fragmentShader.replace("#include <clipping_planes_pars_fragment>", "#include <clipping_planes_pars_fragment>\n" + SURF).replace("#include <map_fragment>", "diffuseColor.rgb = surf();")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = sRough;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = sMetal;").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = sGlow;")
      .replace("#include <normal_fragment_begin>", "vec3 normal = normalize(normalize(vNormal) + mat3(viewMatrix) * sBump); if (dot(normalize(vNormal), normalize(vViewPosition)) < -0.15) normal = -normal; vec3 nonPerturbedNormal = normal;")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
  { float rim = pow(1.0 - max(dot(normal, normalize(vViewPosition)), 0.02), 2.5);
  ${indoors ? `// Light comes in through the windows on both sides, less of it low down and in the middle.
    float a = clamp(0.52 + 0.48 * vCN.x + 0.12 * vCN.y, 0.0, 1.0), b = clamp(0.52 - 0.48 * vCN.x + 0.12 * vCN.y, 0.0, 1.0), da = 1.6 - vC.x, db = 1.6 + vC.x, w = a * a / (0.75 + 0.42 * da * da) + b * b / (0.75 + 0.42 * db * db);
    w *= mix(0.42, 1.0, smoothstep(1.05, 2.1, vC.y)) * mix(1.0, 0.80, smoothstep(3.0, 3.6, vC.y)); float day = 1.0 - uUnder; w = (w * 0.85 + 0.10) * day;
    reflectedLight.indirectDiffuse *= w; reflectedLight.indirectSpecular *= mix(0.30, 0.55, smoothstep(0.4, 0.1, sRough)) * (0.25 + 0.75 * day);
    reflectedLight.indirectDiffuse += diffuseColor.rgb * (uSunHue * vec3(0.26, 0.20, 0.14) * (1.0 - uNight) * day + vec3(0.30, 0.185, 0.095) * (0.35 + 0.65 * max(uNight, uUnder))) * (0.85 + 0.15 * vCN.y);` : ""}
    reflectedLight.indirectDiffuse *= 1.0 + sSheen * rim * 1.6; }`);
  }, "santa" + (glass ? "glass" : indoors ? "in" : "out"));
}
let depth = null;
export function skinDepth() { if (depth) return depth; depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); depth.onBeforeCompile = (s) => shapes(s, false); depth.customProgramCacheKey = () => "santadepth"; return depth; }
