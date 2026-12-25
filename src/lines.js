// The lines one can ride, and all that differs between them. Which one: ?line=toulouse, else Genève – Lausanne.
import { GENEVA, TOULOUSE } from "./notes.js";

export const LINES = {
  geneva: {
    from: "Genève", to: "Lausanne", lead: "60 km of real track, real houses and the real Alps",
    credits: "© swisstopo · © OpenStreetMap contributors, Overture Maps Foundation · Contains modified Copernicus Sentinel data 2025 · Terrain: Mapzen/AWS terrain tiles",
    // Kilometres of the map's origin, and of the far country's north-west corner.
    e0: 2516, n0: 1146, farE: 2468, farN: 1186,
    // Water: one lake at one height. `sea`: nothing far away is drawn below it. `mid`: a height for where nothing is known yet.
    lake: 372, sea: 371, mid: 372, mirror: () => true, snow: [2350, 3000],
    stops: { "Genève": "right", Coppet: "right", Nyon: "right", Gland: "right", Rolle: "right", Allaman: "right", Morges: "right", Renens: "right", Lausanne: "left" },
    start: 8 * 3600 + 12 * 60, speed: (s, at, end) => s < 700 ? 60 : s < 1500 ? 95 : s > end - 900 ? 60 : s > end - 2200 ? 95 : s > at("Coppet") && s < at("Morges") ? 160 : 140,
    change: { Coppet: "Correspondance pour le Léman Express.", Nyon: "Correspondance pour Saint-Cergue et La Cure.", Morges: "Correspondance pour Apples et Bière.", Renens: "Correspondance pour le métro.", Lausanne: "Merci d'avoir voyagé avec nous, et bonne journée." },
    voice: /^fr[-_]CH/i, bye: "End of the ride. See you soon!", notes: GENEVA, brick: 0, wires: () => true, covers: [],
    train: { deck: 2, cars: 6, ours: 2, name: "RE33", dest: "Lausanne", title: "Genève – Lausanne", number: "94 85  0 533 018-4", volts: "15.2 kV", power: "electric" },
    great: ["Genève", "Lausanne", "Nyon", "Morges", "Renens"], roofed: /Coppet|Gland|Rolle|Allaman|Versoix|Malley|Prex|Sécheron|Jean/, halls: ["Genève", "Lausanne"], gap: "Lausanne",
    board: [["08.12", "RE33", "Lausanne"], ["08.21", "IR", "Genève-Aéroport"], ["08.27", "IC", "Zürich HB"], ["08.42", "RE33", "Vevey"], ["08.51", "S", "Coppet"]],
    km: (s, length) => length - s, meet: true,
    // What is different on the way back.
    back: {
      train: { dest: "Genève", title: "Lausanne – Genève" }, change: { "Genève": "Terminus de ce train. Merci d'avoir voyagé avec nous, et bonne journée.", Renens: "Correspondance pour le métro." },
      board: [["08.12", "RE33", "Genève"], ["08.20", "IR", "Genève-Aéroport"], ["08.27", "IC", "Zürich HB"], ["08.42", "RE33", "Vevey"], ["08.51", "S", "Allaman"]],
    },
  },
  toulouse: {
    from: "Toulouse", to: "Brax", lead: "27 km of real track through the pink city and past Pibrac, with the real Garonne and the real Pyrenees",
    credits: "© IGN (LiDAR HD, BD ORTHO, BD TOPO) · © OpenStreetMap contributors, Overture Maps Foundation · Contains modified Copernicus Sentinel data 2024–2026 · Terrain: Mapzen/AWS terrain tiles",
    e0: 568, n0: 6279, farE: 500, farN: 6292,
    // The Garonne and the canals each have their own height in lake.bin; `lake` is only where the mirror lies.
    lake: 133, rivers: true, sea: -1e4, mid: 145, mirror: (s) => s < 9500, snow: [2250, 2900],
    stops: { "Toulouse-Matabiau": "left", "Toulouse-Saint-Agne": "right", "Galliéni-Cancéropôle": "right", "Saint-Cyprien-Arènes": "right", Colomiers: "right", "Colomiers-Lycée-International": "left", Pibrac: "left", "Brax-Léguevin": "right" },
    start: 8 * 3600 + 12 * 60, speed: (s) => s < 900 ? 60 : s < 4400 ? 90 : s < 6700 ? 80 : s < 11500 ? 100 : 120,
    change: { "Toulouse-Saint-Agne": "Correspondance pour le métro, ligne B.", "Saint-Cyprien-Arènes": "Correspondance pour le métro, ligne A, et le tramway.", "Brax-Léguevin": "Assurez-vous de n'avoir rien oublié dans le train. Merci d'avoir voyagé avec nous." },
    voice: /^fr[-_]FR/i, bye: "End of our ride. The real train goes on to Auch.", notes: TOULOUSE, brick: 1, wires: (s) => s < 6420, covers: [[1475, 1625], [10660, 10780]],
    train: { deck: 1, cars: 3, ours: 1, name: "TER", dest: "Auch", title: "Toulouse – Auch", number: "TER Toulouse – Auch", volts: "diesel", power: "diesel" },
    // On the little map: shorter names, and laid out by distance, since the track winds around the city.
    short: { "Toulouse-Matabiau": "Matabiau", "Toulouse-Saint-Agne": "Saint-Agne", "Galliéni-Cancéropôle": "Galliéni", "Saint-Cyprien-Arènes": "Arènes", "Colomiers-Lycée-International": "Lycée", "Brax-Léguevin": "Brax" }, winds: true,
    great: ["Toulouse-Matabiau"], roofed: /Arènes|Colomiers$/, halls: [],
    board: [["08h12", "TER", "Auch"], ["08h20", "TGV", "Paris"], ["08h26", "TER", "Montauban"], ["08h33", "IC", "Bordeaux"], ["08h47", "TER", "Foix"]],
    km: (s) => s, meet: false,
    back: {
      lead: "27 km of real track from Brax and Pibrac into the pink city, with the real Garonne and the real Pyrenees", bye: "End of the ride. Welcome to Toulouse!",
      train: { dest: "Toulouse", title: "Auch – Toulouse", number: "TER Auch – Toulouse" },
      change: { "Toulouse-Matabiau": "Terminus de ce train. Assurez-vous de n'avoir rien oublié. Merci d'avoir voyagé avec nous." },
    },
  },
};
const ask = new URLSearchParams(globalThis.location?.search ?? globalThis.process?.env?.QUERY ?? "");
export const LINE = LINES[ask.get("line")] ? ask.get("line") : "geneva";
// The map data runs from Genève to Lausanne and from Toulouse to Brax. The train runs the other way, towards Genève and Toulouse, unless ?way=out.
// Then the line is turned round as it is loaded: metres count from the other end, left is right.
export const BACK = ask.get("way") !== "out";
export const heading = (k, back) => { const { back: q, ...o } = LINES[k]; return back ? { ...o, from: o.to, to: o.from, ...q, train: { ...o.train, ...q.train }, change: { ...o.change, ...q.change } } : o; };
const base = heading(LINE, BACK); let length = 0;
const fwd = (s) => BACK ? length - s : s, over = (side) => side === "left" ? "right" : side === "right" ? "left" : side;
// Stretches [from, to, side] as the ride meets them.
const turn = (list) => BACK ? list.map(([a, b, side]) => [length - b, length - a, -side]) : list;
export const L = {
  ...base, back: BACK, fwd, turn, measure: (m) => { length = m; }, side: BACK ? -1 : 1,
  stops: BACK ? Object.fromEntries(Object.entries(base.stops).reverse().map(([n, side]) => [n, over(side)])) : base.stops,
  mirror: (s) => base.mirror(fwd(s)), wires: (s) => base.wires(fwd(s)), km: (s) => base.km(fwd(s), length),
  speed: (s, at, end) => base.speed(fwd(s), (n) => fwd(at(n)), end),
  get covers() { return turn(base.covers); },
  // Texts about places for a voice to read one day: nothing shows them now. `at` is where along the line each one belongs, in metres.
  // On the way back a note comes a little before the place where forward and backward see it best.
  get notes() { return BACK ? base.notes.map((q) => ({ ...q, at: length - q.at - 150, side: over(q.side) })).sort((a, b) => a.at - b.at) : base.notes; },
};
