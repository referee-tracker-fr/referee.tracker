/* Page « Site web › Fréquentation » (02/01/2027, demande de Clément : « tirer des analytics de fréquentation du site dans l'admin »).
   Compteur maison : le site compte chaque page affichée, sans cookie, sans adresse IP, sans identifiant. L'admin lit par l'action « site.frequentation ».
   On compte des pages vues, pas des personnes : sans cookie, un visiteur ne se reconnaît pas d'une page à l'autre.
   Chargé avant admin.js (voir RT_ADMIN_PAGES). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, VZ, dit, encadre } = A, AUTH = /AUTH_REQUIRED|MFA_REQUIRED/, J = 864e5;
  const pct = (a, b) => (b > 0 ? Math.round(a / b * 100) : null), n = (x) => Number(x) || 0, pl = (v, un, des) => VZ.n(v) + " " + (v > 1 ? des : un);
  const moins = (d, k) => new Date(Date.parse(d + "T12:00:00Z") - k * J).toISOString().slice(0, 10), jj = (d) => d.slice(8) + "/" + d.slice(5, 7);
  const CONNUS = ["google", "bing", "instagram", "facebook", "tiktok", "linkedin", "youtube", "whatsapp", "yahoo", "duckduckgo", "qwant", "ecosia"], NOMS = { tiktok: "TikTok", linkedin: "LinkedIn", youtube: "YouTube", whatsapp: "WhatsApp", duckduckgo: "DuckDuckGo" }, COURTS = { "t.co": "X (Twitter)", "lnkd.in": "LinkedIn", "youtu.be": "YouTube", "fb.me": "Facebook" };
  /** Nom lisible d'une provenance : google.fr et www.google.com → Google, direct → Accès direct, le reste tel quel sans « www. ». */
  function nomSource(s) {
    s = String(s || "").toLowerCase(); if (s === "direct" || !s) return "Accès direct";
    const k = CONNUS.find((c) => s.split(".").includes(c)); if (k) return NOMS[k] || k[0].toUpperCase() + k.slice(1);
    return COURTS[s] || s.replace(/^www\./, "");
  }
  /** Ce que la page affiche, d'après la réponse du serveur { du, au, total, jours, pages, sources, appareils, entonnoir, abonnements, boutique }. Testée par tests/frequentation.test.js. */
  function modele(r) {
    const parJour = new Map((r.jours || []).map((x) => [x.jour, n(x.vues)])), jours = []; for (let d = r.du; d <= r.au && jours.length < 400; d = moins(d, -1)) jours.push({ jour: d, vues: parJour.get(d) || 0 });
    const total = n(r.total), S = new Map(); (r.sources || []).forEach((x) => { const l = nomSource(x.source); S.set(l, (S.get(l) || 0) + n(x.vues)); });
    const ap = r.appareils || {}, e = r.entonnoir || {}, b = r.boutique || null, comptes = r.abonnements ? n(r.abonnements.inscriptions) : null;
    const abo = [{ l: "Page Tarifs", v: n(e.tarifs) }, { l: "Panier", v: n(e.panier) }, { l: "Inscription", v: n(e.inscription) }].concat(comptes == null ? [] : [{ l: "Comptes ouverts", v: comptes }]);
    const bq = b && [{ l: "Visites de la boutique", v: n(b.visite) }, { l: "Fiches vues", v: n(b.vue) }, { l: "Ajouts au panier", v: n(b.ajout) }, { l: "Paniers ouverts", v: n(b.panier) }, { l: "Paiements lancés", v: n(b.paiement) }, { l: "Commandes payées", v: n(b.commandes) }];
    return { total, jours, moyenne: jours.length ? Math.round(total / jours.length) : 0, meilleur: jours.reduce((m, x) => (x.vues > m.vues ? x : m), { jour: "", vues: 0 }),
      pages: (r.pages || []).map((x) => ({ l: x.chemin === "/" ? "/ (accueil)" : x.chemin, v: n(x.vues) })), sources: [...S].map(([l, v]) => ({ l, v })).sort((x, y) => y.v - x.v),
      appareils: [{ l: "Téléphone", v: n(ap.telephone) }, { l: "Ordinateur", v: n(ap.ordinateur) }, { l: "Tablette", v: n(ap.tablette) }], tel: pct(n(ap.telephone), total), abo, boutique: bq,
      ditAbo: !n(e.tarifs) ? "Personne n'a vu la page Tarifs sur la période." : "Sur 100 pages Tarifs vues, " + pct(n(e.panier), n(e.tarifs)) + " vont jusqu'au panier et " + pct(n(e.inscription), n(e.tarifs)) + " jusqu'à l'inscription." + (comptes == null ? "" : " " + pl(comptes, "compte ouvert", "comptes ouverts") + " sur la période."),
      ditBq: !b ? "Les compteurs de la boutique ne sont pas encore posés." : !n(b.visite) ? "Aucune visite de la boutique sur la période." : "Sur 100 visites de la boutique, " + pct(n(b.ajout), n(b.visite)) + " ajoutent un article, " + pct(n(b.paiement), n(b.visite)) + " lancent le paiement et " + pct(n(b.commandes), n(b.visite)) + " paient." };
  }
  A.frequentation = { modele, nomSource };

  const PERIODES = [[7, "7 jours"], [30, "30 jours"], [90, "90 jours"], [365, "1 an"]]; let periode = 30;
  A.SECTIONS.sitefreq = "Fréquentation du site";
  A.rendus.sitefreq = async function (force) {
    const el = $("sec-sitefreq"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const au = A.jourIso(), du = moins(au, periode - 1), cle = du + au;
    if (force || !A.cache.sitefreq || A.cache.sitefreq.cle !== cle) { let r = null, panne = ""; try { r = await A.admin("site.frequentation", { du, au }); } catch (e) { if (AUTH.test(e.message)) throw e; panne = e.message; } A.cache.sitefreq = { cle, r, panne }; }
    if (A.courant() !== "sitefreq") return;
    const { r, panne } = A.cache.sitefreq, barre = '<div class="toolbar"><div class="filtres" role="group" aria-label="Période">' + PERIODES.map(([k, l]) => '<button type="button" class="' + (k === periode ? "on" : "") + '" data-per="' + k + '" aria-pressed="' + (k === periode) + '">' + l + "</button>").join("") + "</div></div>";
    if (!r) el.innerHTML = barre + (/Action inconnue/i.test(panne) ? encadre("info", "La fréquentation arrive bientôt", "Il reste à installer la partie serveur.") : encadre("urg", "La fréquentation ne se lit pas pour l'instant", panne));
    else if (!r.installe || !r.depuis_le) el.innerHTML = barre + encadre("info", "Pas encore de chiffres", "Le compteur démarre le jour où le nouveau site est mis en ligne. Les visites d'avant ne peuvent pas être retrouvées. Il ne pose aucun cookie et ne garde aucune adresse : il compte seulement les pages affichées.");
    else {
      const m = modele(r), depuis = r.depuis_le > du ? "compté depuis le " + jj(r.depuis_le) : "";
      el.innerHTML = barre + '<div class="tiles"><div class="tile navy"><b>' + VZ.n(m.total) + "</b><span>Pages vues</span><small>" + (depuis || "sur " + PERIODES.find((p) => p[0] === periode)[1]) + '</small></div><div class="tile green"><b>' + VZ.n(m.moyenne) + "</b><span>Par jour, en moyenne</span><small>" + (m.meilleur.vues ? "le plus fort : " + VZ.n(m.meilleur.vues) + " le " + jj(m.meilleur.jour) : "") + '</small></div><div class="tile gold"><b>' + (m.tel == null ? A.mesure(null) : m.tel + "\u00a0%") + "</b><span>Sur téléphone</span><small>le reste sur ordinateur ou tablette</small></div></div>" +
        VZ.carte("Pages vues par jour", "une personne qui ouvre trois pages compte trois fois", VZ.aire([{ nom: "Pages vues", v: m.jours.map((x) => x.vues) }], m.jours.map((x) => jj(x.jour)), { h: 200 })) +
        '<div class="grid-2">' + VZ.carte("Pages les plus vues", m.pages.length > 10 ? "les 10 premières" : "", VZ.barresH(m.pages.slice(0, 10))) + VZ.carte("D'où viennent les visiteurs", "", VZ.barresH(m.sources.slice(0, 10)) + dit("Accès direct : adresse tapée, favori, lien dans un mail ou dans l'application.")) + "</div>" +
        '<div class="grid-2">' + VZ.carte("Vers l'abonnement", "pages vues, étape par étape", VZ.barresH(m.abo) + dit(esc(m.ditAbo))) + VZ.carte("Vers l'achat en boutique", m.boutique ? "compteurs anonymes de la boutique" : "", (m.boutique ? VZ.barresH(m.boutique) : "") + dit(esc(m.ditBq))) + "</div>" +
        VZ.carte("Téléphone ou ordinateur", "", VZ.barresH(m.appareils));
    }
    el.querySelectorAll("[data-per]").forEach((b) => (b.onclick = () => { periode = Number(b.dataset.per); A.rendus.sitefreq(false).catch(A.erreur); }));
  };
});
