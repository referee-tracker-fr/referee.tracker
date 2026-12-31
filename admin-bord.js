/* Tableau de bord comparé (b220), bloc 5 du modèle Business Central : chaque chiffre de la période face à la période d'avant
   (ou à la même période l'an dernier), à durée égale (1er au 13 décembre face au 1er au 13 novembre). Graphiques de l'année.
   + « Dossier Excel pour l'expert-comptable » : un fichier .xlsx, une feuille par registre (balance, grand livre, recettes, achats,
   autres charges, pièces). Lecture seule ; tout vient du grand livre (admin-finance.js) et du registre des pièces (admin-documents.js). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, VZ, bq } = A, J = 864e5;
  const iso = (d) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  // Période en cours (jusqu'à aujourd'hui) et période comparée, de même durée. → { cur: [début, fin], comp: [début, fin], lib, libComp } (dates AAAA-MM-JJ incluses)
  function periodes(type, comp, maintenant) {
    const t = new Date(maintenant), d0 = type === "annee" ? new Date(t.getFullYear(), 0, 1) : type === "trimestre" ? new Date(t.getFullYear(), Math.floor(t.getMonth() / 3) * 3, 1) : new Date(t.getFullYear(), t.getMonth(), 1);
    const ecart = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - d0) / J);
    const c0 = comp === "an" ? new Date(d0.getFullYear() - 1, d0.getMonth(), 1) : type === "annee" ? new Date(d0.getFullYear() - 1, 0, 1) : type === "trimestre" ? new Date(d0.getFullYear(), d0.getMonth() - 3, 1) : new Date(d0.getFullYear(), d0.getMonth() - 1, 1);
    let c1 = new Date(c0.getFullYear(), c0.getMonth(), c0.getDate() + ecart); if (c1 >= d0) c1 = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - 1);   // jamais sur la période en cours (audit 13/12)
    const f = (d) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
    return { cur: [iso(d0), iso(t)], comp: [iso(c0), iso(c1)], lib: f(d0) + " → " + f(t), libComp: f(c0) + " → " + f(c1) };
  }
  const dans = (d, p) => { const x = String(d).slice(0, 10); return x >= p[0] && x <= p[1]; };
  const somme = (E, p, comptes, signe) => E.filter((e) => dans(e.le, p) && comptes.includes(e.compte) && (!signe || Math.sign(e.v) === signe)).reduce((t, e) => t + e.v, 0);
  const CHARGES = !A.finance ? [] : Object.keys(A.finance.COMPTES).map(Number).filter((c) => c >= 600 && c < 700);
  A.bord = { periodes, somme };

  /** Écart en barre, de part et d'autre d'un trait : à droite c'est mieux, à gauche c'est moins bien. Au-delà de 100 %, la barre est pleine. */
  const ecartBarre = (n) => '<span class="bd-b" aria-hidden="true">' + (n ? '<i class="' + (n > 0 ? "up" : "down") + '" style="width:' + Math.max(2, Math.min(50, Math.abs(n) / 2)) + '%"></i>' : "") + "</span>";
  let type = "mois", comp = "avant";
  A.rendus.bord = async function (force) {
    const el = $("sec-bord"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const P = periodes(type, comp, Date.now()), ans = [...new Set([P.cur[0], P.comp[0]].map((x) => x.slice(0, 4)))];
    if (!A.cache.arbitres) { const j = await A.admin("arbitres.liste").catch((e) => { if (/AUTH_REQUIRED/.test(e.message)) throw e; return null; }); if (j) A.cache.arbitres = j.data || []; }   // une erreur passagère ne vide plus la liste partout (audit 13/12)
    // b263 (retour de Clément : « un vrai menu KPI : là où on est fort, là où on est faible ») — la page réunit l'entreprise, la boutique, l'application et le site.
    const nul = (pr) => pr.catch((e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return null; });
    const [G, D, SA, BQ, SEO] = await Promise.all([Promise.all(ans.map((a) => A.finance.ecritures(a, force))), A.docs.pieces(false),
      A.cache.appstats ? Promise.resolve(A.cache.appstats) : nul(A.rpcAdmin("rt_stats_app").then((x) => (A.cache.appstats = x))), nul(bq.charger(false)),
      A.cache.seo ? Promise.resolve(A.cache.seo.g) : nul(A.admin("seo.google", {}).then((g) => { A.cache.seo = { g, f: null }; return g; }))]);
    if (A.courant() !== "bord") return;
    const E = G.flatMap((g, i) => g.E.filter((e) => String(e.le).startsWith(ans[i]))), arb = A.cache.arbitres || [], L = D.L.map((x) => Object.assign({}, x, { le: A.docs.jourParis(x.le) }));
    const cmd = (p) => L.filter((x) => x.t === "CMD" && dans(x.le, p)), tk = (p) => L.filter((x) => x.t === "TK" && dans(x.le, p)).length, neufs = (p) => arb.filter((a) => a.cree && dans(iso(new Date(a.cree)), p)).length;
    const m = (p) => { const ca = somme(E, p, [706, 707]), ch = somme(E, p, CHARGES), C = cmd(p); return { ca, abo: somme(E, p, [706]), bq: somme(E, p, [707]), ch: -ch, res: ca + ch, n: C.length, panier: C.length ? Math.round(C.reduce((t, x) => t + x.montant, 0) / C.length) : 0, arb: neufs(p), tk: tk(p) }; };
    const a = m(P.cur), b = m(P.comp), eur = (c) => bq.eurC(Math.round(c));
    const delta = (x, y, inverse) => { if (x == null || y == null) return '<span class="bd-d">pas comparable</span>'; if (!y) return x ? '<span class="bd-d up">nouveau</span>' : '<span class="bd-d">=</span>'; const p = Math.round(((x - y) / Math.abs(y)) * 100); const bon = inverse ? p <= 0 : p >= 0; return '<span class="bd-d ' + (p === 0 ? "" : bon ? "up" : "down") + '">' + (p > 0 ? "+" : "") + p + " %</span>"; };
    const JA = (SA && SA.jours) || [], jrs = (p) => JA.filter((d) => dans(d.jour, p)), actifs = (p) => { const L = jrs(p); return L.length ? L.reduce((t, d) => t + (d.actifs || 0), 0) / L.length : null; }, matchs = (p) => (jrs(p).length ? jrs(p).reduce((t, d) => t + (d.matchs || 0), 0) : null), dire = (f, x) => (x == null ? "pas mesuré" : f(x));   // b307 — un jour jamais mesuré n'est pas un zéro
    const SAV = (BQ && BQ.sav) || [], CMD = (BQ && BQ.commandes) || [], jr = (d) => (d ? A.docs.jourParis(d) : ""), sav = (p) => SAV.filter((x) => dans(jr(x.cree_le), p)).length, rmb = (p) => CMD.filter((c) => /^remboursee/.test(c.statut) && dans(jr(c.cree_le), p)).length;
    const GS = (SEO && SEO.donnees) || null, GT = (GS && GS.total) || {}, GP = (GS && GS.total_prec) || {}, n1 = (v) => (Math.round(v * 10) / 10).toLocaleString("fr-FR");
    // [groupe, indicateur, valeur, valeur d'avant, format, « une baisse est une bonne nouvelle », précision]
    const K = [["Marque", "Chiffre d'affaires", a.ca, b.ca, eur], ["Marque", "Abonnements", a.abo, b.abo, eur], ["Marque", "Boutique", a.bq, b.bq, eur], ["Marque", "Charges", a.ch, b.ch, eur, true], ["Marque", "Résultat", a.res, b.res, eur],
      ["Boutique", "Commandes", a.n, b.n, VZ.n], ["Boutique", "Panier moyen", a.panier, b.panier, eur]].concat(BQ ? [["Boutique", "Demandes au service client", sav(P.cur), sav(P.comp), VZ.n, true], ["Boutique", "Commandes remboursées", rmb(P.cur), rmb(P.comp), VZ.n, true]] : [],
      [["Application", "Nouveaux arbitres", a.arb, b.arb, VZ.n]], JA.length ? [["Application", "Arbitres actifs par jour", actifs(P.cur), actifs(P.comp), n1], ["Application", "Matchs importés", matchs(P.cur), matchs(P.comp), VZ.n]] : [], [["Application", "Tickets reçus", a.tk, b.tk, VZ.n, true]],
      GS ? [["Site", "Clics depuis Google", GT.clics || 0, GP.clics || 0, VZ.n, false, "28 jours"], ["Site", "Affichages dans Google", GT.impressions || 0, GP.impressions || 0, VZ.n, false, "28 jours"], ["Site", "Position moyenne", GT.position || 0, GP.position || 0, n1, true, "28 jours"]] : [])
      .map(([g, l, x, y, f, inv, note]) => ({ g, l, v: dire(f, x), prev: dire(f, y), d: delta(x, y, inv), note, brut: y && x != null ? Math.round(((x - y) / Math.abs(y)) * 100) : null, score: y && x != null ? (inv ? -1 : 1) * Math.round(((x - y) / Math.abs(y)) * 100) : null }));
    const notes = K.filter((k) => k.score != null && k.score !== 0).sort((x, y) => y.score - x.score), forces = notes.filter((k) => k.score > 0).slice(0, 3), faibles = notes.filter((k) => k.score < 0).slice(-3).reverse();
    const liste = (L, vide) => (L.length ? '<ul class="kpi-ff">' + L.map((k) => "<li><span>" + esc(k.l) + ' <small class="mut">' + esc(k.g) + "</small></span>" + k.d + "</li>").join("") + "</ul>" : '<p class="mut tiny">' + vide + "</p>");
    const an = Number(P.cur[0].slice(0, 4)), mois = (y) => Array.from({ length: 12 }, (_, i) => Math.round(somme(E, [y + "-" + String(i + 1).padStart(2, "0") + "-01", y + "-" + String(i + 1).padStart(2, "0") + "-31"], [706, 707]) / 100));
    const prec = ans.includes(String(an - 1)) ? mois(an - 1) : null;
    const charges = [[[607], "Achats"], [[624], "Étiquettes"], [[627], "Frais Stripe et banque"], [CHARGES.filter((c) => ![607, 624, 627].includes(c)), "Autres charges"]].map(([c, l]) => ({ l, v: Math.round(-somme(E, P.cur, c) / 100) }));
    el.innerHTML = '<div class="toolbar bd-t"><div class="seg" role="group" aria-label="Période">' + [["mois", "Mois"], ["trimestre", "Trimestre"], ["annee", "Année"]].map(([k, l]) => '<button class="btn sm' + (k === type ? " pri" : "") + '" data-ty="' + k + '">' + l + "</button>").join("") +
      '</div><select id="bdComp" aria-label="Comparer à"><option value="avant"' + (comp === "avant" ? " selected" : "") + '>comparé à la période d\'avant</option><option value="an"' + (comp === "an" ? " selected" : "") + '>comparé à l\'an dernier</option></select><span class="sp"></span><button class="btn sm" id="bdXlsx">Exporter (Excel)</button></div>' +
      '<p class="mut tiny">' + esc(P.lib) + " face à " + esc(P.libComp) + " (même durée).</p>" + (A.ca && A.ca.incomplet ? A.ca.incomplet({ stripe: G.every((g) => /^livre Stripe/.test(g.source)) }) : "") +
      VZ.kpis([["Chiffre d'affaires", "#ca"], ["Résultat", "#ca"], ["Commandes", "#boutique"], [JA.length ? "Arbitres actifs par jour" : "Nouveaux arbitres", "#apps"]].map(([l, lien]) => { const k = K.find((x) => x.l === l); return { l, v: esc(k.v), tr: k.brut, pied: "avant : " + k.prev, lien }; })) +
      '<div class="grid-2"><div class="card kpi-f"><div class="card-head"><h3>Là où on est fort</h3><span class="sub">les 3 meilleures évolutions</span></div>' + liste(forces, "Pas encore de progression à signaler sur cette période.") + '</div><div class="card kpi-w"><div class="card-head"><h3>Là où on est faible</h3><span class="sub">les 3 reculs à regarder</span></div>' + liste(faibles, "Aucun recul sur cette période.") + "</div></div>" +
      '<div class="vz-g2">' + VZ.carte("Chiffre d'affaires par mois", "en euros, " + an + (prec ? " face à " + (an - 1) : ""), VZ.aire([{ nom: String(an), v: mois(an) }].concat(prec ? [{ nom: String(an - 1), v: prec }] : []), Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0")), { type: "groupes", u: "\u00a0€" }) + (() => { const V = mois(an), best = Math.max(...V); return best > 0 ? A.dit("Meilleur mois : <b>" + String(V.indexOf(best) + 1).padStart(2, "0") + "/" + an + "</b>, " + VZ.n(best) + " €. Total de l'année : <b>" + VZ.n(V.reduce((t, v) => t + v, 0)) + " €</b>.") : ""; })()) +
      VZ.carte("Charges de la période", "en euros", charges.some((x) => x.v) ? VZ.barresH(charges) : '<p class="vide">Aucune charge sur la période.</p>') + "</div>" +
      A.replier({ titre: "Tous les chiffres", resume: K.length + " indicateurs, avec l'écart en barre", cle: "bd-tout", corps: '<div class="tbl"><table class="bd-f reste"><thead><tr><th>Indicateur</th><th class="right">Maintenant</th><th class="right">Avant</th><th>Écart</th></tr></thead>' + [...new Set(K.map((k) => k.g))].map((g) => '<tbody><tr class="bd-g"><th colspan="4" scope="rowgroup">' + esc(g) + "</th></tr>" + K.filter((k) => k.g === g).map((k) => '<tr><td data-l="Indicateur">' + esc(k.l) + (k.note ? ' <small class="mut">' + esc(k.note) + "</small>" : "") + '</td><td class="num right" data-l="Maintenant"><b>' + esc(k.v) + '</b></td><td class="num right mut" data-l="Avant">' + esc(k.prev) + '</td><td class="bd-e" data-l="Écart">' + ecartBarre(k.score) + k.d + "</td></tr>").join("") + "</tbody>").join("") + "</table></div>" });
    el.querySelectorAll("[data-ty]").forEach((x) => (x.onclick = () => { type = x.dataset.ty; A.rendus.bord(false).catch(A.erreur); }));
    $("bdComp").onchange = (e) => { comp = e.target.value; A.rendus.bord(false).catch(A.erreur); };
    $("bdXlsx").onclick = () => window.rtXlsx("tableau-de-bord-" + P.cur[1], [{ nom: "Tableau de bord", lignes: [["Indicateur", P.lib, P.libComp, "Écart"]].concat(K.map((k) => [k.g + " · " + k.l, k.v, k.prev, k.d.replace(/<[^>]+>/g, "")])) }]);
  };

  // ---------- Dossier Excel pour l'expert-comptable (une feuille par registre) ----------
  A.dossierComptable = async (an) => {
    const [{ E, source }, D] = await Promise.all([A.finance.ecritures(an, false), A.docs.pieces(false)]), e2 = (c) => Math.round(c) / 100, jj = (d) => String(d).slice(0, 10).split("-").reverse().join("/");
    const V = await A.finance.versements(an + "-01-01", an + "-12-31"), DB = A.finance.partieDouble(E, V.L), nom = A.finance.nomCompte;
    const lignes = (f) => E.filter(f).map((e) => [jj(e.le), e.compte, e.lib, e.piece || "", e2(Math.abs(e.v))]);
    window.rtXlsx("dossier-expert-comptable-" + an, [
      { nom: "Lisez-moi", lignes: [["Dossier comptable " + an], ["Source des recettes : " + source], ["Montants en euros TTC (micro-entreprise, TVA non applicable)."], ["Frais Stripe estimés d'après les réglages de l'admin : à rapprocher des relevés Stripe."], ["Cotisations URSSAF : non incluses (estimations seulement dans l'admin)."], ["Micro-entreprise : les pièces légales sont le livre des recettes et le registre des achats. Journaux et balance sont une aide de lecture, pas une comptabilité certifiée."]].concat(V.erreur ? [["Virements Stripe non lus : le compte 512 ne montre que les paiements."]] : []) },
      { nom: "Balance", lignes: [["Compte", "Intitulé", "Débit", "Crédit", "Solde débiteur", "Solde créditeur"]].concat(A.finance.balance(DB).map((b) => [b.compte, b.nom, e2(b.d), e2(b.c), b.solde > 0 ? e2(b.solde) : "", b.solde < 0 ? e2(-b.solde) : ""])) },
      { nom: "Journaux", lignes: [["Journal", "Date", "Compte", "Pièce", "Libellé", "Débit", "Crédit"]].concat(DB.map((x) => [x.j, jj(x.le), nom(x.compte), x.piece, x.lib + (x.est ? " (estimés)" : ""), x.d ? e2(x.d) : "", x.c ? e2(x.c) : ""])) },
      { nom: "Grand livre", lignes: [["Date", "Compte", "Libellé", "Pièce", "Débit", "Crédit"]].concat(E.map((e) => [jj(e.le), e.compte, e.lib, e.piece || "", e.v < 0 ? e2(-e.v) : "", e.v > 0 ? e2(e.v) : ""])) },
      { nom: "Livre des recettes", lignes: [["Date", "Compte", "Libellé", "Pièce", "Montant"]].concat(E.filter((e) => e.compte === 706 || e.compte === 707).map((e) => [jj(e.le), e.compte, e.lib, e.piece || "", e2(e.v)])) },
      { nom: "Registre des achats", lignes: [["Date", "Compte", "Libellé", "Pièce", "Montant"]].concat(lignes((e) => e.compte === 607)) },
      { nom: "Autres charges", lignes: [["Date", "Compte", "Libellé", "Pièce", "Montant"]].concat(lignes((e) => e.compte < 700 && e.compte !== 607)) },
      { nom: "Registre des pièces", lignes: [["N°", "Date", "Type", "Tiers", "Montant", "État", "Référence"]].concat(D.L.filter((x) => A.docs.jourParis(x.le).startsWith(String(an))).map((x) => [x.n, jj(x.le), x.t, x.tiers, x.montant == null ? "" : e2(x.montant), x.statut, x.ref])) },
    ]);
  };
});
