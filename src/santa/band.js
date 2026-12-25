// The small band of the Santa Express, heard when we sit inside. Its instruments and its sheet music come out of kit.wasm; here it plays them.
const HZ = 32000, PAPER = 56, ECHO = 28;
// Each instrument: which tape for which key, loudness, place, whether it is held like a bow, seconds to speak and to let go, how much hall.
const PLAYERS = [
  [[[30, 39], [31, 45], [32, 51], [33, 57], [34, 63], [35, 69], [36, 75], [37, 81], [38, 87]], 0.62, -0.10, 0, 0.002, 0.16, 0.30],
  [[[39, 72], [40, 84]], 0.50, 0.28, 0, 0.002, 0.50, 0.45],
  [[[41, 43], [42, 55], [43, 67], [44, 79]], 0.42, 0.10, 1, 0.16, 0.22, 0.50],
  [[[45, 60], [46, 72]], 0.60, -0.25, 1, 0.045, 0.07, 0.30],
  [[[47, 62], [48, 74]], 0.85, 0.22, 1, 0.035, 0.06, 0.35],
  [[[49, 50], [50, 58], [51, 66]], 0.42, 0.18, 0, 0.003, 0.14, 0.25],
  [[[52, 35], [53, 45]], 0.95, 0, 0, 0.002, 0.07, 0.10],
  [[[54, 0]], 0.36, 0.30, 0, 0.002, 0.10, 0.15],
  [[[55, 0]], 0.42, 0.30, 0, 0.002, 0.05, 0.15],
].map(([tapes, loud, place, held, speak, fall, hall]) => ({ tapes, loud, place, held, speak, fall, hall }));

export const TAPES = [...Array(26)].map((_, i) => 30 + i).concat([ECHO, ECHO + 1, PAPER, PAPER + 1, PAPER + 2]);
export function makeBand(kit, ac, to) {
  const tapes = [], out = ac.createGain(), hall = ac.createConvolver(), wet = ac.createGain(); out.gain.value = 0; out.connect(to); wet.connect(hall); hall.normalize = false; hall.connect(out);
  const seats = PLAYERS.map((p) => { const s = ac.createStereoPanner(), g = ac.createGain(); s.pan.value = p.place; s.connect(out); g.gain.value = p.hall; s.connect(g); g.connect(wet); return s; });
  // The tapes are made one at a time, between two pictures.
  const list = [...TAPES], room = []; let ready = false;
  const make = () => {
    const id = list.shift(); if (id === undefined) { ready = true; return; } const x = kit.sound(id);
    if (id >= PAPER) tapes[id] = x; else if (id >= ECHO && id < 30) { room.push(x); if (room.length === 2) { const step = HZ / ac.sampleRate, n = Math.floor((x.length - 2) / step), b = ac.createBuffer(2, n, ac.sampleRate); room.forEach((x, c) => { const y = b.getChannelData(c); for (let i = 0; i < n; i++) { const p = i * step, j = Math.floor(p); y[i] = step * (x[j] + (x[j + 1] - x[j]) * (p - j)); } }); hall.buffer = b; } }
    else { const b = ac.createBuffer(1, x.length, HZ); b.copyToChannel(x, 0); tapes[id] = b; } setTimeout(make, 12);
  }; setTimeout(make, 200);
  function play(who, key, hard, at, hold, much) {
    const p = PLAYERS[who]; if (!p) return; const [id, from] = p.tapes.reduce((a, b) => (Math.abs(b[1] - key) < Math.abs(a[1] - key) ? b : a)), b = tapes[id]; if (!b) return;
    const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(), loud = p.loud * much * hard ** 1.2; s.buffer = b; s.loop = !!p.held; s.playbackRate.value = key ? 2 ** ((key - from) / 12) : 1; f.type = "lowpass"; f.Q.value = -3; f.frequency.value = Math.min(14000, 1600 + 11000 * hard);
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(p.held ? 0 : loud, at); if (p.held) g.gain.setTargetAtTime(loud, at, p.speak * 0.6); g.gain.setTargetAtTime(0, at + Math.max(hold, key ? 0.05 : 0.5), p.fall);
    s.connect(f); f.connect(g); g.connect(seats[who]); s.start(at, p.held ? Math.random() * b.duration : 0); s.stop(at + Math.max(hold, 0.5) + p.fall * 8); s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); };
  }
  let piece = 0, now_ = null, next = 0;
  return { update(loud) {
    const now = ac.currentTime; out.gain.setTargetAtTime(loud, now, 0.35); if (!ready) return;
    if (!now_) { if (now < next) return; const paper = tapes[PAPER + piece % 3], notes = []; for (let i = 2; i + 4 < paper.length; i += 5) notes.push(paper.subarray(i, i + 5)); notes.sort((a, b) => a[0] - b[0]); now_ = { notes, at: now + 0.15, i: 0, long: paper[0], loud: [1.5, 0.75, 1.7][piece % 3] }; piece++; }
    const p = now_; if (p.i < p.notes.length && p.at + p.notes[p.i][0] < now - 1) p.at = now - p.notes[p.i][0];
    while (p.i < p.notes.length && p.at + p.notes[p.i][0] < now + 0.35) { const [t, who, key, hard, hold] = p.notes[p.i++]; play(who, key, hard, Math.max(now, p.at + t), hold, p.loud); }
    if (p.i >= p.notes.length && now > p.at + p.long) { now_ = null; next = now + 8 + 8 * Math.random(); }
  } };
}
