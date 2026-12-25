// What is said before a stop, and the name of its recording. Also read by tools/sounds.mjs.
export const announcement = (name, change = {}) => `Prochain arrêt : ${name}.` + (change[name] ? " " + change[name] : "");
export const slug = (text) => "say-" + text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").replace("prochain-arret-", "").slice(0, 90);
