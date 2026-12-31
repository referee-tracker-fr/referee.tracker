/* Comptabilité : opérations, budget, abonnements et services, trésorerie (refaite le 26/12/2026, revue de Clément, lot 3).
   Lecture seule, sauf le budget et la liste des abonnements (réglages « admin.budget » et « admin.services »).
   Recettes : livre Stripe de la fonction « paiement » quand elle répond (abonnements ET boutique), sinon les commandes de la boutique.
   Comptes : COMPTES (numéro et nom) et COMPTE_POSTE (poste d'une dépense vers son compte) sont la SEULE table de correspondance de l'admin.
   Les frais Stripe des écritures sont ESTIMÉS d'après Paramètres. Les cotisations ne sont pas des écritures : ce sont des estimations. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, bq, badge, toast } = A, eur = (c) => bq.eurC(Math.round(Number(c) || 0));
  // Plan comptable français, à trois chiffres. Une micro-entreprise n'a pas à tenir ces comptes : c'est une aide de lecture, à faire relire par l'expert-comptable.
  const COMPTES = { 401: "Fournisseurs", 411: "Clients", 512: "Banque", 517: "Stripe, avant virement", 602: "Emballages", 606: "Matériel et fournitures", 607: "Achats de marchandises", 613: "Hébergement et locations", 616: "Assurances", 622: "Honoraires et formalités", 623: "Publicité", 624: "Transports, étiquettes",
    626: "Téléphone et internet", 627: "Frais bancaires et Stripe", 628: "Autres charges", 651: "Logiciels et licences", 658: "Dons", 706: "Abonnements et services", 707: "Ventes de la boutique" };
  const COMPTE_POSTE = { "Outils et logiciels": 651, "Hébergement": 613, "Intelligence artificielle": 651, "Matériel": 606, "Emballage": 602, "Publicité": 623, "Banque et Stripe": 627, "Assurance": 616, "Téléphone et internet": 626, "Comptable et juridique": 622, "Formalités": 622, "Don cancer du sein": 658, "Don cancers masculins": 658, "Autre": 628 };
  const compteDe = (poste) => (poste === "Achats boutique" ? 607 : COMPTE_POSTE[poste] || 628), nomCompte = (c) => c + " " + (COMPTES[c] || "Compte inconnu");
  const sur = (p) => p.then((v) => v, (e) => { if (/AUTH_REQUIRED/.test(e.message)) throw e; return null; });
  const frais = (t) => { const K = A.regle("admin.compta"); return t > 0 ? Math.round(t * K.stripe_pct / 100 + K.stripe_fixe * 100) : 0; };
  const moisParis = (d) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  // Livre Stripe : date ; référence ; client ; nature ; montant ; mode (une ligne par paiement ou remboursement).
  function lignesLivre(texte) {
    const R = [];
    String(texte || "").replace(/^﻿/, "").split(/\r?\n/).slice(1).forEach((l) => {
      const c = [...l.matchAll(/(?:^|;)(?:"((?:[^"]|"")*)"|([^;]*))/g)].map((m) => (m[1] != null ? m[1].replace(/""/g, '"') : m[2]));
      const fr = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(c[0] || ""), iso = /^(\d{4}-\d{2}-\d{2})/.exec(c[0] || ""); if (!fr && !iso) return;
      R.push({ le: fr ? fr[3] + "-" + fr[2] + "-" + fr[1] : iso[1], ref: c[1] || "", tiers: c[2] || "", compte: A.compta.estM(c[6], c[3]) ? 707 : 706, nature: c[3] || "", mode: c[5] || "", v: A.compta.montantLivre(c[4]) });
    });
    return R;
  }
  // Écritures de l'année : { le, compte, lib, piece, v } (v > 0 = recette, v < 0 = charge), triées par date.
  async function ecritures(an, force) {
    const K = (A.cache = A.cache || {}), G = (K.livres = (!force && K.livres) || {}), P = await A.docs.pieces(force);
    const livre = G[an] ? G[an].csv : await sur(A.livreRecettes(an + "-01-01", an + "-12-31")), E = [], dans = (d) => A.docs.jourParis(d).slice(0, 4) === String(an);   // jour de Paris (audit 13/12)
    if (typeof livre === "string") G[an] = { csv: livre };   // relu seulement sur « Actualiser »
    const L = typeof livre === "string" ? lignesLivre(livre) : null;
    if (L) L.forEach((x) => { E.push({ le: x.le, compte: x.compte, lib: (x.v < 0 ? "Remboursement " : "Paiement ") + (x.tiers || ""), piece: x.ref, v: x.v }); if (x.v > 0) E.push({ le: x.le, compte: 627, lib: "Frais Stripe sur " + (x.ref || "paiement"), piece: x.ref, v: -frais(x.v) }); });
    P.L.filter((p) => p.t === "CMD" && p.o.cout_envoi != null && dans(p.o.expediee_le || p.le)).forEach((p) => E.push({ le: p.o.expediee_le || p.le, compte: 624, lib: "Étiquette " + p.n, piece: p.n, v: -Number(p.o.cout_envoi) }));   // rangée à sa propre date
    P.L.filter((p) => dans(p.le)).forEach((p) => {
      if (p.t === "CMD") { if (!L) E.push({ le: p.le, compte: 707, lib: "Vente " + p.tiers, piece: p.n, v: p.montant }); if (!L) E.push({ le: p.le, compte: 627, lib: "Frais Stripe " + p.n, piece: p.n, v: -frais(p.montant) }); }
      if (p.t === "AV" && !L) E.push({ le: p.le, compte: 707, lib: "Avoir " + p.tiers, piece: p.n, v: p.montant });
      if (p.t === "ACH" && p.montant != null && p.o.statut !== "annule") E.push({ le: p.le, compte: 607, lib: "Achat " + p.tiers + (p.ref ? " " + p.ref : ""), piece: p.n, v: p.montant, paye: !!p.o.facture });   // payé : seulement si sa facture est rattachée
      if (p.t === "DEP" && (!A.compta.compte || A.compta.compte(p.o))) E.push({ le: p.le, compte: compteDe(p.o.cat), lib: p.tiers + " (" + p.statut + ")", piece: p.n, v: p.montant, d: p.o });
    });
    E.forEach((e) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(e.le)) e.le = moisParis(e.le); });   // date et heure de la base → jour à Paris
    E.sort((x, y) => String(x.le).localeCompare(String(y.le)) || x.compte - y.compte);
    return { E, source: L ? "livre Stripe (abonnements et boutique)" : P.absent.boutique ? "aucune vente enregistrée (paiement et boutique pas encore installés)" : "commandes de la boutique (Stripe pas encore branché : abonnements absents)" };
  }
  // ---------- Partie double : chaque écriture devient deux lignes, un débit et un crédit du même montant ----------
  // VE = ventes, AC = achats, BQ = banque (Stripe compris). Un achat de l'Atelier sans facture rattachée reste dû au fournisseur (401) : rien ne dit qu'il est payé.
  const JOURNAUX = { VE: "Ventes", AC: "Achats", BQ: "Banque" };
  function partieDouble(E, virements) {
    const L = [], F = {}; let n = 0;
    const poser = (j, e, debit, credit, v, est) => { if (!v) return; if (v < 0) { [debit, credit] = [credit, debit]; v = -v; } n++; [[debit, v, 0], [credit, 0, v]].forEach(([compte, d, c]) => L.push({ n, j, le: e.le, compte, piece: e.piece || "", lib: e.lib, d, c, est: !!est })); };
    E.forEach((e) => {
      if (e.compte > 700) { poser("VE", e, 411, e.compte, e.v); poser("BQ", e, 517, 411, e.v); }
      else if (e.compte === 627 && !e.d) { const m = e.le.slice(0, 7), f = F[m] || (F[m] = { le: e.le, v: 0 }); f.v += e.v; if (e.le > f.le) f.le = e.le; }   // une écriture par mois, pas une par paiement
      else { poser("AC", e, e.compte, 401, -e.v); if (e.paye !== false) poser("BQ", e, 401, 512, -e.v); }
    });
    Object.entries(F).forEach(([m, f]) => poser("BQ", { le: f.le, lib: "Frais Stripe de " + new Date(m + "-15T12:00:00").toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) }, 627, 517, -f.v, true));
    (virements || []).filter((v) => v.statut === "paid" && v.arrivee).forEach((v) => poser("BQ", { le: v.arrivee, lib: "Virement de Stripe vers la banque", piece: v.id }, 512, 517, v.montant));
    return L.sort((x, y) => x.le.localeCompare(y.le) || x.n - y.n || y.d - x.d);
  }
  /** Un total par compte, dans l'ordre des numéros. solde > 0 = débiteur. */
  const balance = (L) => { const B = {}; L.forEach((x) => { const b = B[x.compte] || (B[x.compte] = { compte: x.compte, nom: COMPTES[x.compte] || "Compte inconnu", d: 0, c: 0, solde: 0 }); b.d += x.d; b.c += x.c; b.solde = b.d - b.c; }); return Object.values(B).sort((x, y) => x.compte - y.compte); };
  A.finance = { ecritures, lignesLivre, COMPTES, COMPTE_POSTE, compteDe, nomCompte, JOURNAUX, partieDouble, balance };
  // Les écritures entre deux jours (une saison couvre deux années civiles).
  async function entre(du, au, force) {
    const R = []; for (let a = Number(du.slice(0, 4)); a <= Number(au.slice(0, 4)); a++) R.push(await ecritures(a, force));
    return { E: R.flatMap((r) => r.E).filter((e) => e.le >= du && e.le <= au), source: R[R.length - 1].source, stripe: R.some((r) => /Stripe \(/.test(r.source)) };
  }
  A.finance.entre = entre;
  // Les mêmes écritures, en mots simples, entre deux jours : une seule liste pour ce qui entre et ce qui sort. Les frais Stripe (un par paiement)
  // sont regroupés par mois. poste = la ligne du budget.
  const POSTE = { 607: "Achats boutique", 624: "Envois de colis", 627: "Banque et Stripe" }, GENRE = { 706: "Abonnement", 707: "Boutique", 607: "Achat fournisseur", 624: "Envoi de colis", 627: "Frais Stripe estimés" };
  async function operations(du, au, force) {
    const R = await A.finance.entre(du, au, force), L = [], F = {};
    R.E.forEach((e) => {
      if (e.compte === 627 && !e.d) { const m = e.le.slice(0, 7), f = F[m] || (F[m] = { le: e.le, compte: 627, genre: GENRE[627], poste: POSTE[627], lib: "Frais Stripe de " + new Date(m + "-15T12:00:00").toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), piece: "", facture: null, v: 0, n: 0 }); f.v += e.v; f.n++; if (e.le > f.le) f.le = e.le; return; }
      L.push(Object.assign({}, e, { genre: e.d ? e.d.cat : (GENRE[e.compte] || "Autre") + (e.v < 0 && e.compte > 700 ? " remboursé" : ""), poste: e.compte > 700 ? "" : e.d ? e.d.cat : POSTE[e.compte] || "Autre", lib: e.d ? e.d.quoi : e.lib, facture: e.d ? A.compta.aPiece(e.d) : null }));
    });
    L.push(...Object.values(F)); L.sort((x, y) => y.le.localeCompare(x.le));
    const som = (T) => T.reduce((t, x) => t + x.v, 0), entre = som(L.filter((x) => x.compte > 700)), sorti = -som(L.filter((x) => x.compte < 700));
    return { L, entre, sorti, reste: entre - sorti, source: R.source, stripe: R.stripe };
  }
  A.finance.operations = operations;

  // Trésorerie : moyenne des 3 derniers mois complets, puis les cotisations de chaque échéance à venir dans la fenêtre (n mois).
  // o : { n: nombre de mois, solde: ce qu'il y a en banque et chez Stripe aujourd'hui (centimes) ou null, autre(mois) → { m, s, l } encaissés par LUMIVEL, periodes(du, au) }.
  // Un mois pas encore fini compte à la moyenne des 3 derniers, pour ne pas sous-estimer les cotisations. Sans solde noté, « fin » reste null : jamais inventé.
  function prevision(E, maintenant, o) {
    o = o || {};
    const d = new Date(maintenant), cle = (y, m) => y + "-" + String(m + 1).padStart(2, "0"), passes = [1, 2, 3].map((k) => { const x = new Date(d.getFullYear(), d.getMonth() - k, 1); return cle(x.getFullYear(), x.getMonth()); });
    const net = (m) => E.filter((e) => e.le.slice(0, 7) === m).reduce((t, e) => t + e.v, 0), moy = Math.round(passes.reduce((t, m) => t + net(m), 0) / 3);
    const brut = (m, c) => E.filter((e) => e.le.slice(0, 7) === m && e.compte === c).reduce((t, e) => t + e.v, 0), mCour = cle(d.getFullYear(), d.getMonth());   // remboursements compris (audit 13/12)
    const rec = (m, c) => (o.n && m >= mCour ? Math.max(brut(m, c), Math.round(passes.reduce((t, x) => t + brut(x, c), 0) / 3)) : brut(m, c)); let solde = o.solde == null ? null : o.solde;
    return Array.from({ length: o.n || 3 }, (_, i) => i).map((k) => {   // le mois en cours et les suivants
      const x = new Date(d.getFullYear(), d.getMonth() + k, 1), m = cle(x.getFullYear(), x.getMonth()), ech = A.compta.echeance(new Date(x.getFullYear(), x.getMonth(), 1));
      let coti = 0;   // cotisations dont l'échéance tombe dans ce mois : calculées sur les recettes de la période déclarée
      if (o.periodes) o.periodes(x, new Date(x.getFullYear(), x.getMonth() + 1, 0, 23)).forEach((p) => { const t = { m: 0, s: 0, l: 0 }; p.mois.forEach((mm) => { const a = o.autre ? o.autre(mm) : {}; t.m += rec(mm, 707) + (a.m || 0); t.s += rec(mm, 706) + (a.s || 0); t.l += a.l || 0; }); coti += A.compta.cotisations(t, p.mois[p.mois.length - 1] + "-15"); });
      else if (moisParis(ech.le).slice(0, 7) === m) { const fin = new Date(ech.le), n = A.regle("admin.compta").rythme === "mois" ? 1 : 3;
        const t = { m: 0, s: 0 }; let mm = "";
        for (let i = 1; i <= n; i++) { const p = new Date(fin.getFullYear(), fin.getMonth() - i, 1); mm = cle(p.getFullYear(), p.getMonth()); t.m += rec(mm, 707); t.s += rec(mm, 706); }
        coti = A.compta.cotisations(t, mm + "-15"); }   // une seule fois sur toute la période déclarée (plancher à 0 sur la période)
      if (solde != null) solde += moy - coti;
      return { mois: x.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), flux: moy, coti, reste: moy - coti, fin: solde };
    });
  }
  A.finance.prevision = prevision;
  /** À garder de côté pour l'URSSAF : les cotisations des périodes pas encore déclarées, sur ce qui est déjà encaissé. T : mois de l'entreprise (LUMIVEL compris). */
  const aGarder = (T, P, faites) => P.filter((p) => !faites.includes(p.quoi)).reduce((t, p) => { const L = T.filter((x) => p.mois.includes(x.cle)), s = (k) => L.reduce((a, x) => a + (x[k] || 0), 0); return L.length ? t + A.compta.cotisations({ m: s("m"), s: s("s"), l: s("l") }, p.mois[p.mois.length - 1] + "-15") : t; }, 0);
  A.finance.aGarder = aGarder;
  /** Ce que Stripe garde encore avant virement (compte 517), sur les écritures données. null : pas mesurable. */
  const chezStripe = (E, V) => (V.erreur || !E.length ? null : (balance(partieDouble(E, V.L)).find((b) => b.compte === 517) || { solde: 0 }).solde);
  A.finance.chezStripe = chezStripe;

  // ---------- b236 : rapprochement banque ↔ virements Stripe ----------
  // Relevé bancaire en CSV (export de la banque) → lignes { le: "AAAA-MM-JJ", lib, v (centimes, + = crédit) }. Séparateur ; , ou tabulation,
  // dates JJ/MM/AAAA ou AAAA-MM-JJ, montants « 1 234,56 » ou « -12.50 » ; colonnes Débit / Crédit séparées acceptées. Lu ici, jamais envoyé.
  function lireReleve(texte) {
    const L = String(texte || "").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim()), sep = [";", "\t", ","].map((s) => [s, (L[0] || "").split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
    const cellules = (l) => [...l.matchAll(new RegExp('(?:^|' + (sep === "\t" ? "\\t" : sep) + ')(?:"((?:[^"]|"")*)"|([^' + (sep === "\t" ? "\\t" : sep) + ']*))', "g"))].map((m) => (m[1] != null ? m[1].replace(/""/g, '"') : m[2] || "").trim());
    // b277 (audit de l'argent, lot 2) : dates avec heure acceptées (« 05/01/2027 10:12 », « 05-01-2027 10:12:13 », ISO) ; la colonne « Solde » n'est plus lue comme un montant.
    const date = (t) => { let m = /^(\d{2})[\/.-](\d{2})[\/.-](\d{4})(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?$/.exec(t); if (m) return m[3] + "-" + m[2] + "-" + m[1]; m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T]\d{1,2}:\d{2}\S*)?$/.exec(t); return m ? m[1] + "-" + m[2] + "-" + m[3] : null; };
    const montant = (t) => { const x = String(t).replace(/[\s\u00a0€]/g, ""); if (!/^[-+]?\d[\d.,]*$/.test(x)) return null; const n = Number(x.includes(",") ? x.replace(/\./g, "").replace(",", ".") : x); return Number.isFinite(n) ? Math.round(n * 100) : null; };
    const tete = cellules(L[0] || "").map((x) => x.toLowerCase()), iD = tete.findIndex((x) => /d[ée]bit/.test(x)), iC = tete.findIndex((x) => /cr[ée]dit/.test(x)), hors = tete.map((x) => /solde|balance/.test(x)), iM = tete.findIndex((x, k) => /montant|amount|somme/.test(x) && !hors[k]);
    const R = [];
    L.forEach((l) => { const c = cellules(l), j = c.map(date).findIndex(Boolean); if (j < 0) return;
      let v = null; if (iD >= 0 && iC >= 0) { const d = montant(c[iD] || ""), cr = montant(c[iC] || ""); v = (cr || 0) - Math.abs(d || 0); if (d == null && cr == null) v = null; }
      else if (iM >= 0) v = montant(c[iM] || "");
      else { const ms = c.map((x, k) => (k === j || hors[k] ? null : montant(x))).filter((x) => x != null); v = ms.length ? ms[ms.length - 1] : null; }
      if (v == null) return; R.push({ le: date(c[j]), lib: c.filter((x, k) => k !== j && montant(x) == null).join(" ").slice(0, 120), v }); });
    return R;
  }
  // Un virement Stripe ↔ une ligne au crédit du même montant, à 4 jours près (la banque l'inscrit souvent 1 ou 2 jours après). Une ligne ne sert qu'une fois.
  function rapprocher(versements, lignes) {
    const libre = lignes.map(() => true), jours = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
    return versements.map((v) => { let k = -1, best = 99;
      lignes.forEach((l, i) => { if (libre[i] && l.v === v.montant && v.arrivee && jours(l.le, v.arrivee) <= 4 && jours(l.le, v.arrivee) < best) { best = jours(l.le, v.arrivee); k = i; } });
      if (k >= 0) libre[k] = false; return { v, ligne: k >= 0 ? lignes[k] : null }; })
      .concat(lignes.map((l, i) => (libre[i] && l.v > 0 && /stripe/i.test(l.lib) ? { v: null, ligne: l } : null)).filter(Boolean));   // crédits « Stripe » sans virement connu
  }
  A.finance.lireReleve = lireReleve; A.finance.rapprocher = rapprocher;
  /** Mouvements de la banque → ce à quoi chacun ressemble : même montant au centime, 7 jours d'écart au plus, le plus proche. Une pièce ne sert qu'une fois.
      Une PROPOSITION : rien n'est enregistré. autres = combien d'autres pièces iraient aussi. pieces : [{ le, v (centimes, négatif = sorti), lib }], dans l'ordre de préférence. */
  function proposer(mouvements, pieces) {
    const libres = new Set(pieces), ecart = (a, b) => Math.abs(Date.parse(a.le) - Date.parse(b.le)) / 864e5;
    return mouvements.map((m) => { const C = [...libres].filter((p) => p.v === m.v && ecart(p, m) <= 7).sort((a, b) => ecart(a, m) - ecart(b, m)); if (C.length) libres.delete(C[0]); return Object.assign({}, m, { piece: C[0] || null, autres: Math.max(0, C.length - 1) }); });
  }
  A.finance.proposer = proposer;

  // ---------- Qonto, en lecture seule (30/12) : se relie dans Réglages compta. Pas relié : le solde noté à la main, comme avant ----------
  const QONTO = { QONTO_A_RELIER: "l'accès a expiré, relie-le à nouveau dans Réglages compta", QONTO_INJOIGNABLE: "Qonto n'a pas répondu, réessaie dans un moment", QONTO_OCCUPE: "une autre lecture est en cours, réessaie dans une minute", QONTO_CLE_REFUSEE: "Qonto refuse les clés posées dans Supabase", QONTO_DROITS: "Qonto donnait plus que la lecture : accès refusé et rendu", QONTO_TROP_DE_MOUVEMENTS: "plus de 2 000 mouvements sur la période", QONTO_SANS_COMPTE: "aucun compte ouvert trouvé" };
  A.finance.qontoErreur = (e) => QONTO[e.message] || e.message;
  /** { actif, cles, solde, le, comptes, mouvements } ; en panne : { actif: false, erreur }. Gardé jusqu'à « Actualiser ». */
  A.finance.qonto = async (du, au, force) => {
    const K = (A.cache.qonto = (!force && A.cache.qonto) || {}), cle = du + "|" + au; if (K[cle]) return K[cle];
    try { return (K[cle] = await A.admin("compta.qonto", { du, au })); } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return /Action inconnue/.test(e.message) ? { actif: false } : { actif: false, cles: true, erreur: A.finance.qontoErreur(e) }; }
  };
  /** Le solde à afficher partout : Qonto s'il répond, sinon celui noté à la main, sinon null. */
  A.finance.solde = (q) => (q && q.actif ? { solde: q.solde, le: q.le, qonto: true } : A.compta.entreprise().banque);
  // Virements de Stripe vers la banque, une année à la fois, gardés jusqu'à « Actualiser ». { L, erreur } : une panne se dit, elle ne vide pas la page.
  async function versementsDe(an, force) {
    const K = (A.cache.versements = A.cache.versements || {}), auj = A.jourIso(), du = an + "-01-01", au = auj < an + "-12-31" ? auj : an + "-12-31"; if (K[an] && !force) return K[an]; if (du > auj) return { L: [] };
    if (await A.stripeEssai()) return (K[an] = { L: [] });   // virements d'essai
    try { const r = await fetch(A.SB_URL + "/functions/v1/paiement", { method: "POST", headers: { apikey: A.SB_KEY, Authorization: "Bearer " + (await A.jeton()), "Content-Type": "application/json" }, body: JSON.stringify({ action: "admin_versements", du, au }) });
      const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error === "PAIEMENT_FERME" ? "le paiement n'est pas branché" : j.error === "ACTION" || r.status === 400 && !j.error ? "la fonction « paiement » doit être mise à jour" : j.error || "Erreur " + r.status);
      return (K[an] = { L: j.versements || [], plus: !!j.plus }); }
    catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return { L: [], erreur: e.message }; }
  }
  A.finance.versements = async (du, au, force) => { const R = []; for (let a = Number(du.slice(0, 4)); a <= Number(au.slice(0, 4)); a++) R.push(await versementsDe(String(a), force)); return { L: R.flatMap((r) => r.L).filter((v) => v.arrivee >= du && v.arrivee <= au), erreur: (R.find((r) => r.erreur) || {}).erreur }; };
  let releve = null;
  async function carteVirements(z, an, qonto) {   // qonto : ses mouvements remplacent le relevé à charger
    let lu = await versementsDe(an); if (!z.isConnected) return; if (qonto) releve = qonto;
    const dessiner = () => {
      const versements = lu.erreur ? null : lu.L, R = versements ? rapprocher(versements, releve || []) : [], eur2 = (c) => (c == null ? "—" : eur(c)), tot = (k) => (versements || []).reduce((t, v) => t + (v[k] || 0), 0);
      z.innerHTML = '<div class="card"><div class="card-head"><h3>Rapprochement bancaire ' + esc(an) + '</h3><span class="sub">' + (versements && versements.length ? "frais Stripe prélevés : " + esc(eur(tot("frais"))) : "virements Stripe et relevé de la banque") + '</span></div>' +
        (versements ? (versements.length ? '<div class="tbl"><table><thead><tr><th>Arrivée</th><th class="right">Virement</th><th class="right">Encaissé</th><th class="right">Remboursé</th><th class="right">Frais Stripe</th><th>Banque</th></tr></thead><tbody>' +
          R.map((x) => x.v ? "<tr><td>" + esc(A.fmtD(x.v.arrivee)) + (x.v.statut !== "paid" ? " " + badge(x.v.statut === "in_transit" ? "en route" : x.v.statut, "orange") : "") + '</td><td class="num right"><b>' + esc(eur(x.v.montant)) + '</b></td><td class="num right">' + esc(eur(x.v.brut)) + " (" + x.v.paiements + ')</td><td class="num right">' + esc(eur2(x.v.remboursements || null)) + '</td><td class="num right">' + esc(eur(x.v.frais)) + "</td><td>" +
            (!releve ? '<span class="mut tiny">relevé non chargé</span>' : x.ligne ? badge("trouvé le " + A.fmtD(x.ligne.le), "green") : x.v.statut !== "paid" ? badge("pas encore arrivé", "gray") : badge("pas dans le relevé", "red")) + "</td></tr>"
            : '<tr><td>' + esc(A.fmtD(x.ligne.le)) + '</td><td class="num right">' + esc(eur(x.ligne.v)) + '</td><td colspan="3" class="tiny">' + esc(x.ligne.lib) + "</td><td>" + badge("crédit Stripe sans virement connu", "orange") + "</td></tr>").join("") +
          '<tr><td><b>Total</b></td><td class="num right"><b>' + esc(eur(tot("montant"))) + '</b></td><td class="num right">' + esc(eur(tot("brut"))) + '</td><td class="num right">' + esc(eur(tot("remboursements"))) + '</td><td class="num right">' + esc(eur(tot("frais"))) + "</td><td></td></tr></tbody></table></div>"
          : '<p class="vide">Aucun virement Stripe sur la période.</p>') : '<p class="mut">Virements Stripe illisibles : ' + esc(lu.erreur) + ".</p>") + (lu.plus ? '<p class="mut">Plus de 100 virements : seuls les 100 premiers sont affichés.</p>' : "") +
        '<div class="row cx-pied"><button class="btn sm" id="viLire">Relire les virements</button>' + (qonto ? '<span class="mut tiny">comparé aux mouvements lus chez Qonto</span>' : '<label class="btn sm">Charger le relevé bancaire (CSV)<input type="file" id="viCsv" accept=".csv,text/csv,.txt" hidden></label>') + (releve && !qonto ? '<span class="mut tiny">' + releve.length + " ligne(s) lues, gardées dans cette page seulement</span>" : "") + "</div></div>";
      z.querySelector("#viLire").onclick = async (e) => { e.target.disabled = true; try { lu = await versementsDe(an, true); dessiner(); if (lu.erreur) toast("Virements illisibles : " + lu.erreur, "err"); } catch (x) { A.erreur(x); } };
      if (!qonto) z.querySelector("#viCsv").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; releve = lireReleve(await f.text()); if (!releve.length) A.toast("Aucune ligne reconnue : il faut une date et un montant par ligne", "err"); dessiner(); };
    };
    dessiner();
  }


  // ---------- Présentation commune des pages de comptabilité : 3 tailles de texte, une phrase qui dit le résultat, puis le détail ----------
  if (typeof document !== "undefined" && document.head) { const h = document.querySelector(".top"); if (h && window.ResizeObserver) new ResizeObserver(() => document.documentElement.style.setProperty("--ct-h", h.offsetHeight + "px")).observe(h); }   // absent dans les essais sans navigateur
  A.compta.chiffres = (L) => '<div class="ct-ch">' + L.map((x) => "<div><span>" + esc(x.l) + "</span><b" + (x.c ? ' style="color:var(--' + x.c + ')"' : "") + ">" + esc(x.v) + "</b><span>" + (x.d || "") + "</span></div>").join("") + "</div>";

  // ---------- Abonnements et services : une vraie liste, modifiable, avec les échéances ----------
  // Départ : INBOX/RETOURS-ADMIN-2026-12-26/COUTS.md (montants TTC prudents, 1 $ = 0,90 € + 20 %). Rien n'est marqué « payé » d'office : c'est Clément qui le dit.
  // Rangement : réglage « admin.services » { liste: [{ id, nom, poste, rythme, montant (centimes), etat, prochaine, lien, note }] }.
  const RYTHMES = { mois: "chaque mois", an: "chaque année", une: "une fois" }, ETATS = { paye: "payé", prevu: "prévu", arrete: "arrêté" };
  const DEPART = [["Supabase", "Hébergement", "mois", 2700, "https://supabase.com/dashboard", "Base de données et comptes, 25 $"], ["Cloudflare", "Hébergement", "mois", 540, "https://dash.cloudflare.com", "App, site et REF CLIPS en ligne, 5 $"], ["Resend", "Hébergement", "mois", 2160, "https://resend.com", "Envoi des mails, 20 $"], ["GitHub", "Outils et logiciels", "mois", 864, "https://github.com", "Code et contrôles, 8 $"],
    ["Pennylane", "Comptable et juridique", "mois", 2880, "https://app.pennylane.com", "Factures et comptabilité, 24 € HT"], ["Anthropic (IA de l'app)", "Intelligence artificielle", "mois", 1500, "https://console.anthropic.com", "À l'usage, entre 3 et 15 €"], ["Téléphone dédié", "Téléphone et internet", "mois", 500, "", "Estimation"], ["Compte bancaire", "Banque et Stripe", "mois", 1000, "", "Entre 0 et 10 €"], ["IONOS (nom de domaine)", "Hébergement", "mois", 100, "https://www.ionos.fr", "Environ 12 € par an"],
    ["Assurance RC pro", "Assurance", "an", 25000, "", "Devis à demander, entre 100 et 250 €"], ["Apple Developer", "Outils et logiciels", "an", 10692, "https://developer.apple.com/account", "99 $"],
    ["Expert-comptable, une heure", "Comptable et juridique", "une", 15000, "", "Estimation, entre 100 et 150 €"], ["Médiateur de la consommation", "Formalités", "une", 5000, "", "Pour 3 ans, entre 30 et 50 €"], ["Google Play", "Outils et logiciels", "une", 2700, "https://play.google.com/console", "25 $"], ["Marque à l'INPI", "Formalités", "une", 27000, "https://www.inpi.fr", "Un nom, 3 classes"],
    ["Publicités de lancement", "Publicité", "une", 30000, "", "Budget de départ"], ["Sifflets Fox 40 (12)", "Achats boutique", "une", 6300, "", "Environ 63 €"], ["Éco-contribution textile", "Formalités", "une", 3300, "", "Environ 33 €"]].map((x, i) => ({ id: "s" + (i + 1), nom: x[0], poste: x[1], rythme: x[2], montant: x[3], etat: "prevu", prochaine: "", lien: x[4], note: x[5] }));
  const lireServices = async () => { const v = await A.compta.lireCle("admin.services"); return v && Array.isArray(v.liste) ? v.liste : DEPART.map((x) => Object.assign({}, x)); };
  const POSTES = () => ["Achats boutique", "Envois de colis"].concat(A.compta.CATS);
  /** La date suivante, au même jour ; un 31 devient le dernier jour du mois. Une dépense « une fois » n'en a pas. */
  const suivante = (jour, rythme) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(jour || "") || !["mois", "an"].includes(rythme)) return ""; const [a, m, j] = jour.split("-").map(Number), y = rythme === "an" ? a + 1 : m === 12 ? a + 1 : a, mm = rythme === "an" ? m : m === 12 ? 1 : m + 1; return y + "-" + String(mm).padStart(2, "0") + "-" + String(Math.min(j, new Date(Date.UTC(y, mm, 0)).getUTCDate())).padStart(2, "0"); };
  /** Coût d'une année par poste (centimes), sans les services arrêtés. */
  const parPoste = (S, an) => { const P = {}; S.filter((x) => x.etat !== "arrete" && (x.rythme !== "une" || !x.prochaine || x.prochaine.startsWith(String(an)))).forEach((x) => (P[x.poste] = (P[x.poste] || 0) + x.montant * (x.rythme === "mois" ? 12 : 1))); return P; };
  /** Les abonnements en chiffres (centimes par mois ; un abonnement à l'année compte pour un douzième). prochain : le premier paiement noté. */
  const resumeServices = (S, auj) => { const par = (e) => Math.round(S.filter((x) => x.etat === e && x.rythme !== "une").reduce((t, x) => t + x.montant / (x.rythme === "an" ? 12 : 1), 0)); return { paye: par("paye"), prevu: par("prevu"), n: S.filter((x) => x.etat === "paye" && x.rythme !== "une").length, prochain: S.filter((x) => x.etat === "paye" && x.prochaine && x.prochaine >= auj).sort((a, b) => a.prochaine.localeCompare(b.prochaine))[0] || null }; };
  Object.assign(A.finance, { suivante, parPoste, DEPART, lireServices, resumeServices, ajouterService: async () => editerService(await lireServices()) });
  const enregistrerServices = async (S, mot) => { await A.compta.ecrireCle("admin.services", { liste: S }); toast(mot, "ok"); await A.rendus[A.courant() === "charges" ? "charges" : "services"](false); };
  function editerService(S, x) {
    const neuf = !x; x = x || { id: "s" + Date.now().toString(36), nom: "", poste: "Outils et logiciels", rythme: "mois", montant: 0, etat: "paye", prochaine: "", lien: "", note: "" };
    const sel = (n, L, v) => '<select name="' + n + '">' + L.map(([k, t]) => '<option value="' + esc(k) + '"' + (k === v ? " selected" : "") + ">" + esc(t) + "</option>").join("") + "</select>";
    A.dialogue(neuf ? "Ajouter un abonnement" : x.nom, '<form class="dlg-f" id="svF" novalidate><label>Nom <input name="nom" maxlength="60" value="' + esc(x.nom) + '"></label><label>Montant, taxes comprises (€) <input name="montant" inputmode="decimal" maxlength="10" value="' + (x.montant ? String(x.montant / 100).replace(".", ",") : "") + '"></label><label>Payé ' + sel("rythme", Object.entries(RYTHMES), x.rythme) + "</label><label>État " + sel("etat", Object.entries(ETATS), x.etat) + "</label>" +
      '<label>Prochain paiement <input type="date" name="prochaine" value="' + esc(x.prochaine || "") + '"></label><label>Poste du budget ' + sel("poste", POSTES().map((p) => [p, p]), x.poste) + '</label><label>Adresse du site <input name="lien" type="url" maxlength="200" placeholder="https://" value="' + esc(x.lien || "") + '"></label><label>Note <input name="note" maxlength="120" value="' + esc(x.note || "") + '"></label><p class="err" role="alert" id="svE"></p><div class="row"><button class="btn pri">Enregistrer</button>' + (neuf ? "" : '<button type="button" class="btn danger" id="svX">Retirer de la liste</button>') + "</div></form>", (z) => {
      const f = z.querySelector("#svF"), err = (t) => { z.querySelector("#svE").textContent = t; };
      f.onsubmit = async (e) => { e.preventDefault(); const m = A.compta.euros(f.montant.value), lien = f.lien.value.trim(); if (!f.nom.value.trim()) return err("Écris le nom du service."); if (!Number.isInteger(m) || m < 0) return err("Montant : chiffres seulement, par exemple 12,90."); if (lien && !/^https:\/\/\S+$/.test(lien)) return err("L'adresse doit commencer par https://");
        const y = { id: x.id, nom: f.nom.value.trim(), poste: f.poste.value, rythme: f.rythme.value, montant: m, etat: f.etat.value, prochaine: f.prochaine.value, lien, note: f.note.value.trim() }, b = f.querySelector(".pri"); b.disabled = true;
        try { await enregistrerServices(neuf ? S.concat(y) : S.map((s2) => (s2.id === x.id ? y : s2)), "Enregistré ✓"); A.fermerDlg(); } catch (e2) { b.disabled = false; err(e2.message); } };
      const bx = z.querySelector("#svX"); if (bx) bx.onclick = async () => { try { A.fermerDlg(); if (!(await A.confirmer("Retirer " + x.nom + " ?", "Il sort de la liste et du budget proposé. Les factures déjà enregistrées restent.", "Retirer", true))) return; await enregistrerServices(S.filter((s2) => s2.id !== x.id), "Retiré"); } catch (e2) { toast(e2.message, "err"); } };
    });
  }
  A.rendus.services = async function (force) {
    const el = $("sec-services"); if (force) A.cache.config = null; if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture…</p>';
    const [S, dep] = await Promise.all([lireServices(), A.cache.depenses ? A.cache.depenses : sur(A.admin("compta.depenses.liste").then((j) => (A.cache.depenses = j.data || [])))]); if (A.courant() !== "services") return;
    const auj = A.jourIso(), som = (r, e) => S.filter((x) => x.rythme === r && (e ? x.etat === e : x.etat !== "arrete")).reduce((t, x) => t + x.montant, 0), paye = som("mois", "paye"), tout = som("mois"), an1 = tout * 12 + som("an"), retard = S.filter((x) => x.etat === "paye" && x.rythme !== "une" && x.prochaine && x.prochaine <= auj);
    const derniere = (x) => { const m = A.compta.nomF(x.nom).split(/[^a-z0-9]+/)[0]; return m.length < 3 ? null : (dep || []).filter((d) => d.statut !== "annule" && A.compta.nomF((d.fournisseur || "") + " " + d.quoi).includes(m)).sort((a, b) => String(b.le).localeCompare(String(a.le)))[0]; };
    const table = (r, titre) => { const L = S.filter((x) => x.rythme === r).sort((a, b) => (a.etat === "arrete") - (b.etat === "arrete") || b.montant - a.montant); if (!L.length) return "";
      return '<div class="card"><div class="card-head"><h3>' + titre + '</h3><span class="sub">' + esc(eur(som(r))) + ' au plus</span></div><div class="tbl"><table><thead><tr><th>Service</th><th>Poste</th><th>' + (r === "une" ? "Date prévue" : "Prochain paiement") + '</th><th>État</th><th class="right">Montant</th><th></th></tr></thead><tbody>' + L.map((x) => { const d = derniere(x);
        return "<tr" + (x.etat === "arrete" ? ' class="dp-an"' : "") + "><td>" + (x.lien ? '<a target="_blank" rel="noopener" href="' + esc(x.lien) + '"><b>' + esc(x.nom) + "</b></a>" : "<b>" + esc(x.nom) + "</b>") + '<br><small class="mut">' + esc(x.note || "") + (d ? (x.note ? ". " : "") + "Dernière facture : " + esc(A.fmtD(d.le)) : "") + "</small></td><td>" + esc(x.poste) + "</td><td>" + (x.prochaine ? esc(A.fmtD(x.prochaine)) + (retard.includes(x) ? " " + badge("facture attendue", "orange") : "") : '<span class="mut">à noter</span>') + "</td><td>" + badge(ETATS[x.etat] || x.etat, x.etat === "paye" ? "green" : "gray") + '</td><td class="num right"><b>' + esc(eur(x.montant)) + '</b></td><td class="dp-b"><button class="btn sm" data-svf="' + esc(x.id) + '">Ajouter la facture</button><button class="btn sm" data-sv="' + esc(x.id) + '">Modifier</button></td></tr>'; }).join("") + "</tbody></table></div></div>"; };
    el.innerHTML = '<div class="ct-tete"><span class="sp"></span><button class="btn pri" id="svPlus">Ajouter un abonnement</button></div><p class="ct-dit">' + (paye ? "Tu paies aujourd'hui <b>" + esc(eur(paye)) + "</b> par mois. " : "Aucun abonnement n'est encore marqué « payé ». ") + "Avec tout ce qui est prévu, compte au plus <b>" + esc(eur(tout)) + "</b> par mois, soit <b>" + esc(eur(an1)) + "</b> par an, plus " + esc(eur(som("une", "prevu"))) + " à payer une seule fois." + (retard.length ? " " + retard.length + " facture(s) attendue(s) : " + esc(retard.slice(0, 3).map((x) => x.nom).join(", ")) + "." : "") + "</p>" +
      table("mois", "Chaque mois") + table("an", "Chaque année") + table("une", "Une seule fois") + '<details class="card pli"><summary class="card-head"><h3>Où en sont les offres gratuites</h3><span class="sub">quand passer à l\'offre payante</span></summary><div id="svU"><p class="mut">Lecture…</p></div></details><p class="mut tiny">Montants en dollars convertis avec prudence : 1 $ = 0,90 €, plus 20 % de TVA. Les frais Stripe et les étiquettes Boxtal dépendent des ventes : ils sont dans les opérations.</p>';
    el.querySelector("#svPlus").onclick = () => editerService(S);
    el.querySelectorAll("[data-sv]").forEach((b) => (b.onclick = () => editerService(S, S.find((x) => x.id === b.dataset.sv))));
    el.querySelectorAll("[data-svf]").forEach((b) => (b.onclick = () => { const x = S.find((y) => y.id === b.dataset.svf);
      A.compta.nouvelleDepense({ quoi: x.nom, fournisseur: x.nom.replace(/\s*\(.*$/, ""), cat: POSTES().includes(x.poste) && x.poste !== "Achats boutique" ? x.poste : null, montant: x.montant || null, apres: async (id, le) => { const p = x.rythme === "une" ? x.prochaine : suivante(x.prochaine && x.prochaine > le ? x.prochaine : le, x.rythme); await enregistrerServices(S.map((y) => (y.id === x.id ? Object.assign({}, x, { etat: "paye", prochaine: p }) : y)), "Facture enregistrée" + (p ? ", prochain paiement le " + A.fmtD(p) : "") + " ✓"); } }); }));
    const U = await sur(A.cache.services ? Promise.resolve(A.cache.services) : A.rpcAdmin("rt_services_etat").then((x) => (A.cache.services = x))), z = $("svU"); if (!z) return;
    const J = U ? [["Base de données (Supabase)", U.db_mo, 500, "Mo"], ["Fichiers (Supabase)", U.storage_mo, 1024, "Mo"], ["Comptes actifs (Supabase)", U.mau_30j, 50000, ""], ["Adresses de réception (Cloudflare)", U.adresses_reception, 200, ""]] : [];
    z.innerHTML = J.length ? '<ul class="ct-l">' + J.map(([n, v, max, u]) => { const p = v == null ? null : Math.round((Number(v) / max) * 100); return "<li><div><b>" + esc(n) + "</b><small>" + (p == null ? "pas encore mesuré" : esc(Number(v).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " " + u + " sur " + max.toLocaleString("fr-FR") + " " + u) + (p >= 80 ? " : prends l'offre payante maintenant" : p >= 50 ? " : à surveiller" : " : large marge")) + '</small></div><div><span class="ct-j"><i class="' + (p >= 80 ? "r" : p >= 50 ? "o" : "") + '" style="width:' + Math.min(100, p || 0) + '%"></i></span></div></li>'; }).join("") + "</ul>" : '<p class="mut">Pas encore mesuré : le serveur ne répond pas.</p>';
  };
  if (A.aFaire) A.aFaire.ajouter({ id: "services", nom: "Comptabilité : abonnements", lire: async () => { const lim = A.jourIso(new Date(Date.now() + 7 * 864e5)); return (await lireServices()).filter((x) => x.etat === "paye" && x.rythme !== "une" && x.prochaine && x.prochaine <= lim).map((x) => ({ cle: "serv|" + x.id + "|" + x.prochaine, s: x.prochaine < A.jourIso() ? 2 : 3, t: x.nom + " : " + (x.prochaine < A.jourIso() ? "facture attendue" : "paiement le " + A.fmtD(x.prochaine)), d: eur(x.montant) + ", " + RYTHMES[x.rythme], l: "#services" })); } });

  // ---------- Budget : prévu, dépensé, reste, par poste ; et « si je dépense X » ----------
  // Rangement : réglage « admin.budget » { "2027": { "Publicité": 30000, … } } (centimes). Vide : le budget est proposé d'après les abonnements.
  let anB = String(new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0));   // en décembre, on prépare l'année suivante
  /** Une dépense de X (centimes) : ce qu'il reste, et combien d'abonnés Pro à la saison il faut en plus pour la rembourser (après Stripe et cotisations). */
  const simuler = (x, poste, B) => { const K = A.regle("admin.compta"), prix = A.compta.PRIX.pro.saison, net = prix - Math.round((prix * K.stripe_pct) / 100 + K.stripe_fixe * 100) - A.compta.cotisations({ m: 0, s: prix }), l = B.lignes.find((y) => y.poste === poste) || { prevu: 0, fait: 0 };
    return { postePrevu: l.prevu, restePoste: l.prevu - l.fait - x, resteTotal: B.prevu - B.fait - x, resultat: B.entre - B.fait - x, abonnes: net > 0 ? Math.ceil(x / net) : null, net }; };
  const lignesBudget = (prevus, O) => { const F = {}; O.L.filter((x) => x.compte < 700).forEach((x) => (F[x.poste] = (F[x.poste] || 0) - x.v)); const N = POSTES().concat(Object.keys(prevus), Object.keys(F)).filter((p, i, T) => T.indexOf(p) === i);
    const lignes = N.map((p) => ({ poste: p, prevu: prevus[p] || 0, fait: F[p] || 0 })); return { lignes, prevu: lignes.reduce((t, l) => t + l.prevu, 0), fait: lignes.reduce((t, l) => t + l.fait, 0), entre: O.entre }; };
  Object.assign(A.finance, { simuler, lignesBudget });
  A.rendus.budget = async function (force) {
    const el = $("sec-budget"); if (force) A.cache.config = null; if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture…</p>'; const voulu = anB;
    const [tous, S, O] = [await A.compta.lireCle("admin.budget"), await lireServices(), await operations(voulu + "-01-01", voulu + "-12-31", force)]; if (A.courant() !== "budget" || voulu !== anB) return;
    const pose = tous && tous[voulu], B = lignesBudget(pose || parPoste(S, voulu), O), an0 = new Date().getFullYear(), vus = B.lignes.filter((l) => l.prevu || l.fait), autres = B.lignes.filter((l) => !l.prevu && !l.fait), depasse = vus.filter((l) => l.fait > l.prevu), obj = (Number(A.regle("admin.compta").objectif) || 0) * 100;
    const ligne = (l) => { const p = l.prevu ? Math.round((l.fait / l.prevu) * 100) : l.fait ? 100 : 0; return "<tr><td><b>" + esc(l.poste) + '</b></td><td class="right"><input name="b" data-p="' + esc(l.poste) + '" inputmode="decimal" aria-label="Prévu, ' + esc(l.poste) + '" value="' + (l.prevu ? (l.prevu / 100).toFixed(l.prevu % 100 ? 2 : 0).replace(".", ",") : "") + '" placeholder="0"></td><td class="num right">' + esc(eur(l.fait)) + '</td><td class="num right"' + (l.fait > l.prevu ? ' style="color:var(--danger)"' : "") + "><b>" + esc(eur(l.prevu - l.fait)) + '</b></td><td><span class="ct-j" role="img" aria-label="' + p + ' % utilisés"><i class="' + (l.fait > l.prevu ? "r" : p >= 80 ? "o" : "") + '" style="width:' + Math.min(100, p) + '%"></i></span></td></tr>'; };
    const connus = Object.values(parPoste(S, voulu)).reduce((t, x) => t + x, 0), cotO = obj ? A.compta.cotisations({ m: 0, s: obj }) : 0, libre = obj - cotO - B.prevu;
    el.innerHTML = '<div class="ct-tete"><label class="chk">Année <select id="buAn">' + [an0 - 1, an0, an0 + 1].map((a) => "<option" + (String(a) === voulu ? " selected" : "") + ">" + a + '</option>').join("") + '</select></label><span class="sp"></span><button class="btn pri" id="buOk">Enregistrer le budget</button></div>' +
      A.compta.chiffres([{ l: "Prévu en " + voulu, v: eur(B.prevu), d: "soit " + esc(eur(B.prevu / 12)) + " par mois" }, { l: "Déjà dépensé", v: eur(B.fait), d: B.prevu ? Math.round((B.fait / B.prevu) * 100) + " % du budget" : "" }, { l: "Il te reste", v: eur(B.prevu - B.fait), c: B.fait > B.prevu ? "danger" : "", d: depasse.length ? depasse.length + " poste(s) dépassé(s) : " + esc(depasse.slice(0, 3).map((l) => l.poste).join(", ")) : "aucun poste dépassé" }, { l: "Déjà encaissé", v: eur(O.entre), d: obj ? Math.round((O.entre * 100) / obj) + " % de l'objectif" : "aucun objectif fixé" }]) +
      '<div class="card"><h3>Comment ce budget est fait</h3><ol class="bu-m"><li><b>Tes abonnements et services connus</b> : ' + esc(eur(connus)) + " en " + voulu + '. Ils viennent de l\'onglet <a href="#services">Abonnements</a>.</li><li><b>Ton objectif de recettes</b> : ' + (obj ? esc(eur(obj)) + ', moins ' + esc(eur(cotO)) + " de cotisations au taux des services." : "pas encore fixé.") + ' <a href="#config/admin.compta">' + (obj ? "Le changer" : "Le fixer") + "</a></li><li><b>Ce qu'il te resterait</b> : " + (obj ? "<b" + (libre < 0 ? ' class="err"' : "") + ">" + esc(eur(libre)) + "</b> pour toi, avant impôt." : "calculé dès que l'objectif est fixé.") + '</li></ol><p class="mut">' + (pose ? "Tu as enregistré ce budget. Il se change dans le tableau plus bas." : "C'est une <b>proposition</b> : corrige le tableau plus bas, puis enregistre.") + "</p></div>" +
      '<div class="card"><div class="card-head"><h3>Et si je dépense…</h3></div><div class="ct-sim"><label>Montant (€)<input id="siX" inputmode="decimal" maxlength="9" placeholder="300"></label><label>Pour<select id="siP">' + POSTES().map((p) => "<option" + (p === "Publicité" ? " selected" : "") + ">" + esc(p) + '</option>').join("") + '</select></label></div><p class="ct-dit" id="siR" role="status" style="margin:12px 0 0">Tape un montant : tu verras ce qu\'il reste, et combien d\'abonnés il faut pour le rembourser.</p></div>' +
      '<form class="card ct-b" id="buF"><div class="card-head"><h3>Par poste</h3><span class="sub">le prévu se modifie ici</span></div><div class="tbl"><table><thead><tr><th>Poste</th><th class="right">Prévu (€)</th><th class="right">Dépensé</th><th class="right">Reste</th><th>Utilisé</th></tr></thead><tbody>' + vus.map(ligne).join("") + "</tbody></table></div>" + (autres.length ? "<details><summary>Ajouter un autre poste (" + autres.length + ')</summary><div class="tbl"><table><tbody>' + autres.map(ligne).join("") + "</tbody></table></div></details>" : "") + "</form>";
    el.querySelector("#buAn").onchange = async (e) => { if ([...el.querySelectorAll("[data-p]")].some((i) => i.value !== i.defaultValue) && !(await A.confirmer("Changer d'année", "Les montants que tu viens de taper ne sont pas enregistrés : ils seront perdus.", "Changer sans enregistrer", true))) { e.target.value = voulu; return; } anB = e.target.value; A.rendus.budget(false).catch(A.erreur); };
    const sim = () => { const x = A.compta.euros($("siX").value), z = $("siR"); if (!$("siX").value.trim()) return; if (!Number.isInteger(x) || x <= 0) { z.textContent = "Montant : chiffres seulement, par exemple 300."; return; }
      const p = $("siP").value, r = simuler(x, p, B); z.innerHTML = (r.restePoste < 0 ? "<b>Tu dépasserais</b> le poste « " + esc(p) + " » de <b>" + esc(eur(-r.restePoste)) + "</b>" : "Il te resterait <b>" + esc(eur(r.restePoste)) + "</b> pour « " + esc(p) + " »") + " et " + esc(eur(r.resteTotal)) + " sur le budget de l'année. Recettes moins dépenses de " + voulu + " : <b>" + esc(eur(r.resultat)) + "</b>, avant cotisations. " + (r.abonnes ? "Pour rembourser cette dépense, il faut <b>" + r.abonnes + " abonné(s) Pro à la saison</b> de plus (" + esc(eur(r.net)) + " gardés sur chacun, après Stripe et cotisations)." : ""); };
    $("siX").oninput = sim; $("siP").onchange = sim;
    const enregistrer = async (e) => { if (e) e.preventDefault(); const V = {}; for (const i of el.querySelectorAll("[data-p]")) { if (!i.value.trim()) continue; const m = A.compta.euros(i.value); if (!Number.isInteger(m) || m < 0) { i.setAttribute("aria-invalid", "true"); i.focus(); return toast(i.dataset.p + " : chiffres seulement, par exemple 300", "err"); } if (m) V[i.dataset.p] = m; }
      const b = $("buOk"); b.disabled = true; try { await A.compta.ecrireCle("admin.budget", Object.assign({}, tous, { [voulu]: V })); toast("Budget " + voulu + " enregistré ✓", "ok"); await A.rendus.budget(false); } catch (x) { b.disabled = false; toast(x.message, "err"); } };
    $("buOk").onclick = () => enregistrer(); $("buF").onsubmit = enregistrer;
  };

  // ---------- Banque et trésorerie (le grand livre et la balance sont dans admin-journaux.js) ----------
  let an = String(new Date().getFullYear());
  /** Ce qu'il faut dire de la trésorerie, du plus grave au plus calme. x : { dispo (centimes ou null), garder, P (prévision) }. */
  const alerteTreso = (x) => { const creux = (x.P || []).find((m) => (m.fin == null ? m.reste : m.fin) < 0);
    if (x.dispo != null && x.dispo < x.garder) return ["urg", "Il manque " + eur(x.garder - x.dispo) + " pour payer l'URSSAF.", "Ne dépense plus rien tant que cette somme n'est pas revenue."];
    if (creux) return ["urg", creux.fin == null ? "En " + creux.mois + ", il sortirait plus qu'il n'entre." : "Le compte passerait sous zéro en " + creux.mois + ".", creux.fin == null ? "Il manquerait " + eur(-creux.reste) + " ce mois-là." : "Il manquerait " + eur(-creux.fin) + ". Repousse une dépense ou garde plus de côté."];
    if (x.dispo != null) return ["ok", "Tu peux compter sur " + eur(x.dispo - x.garder) + ".", "C'est ce qui reste une fois l'URSSAF mise de côté."];
    return ["info", "Note le solde de ton compte.", "Une fois par semaine suffit. La page te dira ce que tu peux vraiment dépenser."]; };
  A.finance.alerteTreso = alerteTreso;
  async function noterSolde(B) {
    const t = await A.saisir("Solde du compte bancaire", "Recopie le solde affiché par ta banque, en euros.", "1250,40", (x) => (Number.isInteger(A.compta.euros(x)) && x.trim() ? null : "Chiffres seulement, par exemple 1250,40."), "Enregistrer", B ? String(B.solde / 100).replace(".", ",") : ""); if (t == null) return;
    try { const ok = await A.compta.ecrireEntreprise({ banque: { solde: A.compta.euros(t), le: A.jourIso() } }); toast(ok ? "Solde enregistré ✓" : "Enregistré sur cet appareil seulement", "ok"); await A.rendus.finance(false); } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) return A.erreur(e); toast(e.message, "err"); }
  }
  /** Les mouvements du compte, chacun avec la vente, la charge ou le virement Stripe qui lui ressemble. */
  function carteMouvements(z, q, V, E) {
    const pieces = V.L.filter((v) => v.arrivee).map((v) => ({ le: v.arrivee, v: v.montant, lib: "Virement de Stripe" })).concat(E.filter((e) => e.compte !== 627 || e.d).map((e) => ({ le: e.le, v: e.v, lib: e.lib }))), L = proposer(q.mouvements, pieces), n = L.filter((x) => x.piece).length;
    if (!L.length) { z.innerHTML = '<div class="card"><h3>Mouvements du compte</h3><p class="mut">Aucun mouvement en ' + esc(an) + ".</p></div>"; return; }
    z.innerHTML = '<div class="card"><div class="card-head"><h3>Mouvements du compte</h3><span class="sub">' + n + " sur " + L.length + ' ressemblent à une vente ou à une charge</span></div><p class="mut">Même montant, à 7 jours près. C\'est une proposition : rien n\'est validé ni enregistré, et tes comptes ne changent pas.</p><div id="fiMvL"></div></div>';
    const etat = (x) => (x.piece ? "Ressemble à" : "Rien trouvé");
    A.tableau($("fiMvL"), [{ t: "Date", k: "le", r: (x) => esc(A.fmtD(x.le)) }, { t: "Libellé", k: "lib", r: (x) => esc(x.lib) }, { t: "Montant", k: "v", cl: "num right", r: (x) => "<b>" + esc(eur(x.v).replace("-", "−")) + "</b>" },
      { t: "Ressemble à", k: (x) => (x.piece ? x.piece.lib : ""), r: (x) => (x.piece ? badge("à vérifier", "orange") + " " + esc(x.piece.lib) + '<br><span class="mut tiny">du ' + esc(A.fmtD(x.piece.le)) + (x.autres ? ", " + x.autres + " autre(s) possible(s)" : "") + "</span>" : '<span class="mut">rien trouvé</span>') }],
      L, { chercher: "Trouver un mouvement", texte: (x) => x.lib + " " + (x.piece ? x.piece.lib : ""), cases: [{ t: "Sens", v: (x) => (x.v < 0 ? "Sorti" : "Entré") }, { t: "Proposition", v: etat }], vide: "Aucun mouvement pour ce choix." });
  }
  A.rendus.finance = async function (force) {
    const el = $("sec-finance"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture…</p>'; if (force) A.cache.config = null;
    const voulu = an, d = new Date(), cette = String(d.getFullYear()) === voulu, prec = String(Number(voulu) - 1), [{ E, source }, av, ent, faites, q] = await Promise.all([ecritures(voulu, force), cette ? ecritures(prec, false) : { E: [] }, A.compta.lireEntreprise(), A.compta.urssafFaites().catch(() => []), A.finance.qonto(voulu + "-01-01", voulu + "-12-31", force)]);   // la prévision de janvier à mars regarde aussi l'année d'avant (audit 13/12)
    const V = await A.finance.versements(prec + "-01-01", voulu + "-12-31", force); if (A.courant() !== "finance" || voulu !== an) return;
    const T = av.E.concat(E), res = E.reduce((t, e) => t + e.v, 0), chez = cette ? chezStripe(T, V) : null, B = A.finance.solde(q), il3 = new Date(d.getFullYear(), d.getMonth() - 3, 1).toLocaleDateString("sv-SE"), connu = T.some((e) => e.le >= il3 && e.le < A.jourIso().slice(0, 7) + "-01");
    const lu = (m) => { const n = ent.lumivel.nature; return n ? { [n]: A.compta.lumiMois(m) || 0 } : {}; }, M = {}; T.filter((e) => e.compte > 700).forEach((e) => { const x = M[e.le.slice(0, 7)] || (M[e.le.slice(0, 7)] = { cle: e.le.slice(0, 7), m: 0, s: 0, l: 0 }); x[e.compte === 707 ? "m" : "s"] += e.v; });
    Object.keys(ent.lumivel.mois).forEach((k) => { const n = ent.lumivel.nature; if (n) (M[k] = M[k] || { cle: k, m: 0, s: 0, l: 0 })[n] += ent.lumivel.mois[k]; });
    const creee = A.regle("admin.compta").creation, garder = aGarder(Object.values(M).filter((x) => !creee || x.cle >= creee.slice(0, 7)), A.compta.periodes(new Date(d.getFullYear() - 1, d.getMonth(), d.getDate()), new Date(d.getFullYear() + 1, d.getMonth(), d.getDate())), faites.map((x) => x.periode)), dispo = B ? B.solde + (chez || 0) : null;
    const P = cette && connu ? prevision(T, Date.now(), { n: 6, solde: dispo, autre: lu, periodes: A.compta.periodes }) : null, al = alerteTreso({ dispo, garder, P }), vieux = B && (Date.now() - Date.parse(B.le)) / 864e5 > 14;
    el.innerHTML = '<div class="ct-tete"><label class="chk">Année <select id="fiAn" aria-label="Année">' + [String(d.getFullYear()), String(d.getFullYear() - 1)].map((a) => "<option" + (a === an ? " selected" : "") + ">" + a + '</option>').join("") + '</select></label><span class="sp"></span>' + (q.actif ? "" : '<button class="btn pri" id="fiSolde">Noter le solde</button>') + "</div>" +
      (q.erreur ? A.encadre("info", "Qonto n'a pas pu être lu.", esc(q.erreur.charAt(0).toUpperCase() + q.erreur.slice(1)) + ". " + (B ? "Le solde affiché est celui que tu as noté." : 'Tu peux <a href="#connexions">voir la connexion</a>.')) : "") +
      (cette ? A.encadre(al[0], al[1], esc(al[2])) : "") +
      A.compta.chiffres([{ l: "Sur ton compte", v: B ? eur(B.solde) : "Pas noté", d: q.actif ? "lu chez Qonto à " + esc(new Date(q.le).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })) + (q.comptes.length > 1 ? ", " + q.comptes.length + " comptes" : "") : B ? "le " + esc(A.fmtD(B.le)) + (vieux ? ", à remettre à jour" : "") : '<a href="#connexions">Relier une banque</a>' }, { l: "Encore chez Stripe", v: chez == null ? "Pas mesuré" : eur(chez), d: chez == null ? (V.erreur ? "virements non lus" : "") : "estimé, avant virement" }, { l: "À garder pour l'URSSAF", v: eur(garder), d: "pas encore déclaré" + (ent.lumivel.nature ? "" : ", sans LUMIVEL") }, { l: "Vraiment disponible", v: dispo == null ? "Note le solde" : eur(dispo - garder), c: dispo != null && dispo < garder ? "danger" : "", d: "compte et Stripe, moins l'URSSAF" }]) +
      '<div class="card"><div class="card-head"><h3>Les six prochains mois</h3><span class="sub">estimation, d\'après la moyenne des trois derniers mois</span></div>' + (P ? (P.every((x) => x.fin >= 0 && x.fin != null) ? A.VZ.aire([{ nom: "Argent à la fin du mois", v: P.map((x) => Math.round(x.fin / 100)) }], P.map((x) => x.mois.split(" ")[0]), { type: "barres", u: "\u00a0€" }) : "") +
        '<div class="tbl"><table class="fi-tr"><thead><tr><th>Mois</th><th class="right">Reste habituel</th><th class="right">URSSAF à payer</th><th class="right">' + (P[0].fin == null ? "Il resterait" : "Fin de mois") + '</th></tr></thead><tbody>' + P.map((x) => { const f = x.fin == null ? x.reste : x.fin; return "<tr><td>" + esc(x.mois) + '</td><td class="num right">' + esc(eur(x.flux).replace("-", "−")) + '</td><td class="num right">' + (x.coti ? "−" + esc(eur(x.coti)) : '<span class="mut">aucune</span>') + '</td><td class="num right"><b' + (f < 0 ? ' class="err"' : "") + ">" + esc(eur(f)) + "</b></td></tr>"; }).join("") + "</tbody></table></div>" + '<p class="mut">' + (P[0].fin == null ? "Sans solde noté, chaque ligne montre un mois seul, pas ce qu'il y aura sur le compte. " : "") + "Compté avec la marque Referee Tracker" + (ent.lumivel.nature ? ". Les recettes LUMIVEL ne sont comptées que pour l'URSSAF." : " seule.") + "</p>" : '<p class="mut">' + (cette ? "Elle s'affichera après un premier mois complet d'activité." : "Elle se fait sur l'année en cours.") + "</p>") + "</div>" +
      '<details class="card pli"><summary class="card-head"><h3>Vérifier les virements de Stripe</h3><span class="sub">avec ' + (q.actif ? "les mouvements lus chez Qonto" : "le relevé de ta banque") + '</span></summary><div id="fiVir"><p class="mut">Lecture des virements…</p></div></details>' + (q.actif ? '<div id="fiMv"></div>' : "") +
      '<p class="mut tiny">Entrées moins sorties en ' + esc(voulu) + " : " + esc(E.length ? eur(res) : "rien d'enregistré") + ", avant cotisations et impôt. Source des recettes : " + esc(source) + ".</p>";
    carteVirements($("fiVir"), an, q.actif && q.mouvements).catch(A.erreur);   // b236
    if (q.actif) carteMouvements($("fiMv"), q, V, T); else $("fiSolde").onclick = () => noterSolde(B);
    $("fiAn").onchange = (e) => { an = e.target.value; A.rendus.finance(false).catch(A.erreur); };
  };
});
