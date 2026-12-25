// Everything we hear. Recordings from src/sounds where there are any (tools/sounds.mjs orders them); the rest is made on the spot with WebAudio.
// makeSound(kit) -> { load() fetches the recordings, wake() after a tap, update(ride, dt, view, sleigh = metres to the sleigh, if it flies), gong(), mute(bool), say(text), muted, spoken (last words, for captions) }
// It listens to `ride.events` / `ride.eventId`, so doors, chimes and announcements come by themselves.
import { L } from "./lines.js";
import { get } from "./core.js";
import { announcement, slug } from "./words.js";
import { makeBand } from "./santa/band.js";
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const CHANGE = L.change;
const FILES = Object.fromEntries(Object.entries(import.meta.glob("./sounds/*.{mp3,wav}", { eager: true, query: "?url", import: "default" })).map(([k, url]) => [k.replace(/^.*\/|\.\w+$/g, ""), url]));
const LOOPS = ["inside", "outside", "saloon", "platform", "country", "bells"];

export function makeSound(kit = null, { context } = {}) {
  let quiet = 0, A = context ?? null, g = null, silent = false, seen = -1, joint = 80, murmur = 0, bird = 2, hush = 1, music = null, bell = 0; const rec = {};
  const say = (text) => {
    api.spoken = text; const S = globalThis.speechSynthesis; if (silent) return false;
    const tape = rec[slug(text)]; if (tape && g) { hush = 0.45; const n = shot(slug(text), 1, 0, g.master); n.onended = () => { hush = 1; }; return true; }
    if (!S) return false;
    const all = S.getVoices(), voice = all.find((v) => L.voice.test(v.lang)) ?? all.find((v) => /^fr[-_]FR/i.test(v.lang) && v.localService) ?? all.find((v) => /^fr/i.test(v.lang));
    if (!voice) return false;
    const u = new SpeechSynthesisUtterance(text); u.voice = voice; u.lang = voice.lang; u.rate = 0.95; u.volume = 0.9;
    u.onstart = () => { hush = 0.45; }; u.onend = u.onerror = () => { hush = 1; };
    S.cancel(); S.speak(u); return true;
  };

  // ---- the parts
  const node = (kind, set, to) => { const n = A["create" + kind](); for (const k in set) n[k] instanceof AudioParam ? n[k].value = set[k] : n[k] = set[k]; to && n.connect(to); return n; };
  const loop = (buffer, to, rate = 1) => { const n = node("BufferSource", { buffer, loop: true, playbackRate: rate }, to); n.start(0, Math.random() * buffer.duration); return n; };
  function noise(sec, dark) {
    const b = A.createBuffer(1, sec * A.sampleRate, A.sampleRate), d = b.getChannelData(0), n = d.length, m = Math.floor(A.sampleRate * 0.25); let l = 0, top = 0;
    const raw = new Float32Array(n + m); for (let i = 0; i < n + m; i++) { l += ((Math.random() * 2 - 1) - l) * dark; raw[i] = l; }
    // The end runs into the beginning, so the loop has no seam.
    for (let i = 0; i < n; i++) { const t = i < m ? i / m : 1; d[i] = raw[i] * Math.sqrt(t) + (t < 1 ? raw[n + i] * Math.sqrt(1 - t) : 0); top = Math.max(top, Math.abs(d[i])); }
    for (let i = 0; i < n; i++) d[i] /= top; return b;
  }
  function build() {
    const out = node("DynamicsCompressor", { threshold: -14, knee: 12, ratio: 6, attack: 0.004, release: 0.2 }, A.destination), master = node("Gain", { gain: 0 }, out);
    const bus = node("Gain", { gain: 1 }, master), wall = node("BiquadFilter", { type: "lowpass", frequency: 900, Q: 0.3 }, bus);
    const white = noise(3, 1), dark = noise(5, 0.06), band = (type, frequency, Q, to, buffer = dark, rate) => { const v = node("Gain", { gain: 0 }, to), f = node("BiquadFilter", { type, frequency, Q }, v); loop(buffer, f, rate); return { v: v.gain, f: f.frequency }; };
    g = { master, bus, wall: wall.frequency, wallNode: wall, white, dark,
      rumble: band("lowpass", 130, 0.6, wall), roll: band("lowpass", 500, 0.4, wall), hiss: band("bandpass", 1900, 0.6, wall, white), brake: band("bandpass", 2300, 1.4, wall, white),
      air: band("bandpass", 480, 0.5, bus, dark, 0.8), fan: band("lowpass", 260, 0.5, bus, dark, 1.3), crowd: [430, 720, 1150].map((f, i) => band("bandpass", f, 2.2, bus, dark, 0.7 + i * 0.13)) };
    const hum = node("Gain", { gain: 0 }, wall), soft = node("BiquadFilter", { type: "lowpass", frequency: 1500, Q: 0.4 }, hum);
    g.hum = hum.gain; g.tones = [[1, "triangle", 0.5], [2.005, "triangle", 0.28], [3.01, "sine", 0.16], [0.25, "sine", 0.4]].map(([k, type, a]) => { const o = node("Oscillator", { type, frequency: 200 }, node("Gain", { gain: a }, soft)); o.start(); return [o.frequency, k]; });
    const squeal = node("Gain", { gain: 0 }, wall), o = node("Oscillator", { type: "sine", frequency: 1840 }, squeal), w = node("Oscillator", { frequency: 5.3 }, node("Gain", { gain: 14 }, o.frequency)); o.start(); w.start(); g.squeal = squeal.gain;
    g.tape = {}; for (const k of LOOPS) if (rec[k]) { const v = node("Gain", { gain: 0 }, bus), n = loop(seamless(rec[k]), v); g.tape[k] = { v: v.gain, rate: n.playbackRate }; }
    if (kit) music = makeBand(kit, A, node("Gain", { gain: 1 }, master));
    master.gain.setTargetAtTime(silent ? 0 : 0.8, A.currentTime, 0.4);
  }
  // Recordings. A loop runs over its own beginning for a second, so that one hears no seam.
  function seamless(b) {
    const m = Math.floor(Math.min(1, b.duration / 4) * b.sampleRate), cut = Math.floor(0.04 * b.sampleRate), n = b.length - m - 2 * cut, o = A.createBuffer(b.numberOfChannels, n, b.sampleRate);
    for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c), y = o.getChannelData(c); for (let i = 0; i < n; i++) { const t = i < m ? i / m : 1; y[i] = x[cut + i] * Math.sqrt(t) + (t < 1 ? x[cut + n + i] * Math.sqrt(1 - t) : 0); } } return o;
  }
  function shot(name, vol, late = 0, dest = g.bus, rate = 1) { const n = node("BufferSource", { buffer: rec[name], playbackRate: rate }, node("Gain", { gain: vol }, dest)); n.start(A.currentTime + 0.02 + late); return n; }
  const to = (p, v, t = 0.12) => p.setTargetAtTime(v, A.currentTime, t);
  // A short sound: starts fast, dies away.
  function puff(at, { type = "bandpass", from, till = from, Q = 1, vol, rise = 0.004, fall = 0.05, dest = g.bus, buffer = g.white }) {
    const v = node("Gain", { gain: 0 }, dest), f = node("BiquadFilter", { type, Q, frequency: from }, v), n = node("BufferSource", { buffer }, f), end = rise + fall * 6;
    f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(till, at + end);
    v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(vol, at + rise); v.gain.setTargetAtTime(0, at + rise, fall); n.start(at, Math.random() * 2, end + 0.05);
  }
  function ring(at, freq, vol, fall, dest = g.bus, parts = [[1, 1, 1], [2, 0.35, 0.6], [3.01, 0.12, 0.35], [4.2, 0.05, 0.2]]) {
    for (const [k, a, f] of parts) {
      const v = node("Gain", { gain: 0 }, dest), o = node("Oscillator", { frequency: freq * k }, v);
      v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(vol * a, at + 0.008); v.gain.setTargetAtTime(0, at + 0.008, fall * f); o.start(at); o.stop(at + fall * f * 7);
    }
  }
  function sing(at, vol) {  // one bird, a few notes
    const f0 = 2600 + Math.random() * 1900, n = 2 + Math.floor(Math.random() * 5), v = node("Gain", { gain: 0 }, node("StereoPanner", { pan: Math.random() * 1.6 - 0.8 }, g.bus)), o = node("Oscillator", { frequency: f0 }, v), up = Math.random() < 0.5 ? 1.25 : 0.8, gap = 0.09 + Math.random() * 0.12;
    for (let i = 0; i < n; i++) { const t = at + i * gap, f = f0 * (0.92 + Math.random() * 0.18); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * up, t + gap * 0.6); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(vol, t + 0.015); v.gain.linearRampToValueAtTime(0, t + gap * 0.75); }
    o.start(at); o.stop(at + n * gap + 0.05);
  }
  const gong = () => { if (!g) return; quiet = 2.6; if (rec.gong) return void shot("gong", 0.55, 0, g.master); const t = A.currentTime + 0.05; ring(t, 587.33, 0.16, 0.42, g.master); ring(t + 0.42, 880, 0.13, 0.42, g.master); ring(t + 0.84, 739.99, 0.16, 0.75, g.master); };
  const chime = () => { if (rec.chime) return void shot("chime", 0.45); const t = A.currentTime + 0.02; for (let i = 0; i < 4; i++) { ring(t + i * 0.42, 1046.5, 0.05, 0.07, g.bus, [[1, 1, 1], [3, 0.12, 0.5]]); ring(t + i * 0.42 + 0.19, 830.6, 0.05, 0.07, g.bus, [[1, 1, 1], [3, 0.12, 0.5]]); } };
  const slide = (vol, late = 0) => { const t = A.currentTime + 0.05 + late; puff(t, { from: 500, till: 1100, Q: 0.7, vol: 0.10 * vol, rise: 0.5, fall: 0.35 }); puff(t + 2.1, { type: "lowpass", from: 240, Q: 0.8, vol: 0.38 * vol, fall: 0.035, buffer: g.dark }); };

  const opens = () => { sigh(); if (rec.open) shot("open", 0.7, 0.2); else slide(1, 0.2); };
  const heard = { chime: () => chime(), close: () => rec.close ? shot("close", 0.7) : slide(1), arrive: opens, end: opens };
  const sigh = () => puff(A.currentTime + 0.25, { from: 3200, till: 1500, Q: 0.5, vol: 0.05, rise: 0.05, fall: 0.22 });

  const api = {
    muted: false, spoken: "", gong, say,
    // The recordings, the voices of this line only. One that cannot be read is simply not there.
    async load() {
      const C = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext; if (!C) return; const reader = new C(1, 1, 44100), words = new Set(Object.keys(L.stops).flatMap((n) => [slug(announcement(n)), slug(announcement(n, CHANGE))]));
      await Promise.all(Object.entries(FILES).map(async ([k, url]) => { if (k.startsWith("say-") && !words.has(k)) return; try { const b = await get(url); rec[k] = await new Promise((ok, no) => { reader.decodeAudioData(b, ok, no); }); } catch (e) { console.warn("sound", k, e); } }));
    },
    wake() {
      if (!A) {
        const C = globalThis.AudioContext ?? globalThis.webkitAudioContext; if (!C) return;
        try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch { }
        A = new C({ latencyHint: "playback" });
        document.addEventListener("visibilitychange", () => { if (document.hidden) { A.suspend(); globalThis.speechSynthesis?.cancel(); } else A.resume(); });
        // Phones let a page speak later only if it has "spoken" once during a tap.
        const S = globalThis.speechSynthesis; if (S) { S.getVoices(); const u = new SpeechSynthesisUtterance(" "); u.volume = 0; S.speak(u); }
      }
      if (A.state !== "running" && A.resume) A.resume();
      if (!g) build();
    },
    mute(on = !silent) { silent = api.muted = !!on; if (g) to(g.master.gain, silent ? 0 : 0.8, 0.08); if (silent) globalThis.speechSynthesis?.cancel(); },
    update(ride, dt, view = "seat", sleigh = 1e9) {
      if (seen < 0) seen = ride.eventId ?? 0;
      const news = ride.eventId !== seen; seen = ride.eventId;
      if (!g || dt <= 0) return;
      if (news) {
        if (ride.events === "soon") { gong(); const name = ride.stops[ride.next].name; const words = announcement(name, CHANGE); api.spoken = words; if (!context) setTimeout(() => say(ride.fast > 3 && !rec[slug(words)] ? announcement(name) : words), 1900); }
        else heard[ride.events]?.();
      }
      const v = ride.v, q = v / 44, a = ride.accel ?? 0, out = view === "chase", far = 1, open = ride.doors, hour = ride.clock / 3600, day = step(5.5, 7, hour) * (1 - step(20, 21.5, hour));
      quiet -= dt; to(g.bus.gain, quiet > 0 ? 0.5 : hush, 0.25);
      to(g.wall, out ? 7000 : view === "cab" ? 1900 : mix(850, 3200, open));
      const loud = out ? 1 : view === "cab" ? 0.95 : 0.85, T = g.tape, made = (k) => T[k] ? 0.3 : 1, roll = made(out ? "outside" : "inside"); // where there is a recording, the made sound only adds the speed to it
      const play = (k, vol, rate = 1) => { if (T[k]) { to(T[k].v, vol, 0.25); to(T[k].rate, rate, 0.3); } };
      play("inside", out ? 0 : (view === "cab" ? 0.8 : 0.62) * step(0.2, 9, v) * (0.35 + 0.65 * q), 0.72 + 0.32 * q); play("outside", out ? 0.8 * step(0.2, 10, v) * (0.3 + 0.7 * q) : 0, 0.68 + 0.38 * q);
      play("saloon", out || view === "cab" ? 0 : 0.32); play("country", day * (out ? 0.4 : 0.3 * open) * (1 - 0.85 * step(6, 25, v)));
      to(g.rumble.v, roll * loud * far * 0.55 * q ** 0.8 * (v > 0.05)); to(g.rumble.f, 80 + 110 * q);
      to(g.roll.v, roll * loud * far * 0.5 * q ** 1.5); to(g.roll.f, 260 + 900 * q);
      to(g.hiss.v, roll * loud * far * 0.09 * q * q); to(g.fan.v, out ? 0.02 : 0.10 * made("saloon"));
      // The inverter climbs in steps at first, then follows the wheels.
      const kmh = v * 3.6, f = kmh < 9 ? 262 : kmh < 19 ? 330 : kmh < 30 ? 415 : 415 + (kmh - 30) * 5.2, work = clamp(Math.abs(a) / 0.7) * (v > 0.1 || a > 0.05);
      for (const [p, k] of g.tones) to(p, f * k, kmh < 30 ? 0.018 : 0.15);
      to(g.hum, 0.055 * far * work * (1 - 0.75 * step(60, 130, kmh)) * (a < 0 ? 0.6 : 1));
      const press = clamp(-a / 0.75); to(g.brake.v, far * 0.035 * press * step(0.2, 3, v)); if (rec.brake && press > 0.15 && v < 9 && v > 3 && !g.braked) { g.braked = true; shot("brake", out ? 0.6 : 0.4); } if (v > 12 || v === 0) g.braked = false;
      to(g.squeal, (rec.brake ? 0 : 1) * far * 0.0035 * press * step(0.3, 1.2, v) * (1 - step(2.5, 5, v)));
      // People on the platform.
      const near = ride.stopped ? 1 : Math.exp(-Math.min(Math.abs(ride.toNext ?? 9e9), 9e9) / 120) * (v < 14), m = near * (out ? 0.8 : mix(0.12, 0.8, open)) * mix(0.45, 1, day);
      play("platform", m * 0.7);
      if ((murmur -= dt) < 0) { murmur = 0.18 + Math.random() * 0.25; g.crowd.forEach((c) => to(c.v, (T.platform ? 0 : 1) * m * (0.05 + Math.random() * 0.13), 0.14)); }
      to(g.air.v, made("outside") * (out ? 0.05 + 0.30 * q ** 1.4 : 0.0)); to(g.air.f, 350 + 500 * q);
      if ((bird -= dt) < 0) { bird = 0.6 + Math.random() * 3.2; const b = day * (out ? 0.022 : 0.012 * open) * (1 - 0.8 * step(8, 25, v)); if (b > 0.001 && !T.country) sing(A.currentTime + 0.02, b); }
      // The band plays in Santa's carriage; outside one still hears a little of it. Bells: on the sleigh, and wherever elves wait on a platform.
      music?.update((out ? 0.30 : view === "cab" ? 0.22 : 0.62) * (quiet > 0 ? 0.35 : hush)); const jingle = Math.max(sleigh < 140 ? 1 - sleigh / 140 : 0, near * 0.35);
      play("bells", 0.5 * jingle * (out ? 1 : 0.6)); if ((bell -= dt) < 0) { bell = 0.21; if (jingle > 0.02 && !T.bells) for (const f of [2350, 3140, 4190]) ring(A.currentTime + 0.02 + Math.random() * 0.03, f * (0.985 + Math.random() * 0.03), 0.020 * jingle * (out ? 1 : 0.6) * (0.5 + Math.random() * 0.5), 0.035, g.bus, [[1, 1, 1], [1.34, 0.6, 0.7]]); }
      // Welds and points: both axles of a bogie, then the next bogie. Many near stations, few between them.
      if ((joint -= v * dt * Math.min(ride.fast, 2)) < 0 && v > 1) {
        const town = Math.min(...ride.stops.map((s) => Math.abs(s.at - ride.s))) < 700; joint = town ? 22 + Math.random() * 70 : 110 + Math.random() * 420;
        const hit = (town ? 0.34 : 0.22) * loud * far * (0.35 + q) * (0.6 + Math.random() * 0.5), t = A.currentTime + 0.02;
        if (rec.joint) shot("joint", hit * 1.6, 0, g.wallNode, 0.9 + 0.35 * q + Math.random() * 0.08); else for (const d of [0, 2.5, 19, 21.5]) { const at = t + d / v; if (d / v > 2.5) break; puff(at, { type: "lowpass", from: out ? 900 : 420, till: 110, Q: 1.1, vol: hit * (d > 3 ? 0.55 : 1), fall: 0.028, buffer: g.dark }); }
      }
    },
  };
  if (context) build();
  return api;
}
