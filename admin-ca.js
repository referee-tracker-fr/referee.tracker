/* Chiffre d'affaires (b230, décision D27) : tableau de bord par mois et par saison, livre des recettes (factures et avoirs), charges, URSSAF.
   Lecture seule. Tout passe par A.comptaSource : aujourd'hui Stripe (livre de la fonction « paiement ») et la base ; demain la plateforme
   de facturation électronique agréée (piste Pennylane, pas encore choisie), qui PRIME : elle portera factures, e-reporting et livre des recettes.
   Pour la brancher : écrire une autre source avec les mêmes fonctions (recettes(du, au), abonnes()), la page ne change pas. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, bq, VZ } = A, eur = (c) => bq.eurC(Math.round(Number(c) || 0));
  const COLS = [["essentiel", "Essentiel"], ["pro", "Pro"], ["elite", "Élite"], ["clips", "REF CLIPS"], ["fondateur", "Fondateur"], ["soutien", "Soutien"], ["otm", "OTM Tracker"], ["boutique", "Boutique"], ["apple", "App Store"], ["retour", "Remboursements et avoirs"], ["autre", "Autre"]];
  // Nature d'une ligne du livre → colonne. L'ordre compte : « Élite (REF CLIPS inclus) » est Élite, « Pro + Option REF CLIPS » est Pro.
  function categorie(nature, v, m) {
    const n = String(nature || "").toLowerCase();
    if (v < 0 || /contestation|litige/.test(n)) return "retour";
    if (/app store|apple/.test(n)) return "apple";   // b249 : ventes via l'App Store (prix TTC payé par le client)
    if (m === true || (m == null && /marchandise/.test(n))) return "boutique";   // b278 : m = l'activité dite par le livre (true = marchandise)
    if (/fondateur/.test(n)) return "fondateur";
    if (/élite|elite/.test(n)) return "elite";
    if (/(^|[^a-z])pro([^a-z]|$)/.test(n)) return "pro";
    if (/essentiel/.test(n)) return "essentiel";
    if (/clips/.test(n)) return "clips";
    if (/otm/.test(n)) return "otm";   // b262 : formule OTM Tracker à l'unité, comptée à part
    if (/soutien/.test(n)) return "soutien";
    return "autre";
  }
  // Une facture « Pro + Soutien » arrive en une seule ligne du livre : le soutien reste dans la formule tant que la fonction « paiement »
  // ne renvoie pas le détail par ligne de facture (champ « detail », voir JOURNAL du 19/12/2026).
  const mele = (nature) => /soutien/i.test(nature) && categorie(nature, 1) !== "soutien";
  const jourFr = (d) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(String(d || "")); return m ? m[3] + "-" + m[2] + "-" + m[1] : String(d || "").slice(0, 10); };

  // ---------- Source des chiffres (D27 : remplaçable) ----------
  // shortcut: Stripe + base en attendant la plateforme agréée ; la remplacer par une lecture de son API dès que le compte existe.
  const sourceStripe = {
    nom: "Stripe (fonction paiement) et base",
    async recettes(du, au) {
      try {
        const j = await A.livreJson(du, au);
        const L = Array.isArray(j.detail) ? j.detail.map((x) => ({ jour: jourFr(x.date), ref: x.reference || "", client: x.client || "", nature: x.nature || "", mode: x.mode || "", m: A.compta.estM(x.activite, x.nature), v: Math.round(Number(x.montant) * 100) || 0 }))
          : A.finance.lignesLivre(j.csv).map((x) => ({ jour: x.le, ref: x.ref, client: x.tiers, nature: x.nature, mode: x.mode, m: x.compte === 707, v: x.v }));
        return { L, stripe: true, apple: j.apple === true };   // b249 : la fonction paiement dit si la vue des ventes Apple est branchée
      } catch (e) {
        if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e;
        const P = await A.docs.pieces(false), dans = (p) => { const j = A.docs.jourParis(p.le); return j >= du && j <= au; };   // sans Stripe : la boutique seule
        return { stripe: false, L: P.L.filter((p) => (p.t === "CMD" || p.t === "AV") && dans(p)).map((p) => ({ jour: A.docs.jourParis(p.le), ref: p.n + " · " + p.ref, client: p.tiers, nature: p.t === "AV" ? "Avoir (vente de marchandises)" : "Vente de marchandises", v: p.montant })) };
      }
    },
    abonnes: () => A.lireAbos(),
  };
  // b276 (audit de l'argent du 25/12, défauts 5 et 6) — Stripe RESTE la source du livre des recettes et de l'URSSAF. Poser la clé Pennylane
  // ne change plus rien tout seul (avant : la page basculait d'un coup et affichait 0 € tant que Pennylane était vide). Pennylane ne sert
  // qu'à comparer, et seulement si le réglage « Comparer avec Pennylane » est coché : ses lignes reviennent à part, dans « comparaison ».
  const sourcePennylane = {
    nom: "Stripe (fonction paiement) et base", actif: null,
    async recettes(du, au) {
      const R = await sourceStripe.recettes(du, au); this.nom = sourceStripe.nom;
      if (((A.regle && A.regle("admin.compta")) || {}).comparer_pennylane !== true || this.actif === false) return R;
      try { const j = await A.admin("compta.pennylane", { du, au }); this.actif = j.actif === true;
        if (j.actif) R.comparaison = { nom: "Pennylane", total: (j.lignes || []).reduce((t, x) => t + (Math.round(Number(x.montant) * 100) || 0), 0), n: (j.lignes || []).length }; }
      catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; if (/Action inconnue/.test(e.message)) this.actif = false; else R.panne = e.message; }
      return R;
    },
    abonnes: () => A.lireAbos(),
  };
  A.comptaSources = { stripe: sourceStripe, pennylane: sourcePennylane };
  A.comptaSource = A.comptaSource || sourcePennylane;

  // ---------- Calculs (sans affichage, testés par tests/ca.test.js) ----------
  // Périodes : saison du 1er septembre au 31 août, ou année civile (celle de l'URSSAF).
  function periode(cle) {
    const [t, a] = cle.split(":"), n = Number(a), mois = [];
    const d0 = t === "saison" ? [n, 8] : [n, 0];
    for (let i = 0; i < 12; i++) { const x = new Date(d0[0], d0[1] + i, 1); mois.push(x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0")); }
    return { cle, du: mois[0] + "-01", au: t === "saison" ? (n + 1) + "-08-31" : n + "-12-31", mois, nom: t === "saison" ? "saison " + n + "-" + (n + 1) : "année " + n };
  }
  function tableau(L, mois) {
    const T = mois.map((m) => Object.assign({ m, total: 0 }, Object.fromEntries(COLS.map((c) => [c[0], 0]))));
    let soutienMele = 0;
    L.forEach((x) => { const r = T.find((t) => t.m === x.jour.slice(0, 7)); if (!r) return; const c = categorie(x.nature, x.v, x.m); r[c] += x.v; r.total += x.v; if (mele(x.nature)) soutienMele++; });
    const tot = Object.assign({ m: "Total", total: 0 }, Object.fromEntries(COLS.map((c) => [c[0], 0]))); T.forEach((r) => { COLS.forEach((c) => (tot[c[0]] += r[c[0]])); tot.total += r.total; });
    return { T, tot, soutienMele };
  }
  // Abonnés : payants et essais à ce jour ; résiliations et rétractations datées dans la période.
  // Une rétractation coupe l'accès le jour même (payee_jusqu_au = resilie_le, fonction « paiement ») ; une résiliation le garde jusqu'à la fin payée.
  function abonnes(liste, du, au, maintenant) {
    const ms = (d) => (d ? new Date(d).getTime() : NaN), now = maintenant || Date.now(), dans = (d) => { const j = d ? new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }) : ""; return j >= du && j <= au; };
    const retr = (a) => a.etat === "resilie" && Math.abs(ms(a.payee_jusqu_au) - ms(a.resilie_le)) < 36e5;
    const L = liste || [], payes = L.filter((a) => a.formule && (a.etat === "actif" || (a.etat === "resilie" && ms(a.payee_jusqu_au) > now)));
    return { payes: payes.length, parFormule: COLS.slice(0, 5).map((c) => [c[1], payes.filter((a) => a.formule === c[0]).length]), essais: L.filter((a) => a.etat === "essai" && ms(a.essai_fin) > now).length,
      resiliations: L.filter((a) => a.etat === "resilie" && !retr(a) && dans(a.resilie_le)).length, retractations: L.filter((a) => retr(a) && dans(a.resilie_le)).length };
  }
  A.ca = { categorie, periode, tableau, abonnes };

  // ---------- Page ----------
  const auj = new Date(), saisonEnCours = auj.getMonth() >= 8 ? auj.getFullYear() : auj.getFullYear() - 1;
  const CHOIX = [periode("saison:" + saisonEnCours), periode("saison:" + (saisonEnCours - 1)), periode("annee:" + auj.getFullYear()), periode("annee:" + (auj.getFullYear() - 1))];
  let choix = CHOIX[0].cle, cherche = "", type = "";
  const lire = async (du, au, force) => { A.cache.ca = (!force && A.cache.ca) || {}; const k = du + "|" + au; return A.cache.ca[k] || (A.cache.ca[k] = await A.comptaSource.recettes(du, au)); };
  const nomMois = (m) => new Date(m + "-15").toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  const moisCourt = (m) => m.slice(5, 7) + "/" + m.slice(0, 4);   // b269 : « 12/2026 » dans les bulles (retour du 24/12)

  A.SECTIONS.ca = "Chiffre d'affaires";
  // b262 (retours de Clément : « la partie argent, comme s'il y avait un DAF ») — une lecture, trois pages :
  // Vue d'ensemble (activité, rentabilité, obligations), Recettes (mois par mois, livre), Charges (URSSAF, par poste, dépenses notées).
  const FI_PAGES = ["ca", "recettes", "charges"];
  A.SECTIONS.recettes = "Recettes"; A.SECTIONS.charges = "Charges";
  A.rendus.ca = (force) => dessinerFinance("ca", force);
  A.rendus.recettes = (force) => dessinerFinance("recettes", force);
  A.rendus.charges = (force) => dessinerFinance("charges", force);
  async function dessinerFinance(page, force) {
    const el = $("sec-" + page), relire = () => A.rendus[page](false).catch(A.erreur); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture des recettes…</p>';
    const P = CHOIX.find((p) => p.cle === choix), voulu = choix, K = A.regle("admin.compta"), E = A.compta.echeance(new Date());
    // Période à déclarer : le trimestre (ou le mois) qui finit avant le mois de l'échéance.
    const n = K.rythme === "mois" ? 1 : 3, fin = new Date(E.le.getFullYear(), E.le.getMonth(), 0), deb = new Date(fin.getFullYear(), fin.getMonth() - n + 1, 1), iso = (d) => d.toLocaleDateString("sv-SE");
    const [R, U, b, dep, Rd, PL] = await Promise.all([lire(P.du, P.au, force), A.comptaSource.abonnes(), bq.charger(false).catch(() => null), A.cache.depenses ? Promise.resolve(A.cache.depenses) : A.admin("compta.depenses.liste").then((j) => (A.cache.depenses = j.data || []), () => null), lire(iso(deb), iso(fin), false), A.compta.etatPlafonds ? A.compta.etatPlafonds(new Date().getFullYear()).catch(() => []) : []]);
    if (A.courant() !== page || voulu !== choix) return;
    FI_PAGES.forEach((p) => { if (p !== page) $("sec-" + p).innerHTML = ""; });
    const { T, tot, soutienMele } = tableau(R.L, P.mois), S = abonnes(U && U.liste, P.du, P.au), dansP = (d) => { const j = d ? A.docs.jourParis(d) : ""; return j >= P.du && j <= P.au; };
    const colsVues = COLS.filter((c) => c[0] !== "autre" || tot.autre);
    // Charges de la période : Stripe (estimé d'après Paramètres › Comptabilité), Boxtal (étiquettes), fournisseurs, dépenses notées par catégorie.
    const stripe = R.L.filter((x) => x.v > 0).reduce((t, x) => t + Math.round(x.v * K.stripe_pct / 100 + K.stripe_fixe * 100), 0);
    const C = (b && b.commandes) || [], boxtal = C.filter((c) => c.cout_envoi != null && dansP(c.expediee_le || c.cree_le)).reduce((t, c) => t + Number(c.cout_envoi), 0);
    const fourn = ((b && b.achats) || []).filter((a) => a.statut !== "annule" && a.cout != null && dansP(a.cree_le)).reduce((t, a) => t + Number(a.cout), 0);
    const parCat = {}; (dep || []).filter((d) => d.le >= P.du && d.le <= P.au && A.compta.compte(d)).forEach((d) => (parCat[d.cat] = (parCat[d.cat] || 0) + Number(d.montant)));
    const charges = [["Stripe (frais estimés)", stripe], ["Boxtal (étiquettes)", boxtal], ["Fournisseurs", fourn]].concat(Object.entries(parCat)), totCh = charges.reduce((t, x) => t + x[1], 0);
    // Charges mois par mois (mêmes postes), pour la courbe « recettes et charges ».
    const moisDe = (d) => (d ? A.docs.jourParis(d) : "").slice(0, 7), chMois = P.mois.map((m) => Math.round(
      R.L.filter((x) => x.v > 0 && x.jour.slice(0, 7) === m).reduce((t, x) => t + Math.round(x.v * K.stripe_pct / 100 + K.stripe_fixe * 100), 0) +
      C.filter((c) => c.cout_envoi != null && moisDe(c.expediee_le || c.cree_le) === m).reduce((t, c) => t + Number(c.cout_envoi), 0) +
      ((b && b.achats) || []).filter((a) => a.statut !== "annule" && a.cout != null && moisDe(a.cree_le) === m).reduce((t, a) => t + Number(a.cout), 0) +
      (dep || []).filter((d) => String(d.le).slice(0, 7) === m && A.compta.compte(d)).reduce((t, d) => t + Number(d.montant), 0)));
    const g = { m: 0, s: 0 }; Rd.L.forEach((x) => { g[(x.m != null ? x.m : /marchandise/i.test(x.nature)) ? "m" : "s"] += x.v; });
    const coti = A.compta.cotisations(g, iso(fin));
    const vues = R.L.filter((x) => (!type || (type === "f" ? x.v > 0 : x.v < 0)) && (!cherche || (x.client + " " + x.ref + " " + x.nature).toLowerCase().includes(cherche))).sort((x, y) => y.jour.localeCompare(x.jour));
    const cel = (v) => '<td class="num right">' + (v ? esc(eur(v)) : '<span class="mut">—</span>') + "</td>";

    el.innerHTML = '<div class="toolbar"><label class="chk">Période <select id="caP">' + CHOIX.map((p) => '<option value="' + p.cle + '"' + (p.cle === choix ? " selected" : "") + ">" + esc(p.nom) + "</option>").join("") + '</select></label><button class="btn pri sm" id="caDep" type="button">+ Noter une dépense</button><span class="sp"></span><span class="mut tiny">Source : '  + esc(A.comptaSource.nom) + ". Lecture seule.</span></div>" +
      '<p class="fi-etat">' + (R.stripe ? '<span class="badge green">Stripe relié</span>' : '<span class="badge red">Stripe pas branché : boutique seule</span>') + (R.panne ? ' <span class="badge red">Pennylane en panne</span>' : R.comparaison ? (() => { const livre = R.L.reduce((t, x) => t + x.v, 0), ec = R.comparaison.total - livre; return ' <span class="badge ' + (ec ? "orange" : "green") + '">Pennylane : ' + (ec ? "écart de " + esc(eur(Math.abs(ec))) + " avec le livre" : "même total que le livre") + "</span>"; })() : ' <span class="badge">Pennylane : pas comparé</span>') + (R.apple ? ' <span class="badge green">App Store relié</span>' : ' <span class="badge">App Store : pas encore branché</span>') + (U ? "" : ' <span class="badge">abonnés : base de la vente pas installée</span>') + "</p>" +
      '<div data-fi="ca">' + (E.dans <= 30 ? '<div class="ensuite' + (E.dans <= 10 ? " urg" : "") + '"><div><b>Et maintenant : ' + esc(E.quoi) + ".</b><span>Avant le " + esc(E.le.toLocaleDateString("fr-FR")) + " · services " + esc(eur(g.s)) + " · marchandises " + esc(eur(g.m)) + " · cotisations estimées " + esc(eur(coti)) + '</span></div><a class="btn pri" href="#compta">Déclarer ›</a></div>' : "") +
      (() => { const abo = (r) => r.essentiel + r.pro + r.elite + r.fondateur + r.soutien, ben = tot.total - totCh;
        return VZ.kpis([
          { l: "Chiffre d'affaires", v: eur(tot.total), serie: T.map((r) => r.total / 100), c: "#257de0", pied: "retours " + eur(tot.retour) },
          { l: "Abonnements", v: eur(abo(tot) + tot.clips + tot.apple), serie: T.map((r) => (abo(r) + r.clips + r.apple) / 100), c: "#7C3AED", pied: (U ? S.payes + " abonnés payants · " + S.essais + " essais" : "abonnés non lus") + (tot.apple ? " · App Store " + eur(tot.apple) : ""), lien: "#abos" },
          { l: "Boutique", v: eur(tot.boutique), serie: T.map((r) => r.boutique / 100), c: "#f47230", pied: C.filter((c) => dansP(c.cree_le)).length + " commande(s)", lien: "#boutique" },
          { l: "Charges", v: eur(totCh), serie: chMois.map((v) => v / 100), c: "#D92D20", pied: tot.total > 0 ? Math.round((totCh * 100) / tot.total) + " % du chiffre d'affaires" : "", lien: "#charges" },
          { l: "Bénéfice estimé", v: eur(ben), c: ben >= 0 ? "#16A34A" : "#D92D20", pied: tot.total > 0 ? "marge " + Math.round((ben * 100) / tot.total) + " %" : "avant cotisations URSSAF", lien: "#charges" }]); })() +
      '<div class="fi-3"><div class="card"><div class="card-head"><h3>D\'où vient l\'argent</h3><span class="sub">' + esc(P.nom) + (tot.retour < 0 ? " · remboursé " + esc(eur(-tot.retour)) + ", reste " + esc(eur(tot.total)) : "") + "</span></div>" +
      VZ.anneau([["Referee Tracker", tot.essentiel + tot.pro + tot.elite + tot.fondateur + tot.soutien, "#257de0"], ["OTM Tracker", tot.otm, "#0FB5AE"], ["REF CLIPS", tot.clips, "#f2a600"], ["App Store", tot.apple, "#64748B"], ["Boutique", tot.boutique, "#f47230"], ["Autre", tot.autre, "#94A3B8"]].filter((x) => x[1] > 0).map(([l, v, c]) => ({ l: l + " · " + eur(v), v, c })), eur(Math.max(0, tot.total - Math.min(0, tot.retour || 0))), "recettes") + "</div>" +
      '<div class="card"><div class="card-head"><h3>Recettes et charges par mois</h3><span class="sub">ce qui rentre, ce qui sort</span></div>' + VZ.aire([{ nom: "Recettes", v: T.map((r) => Math.round(r.total / 100)), c: "#16A34A" }, { nom: "Charges", v: chMois.map((v) => Math.round(v / 100)), c: "#D92D20" }], T.map((r) => r.m.slice(5)), { h: 150 }) + "</div>" +
      (() => { const mc = new Date().toISOString().slice(0, 7), i = T.findIndex((r) => r.m === mc), a = i >= 0 ? T[i] : null, b = i > 0 ? T[i - 1] : null, ca0 = a ? a.total : 0, ca1 = b ? b.total : null, ch0 = i >= 0 ? chMois[i] || 0 : 0, ch1 = i > 0 ? chMois[i - 1] || 0 : null;
        const l = (nom, v, av, bas) => { const d = av == null ? null : v - av; return '<div class="rp-l"><span class="rp-n">' + nom + "</span><b>" + esc(eur(v)) + '</b><span class="rp-a">' + (av == null ? "" : "mois d'avant " + esc(eur(av))) + '</span><span class="rp-e">' + (d ? A.badge((d > 0 ? "↑ " : "↓ ") + eur(Math.abs(d)), (d > 0) === !bas ? "green" : "orange") : "") + "</span></div>"; };
        return '<div class="card"><div class="card-head"><h3>Ce mois-ci</h3><span class="sub">' + esc(moisCourt(mc)) + ", face au mois d'avant</span></div>" + (a ? l("Recettes", ca0, ca1) + l("Charges", ch0, ch1, true) + l("Résultat", ca0 - ch0, ca1 == null ? null : ca1 - ch1) : '<p class="vide">Ce mois n\'est pas dans la période choisie.</p>') + "</div>"; })() + "</div>" +
      // Santé : activité, rentabilité, obligations (les trois familles d'un tableau de bord de direction financière), en chiffres seulement.
      (() => { const faits = T.filter((r) => r.m <= new Date().toISOString().slice(0, 7)), fort = faits.slice().sort((x, y) => y.total - x.total)[0], faible = faits.filter((r) => r.total > 0).sort((x, y) => x.total - y.total)[0], nbC = C.filter((c) => dansP(c.cree_le) && !["remboursee", "contestee"].includes(c.statut)).length;
        const pl0 = PL.find((x) => x.nom === "Plafond micro, total"), pl = pl0 ? pl0.p : null, moy = faits.length ? tot.total / faits.length : 0;
        const st = (v, l, d, cl) => '<div class="tile ' + (cl || "") + '"><b>' + esc(v) + "</b><span>" + esc(l) + "</span>" + (d ? "<small>" + esc(d) + "</small>" : "") + "</div>";
        return '<div class="card"><div class="card-head"><h3>Santé financière</h3><span class="sub">' + esc(P.nom) + '</span></div><div class="tiles">' +
          st(fort && fort.total > 0 ? moisCourt(fort.m) : "—", "Meilleur mois", fort && fort.total > 0 ? eur(fort.total) : "", "green") + st(faible ? moisCourt(faible.m) : "—", "Mois le plus faible", faible ? eur(faible.total) : "", "gold") +
          st(eur(moy), "Recettes par mois", "moyenne sur " + faits.length + " mois") + st(nbC ? eur(tot.boutique / nbC) : "—", "Panier moyen", nbC + " commande(s)") +
          st(U ? String(S.payes) : "—", "Abonnés payants", U ? S.essais + " essai(s) en cours" : "base des abonnements pas installée") +
          st(pl == null ? "—" : pl + " %", "Plafond micro utilisé", pl == null ? "à régler dans Comptabilité" : "année " + new Date().getFullYear() + " · " + eur(pl0.v) + " sur " + eur(pl0.max), pl != null && pl >= (K.pl_alerte || 80) ? "red" : "") +
          st(eur(coti), "Cotisations à prévoir", E.quoi + " · avant le " + E.le.toLocaleDateString("fr-FR"), E.dans <= 10 ? "red" : "") + "</div></div>"; })() + "</div>" +
      '<div class="card" data-fi="recettes"><div class="card-head"><h3>Mois par mois</h3><button class="btn sm" id="caCsv">Exporter (CSV)</button></div><div class="tbl"><table><thead><tr><th>Mois</th>' + colsVues.map((c) => '<th class="right">' + esc(c[1]) + "</th>").join("") + '<th class="right">Total</th></tr></thead><tbody>' +
      T.concat([tot]).map((r) => "<tr><td>" + (r === tot ? "<b>Total</b>" : esc(nomMois(r.m))) + "</td>" + colsVues.map((c) => cel(r[c[0]])).join("") + '<td class="num right"><b>' + esc(eur(r.total)) + "</b></td></tr>").join("") + "</tbody></table></div>" +
      (soutienMele ? '<p class="mut tiny">' + soutienMele + " facture(s) mêlent formule et Soutien : le Soutien est compté dans la formule (détail par ligne de facture pas encore fourni par la fonction paiement).</p>" : "") + "</div>" +
      '<div class="grid-2" data-fi="charges"><div class="card"><div class="card-head"><h3>À déclarer à l\'URSSAF</h3>' + badge(E.dans === 0 ? "aujourd'hui" : "dans " + E.dans + " j", E.dans <= 10 ? "red" : E.dans <= 30 ? "orange" : "gray") + "</div><p><b>" + esc(E.quoi) + "</b>, avant le " + esc(E.le.toLocaleDateString("fr-FR")) + (fin > new Date() ? " · chiffres à ce jour, période pas finie" : "") + "</p>" +
        '<dl class="kv"><dt>Prestations de services</dt><dd>' + esc(eur(g.s)) + "</dd><dt>Ventes de marchandises</dt><dd>" + esc(eur(g.m)) + "</dd><dt>Cotisations estimées</dt><dd><b>" + esc(eur(coti)) + '</b></dd></dl><p class="mut tiny">' + (Rd.stripe ? "" : "Sans Stripe : boutique seule. ") + 'Taux à faire confirmer par l\'URSSAF. <a href="#compta">Plafonds et seuils de la micro-entreprise</a></p></div>' +
      '<div class="card"><div class="card-head"><h3>Charges, ' + esc(P.nom) + '</h3><span class="sub">' + esc(eur(totCh)) + '</span></div><table><tbody>' + charges.map((x) => "<tr><td>" + esc(x[0]) + "</td>" + cel(x[1]) + "</tr>").join("") + '</tbody></table><p class="mut tiny">IA, hébergement et autres : <a href="#compta">dépenses notées</a>' + (dep ? "" : " (pas encore installées sur le serveur)") + ".</p></div></div>" +
      '<div class="card sans" data-fi="charges"><div class="card-head"><h3>Dépenses notées</h3><span class="sub">' + (dep ? dep.filter((d) => d.le >= P.du && d.le <= P.au).length + " sur la période" : "pas encore installées sur le serveur") + '</span><span class="sp"></span><a class="btn sm" href="#compta">Toutes les dépenses, justificatifs</a></div>' +
        // b274 (retour du 24/12 : « ajouter une charge à la main n'est pas pratique ») — une ligne : quoi, combien, et c'est noté à la date du jour.
        (dep ? '<form class="dp-vite" id="caDpF"><input name="quoi" required maxlength="120" placeholder="Quoi (ex. abonnement Canva)" aria-label="Quoi"><input name="montant" required inputmode="decimal" maxlength="12" placeholder="Montant TTC (ex. 12,90)" aria-label="Montant en euros"><select name="cat" aria-label="Catégorie">' + (A.compta.CATS || ["Autre"]).map((c) => "<option" + (c === "Autre" ? " selected" : "") + ">" + esc(c) + '</option>').join("") + '</select><input type="date" name="le" required aria-label="Date" value="' + new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }) + '"><button class="btn pri">Ajouter</button></form>' : "") +
        '<table class="dense"><thead><tr><th>Date</th><th>Quoi</th><th>Catégorie</th><th class="right">Montant</th></tr></thead><tbody>' +
        ((dep || []).filter((d) => d.le >= P.du && d.le <= P.au).sort((x, y) => String(y.le).localeCompare(String(x.le))).slice(0, 40).map((d) => "<tr><td>" + esc(String(d.le).split("-").reverse().join("/")) + "</td><td>" + esc(d.quoi || "") + (d.fournisseur ? ' <span class="mut tiny">' + esc(d.fournisseur) + "</span>" : "") + "</td><td>" + esc(d.cat || "") + "</td>" + cel(Number(d.montant)) + "</tr>").join("") || '<tr><td colspan="4" class="mut">Aucune dépense notée sur la période.</td></tr>') + "</tbody></table></div>" +
      '<div class="card" data-fi="recettes"><div class="card-head"><h3>Livre des recettes : factures et avoirs</h3><span class="sub">' + vues.length + ' ligne(s)</span></div><div class="toolbar"><input id="caQ" type="search" placeholder="Arbitre, client, numéro…" aria-label="Rechercher un arbitre ou une pièce" value="' + esc(cherche) + '"><select id="caT" aria-label="Type de pièce"><option value="">Factures et avoirs</option><option value="f"' + (type === "f" ? " selected" : "") + '>Factures</option><option value="a"' + (type === "a" ? " selected" : "") + '>Avoirs et remboursements</option></select><span class="sp"></span><button class="btn sm" id="caLCsv">CSV</button><button class="btn sm" id="caLPdf">PDF</button></div>' +
      '<div class="tbl"><table><thead><tr><th>Date</th><th>Pièce</th><th>Client</th><th>Nature</th><th class="right">Montant</th></tr></thead><tbody>' +
      (vues.length ? vues.slice(0, 300).map((x) => "<tr><td>" + esc(x.jour.split("-").reverse().join("/")) + "</td><td>" + (x.pdf ? '<a target="_blank" rel="noopener" href="' + esc(x.pdf) + '">' + esc(x.ref) + "</a>" : R.stripe && !R.pennylane && x.ref ? '<a target="_blank" rel="noopener" href="https://dashboard.stripe.com/search?query=' + encodeURIComponent(x.ref) + '">' + esc(x.ref) + "</a>" : esc(x.ref)) + "</td><td>" + esc(x.client) + "</td><td>" + esc(x.nature) + '</td><td class="num right">' + esc(eur(x.v)) + "</td></tr>").join("") : '<tr><td colspan="5" class="vide">Aucune pièce.</td></tr>') +
      '</tbody></table></div><p class="mut tiny">' + (vues.length > 300 ? "300 premières lignes affichées, toutes dans les fichiers. " : "") + (R.pennylane ? "Le PDF de chaque pièce s'ouvre dans Pennylane (lien sur le numéro, valable 30 minutes : actualise la page s'il a expiré).</p></div>" : "Le PDF de chaque facture s'ouvre dans Stripe (lien sur le numéro) ; les factures et avoirs sont aussi archivés chaque mois dans l'espace « comptabilite » de la base.</p></div>");

    el.querySelectorAll("[data-fi]").forEach((x) => { x.hidden = x.dataset.fi !== page; });
    $("caDep").onclick = () => (A.aller ? A.aller("#charges", "#caDpF input[name=quoi]") : (location.hash = "#charges"));   // b274 : l'ajout rapide est sur la page Charges
    const fD = el.querySelector("#caDpF"); if (fD) fD.onsubmit = async (ev) => { ev.preventDefault(); const m = Math.round(Number(String(fD.montant.value).trim().replace(/\s/g, "").replace(",", ".")) * 100), bt = fD.querySelector("button");
      if (!(m > 0)) return A.toast("Montant mal écrit : chiffres seulement, ex. 12,90", "err"); if (bt.disabled) return; bt.disabled = true;
      try { await A.admin("compta.depenses.ajouter", { le: fD.le.value, quoi: fD.quoi.value.trim(), cat: fD.cat.value, montant: m }); A.cache.depenses = null; A.toast("Dépense notée ✓", "ok"); await dessinerFinance("charges", false); }
      catch (x) { bt.disabled = false; if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) A.erreur(x); else A.toast(x.message, "err"); } };
    $("caP").onchange = (e) => { choix = e.target.value; relire(); };
    $("caQ").onchange = (e) => { cherche = e.target.value.toLowerCase().trim(); relire(); };
    $("caT").onchange = (e) => { type = e.target.value; relire(); };
    const n2 = (v) => (v / 100).toFixed(2).replace(".", ","), nomF = P.nom.replace(/\s+/g, "-");
    $("caCsv").onclick = () => A.csv([["Mois"].concat(colsVues.map((c) => c[1]), ["Total"])].concat(T.concat([tot]).map((r) => [r === tot ? "Total" : nomMois(r.m)].concat(colsVues.map((c) => n2(r[c[0]])), [n2(r.total)]))), "chiffre-affaires-" + nomF + ".csv");
    const lignesLivre = [["Date d'encaissement", "Référence de la pièce", "Client", "Nature", "Mode de règlement", "Montant (€)"]].concat(vues.slice().reverse().map((x) => [x.jour.split("-").reverse().join("/"), x.ref, x.client, x.nature, x.mode || "Carte bancaire", n2(x.v)]));   // b277 : mode de règlement (obligatoire dans le livre)
    $("caLCsv").onclick = () => A.csv(lignesLivre, "livre-des-recettes-" + nomF + ".csv");
    $("caLPdf").onclick = () => bq.imprimer("Livre des recettes, " + P.nom, "<h1>Livre des recettes, " + esc(P.nom) + '</h1><p class="mut">Édité le ' + esc(new Date().toLocaleDateString("fr-FR")) + " depuis " + esc(A.comptaSource.nom) + (cherche || type ? " · liste filtrée" : "") + ". Pour un fichier PDF : choisir « Enregistrer au format PDF » dans la fenêtre d'impression.</p><table><thead><tr>" + lignesLivre[0].map((h) => "<th>" + esc(h) + "</th>").join("") + "</tr></thead><tbody>" +
      lignesLivre.slice(1).map((l) => "<tr>" + l.map((c) => "<td>" + esc(c) + "</td>").join("") + "</tr>").join("") + "<tr><td colspan=\"5\"><b>Total</b></td><td><b>" + esc(n2(vues.reduce((t, x) => t + x.v, 0))) + "</b></td></tr></tbody></table>");
  };
});
