// Contrôle d'affichage de l'admin sur le banc (b221) : à lancer avant chaque envoi, à 1280, 800 et 375 px.
// Dans la console du banc : await rtControle()  → { largeur, pages, problemes: [...] } ; vide = tout va bien.
// Vérifie sur chaque page : page vide, « undefined / NaN / [object », chargement bloqué, éléments coupés à droite,
// et qu'avec la fiche latérale ouverte RIEN ne passe devant elle (défaut de la carte du 13/12/2026).
window.rtControle = async function () {
  const w = (m) => new Promise((r) => setTimeout(r, m)), P = [...document.querySelectorAll("section[id^=sec-]")].map((s) => s.id.slice(4)), L = [], erreurs = [];
  const ecoute = (e) => erreurs.push(e.message || String(e.reason && e.reason.message)); addEventListener("error", ecoute); addEventListener("unhandledrejection", ecoute);
  const dr = document.getElementById("drawer"), vo = document.getElementById("voile");
  for (const p of P) {
    location.hash = "#" + p; await w(500);
    const s = document.getElementById("sec-" + p), t = s.innerText, pb = [];
    if (t.trim().length < 15) pb.push("vide"); if (/undefined|NaN|\[object/.test(t) && p !== "cockpit") pb.push("texte technique"); if (/Chargement…/.test(t)) pb.push("chargement bloqué");
    const zones = [s, document.getElementById("ruban"), document.querySelector("header.top")].filter(Boolean), coupes = [];
    zones.forEach((z) => z.querySelectorAll("*").forEach((e) => { const r = e.getBoundingClientRect(); if (!r.width || r.right <= innerWidth - 2 || getComputedStyle(e).position === "absolute") return;
      for (let a = e.parentElement; a; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o === "auto" || o === "scroll") return; if (a === z) break; } coupes.push(e.tagName.toLowerCase() + "." + String(e.className).slice(0, 20)); }));
    if (coupes.length) pb.push("coupé à droite : " + coupes.length + " (" + coupes[0] + ")");
    dr.classList.remove("hidden"); vo && vo.classList.remove("hidden"); await w(80);
    const r = dr.getBoundingClientRect(), dessus = new Set();
    for (let x = r.left + 8; x < r.right - 4; x += Math.max(20, (r.width - 12) / 12)) for (let y = r.top + 8; y < Math.min(innerHeight, r.bottom) - 4; y += Math.max(20, (innerHeight - 16) / 16)) { const e = document.elementFromPoint(x, y); if (e && !dr.contains(e)) dessus.add(String(e.className.baseVal ?? e.className ?? e.tagName).slice(0, 30)); }
    dr.classList.add("hidden"); vo && vo.classList.add("hidden");
    if (dessus.size) pb.push("passe devant la fiche : " + [...dessus].join(", "));
    if (pb.length) L.push(p + " → " + pb.join(" ; "));
  }
  removeEventListener("error", ecoute); removeEventListener("unhandledrejection", ecoute);
  return { largeur: innerWidth, pages: P.length, problemes: L.concat(erreurs.map((e) => "erreur : " + e)) };
};
