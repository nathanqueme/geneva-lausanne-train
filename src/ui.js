// Everything written over the picture. The start screen stands in index.html; it comes to life when makeUI is called.
// makeUI({ line, ride, onView, onTime, onStart, sound, view = "seat", time = "noon" }) -> { update(dt, { s, view }), setView(name), setTime(name), started, view, time }
//  - main makes the ride and the sound, calls ride.update(dt), then ui.update(dt, …) and sound.update(ride, dt, view) every frame.
//  - The board button calls sound.wake() and ride.board() itself, then onStart(). Before that the train just stands at the first station.
//  - onView / onTime are called when the player chooses, not at the beginning: start the scene with the same `view` and `time`.
//  - Choosing a time of day also sets ride.clock. Pass `view` to update() if main can change it on its own.
//  - #ui lets the pointer through: drag, wheel and pinch on the picture reach the canvas (#view).
//  - While loading, main may write into the button: document.getElementById("board").textContent = "…".
import { L as WHERE } from "./lines.js";
const NOTES = WHERE.notes;

const VIEWS = [["seat", "Window seat"], ["cab", "Driver’s cab"], ["chase", "Outside"], ["fly", "Fly"]];
const TIMES = [["morning", "Morning", 8], ["noon", "Noon", 12], ["sunset", "Sunset", 20], ["night", "Night", 22]];
const P = {
  seat: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM4 15l5-5 4 4 3-3 4 4",
  cab: "M7 3h10a3 3 0 0 1 3 3l1 10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3L4 6a3 3 0 0 1 3-3zM5 11h14l-.6-5H5.6zM7 15h1.5M15.500 15H17M8 19l-2 3M16 19l2 3",
  chase: "M2 8h13c3.500 0 6 3 7 6v2a1 1 0 0 1-1 1H2M6 8v5H2M10 8v5h10.500M2 21h20",
  fly: "M2 10c3-3 6-3 10 2 4-5 7-5 10-2M12 12v3M6 20c4-2 8-2 12 0",
  morning: "M3 18h18M7 18a5 5 0 0 1 10 0M12 9V4M12 4l-2.200 2.200M12 4l2.200 2.200M4.500 11.500l1.600 1.300M19.500 11.500l-1.600 1.300",
  noon: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2.500M12 19.500V22M2 12h2.500M19.500 12H22M5 5l1.700 1.700M17.300 17.300L19 19M19 5l-1.700 1.700M6.700 17.300L5 19",
  sunset: "M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5M12 9L9.800 6.800M12 9l2.200-2.200M4.500 11.500l1.600 1.300M19.500 11.500l-1.600 1.300",
  night: "M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z",
  sound: "M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11",
  mute: "M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5",
  note: "M5 4h14v12h-7l-4 4v-4H5zM9 8.500h6M9 11.500h4", full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", hide: "M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM4 20L20 4",
  close: "M6 6l12 12M18 6L6 18", door: "M5 4h14v16H5zM12 4v16M9.500 11v2M14.500 11v2", again: "M5 12a7 7 0 1 0 2.300-5.200M7.500 3v4h4", arrow: "M5 12h14M13 6l6 6-6 6",
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const el = (tag, cls, html = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (tag === "button") e.type = "button"; e.innerHTML = html; return e; };
const pad = (x) => String(Math.floor(x)).padStart(2, "0"), clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function makeUI({ line, ride, onView = () => {}, onTime = () => {}, onStart = () => {}, sound, view = "seat", time = "noon" }) {
  const root = document.getElementById("ui"), W = 1000;
  const viewRow = () => VIEWS.map(([k, name], i) => `<button type="button" data-view="${k}" title="${name} (${i + 1})">${icon(k)}<span>${name}</span></button>`).join("");
  const hud = el("div", "hud", `
    <header>
      <div class="next"><small></small><strong></strong><em></em></div>
      <div class="tools"><time></time><nav>
        <button type="button" id="b-note" title="Notes about places (N)">${icon("note")}</button><button type="button" id="b-mute" title="Sound (M)"></button>
        <button type="button" id="b-full" title="Full screen">${icon("full")}</button><button type="button" id="b-hide" title="Hide all this (H)">${icon("hide")}</button></nav></div>
    </header>
    <div class="toast" role="status"></div>
    <button type="button" id="b-go"></button>
    <footer>
      <div class="speed"><b>0</b><span>km/h</span></div>
      <div class="map"></div>
      <div class="controls"><div class="group views" role="group" aria-label="View">${viewRow()}</div>
        <div class="group"><button type="button" id="b-time"></button><button type="button" id="b-fast" title="Speed of time (F)"></button></div></div>
    </footer>`);
  const card = el("aside", "card"); hud.append(card); root.append(hud);
  const $ = (q) => root.querySelector(q), text = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  const nextEl = $(".next"), [small, strong, em] = nextEl.children, clock = $("time"), speed = $(".speed b"), go = $("#b-go"), toastEl = $(".toast"), map = $(".map"), board = $("#board"), views = $("#start-views");
  views.innerHTML = viewRow();

  // ---- the shore, turned so that the ride goes from left to right; the lake is below, or above on the way back
  const p = line.p, n = line.n, x0 = p[0], z0 = p[2], ax = p[n * 3 - 3] - x0, az = p[n * 3 - 1] - z0, len = Math.hypot(ax, az), pts = [];
  for (let i = 0; i < n; i += 30) { const x = p[i * 3] - x0, z = p[i * 3 + 2] - z0; pts.push([WHERE.winds ? i / n * len : (x * ax + z * az) / len, (z * ax - x * az) / len]); }
  const span = Math.max(...pts.map((q) => q[0])), lo = Math.min(...pts.map((q) => q[1])), hi = Math.max(...pts.map((q) => q[1])), H = 90, k = W / span, flat = Math.min(k, 46 / (hi - lo));
  for (const q of pts) { q[0] *= k; q[1] = 14 + (q[1] - lo) * flat; }
  const place = (s) => { const u = clamp(s / line.ds / 30, 0, pts.length - 1.001), i = Math.floor(u), t = u - i, a = pts[i], b = pts[i + 1]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const shore = WHERE.back ? -14 : H, path = "M" + pts.map((q) => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L");
  map.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="lake" x1="0" y1="${WHERE.back ? 1 : 0}" x2="0" y2="${WHERE.back ? 0 : 1}"><stop offset="0" stop-color="#7fc4e8" stop-opacity=".5"/><stop offset="1" stop-color="#7fc4e8" stop-opacity="0"/></linearGradient><clipPath id="done"><rect y="-9" width="0" height="${H + 18}"/></clipPath></defs>
    <path d="${path}L${W} ${shore}L0 ${shore}Z" fill="url(#lake)"${WHERE.rivers ? ' opacity="0"' : ""}/><path class="way" d="${path}"/><path class="gone" d="${path}" clip-path="url(#done)"/></svg><i class="me"></i>`;
  const gone = map.querySelector("rect"), me = map.querySelector(".me"), xs = ride.stops.map((q) => place(q.at)), stops = ride.stops.map((q, i) => {
    const b = el("button", "stop", `<i></i><span>${WHERE.short?.[q.name] ?? q.name}</span>`), [x, y] = xs[i], a = i ? (xs[i - 1][0] + x) / 2 : -55, c = i < xs.length - 1 ? (xs[i + 1][0] + x) / 2 : W + 75;
    b.classList.toggle("first", i === 0); b.classList.toggle("last", i === xs.length - 1); b.classList.toggle("up", i > 0 && i < xs.length - 1 && xs[i + 1][0] - x < 75);
    b.style.cssText = `left:${a / 10}%;width:${(c - a) / 10}%;--x:${(x - a) / (c - a) * 100}%;--y:${y / H * 100}%`; b.title = `Go to ${q.name}`;
    b.onclick = () => { ride.jump(i); if (i) toast(`On the way to ${q.name}`, "", 2.5); b.blur(); }; map.append(b); return b;
  });

  // ---- choices
  const api = { started: false, view, time, update, setView, setTime };
  let asked = view;
  function setView(name, tell = false) { api.view = view = name; for (const b of root.querySelectorAll("[data-view]")) b.setAttribute("aria-pressed", b.dataset.view === name); if (tell) { asked = name; onView(name); } }
  function setTime(name, tell = false) {
    const t = TIMES.find((q) => q[0] === name); if (!t) return; api.time = time = name;
    ride.clock = t[2] * 3600 + (ride.clock % 3600); $("#b-time").innerHTML = icon(name) + `<span>${t[1]}</span>`; $("#b-time").title = `${t[1]}. Change the time of day (T)`; if (tell) onTime(name);
  }
  const nextTime = () => setTime(TIMES[(TIMES.findIndex((q) => q[0] === time) + 1) % 4][0], true);
  const setFast = (f) => { ride.fast = f; $("#b-fast").innerHTML = `<b>×${f}</b>`; $("#b-fast").classList.toggle("on", f > 1); };
  const faster = () => setFast(ride.fast === 1 ? 3 : ride.fast === 3 ? 8 : 1);
  const mute = () => { sound?.mute(!sound.muted); drawMute(); };
  const drawMute = () => { $("#b-mute").innerHTML = icon(sound?.muted ? "mute" : "sound"); $("#b-mute").classList.toggle("off", !!sound?.muted); };
  const hide = (on = !root.classList.contains("bare")) => root.classList.toggle("bare", on);
  let notes = true; try { notes = localStorage.getItem("notes") !== "off"; } catch { }
  const drawNotes = () => $("#b-note").classList.toggle("off", !notes);
  const setNotes = (on) => { notes = on; drawNotes(); if (!on) shut(); try { localStorage.setItem("notes", on ? "on" : "off"); } catch { } };
  const act = () => { if (ride.done) { ride.restart(); setTime(time); ride.board(); } else ride.leave(); };
  const start = () => { if (api.started || board.disabled) return; api.started = true; sound?.wake(); ride.board?.(); root.classList.remove("intro"); board.blur(); onStart(); };
  root.addEventListener("click", (e) => { const b = e.target.closest("[data-view]"); if (b) { setView(b.dataset.view, true); b.blur(); } });
  for (const [q, f] of [["#b-time", nextTime], ["#b-fast", faster], ["#b-mute", mute], ["#b-note", () => setNotes(!notes)], ["#b-hide", () => hide(true)], ["#b-go", act], ["#board", start]]) $(q).addEventListener("click", (e) => { f(); e.currentTarget?.blur(); });
  const full = () => { const d = document, e = d.documentElement; (d.fullscreenElement ?? d.webkitFullscreenElement) ? (d.exitFullscreen ?? d.webkitExitFullscreen).call(d) : (e.requestFullscreen ?? e.webkitRequestFullscreen).call(e)?.catch?.(() => {}); };
  if (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) $("#b-full").onclick = full; else $("#b-full").remove();  // not on iPhone

  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    // Digits by their place on the keyboard: on AZERTY they need no shift. Letters by what is printed on them.
    const d = /^(?:Digit|Numpad)([1-4])$/.exec(e.code), key = e.key.toLowerCase();
    if (d) return setView(VIEWS[d[1] - 1][0], true);
    if (!api.started) { if (key === "enter" && e.target.tagName !== "BUTTON") start(); return; }
    if (key === "t") nextTime(); else if (key === "f") faster(); else if (key === "m") mute(); else if (key === "h") hide(); else if (key === "n") setNotes(!notes);
    else if (key === "escape") hide(false); else if (key === "l" || (key === " " && e.target.tagName !== "BUTTON")) { e.preventDefault(); act(); }
  });
  // With everything hidden, a tap on the picture brings it back.
  let down = null;
  addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY, e.timeStamp]; });
  addEventListener("pointerup", (e) => { if (down && root.classList.contains("bare") && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8 && e.timeStamp - down[2] < 350) hide(false); down = null; });

  // ---- small messages, notes
  let toastLeft = 0, cardLeft = 0, cardAge = 99, seenTo = ride.s, seen = ride.eventId, tick = 0;
  const toast = (a, b = "", sec = 5) => { toastEl.innerHTML = `<b></b><span></span>`; toastEl.children[0].textContent = a; toastEl.children[1].textContent = b; toastEl.classList.add("show"); toastLeft = sec; };
  const shut = () => { card.classList.remove("show"); cardLeft = 0; };
  function showNote(q) {
    card.innerHTML = `<div class="where">${q.side ? icon("arrow") + "Look " + q.side : "The line"}</div><h2></h2><p></p><button type="button" class="x" title="Close">${icon("close")}</button><button type="button" class="never">No more notes</button>`;
    card.querySelector("h2").textContent = q.title; card.querySelector("p").textContent = q.text; card.querySelector(".x").onclick = shut; card.querySelector(".never").onclick = () => setNotes(false);
    card.dataset.side = q.side || "right"; void card.offsetWidth; card.classList.add("show"); cardLeft = 8 + q.text.length / 45; cardAge = 0;
  }

  function update(dt, now = {}) {
    if (now.view && now.view !== asked) { asked = now.view; setView(now.view); }
    const s = now.s ?? ride.s;
    if (toastLeft > 0 && (toastLeft -= dt) <= 0) toastEl.classList.remove("show");
    if (cardLeft > 0 && (cardLeft -= dt) <= 0) shut();
    cardAge += dt;
    if (ride.eventId !== seen) {
      seen = ride.eventId; const q = ride.stops[ride.next];
      if (ride.events === "arrive") toast(q.name, `Doors open on the ${q.side}`);
      else if (ride.events === "end") toast(q.name, WHERE.bye, 12);
      else if (ride.events === "soon") toast(`Prochain arrêt : ${q.name}`, "", 4);
    }
    // How far ahead we have looked for places; after a jump it starts afresh.
    const upTo = s + clamp(ride.v * 5, 60, 230); if (upTo - seenTo > 500 || upTo < seenTo - 300) seenTo = upTo;
    if (upTo > seenTo) {
      const q = api.started && notes && cardAge > 4 ? NOTES.findLast((q) => q.at > seenTo && q.at <= upTo) : null;
      if (q) showNote(q); seenTo = upTo;
    }
    if ((tick -= dt) > 0) return; tick = 0.2;
    const i = ride.next, q = ride.stops[i], on = ride.stopped, d = ride.toNext, min = ride.eta(i) / 60;
    text(small, ride.done ? "Terminus" : on ? "Now at" : "Next stop"); text(strong, q.name); strong.classList.toggle("long", q.name.length > 12);
    const w = ride.wait, after = ride.stops[i + 1]?.name;
    text(em, ride.done ? "" : on ? (w > 60 ? `Next: ${after}` : w > 2 ? `Leaving in ${Math.ceil(w)} s` : "Doors closing") : (d >= 1000 ? (d / 1000).toFixed(1) + " km" : Math.round(d / 10) * 10 + " m") + " · " + (min < 1 ? "less than a minute" : Math.round(min) + " min"));
    text(clock, pad(ride.clock / 3600) + ":" + pad(ride.clock / 60 % 60)); text(speed, String(Math.round(ride.v * 3.6)));
    const show = ride.done ? "again" : on && w > 2.3 && w <= 60 ? "leave" : ""; if (go.dataset.show !== show) { go.dataset.show = show; go.innerHTML = show === "again" ? icon("again") + "Ride again" : icon("door") + "Close the doors"; go.title = show === "again" ? `Start again in ${WHERE.from}` : "Leave now (space)"; }
    const mid = s - ride.trainLength / 2, [x, y] = place(mid); me.style.left = x / 10 + "%"; me.style.top = y / H * 100 + "%"; gone.setAttribute("width", Math.max(0, x).toFixed(1));
    stops.forEach((b, k) => { b.classList.toggle("past", k < i); b.classList.toggle("now", k === i); });
  }
  setView(view); setTime(time); setFast(ride.fast || 1); drawMute(); drawNotes(); update(1);
  board.disabled = false; board.textContent = "Board the train";
  return api;
}
