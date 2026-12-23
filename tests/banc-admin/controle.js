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

// Audit complémentaire (b256) : await rtAudit() → { pages, problemes: [...] }. Ce que rtControle ne regarde pas :
// erreurs écrites dans la console, liens « # » vers une page qui n'existe pas, boutons sans libellé, champs sans étiquette,
// images sans texte de remplacement, liens externes sans rel="noopener", identifiants en double dans la page affichée.
window.rtAudit = async function () {
  const w = (m) => new Promise((r) => setTimeout(r, m)), P = [...document.querySelectorAll("section[id^=sec-]")].map((s) => s.id.slice(4)), L = [];
  const pages = new Set(P), err0 = console.error, consoleErr = [];
  console.error = (...a) => { consoleErr.push(a.map(String).join(" ").slice(0, 160)); err0.apply(console, a); };
  for (const p of P) {
    location.hash = "#" + p; await w(600);
    const s = document.getElementById("sec-" + p), pb = [];
    const casses = [...s.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute("href").slice(1).split("/")[0]).filter((h) => h && !pages.has(h));
    if (casses.length) pb.push("lien vers une page inconnue : " + [...new Set(casses)].slice(0, 4).join(", "));
    const muets = [...s.querySelectorAll("button")].filter((b) => !b.hidden && !(b.textContent.trim() || b.getAttribute("aria-label") || b.title));
    if (muets.length) pb.push(muets.length + " bouton(s) sans libellé");
    const champs = [...s.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea")].filter((i) => !i.hidden && !i.closest("[hidden]") && !(i.labels && i.labels.length) && !i.getAttribute("aria-label") && !i.placeholder && !i.closest("label"));
    if (champs.length) pb.push(champs.length + " champ(s) sans étiquette (" + (champs[0].id || champs[0].name || champs[0].tagName.toLowerCase()) + ")");
    const img = [...s.querySelectorAll("img")].filter((i) => !i.hasAttribute("alt")); if (img.length) pb.push(img.length + " image(s) sans alt");
    const ext = [...s.querySelectorAll('a[target="_blank"]')].filter((a) => !/noopener/.test(a.rel)); if (ext.length) pb.push(ext.length + " lien(s) externe(s) sans noopener");
    const ids = {}; s.querySelectorAll("[id]").forEach((e) => { ids[e.id] = (ids[e.id] || 0) + 1; }); const dbl = Object.keys(ids).filter((k) => ids[k] > 1);
    if (dbl.length) pb.push("identifiants en double : " + dbl.slice(0, 3).join(", "));
    if (consoleErr.length) { pb.push("console : " + consoleErr[0]); consoleErr.length = 0; }
    if (pb.length) L.push(p + " → " + pb.join(" ; "));
  }
  console.error = err0;
  return { pages: P.length, problemes: L };
};
