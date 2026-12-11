/* Modules « Abonnements » et « Comptabilité » de l'admin (b212).
   Abonnements : la carte écrite pour la vente (aboCarteHtml, admin.js) devient une page à part.
   Comptabilité : ne fait que LIRE. Recettes = livre de la fonction « paiement » (Stripe : abonnements ET boutique) quand elle répond ;
   sinon, les commandes de la boutique seules, et la page le dit. Achats = achats fournisseur saisis dans l'Atelier.
   Taux et plafonds 2026 : ETUDES-2026-11-29/boutique-crm-entreprise.md (à faire confirmer par l'URSSAF avant l'ouverture). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, VZ, bq } = A;
  const TAUX = { marchandises: 12.4, services: 21.4 };   // % du chiffre d'affaires, formation professionnelle comprise
  const PLAFONDS = [["Plafond micro, total", 20310000, (t) => t.m + t.s], ["Plafond micro, services", 8360000, (t) => t.s], ["Franchise de TVA, total", 8500000, (t) => t.m + t.s], ["Franchise de TVA, services", 3750000, (t) => t.s]];
  const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
  const moisParis = (d) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }).slice(0, 7);

  // ---------- Abonnements ----------
  A.SECTIONS.abos = "Abonnements";
  A.rendus.abos = async function (force) {
    const el = $("sec-abos");
    if (force || A.cache.abos === undefined) { if (!el.innerHTML) el.innerHTML = '<p class="mut">Chargement…</p>'; A.cache.abos = await A.lireAbos(); }
    if (A.courant() !== "abos") return;
    const D = A.cache.abos, f = A.recherche().toLowerCase().trim();
    el.innerHTML = A.aboCarteHtml(D) + (D ? "" : '<div class="card"><div class="card-head"><h3>Ce que tu pourras faire ici</h3></div><ul class="an-l"><li>Voir la formule, l\'essai et la date de fin de chaque arbitre.</li><li>Offrir une formule, prolonger un essai, remettre l\'accès complet.</li><li>Suivre les places Fondateur.</li></ul><p class="mut tiny">Tout est prêt. Cette page se remplit quand la base de la vente est installée.</p></div>');
    if (f) el.querySelectorAll("tbody tr:not(.abo-form)").forEach((tr) => { tr.hidden = !tr.textContent.toLowerCase().includes(f); });
  };

  // ---------- Comptabilité : calculs ----------
  // Une recette : { mois: "AAAA-MM", genre: "m" (marchandises) | "s" (services), v: centimes (négatif = remboursement) }
  function recettesBoutique(commandes) {
    const R = [];
    (commandes || []).forEach((c) => {
      R.push({ mois: moisParis(c.cree_le), genre: "m", v: Number(c.total) || 0 });
      const L = c.remboursements || [], dit = L.reduce((t, x) => t + (Number(x.montant) || 0), 0), reel = c.statut === "remboursee" ? Number(c.total) || 0 : Math.max(Number(c.rembourse) || 0, dit);
      L.forEach((x) => R.push({ mois: moisParis(x.le), genre: "m", v: -(Number(x.montant) || 0) }));
      if (reel > dit) R.push({ mois: moisParis(c.cree_le), genre: "m", v: dit - reel });   // remboursement sans date connue : rangé au mois de la vente
    });
    return R;
  }
  // Livre des recettes de la fonction « paiement » : date ; référence ; client ; nature ; montant ; mode (séparateur « ; », guillemets doublés).
  function recettesLivre(texte) {
    const R = [];
    String(texte || "").replace(/^﻿/, "").split(/\r?\n/).slice(1).forEach((l) => {
      const c = [...l.matchAll(/(?:^|;)(?:"((?:[^"]|"")*)"|([^;]*))/g)].map((m) => (m[1] != null ? m[1].replace(/""/g, '"') : m[2]));
      const fr = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(c[0] || ""), iso = /^(\d{4})-(\d{2})-\d{2}/.exec(c[0] || "");
      if (!fr && !iso) return;   // ligne « Total » ou vide
      R.push({ mois: fr ? fr[3] + "-" + fr[2] : iso[1] + "-" + iso[2], genre: /marchandise/i.test(c[3] || "") ? "m" : "s", v: Math.round(Number(String(c[4]).replace(/\s/g, "").replace(",", ".")) * 100) || 0 });
    });
    return R;
  }
  function parMois(an, recettes, achats, commandes) {
    const T = MOIS.map((nom, i) => ({ nom, cle: an + "-" + String(i + 1).padStart(2, "0"), m: 0, s: 0, achats: 0, port: 0 })), de = (k) => T.find((x) => x.cle === k);
    recettes.forEach((r) => { const x = de(r.mois); if (x) x[r.genre] += r.v; });
    (achats || []).forEach((a) => { if (a.statut === "annule" || a.cout == null) return; const x = de(moisParis(a.cree_le)); if (x) x.achats += Number(a.cout) || 0; });
    (commandes || []).forEach((c) => { if (c.cout_envoi == null) return; const x = de(moisParis(c.expediee_le || c.cree_le)); if (x) x.port += Number(c.cout_envoi) || 0; });
    return T;
  }
  const cotisations = (t) => Math.round(Math.max(0, t.m) * TAUX.marchandises / 100 + Math.max(0, t.s) * TAUX.services / 100);
  // Prochaine déclaration trimestrielle : 30/04, 31/07, 31/10, 31/01 (à faire même à 0 €).
  function echeance(d) {
    const a = d.getFullYear(), L = [[new Date(a, 0, 31), "4e trimestre " + (a - 1)], [new Date(a, 3, 30), "1er trimestre " + a], [new Date(a, 6, 31), "2e trimestre " + a], [new Date(a, 9, 31), "3e trimestre " + a], [new Date(a + 1, 0, 31), "4e trimestre " + a]];
    const jour = new Date(a, d.getMonth(), d.getDate()), x = L.find((e) => e[0] >= jour);
    return { le: x[0], quoi: x[1], dans: Math.round((x[0] - jour) / 864e5) };
  }
  A.compta = { recettesBoutique, recettesLivre, parMois, cotisations, echeance };   // pour l'essai automatique du banc

  // ---------- Comptabilité : page ----------
  let an = new Date().getFullYear();
  A.SECTIONS.compta = "Comptabilité";
  A.rendus.compta = async function (force) {
    const el = $("sec-compta"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture des recettes et des achats…</p>';
    const voulu = an; A.cache.livres = (!force && A.cache.livres) || {};
    const [bout, livre] = await Promise.all([bq.charger(force).then((d) => ({ d }), (e) => ({ err: e })), A.cache.livres[voulu] || A.livreRecettes(voulu + "-01-01", voulu + "-12-31").then((csv) => ({ csv }), (e) => ({ err: e }))]);
    for (const x of [bout, livre]) if (x.err && /AUTH_REQUIRED|MFA_REQUIRED/.test(x.err.message)) throw x.err;
    A.cache.livres[voulu] = livre; if (A.courant() !== "compta" || voulu !== an) return;
    const C = (bout.d || {}).commandes || [], achats = (bout.d || {}).achats || [], stripe = !livre.err;
    const T = parMois(an, stripe ? recettesLivre(livre.csv) : recettesBoutique(C), achats, C);
    const tot = T.reduce((t, x) => ({ m: t.m + x.m, s: t.s + x.s, achats: t.achats + x.achats, port: t.port + x.port }), { m: 0, s: 0, achats: 0, port: 0 }), ca = tot.m + tot.s, cot = cotisations(tot), E = echeance(new Date());
    const eur = bq.eurC, cel = (v) => '<td class="num right">' + (v ? esc(eur(v)) : '<span class="mut">—</span>') + "</td>";
    const A2 = achats.filter((a) => a.statut !== "annule" && moisParis(a.cree_le).startsWith(String(an)));
    const ans = [...new Set([new Date().getFullYear(), new Date().getFullYear() - 1, an].concat(C.map((c) => Number(moisParis(c.cree_le).slice(0, 4)))))].filter(Boolean).sort((x, y) => y - x);
    el.innerHTML = '<div class="toolbar"><label class="chk">Année <select id="cpAn">' + ans.map((a) => "<option" + (a === an ? " selected" : "") + ">" + a + "</option>").join("") + '</select></label><span class="sp"></span><span class="mut tiny">Lecture seule : rien n\'est déclaré ni payé d\'ici.</span></div>' +
      (stripe ? "" : '<div class="card au-note"><b>Chiffres provisoires.</b> Le paiement en ligne (Stripe) n\'est pas branché : la page compte seulement les commandes de la boutique' + (bout.err ? ", et la boutique n'est pas installée non plus. Tout est donc à zéro" : "") + ".</div>") +
      VZ.hero([
        { v: eur(ca), l: "Chiffre d'affaires " + an, s: "boutique " + eur(tot.m) + " · abonnements " + eur(tot.s), c: "green", ic: "€" },
        { v: eur(tot.achats + tot.port), l: "Achats", s: "fournisseurs " + eur(tot.achats) + " · étiquettes " + eur(tot.port), c: "navy", ic: "▤" },
        { v: eur(cot), l: "Cotisations à prévoir", s: TAUX.marchandises + " % boutique · " + TAUX.services + " % abonnements", c: "gold", ic: "⚑" },
        { v: eur(ca - tot.achats - tot.port - cot), l: "Reste estimé", s: "avant frais Stripe, outils et impôt", c: "cyan", ic: "=" }]) +
      '<div class="grid-2"><div class="card"><div class="card-head"><h3>Prochaine déclaration URSSAF</h3>' + badge(E.dans === 0 ? "aujourd'hui" : "dans " + E.dans + " j", E.dans <= 10 ? "red" : E.dans <= 30 ? "orange" : "gray") + "</div><p><b>" + esc(E.quoi) + "</b>, avant le " + esc(E.le.toLocaleDateString("fr-FR")) + '. À faire même à 0 €, dès que l\'entreprise existe.</p><p class="mut tiny">Rythme trimestriel. Au mois, la déclaration tombe à la fin du mois suivant.</p></div>' +
      '<div class="card"><div class="card-head"><h3>Plafonds 2026</h3><span class="sub">orange à 80 %</span></div><div class="cp-p">' + PLAFONDS.map(([nom, max, val]) => { const v = Math.max(0, val(tot)), p = Math.round(v / max * 100);
        return '<div><span>' + esc(nom) + "</span><b>" + p + ' %</b><i class="cp-j"><em class="' + (p >= 100 ? "r" : p >= 80 ? "o" : "") + '" style="width:' + Math.min(100, p) + '%"></em></i><small class="mut">' + esc(eur(v)) + " sur " + esc(eur(max)) + "</small></div>"; }).join("") + "</div></div></div>" +
      '<div class="card"><div class="card-head"><h3>Mois par mois</h3><button class="btn sm" id="cpCsv">Exporter (CSV)</button></div><div class="tbl"><table><thead><tr><th>Mois</th><th class="right">Boutique</th><th class="right">Abonnements</th><th class="right">À déclarer</th><th class="right">Achats</th><th class="right">Étiquettes</th><th class="right">Cotisations</th></tr></thead><tbody>' +
      T.map((x) => "<tr><td>" + x.nom + "</td>" + cel(x.m) + cel(x.s) + '<td class="num right"><b>' + esc(eur(x.m + x.s)) + "</b></td>" + cel(x.achats) + cel(x.port) + cel(cotisations(x)) + "</tr>").join("") +
      "<tr><td><b>Total</b></td>" + cel(tot.m) + cel(tot.s) + '<td class="num right"><b>' + esc(eur(ca)) + "</b></td>" + cel(tot.achats) + cel(tot.port) + cel(cot) + "</tr></tbody></table></div></div>" +
      '<div class="grid-2"><div class="card"><div class="card-head"><h3>Livre des recettes</h3><span class="sub">obligatoire, à garder 10 ans</span></div><p class="mut tiny">Fichier prêt pour Excel, avec la boutique et les abonnements, d\'après les factures Stripe.</p><p>' + A.periodesRecettes().map((p) => '<button class="btn sm" type="button" data-recettes="' + esc(p.nom) + '" data-du="' + p.du + '" data-au="' + p.au + '">' + esc(p.libelle) + "</button>").join(" ") + ' <span id="recMsg" class="mut tiny" role="status"></span></p></div>' +
      '<div class="card"><div class="card-head"><h3>Registre des achats ' + an + '</h3><button class="btn sm" id="cpAch"' + (A2.length ? "" : " disabled") + ">Exporter (CSV)</button></div>" + (A2.length ? '<div class="tbl"><table><thead><tr><th>Date</th><th>Fournisseur</th><th>Référence</th><th class="right">Payé</th></tr></thead><tbody>' + A2.map((a) => "<tr><td>" + esc(A.fmtD(a.cree_le)) + "</td><td>" + esc(a.fournisseur) + "</td><td>" + esc(a.ref || "—") + '</td><td class="num right">' + (a.cout == null ? badge("à saisir", "orange") : esc(eur(a.cout))) + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="vide">Aucun achat cette année.</p>') + '<p class="mut tiny">Les achats viennent de l\'Atelier (« J\'ai passé la commande »). Les autres dépenses (outils, hébergement, matériel) ne sont pas encore suivies ici.</p></div></div>';
    $("cpAn").onchange = (e) => { an = Number(e.target.value); A.rendus.compta(false).catch(A.erreur); };
    const n2 = (v) => (v / 100).toFixed(2).replace(".", ",");
    $("cpCsv").onclick = () => A.csv([["Mois", "Boutique (marchandises)", "Abonnements (services)", "Total à déclarer", "Achats", "Étiquettes", "Cotisations estimées"]].concat(T.map((x) => [x.nom + " " + an, n2(x.m), n2(x.s), n2(x.m + x.s), n2(x.achats), n2(x.port), n2(cotisations(x))])), "comptabilite-" + an + ".csv");
    $("cpAch").onclick = () => A.csv([["Date", "Fournisseur", "Référence", "Montant TTC", "Note"]].concat(A2.map((a) => [A.fmtD(a.cree_le), a.fournisseur, a.ref || "", a.cout == null ? "" : n2(a.cout), a.note || ""])), "registre-achats-" + an + ".csv");
  };

  // ---------- Liste « À faire » ----------
  A.aFaire.ajouter({ id: "boutique", nom: "Boutique", lire: async (force) => {
    let d; try { d = await bq.charger(force); } catch (e) { if (bq.absente(e)) return []; throw e; }   // boutique pas installée : rien à faire, la page l'explique
    const P = [], nb = (n, un, pl) => n + " " + (n > 1 ? pl : un), C = d.commandes || [], enCours = C.filter((c) => bq.ENCOURS.includes(c.statut));
    const al = enCours.map((c) => [c, bq.alerte(c)]).filter((x) => x[1]), rouges = al.filter((x) => x[1][1] === "red"), neuves = C.filter((c) => c.statut === "payee"), sav = (d.sav || []).filter((s) => s.statut === "ouvert"), tard = sav.filter(bq.savEnRetard);
    const prets = enCours.filter((c) => { const L = bq.lignesAt(c).filter((x) => !x.x); return L.length && L.every((x) => x.m); }), floquer = enCours.reduce((t, c) => t + bq.lignesAt(c).filter((x) => !x.x && x.r && !x.m).length, 0);
    if (rouges.length) P.push({ cle: "retard|" + rouges.map((x) => bq.refCmd(x[0].session)).join(), s: 1, t: nb(rouges.length, "commande de la boutique demande une action", "commandes de la boutique demandent une action"), d: rouges.slice(0, 3).map((x) => bq.refCmd(x[0].session) + " : " + x[1][0]).join(" · "), l: "#atelier" });
    if (tard.length) P.push({ cle: "savtard|" + tard.length, s: 1, t: nb(tard.length, "client attend depuis plus de 48 h", "clients attendent depuis plus de 48 h"), d: "réponse promise sous 2 jours ouvrés", l: "#bqsav" });
    if (sav.length > tard.length) P.push({ cle: "sav|" + (sav.length - tard.length), s: 2, t: nb(sav.length - tard.length, "demande client à traiter", "demandes clients à traiter"), d: "service client de la boutique", l: "#bqsav" });
    if (neuves.length) P.push({ cle: "neuves|" + neuves.length, s: 2, t: nb(neuves.length, "commande à lancer chez le fournisseur", "commandes à lancer chez le fournisseur"), d: "bons de commande prêts dans l'Atelier", l: "#atelier" });
    if (floquer) P.push({ cle: "floquer|" + floquer, s: 3, t: nb(floquer, "pièce à floquer", "pièces à floquer"), d: "reçues, prêtes pour la presse", l: "#atelier" });
    if (prets.length) P.push({ cle: "colis|" + prets.length, s: 2, t: nb(prets.length, "colis à expédier", "colis à expédier"), d: "tout est floqué", l: "#atelier" });
    (d.stock || []).filter((s) => Number(s.qte) <= 2).forEach((s) => P.push({ cle: "stock|" + s.article + s.couleur + "|" + s.qte, s: 3, t: "Stock bas : " + bq.nomStock(s) + " (" + s.qte + ")", d: "à recommander avant la rupture", l: "#bqstock" }));
    return P;
  } });
});
