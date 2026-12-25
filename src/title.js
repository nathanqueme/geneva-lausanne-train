// The title for the chosen line, and the choice between the lines. It stands before anything else is loaded.
import { L, LINE, LINES, BACK, heading } from "./lines.js";

const $ = (q) => document.querySelector(q);
document.title = `${L.from} – ${L.to}`; $("#start h1").innerHTML = `${L.from} <span>–</span> ${L.to}`; $("#start .lead").textContent = L.lead; $("#start .credits").textContent = L.credits;
// Another line or the other direction is another ride, so the page starts afresh; what else stood in the address stays.
const link = (line, back) => { const a = new URLSearchParams(location.search); a.delete("s"); if (line === "geneva") a.delete("line"); else a.set("line", line); if (back) a.delete("way"); else a.set("way", "out"); const t = a.toString(); return location.pathname + (t ? "?" + t : ""); };
const name = (line, back) => { const q = heading(line, back); return `${q.from} – ${q.to}`; };
$("#lines").innerHTML = Object.keys(LINES).map((k) => `<a href="${link(k, BACK)}"${k === LINE ? ' aria-current="page"' : ""}>${name(k, BACK)}</a>`).join("");
$("#swap").href = link(LINE, !BACK); $("#swap").setAttribute("aria-label", `Swap direction: ${name(LINE, !BACK)}`);

// If something could not be fetched, say so and offer to try again, instead of a bar that stands still.
const broken = (e) => { if (!document.body.classList.contains("loading") || $("#again")) return; console.error(e.reason ?? e.error ?? e.message); $("#load span").textContent = "The connection broke off."; $("#load b").outerHTML = '<button id="again">Try again</button>'; $("#again").addEventListener("click", () => location.reload()); };
addEventListener("error", broken); addEventListener("unhandledrejection", broken);
