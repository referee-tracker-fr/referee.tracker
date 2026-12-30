/* admin-prevision.js — Analyses des ventes > prévision des 6 prochains mois (30/12/2026). Reçoit les outils de l'admin (OUTILS, admin.js). Lecture seule.
   Une mesure et une hypothèse ne se mélangent jamais sans le dire : chaque rayon porte « mesuré » (vraies commandes, essais exclus) ou « hypothèse » (réglage admin.prevision, modifiable).
   Rien de rempli et rien de vendu : aucun nombre de pièces n'est inventé. */
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  "use strict";
  const { esc, badge, bq, VZ } = A, J = 864e5, RAYONS = [["ext", "Hors terrain"], ["sport", "Entraînement"], ["acc", "Sacs et accessoires"], ["equip", "Sifflets et équipement"]], MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const NIVEAU = { pieces: 20, jours: 60 }, ANNEE = { pieces: 60, mois: 12 };   // en dessous, une moyenne ne veut rien dire
  const jr = (d) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), plusMois = (m, n) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 + n, 1)).toISOString().slice(0, 7), nbJours = (m) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).getUTCDate(), demain = (j, n) => new Date(Date.parse(j + "T12:00:00Z") + n * J).toISOString().slice(0, 10);

  /** commandes : vraies ventes ; fiches : { id: fiche } ; stock : lignes de A.stock.approvisionnement ; R : réglage admin.prevision ; auj : AAAA-MM-JJ.
      Rend { mois: 6 × "AAAA-MM", profil: { mesure, v: 12 }, rayons: [{ cat, nom, base (pièces un mois normal, null = inconnu), mesure, qte: 6 }], articles: [{ id, nom, position, besoin, etat, le }], vide }. */
  function calculer({ commandes, fiches, stock, R, auj }) {
    const F = fiches || {}, V = (du, au) => A.argent.ventesBoutique(commandes || [], [], du, au).produits, dates = (commandes || []).filter((c) => c.statut !== "remboursee" && !/^cs_ech_/.test(c.session || "")).map((c) => jr(c.cree_le)).sort(), debut = dates[0] || null;
    const cemois = auj.slice(0, 7), mois = [1, 2, 3, 4, 5, 6].map((n) => plusMois(cemois, n)), som = (L) => L.reduce((t, p) => t + p.qte, 0);
    // La forme de l'année : mesurée après douze mois pleins, sinon l'hypothèse du réglage. shortcut: une seule année mesurée, sans moyenne sur plusieurs ; à lisser quand il y en aura deux.
    let profil = { mesure: false, v: MOIS.map((_, i) => Number(R["m" + (i + 1)]) || 0) };
    if (debut && debut <= plusMois(cemois, -ANNEE.mois) + "-01") { const Q = Array(12).fill(0); for (let n = 1; n <= 12; n++) { const m = plusMois(cemois, -n); Q[Number(m.slice(5)) - 1] = som(V(m + "-01", m + "-31")); }
      const t = Q.reduce((a, b) => a + b, 0); if (t >= ANNEE.pieces) profil = { mesure: true, v: Q.map((q) => Math.round((q * 1200) / t)) }; }
    const poids = (m) => profil.v[Number(m.slice(5, 7)) - 1] / 100, parJour = (j) => poids(j) / nbJours(j.slice(0, 7));
    // Le niveau d'un rayon : ses ventes, ramenées à un mois normal (vendre 30 pièces en septembre n'annonce pas 30 pièces en juillet).
    let vecu = 0, jours = 0; if (debut) for (let j = debut; j <= auj; j = demain(j, 1)) { vecu += parJour(j); jours++; }
    const vendus = debut ? V(debut, auj) : [], cat = (id) => (F[id] || {}).cat;
    const rayons = RAYONS.map(([c, nom]) => { const n = som(vendus.filter((p) => cat(p.id) === c)), mesure = n >= NIVEAU.pieces && jours >= NIVEAU.jours && vecu > 0, base = mesure ? n / vecu : Number(R["r_" + c]) || null;
      return { cat: c, nom, vendus: n, mesure, base, qte: mois.map((m) => (base == null ? null : base * poids(m))) }; });
    // Le stock, jour après jour. Part d'un article dans son rayon : ses ventes si le rayon est mesuré, sinon parts égales entre les articles en vente.
    const enVente = (id) => F[id] && F[id].visible !== false && F[id].drop !== 0, fin = mois[5] + "-" + nbJours(mois[5]), G = {};
    (stock || []).filter((x) => !x.a.a_la_commande).forEach((x) => { const g = G[x.v.article_id] || (G[x.v.article_id] = { id: x.v.article_id, nom: x.a.nom || x.v.article_id, position: 0, securite: 0, delai: x.dMoy }); g.position += x.position; g.securite += x.securite || 0; });   // shortcut: toutes tailles et couleurs confondues ; descendre à la variante quand chacune aura assez de ventes
    const articles = Object.values(G).map((g) => { const r = rayons.find((x) => x.cat === cat(g.id)); if (!r || r.base == null) return Object.assign(g, { etat: r ? "estimer" : "absent" });
      const freres = Object.keys(F).filter((id) => cat(id) === r.cat && enVente(id)).length, part = r.mesure ? (vendus.find((p) => p.id === g.id) || { qte: 0 }).qte / r.vendus : enVente(g.id) ? 1 / freres : 0;
      let besoin = 0, rupture = null; for (let j = demain(auj, 1); j <= fin; j = demain(j, 1)) { besoin += r.base * part * parJour(j); if (!rupture && g.position - besoin < g.securite) rupture = j; }
      const le = rupture && g.delai != null ? demain(rupture, -Math.ceil(g.delai)) : null;
      return Object.assign(g, { mesure: r.mesure, besoin: Math.round(besoin), rupture, le, manque: Math.max(0, Math.ceil(besoin + g.securite - g.position)), etat: !rupture ? "tient" : le == null ? "delai" : le <= auj ? "maintenant" : "avant" }); });
    return { mois, profil, rayons, articles, vide: rayons.every((r) => r.base == null) };
  }

  const interdit = (d) => (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return d; }, nomMois = (m) => MOIS[Number(m.slice(5)) - 1], jourFr = (j) => new Date(j + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
  const REGLER = "#config/admin.prevision", source = (mesure) => (mesure ? badge("mesuré", "green") : badge("hypothèse", "gold"));
  /** La carte, posée sous les analyses des ventes. commandes : sans les essais. */
  async function monter(el, commandes, fiches, force) {
    const T = await A.stock.approvisionnement(force).catch(interdit({ L: [] })); if (!el.isConnected) return;
    const P = calculer({ commandes, fiches, stock: T.L, R: A.regle("admin.prevision"), auj: A.jourIso() }), noms = P.mois.map(nomMois), n = (x) => VZ.n(Math.round(x)), an = P.mois[5].slice(0, 4), S = P.rayons.filter((r) => r.base != null), aCommande = new Set(T.L.filter((x) => x.a.a_la_commande).map((x) => x.v.article_id)).size;
    const ETAT = { tient: () => '<span class="mut">rien à commander</span>', avant: (a) => "<b>" + esc(jourFr(a.le)) + "</b><br><small>environ " + n(a.manque) + " pièces</small>", maintenant: (a) => badge("maintenant", "red") + "<br><small>environ " + n(a.manque) + " pièces</small>", delai: () => '<a href="#bqfourn">délai du fournisseur à remplir</a>', estimer: () => '<a href="' + REGLER + '">estimation à remplir</a>', absent: () => '<span class="mut">pas au catalogue</span>' };
    const forme = P.profil.mesure ? "La forme de l'année vient de tes douze derniers mois." : "La forme de l'année est une hypothèse : reprise en août et septembre, vacances, Noël, fin de saison.";
    el.innerHTML = '<div class="card"><div class="card-head"><h3>Les 6 prochains mois</h3><span class="sub">' + esc(noms[0] + " à " + noms[5] + " " + an) + ", en pièces</span></div>" +
      (P.vide ? '<p>Aucun nombre de pièces n\'est affiché : il n\'y a pas encore assez de vraies ventes. Donne ton estimation d\'un mois normal, la prévision se calcule toute seule.</p><p><a class="btn pri" href="' + REGLER + '">Donner mon estimation</a></p><h4 class="an-s">Les mois forts et faibles ' + source(P.profil.mesure) + "</h4>" + VZ.aire([{ nom: "100 = un mois normal", v: P.mois.map((m) => P.profil.v[Number(m.slice(5)) - 1]) }], noms, { type: "barres" })
        : VZ.aire(S.map((r) => ({ nom: r.nom, v: r.qte.map(Math.round) })), noms, { type: S.length > 1 ? "pile" : "barres" }) +
          '<h4 class="an-s">Par rayon</h4><div class="tbl"><table class="reste"><thead><tr><th>Rayon</th><th class="num right">Sur 6 mois</th></tr></thead><tbody>' + P.rayons.map((r) => "<tr><td><b>" + esc(r.nom) + "</b><br>" + (r.base == null ? '<a href="' + REGLER + '">estimation à remplir</a>' : '<small class="mut">' + n(r.base) + " un mois normal</small> " + source(r.mesure)) + '</td><td class="num right"><b>' + (r.base == null ? "—" : n(r.qte.reduce((t, q) => t + q, 0))) + "</b></td></tr>").join("") + "</tbody></table></div>") +
      A.dit(forme, "", '<a class="btn sm" href="' + REGLER + '">Modifier</a>') + (P.vide || !P.articles.length ? "" : '<h4 class="an-s">Quand racheter</h4><div class="tbl"><table class="reste"><thead><tr><th>Article</th><th class="num right">Stock</th><th>Commande avant le</th></tr></thead><tbody>' +
        P.articles.sort((a, b) => (a.le || (a.etat === "delai" ? "9998" : "9999")).localeCompare(b.le || (b.etat === "delai" ? "9998" : "9999"))).map((a) => "<tr><td><b>" + esc(a.nom) + "</b>" + (a.besoin == null ? "" : '<br><small class="mut">' + n(a.besoin) + " à vendre d'ici fin " + noms[5] + "</small> " + source(a.mesure)) + '</td><td class="num right">' + VZ.n(a.position) + "</td><td>" + ETAT[a.etat](a) + "</td></tr>").join("") + '</tbody></table></div><p class="mut tiny">Stock : disponible, plus ce qui arrive. La date enlève le délai du fournisseur et garde ton stock de sécurité.' + (aCommande ? " " + (aCommande > 1 ? aCommande + " articles achetés à la commande : rien à acheter d'avance." : "Un article acheté à la commande : rien à acheter d'avance.") : "") + "</p>") +
      '<p class="mut tiny">Un rayon passe en « mesuré » à partir de ' + NIVEAU.pieces + " pièces vendues et " + NIVEAU.jours + " jours de vente. Les commandes d'essai ne comptent jamais.</p></div>";
  }
  A.prevision = { calculer, monter };
});
