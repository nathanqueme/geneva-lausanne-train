// Orders the recordings of the ride from ElevenLabs into src/sounds: node tools/sounds.mjs [name…]
// What is there already is kept, so that nothing is paid for twice; delete a file, or name it, to have it made anew. --list shows what there would be and costs nothing.
// The key: ELEVENLABS_API_KEY, or none where something on the way adds the header xi-api-key by itself. VOICE: the id of the voice that announces the stops.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { LINES, heading } from "../src/lines.js";
import { announcement, slug } from "../src/words.js";

const OUT = new URL("../src/sounds/", import.meta.url), API = "https://api.elevenlabs.io/v1/", KEY = process.env.ELEVENLABS_API_KEY ?? "added-on-the-way";
// name: [seconds, loop, what to hear]
const SOUNDS = {
  inside: [22, true, "Inside a modern passenger train carriage rolling fast and smoothly, deep soft rumble of wheels on rails, gentle air conditioning, very steady, no voices, no horn, no music"],
  outside: [18, true, "Modern electric passenger train running fast, heard from right beside it, wheels singing on steel rails, rush of air, steady, no horn, no voices"],
  saloon: [22, true, "Cosy vintage wooden train saloon, quiet clinking of cups and spoons, soft creaking of wood, a few happy murmurs, warm and calm, no music"],
  platform: [22, true, "Small railway station platform on a calm evening, distant footsteps, a few people talking softly, suitcase wheels, gentle echo, no announcements, no trains"],
  country: [22, true, "Quiet countryside on a summer evening, songbirds, light breeze in leaves, distant crickets, no voices, no traffic"],
  bells: [8, true, "Sleigh bells jingling in a steady trot, bright small brass bells, close, no music"],
  joint: [1.2, false, "Single train bogie passing over a rail joint, two quick deep metallic clacks, heard from inside the carriage, dry"],
  chime: [2, false, "Modern train door closing warning, soft two tone electronic beeps repeating quickly, clean"],
  close: [3, false, "Modern train sliding door closing, smooth electric motor, then a solid soft thud, heard from inside"],
  open: [3, false, "Modern train sliding door opening, short release of air, smooth electric motor, soft stop, heard from inside"],
  brake: [6, false, "Passenger train slowing to a stop in a station, soft brake squeal fading, last sigh of air at the end, heard from inside"],
  gong: [2.5, false, "Pleasant railway station announcement chime, three soft warm bell notes, clean, no voice"],
};
const lines = new Set(Object.keys(LINES).flatMap((k) => [true, false].flatMap((back) => { const q = heading(k, back), names = Object.keys(q.stops); return (back ? names.slice(0, -1) : names.slice(1)).map((n) => announcement(n, q.change)); })));
const jobs = [...Object.entries(SOUNDS).map(([name, [duration_seconds, loop, text]]) => ({ name, text, path: "sound-generation?output_format=mp3_44100_128", body: { text, duration_seconds, loop, prompt_influence: 0.45, model_id: "eleven_text_to_sound_v2" } })),
  ...[...lines].map((text) => ({ name: slug(text), text, voice: true, body: { text, model_id: "eleven_multilingual_v2", voice_settings: { stability: 0.6, similarity_boost: 0.8, style: 0.1 } } }))];

const args = process.argv.slice(2), named = args.filter((a) => !a.startsWith("-")), todo = jobs.filter((j) => named.length ? named.includes(j.name) : !existsSync(new URL(j.name + ".mp3", OUT)));
if (args.includes("--list")) { for (const j of todo) console.log(j.name, "|", j.text); console.log(todo.length, "to make,", todo.reduce((n, j) => n + (j.voice ? j.text.length : 0), 0), "letters to speak,", todo.reduce((n, j) => n + (j.body.duration_seconds ?? 0), 0), "seconds of sound"); process.exit(); }
const call = async (path, body) => { const r = await fetch(API + path, { method: body ? "POST" : "GET", headers: { "xi-api-key": KEY, "content-type": "application/json" }, body: body && JSON.stringify(body) }); if (!r.ok) throw new Error(`${path}: ${r.status} ${(await r.text()).slice(0, 300)}`); return r; };
// A French voice if the account has one; otherwise the first, as the model speaks French with any of them.
const voice = async () => { if (process.env.VOICE) return process.env.VOICE; const { voices } = await (await call("voices")).json(), q = voices.find((v) => /fr/i.test(v.labels?.language ?? "") && v.labels?.gender === "female") ?? voices.find((v) => v.labels?.gender === "female") ?? voices[0]; console.log("voice:", q.name); return q.voice_id; };
mkdirSync(OUT, { recursive: true }); const who = todo.some((j) => j.voice) ? await voice() : null;
for (const j of todo) { const r = await call(j.path ?? `text-to-speech/${who}?output_format=mp3_44100_96`, j.body), b = Buffer.from(await r.arrayBuffer()); writeFileSync(new URL(j.name + ".mp3", OUT), b); console.log(j.name, Math.round(b.length / 1024) + " KB"); }
