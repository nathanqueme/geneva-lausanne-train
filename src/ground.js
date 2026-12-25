// What the ground looks like. Close by it is made, not photographed: crisp grass, earth and asphalt, with the real edges and the real colours.
import { L } from "./lines.js";
export const GROUND = /* glsl */`
uniform sampler2D tD; vec3 lamps = vec3(0.0);
vec3 groundHue(vec3 c) {${L.rivers ? " float gn = step(c.r, c.g); c.r = mix(c.r, max(c.r, c.g * 0.84), gn); c.b = mix(c.b, min(c.b, c.g * 0.62), gn);" : ""} float l = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(vec3(l), c, 1.12) * vec3(1.02, 1.0, 0.90); return c / (1.0 + l * 0.75); }
float grassy(vec3 c) { return smoothstep(0.0, 0.10, (c.g - max(c.r, c.b * 1.15)) / (c.g + 0.02) + 0.02); }
// Snow lies on all that is not driven over or walked on; the fields' own pattern still shows through it a little.
vec3 snowed(vec3 c, vec2 p, float bare) {
  float l = dot(c, vec3(0.3, 0.6, 0.1)); vec4 b = texture2D(tD, p * 0.043 + 0.2), e = texture2D(tD, p * 0.0067), f = texture2D(tD, p * 0.27);
  float k = mix(0.95, 0.52, bare) * mix(0.72, 1.0, smoothstep(0.30, 0.52, e.b * 0.6 + b.b * 0.4)); k *= mix(1.0, 0.86 + 0.2 * f.g, 0.7);
  return mix(c, vec3(0.80, 0.83, 0.90) * (0.84 + 0.6 * min(l, 0.34)) * (0.92 + 0.14 * b.b), clamp(k, 0.0, 1.0)); }
#ifdef LAMPS
vec3 lampLight(vec3 p, float paved) { // pools of light under street lamps
  if (uNight < 0.05 || p.y < ${(L.rivers ? 0 : L.lake + 0.2).toFixed(1)}) return vec3(0.0); vec2 g = p.xz / 34.0, i = floor(g); float s = 0.0;
  for (int k = 0; k < 4; k++) { vec2 j = i + vec2(k & 1, k >> 1) - step(fract(g), vec2(0.5)); float h = fract(sin(dot(j, vec2(12.9898, 78.233))) * 43758.5453); vec2 q = g - j - 0.5 - 0.5 * (vec2(h, fract(h * 57.0)) - 0.5); s += step(0.35, fract(h * 13.0)) * exp(-dot(q, q) * 14.0); }
  return vec3(1.0, 0.66, 0.34) * s * uNight * paved * 0.85; }
// p: metres, c: calm colour, d: metres into the asphalt, stone: 1 where it is ballast rather than asphalt
vec3 cleanGround(vec2 p, vec3 c, float d, float stone, out float paved) {
  float w = max(fwidth(d) * 0.75, 0.025); paved = smoothstep(-w, w, d); float gr = grassy(c); c = groundHue(c);
  vec4 a = texture2D(tD, p * 0.31), b = texture2D(tD, vec2(p.y - p.x * 0.3, p.x + p.y * 0.3) * 0.077 + 0.31), e = texture2D(tD, vec2(p.x + p.y, p.y - p.x) * 0.0121 + 0.7);
  float fine = mix(0.50 + a.g * 1.0, 0.24 + a.r * 1.62, gr), mid = mix(0.72 + b.g * 0.56, 0.50 + b.r * 1.06, gr), wide = 0.72 + e.b * 0.56;
  vec3 g = c * fine * mid * wide * 1.18; g *= mix(vec3(1.0), mix(vec3(0.86, 1.02, 0.80), vec3(1.16, 1.02, 0.66), b.b * 0.6 + a.r * 0.4), gr);
  g *= mix(0.70, 1.0, smoothstep(0.0, 0.35, -d)); // the edge lies a little lower
  vec4 f = texture2D(tD, p * 0.83); vec3 asphalt = vec3(0.158, 0.150, 0.140) * (0.62 + f.g * 0.76) * (0.80 + e.b * 0.40) * (0.90 + b.b * 0.20); float kerb = smoothstep(-w, w, d) * smoothstep(0.15 + w, 0.15 - w, d); asphalt = mix(asphalt, vec3(0.24, 0.232, 0.215), kerb * smoothstep(0.30, 0.08, w));
  vec3 gravel = mix(vec3(0.17, 0.145, 0.125), vec3(0.25, 0.235, 0.22), e.r) * (0.25 + a.g * 1.5); return mix(g, mix(asphalt, gravel, stone), paved); }
#endif`;
