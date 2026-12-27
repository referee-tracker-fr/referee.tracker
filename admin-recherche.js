/* Recherche générale de l'admin (b212) : sous le champ du haut, ce qui correspond dans TOUT l'admin (arbitres, matchs à venir, tickets,
   commandes, clients, produits, abonnements, pages et réglages). Le champ continue de filtrer les tableaux de la page affichée.
   Les listes sont lues une fois, au premier usage ; une liste illisible n'empêche pas les autres. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, bq } = A, champ = $("recherche"), boite = $("rechTout");
  const net = (t) => String(t == null ? "" : t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const SOURCES = [
    ["Arbitres", "arbitres", async () => { if (!A.cache.arbitres) A.cache.arbitres = (await A.admin("arbitres.liste")).data || []; return A.cache.arbitres.map((a) => { const p = a.profil || {}; return { t: A.nomDe(p, a.email), d: [p.niveau, p.adresse_reception || a.email].filter(Boolean).join(" · "), x: [a.email, p.telephone, p.email_ffbb, p.statut].join(" "), go: () => A.ouvrirFiche(a.id) }; }); }],
    ["Commandes", "boutique", async () => { const d = await bq.charger(false); return (d.commandes || []).map((c) => ({ t: bq.refCmd(c.session) + " · " + (c.nom || c.email || ""), d: bq.statutTxt(c.statut) + " · " + bq.eurC(c.total) + " · " + (c.lignes || []).map(bq.ligneTxt).join(", "), x: [c.email, c.telephone, c.suivi, c.session].join(" "), go: () => { location.hash = "#boutique"; bq.ouvrir(c.session); } })); }],
    ["Service client", "bqsav", async () => { const d = await bq.charger(false); return (d.sav || []).map((s) => ({ t: "SAV-" + s.id + " · " + (s.nom || s.email || ""), d: String(s.message || "").slice(0, 90), x: s.email, l: "#bqsav" })); }],
    ["Produits", "catalogue", async () => { const d = await bq.catalogue(); return (d.produits || []).map((p) => ({ t: [].concat((p.fiche || {}).nom || p.id)[0], d: (p.fiche || {}).visible === false ? "masqué" : "en vente", x: p.id, l: "#catalogue/" + p.id })); }],
    ["Tickets", "tickets", async () => { if (!A.cache.tickets) A.cache.tickets = (await A.admin("tickets.liste")).data || []; return A.cache.tickets.map((t) => ({ t: (t.categorie || "Ticket") + " · " + (t.statut || "Ouvert"), d: String(t.description || "").slice(0, 90), x: t.id_ref, l: "#tickets/" + t.user_id })); }],
    ["Matchs à venir", "agenda", async () => { if (!A.cache.rechMatchs) A.cache.rechMatchs = (await A.admin("matchs.avenir", { jours: 30 })).data || []; return A.cache.rechMatchs.map((m) => ({ t: [m.recevant, m.visiteur_evenement].filter(Boolean).join(" – ") || m.libelle_competition, d: [A.fmtD(m.date_match), m.heure_rdv, m.prenom, m.ville].filter(Boolean).join(" · "), x: [m.libelle_competition, m.salle].join(" "), l: "#agenda" })); }],
    ["Codes promo", "bqpromos", async () => { const d = await bq.charger(false); return (d.promos || []).map((p) => ({ t: String(p.code || p.id || ""), d: [p.pourcent ? p.pourcent + "\u00a0%" : "", p.montant ? bq.eurC(p.montant) : "", p.actif === false ? "éteint" : "actif"].filter(Boolean).join(" · "), x: p.id, l: "#bqpromos" })); }],
    ["Pages et réglages", null, async () => Object.keys(A.SECTIONS).filter((k) => A.rendus[k]).map((k) => { const m = A.MODULES.find((x) => x.pages && x.pages.concat(x.caches || []).includes(k)); return { t: A.SECTIONS[k], d: m && m.nom !== A.SECTIONS[k] ? m.nom : "page", x: A.ONGLETS[k], l: "#" + k }; }).concat(A.reglages.liste().map((r) => ({ t: r.titre, d: "Paramètres", x: r.mots, l: "#config/" + encodeURIComponent(r.id) })))],
  ];
  let index = null, vus = [], rang = -1, tour = 0;
  const fermer = () => { boite.hidden = true; rang = -1; champ.setAttribute("aria-expanded", "false"); champ.removeAttribute("aria-activedescendant"); };
  function aller(r) { if (!r) return; fermer(); champ.value = ""; champ.dispatchEvent(new Event("input")); fermer(); champ.blur(); if (r.go) r.go(); else if (r.l) { if (location.hash === r.l) A.naviguer(false); else location.hash = r.l; } }
  function peindre(mots, encore) {
    vus = []; let h = "";
    (index || []).forEach((g) => { if (!g.L) return; const L = g.L.filter((r) => mots.every((m) => r.n.includes(m))); if (!L.length) return;
      h += '<p class="rt-g">' + esc(g.nom) + (L.length > 5 ? " <small>" + L.length + "</small>" : "") + "</p>" + L.slice(0, 5).map((r) => { const i = vus.push(r) - 1; return '<button type="button" role="option" class="rt-r" id="rtR' + i + '" data-i="' + i + '"><b>' + esc(r.t) + "</b><small>" + esc(r.d || "") + "</small></button>"; }).join(""); });
    if (champ.value.trim().length > 3) { const q = champ.value.trim(), i = vus.push({ t: "", go: () => A.ia.demander(q) }) - 1; h = (h || '<p class="mut rt-0">' + (encore ? "Recherche…" : "Rien trouvé dans l'admin.") + "</p>") + '<p class="rt-g">Assistant</p><button type="button" role="option" class="rt-r" id="rtR' + i + '" data-i="' + i + '"><b>✦ Demander : « ' + esc(q) + " »</b><small>l'assistant cherche dans toute l'admin</small></button>"; }
    boite.innerHTML = h || '<p class="mut rt-0">' + (encore ? "Recherche…" : "Rien trouvé dans l'admin.") + "</p>"; boite.hidden = false; rang = -1; champ.setAttribute("aria-expanded", "true");
  }
  async function chercher() {
    const mots = net(champ.value).split(/\s+/).filter(Boolean), t = ++tour; if (mots.join("").length < 2) return fermer();
    if (!index) index = SOURCES.map(([nom, page, lire]) => ({ nom, page, lire, L: null }));
    const manque = index.filter((g) => !g.L); if (!manque.length) return peindre(mots);
    peindre(mots, true);
    await Promise.all(manque.map((g) => g.lire().then((L) => { g.L = L.map((r) => Object.assign(r, { n: net([r.t, r.d, r.x].join(" ")) })); }, () => { g.L = []; })));
    if (t === tour) peindre(mots);
  }
  let minuteur = 0;
  champ.addEventListener("input", () => { clearTimeout(minuteur); minuteur = setTimeout(chercher, 140); });
  champ.addEventListener("focus", () => { index = null; A.cache.rechMatchs = null; if (champ.value.trim().length > 1) chercher(); });   // relu à chaque nouvelle recherche : les listes déjà en mémoire ne sont pas redemandées
  champ.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { if (!boite.hidden) { e.stopPropagation(); fermer(); } return; }
    if (boite.hidden || !vus.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); rang = (rang + (e.key === "ArrowDown" ? 1 : vus.length - (rang < 0 ? 0 : 1))) % vus.length;
      boite.querySelectorAll(".rt-r").forEach((b, i) => { b.classList.toggle("on", i === rang); b.setAttribute("aria-selected", String(i === rang)); if (i === rang) { b.scrollIntoView({ block: "nearest" }); champ.setAttribute("aria-activedescendant", b.id); } }); }
    else if (e.key === "Enter") { e.preventDefault(); aller(vus[rang < 0 ? 0 : rang]); }
  });
  boite.addEventListener("mousedown", (e) => e.preventDefault());   // le champ garde la main : sinon la liste se ferme avant le clic
  boite.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) aller(vus[Number(b.dataset.i)]); });
  champ.addEventListener("blur", () => setTimeout(fermer, 120));
  addEventListener("hashchange", fermer);   // b256 : changer de page ferme le panneau de résultats
});
