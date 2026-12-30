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

  // ---------- Tableau de bord (les journaux, le grand livre et les pièces sont dans admin-journaux.js) ----------
  // Tout lit les mêmes écritures (A.finance.ecritures) : un chiffre du tableau de bord se retrouve toujours dans les journaux.
  const auj = new Date(), saisonEnCours = auj.getMonth() >= 8 ? auj.getFullYear() : auj.getFullYear() - 1;
  const mois1 = (d) => { const a = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, "0"), k = a + "-" + m; return { cle: "mois:" + k, du: k + "-01", au: k + "-" + String(new Date(a, d.getMonth() + 1, 0).getDate()).padStart(2, "0"), mois: [k], nom: d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) }; };
  const CHOIX = [periode("annee:" + auj.getFullYear()), periode("saison:" + saisonEnCours), mois1(auj), mois1(new Date(auj.getFullYear(), auj.getMonth() - 1, 1)), periode("annee:" + (auj.getFullYear() - 1)), periode("saison:" + (saisonEnCours - 1))];
  let choix = CHOIX[0].cle;
  const lire = async (du, au, force) => { A.cache.ca = (!force && A.cache.ca) || {}; const k = du + "|" + au; return A.cache.ca[k] || (A.cache.ca[k] = await A.comptaSource.recettes(du, au)); };
  const nomMois = (m) => new Date(m + "-15").toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), n2 = (v) => (v / 100).toFixed(2).replace(".", ",");
  const P0 = () => CHOIX.find((p) => p.cle === choix), tete = (bouton) => '<div class="ct-tete"><label class="chk">Période <select id="caP">' + CHOIX.map((p) => '<option value="' + p.cle + '"' + (p.cle === choix ? " selected" : "") + ">" + esc(p.nom) + "</option>").join("") + '</select></label><span class="sp"></span>' + (bouton || '<button class="btn pri" id="dpAjouter" type="button">Ajouter une dépense</button>') + "</div>";
  const brancherTete = (id) => { $("sec-" + id).querySelector("#caP").onchange = (e) => { choix = e.target.value; A.rendus[id](false).catch(A.erreur); }; const b = $("sec-" + id).querySelector("#dpAjouter"); if (b) b.onclick = () => A.compta.nouvelleDepense(); };
  const incomplet = (O) => (O.stripe ? "" : '<p class="ct-dit ct-att"><b>Chiffres incomplets.</b> Stripe ne répond pas ou la vente n\'est pas ouverte : les abonnements manquent, seule la boutique est comptée.</p>');
  // Une seule page de ce groupe est gardée dans le document : les boutons portent le même nom d'une page à l'autre.
  const seule = (id) => ["ca", "caventes", "recettes", "charges", "factures", "grandlivre"].forEach((p) => { if (p !== id) $("sec-" + p).innerHTML = ""; });

  Object.assign(A.ca, { P: P0, tete, brancherTete, incomplet, seule });   // pour les pages de admin-journaux.js : la période choisie suit d'une page à l'autre
  A.SECTIONS.ca = "Tableau de bord";
  /** D'où viennent les ventes : [nom, montant, couleur], de la plus grosse à la plus petite. */
  const sources = (tot) => [["Abonnements Referee Tracker", tot.essentiel + tot.pro + tot.elite + tot.fondateur + tot.soutien, "#257de0"], ["OTM Tracker", tot.otm, "#0FB5AE"], ["REF CLIPS", tot.clips, "#f2a600"], ["App Store", tot.apple, "#64748B"], ["Boutique", tot.boutique, "#f47230"], ["Autre", tot.autre, "#94A3B8"]].filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
  /** Trois phrases au plus, calculées sur les chiffres de la page. D : { entre, sorti, coti, avant (encaissé avant) ou null, avNom, src, poste: [nom, montant] ou null }. */
  function conclusions(D) {
    const L = [], net = D.entre - D.sorti - D.coti, ventes = D.src.reduce((t, x) => t + x[1], 0);
    if (D.avant > 0 && D.entre !== D.avant) L.push({ t: "Tu encaisses <b>" + Math.abs(Math.round(((D.entre - D.avant) * 100) / D.avant)) + "\u00a0% de " + (D.entre > D.avant ? "plus" : "moins") + "</b> que " + D.avNom + ".", ton: D.entre > D.avant ? "bien" : "mal" });
    if (ventes > 0) L.push({ t: "<b>" + esc(D.src[0][0]) + "</b> : " + Math.round((D.src[0][1] * 100) / ventes) + "\u00a0% de tes ventes" + (D.src[1] ? ", devant " + esc(D.src[1][0]) : "") + ".", ton: "" });
    if (D.entre > 0) L.push(net < 0 ? { t: "Tu dépenses plus que tu n'encaisses : il manque <b>" + esc(eur(-net)) + "</b>" + (D.poste ? ". Premier poste : " + esc(D.poste[0]) : "") + ".", ton: "mal" } : { t: "Sur 100\u00a0€ encaissés, il t'en reste <b>" + Math.round((net * 100) / D.entre) + "\u00a0€</b> après les dépenses et les cotisations.", ton: "bien" });
    else if (D.sorti > 0) L.push({ t: "Rien d'encaissé, <b>" + esc(eur(D.sorti)) + "</b> dépensés" + (D.poste ? ", d'abord en " + esc(D.poste[0]) : "") + ".", ton: "mal" });
    return L.slice(0, 3);
  }
  Object.assign(A.ca, { sources, conclusions, lire, COLS });
  /** Ce que LUMIVEL a encaissé sur ces mois. v = null : rien de saisi. manque : mois finis pas saisis. */
  const lumivelSur = (mois) => { const E = A.compta.entreprise().lumivel, creee = String(A.regle("admin.compta").creation || "").slice(0, 7), cour = A.jourIso().slice(0, 7), dits = mois.filter((m) => E.mois[m] !== undefined); return { nature: E.nature, v: E.nature && dits.length ? dits.reduce((t, m) => t + E.mois[m], 0) : null, manque: mois.filter((m) => m < cour && (!creee || m >= creee) && E.mois[m] === undefined).length }; };
  /** Ce que Stripe garde encore (estimé), toujours à la date du jour, quelle que soit la période affichée. */
  const chezStripe = async (force) => { const a = auj.getFullYear(), E = (await A.finance.ecritures(String(a - 1), false)).E.concat((await A.finance.ecritures(String(a), false)).E); return A.finance.chezStripe(E, await A.finance.versements(a - 1 + "-01-01", a + "-12-31", force)); };
  A.rendus.ca = async function (force, sous) {
    if (sous && sous[0] === "boutique") { location.hash = "#caventes"; return; }   // ancienne adresse
    const el = $("sec-ca"), P = P0(), voulu = choix, ici = () => A.courant() === "ca" && voulu === choix;
    if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture des comptes…</p>';
    const O = await A.finance.operations(P.du, P.au, force), av = A.argent.avant(P, A.jourIso()), Oa = av && (await A.finance.operations(av.du, av.au, false)), reste = await chezStripe(force), [R, dep, U, B, , q] = await Promise.all([lire(P.du, P.au, force), A.compta.charges(false).then((C) => A.compta.listeCharges(C).filter((d) => d.le >= P.du && d.le <= P.au), (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return []; }), A.comptaSource.abonnes(), bq.charger(false).catch((e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return null; }), A.compta.lireEntreprise(), A.finance.qonto(auj.getFullYear() + "-01-01", auj.getFullYear() + "-12-31", force)]), solde = A.finance.solde(q);
    const N = await A.argent.nonTouche(P, B && A.argent.ventesBoutique((B.commandes || []).filter((c) => !bq.estEssai(c)), B.sav, P.du, P.au), force);
    if (!ici()) return; seule("ca");
    const { T, tot, soutienMele } = tableau(R.L, P.mois), S = abonnes(U && U.liste, P.du, P.au), par = (m, s) => s * O.L.filter((x) => x.le.slice(0, 7) === m && (s > 0 ? x.compte > 700 : x.compte < 700)).reduce((t, x) => t + x.v, 0), g = { m: 0, s: 0 };
    O.L.filter((x) => x.compte > 700).forEach((x) => (g[x.compte === 707 ? "m" : "s"] += x.v)); const coti = A.compta.cotisations(g), net = O.reste - coti, ent = P.mois.map((m) => par(m, 1)), sor = P.mois.map((m) => par(m, -1));
    const essai = A.etatStripe.essai, vu = Oa && Oa.L.length ? Oa : null, face = (k) => esc(A.argent.ecart(O[k], vu && vu[k], av));   // rien d'enregistré avant : pas de comparaison
    const postes = {}; O.L.filter((x) => x.compte < 700).forEach((x) => (postes[x.poste] = (postes[x.poste] || 0) - x.v)); const PO = Object.entries(postes).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const verif = dep.filter((d) => d.statut === "a_verifier").length, sans = dep.filter(A.compta.sansPiece).length, E = A.compta.echeance(new Date()), creee = A.regle("admin.compta").creation, faire = [];
    if (verif) faire.push([verif + " facture(s) à vérifier", "Elles ne comptent pas tant que tu ne les as pas validées.", "#charges/verifier", "Vérifier"]); if (sans) faire.push([sans + " charge(s) sans facture", "Joins la photo ou le PDF.", "#charges/manquantes", "Joindre"]);
    if (creee && creee <= A.jourIso() && E.dans <= 30) faire.push(["Déclaration de cotisations : " + E.quoi, "À faire avant le " + E.le.toLocaleDateString("fr-FR") + ", même à 0 €.", "#compta", "Voir"]);
    const src = sources(tot), LU = lumivelSur(P.mois), cotL = LU.v == null ? null : A.compta.cotisations(Object.assign({ m: 0, s: 0, l: 0 }, { [LU.nature]: LU.v })), dits = conclusions({ entre: O.entre, sorti: O.sorti, coti, avant: vu ? vu.entre : null, avNom: av && av.nom, src, poste: PO[0] || null });
    const lgE = (nom, x, y, z, fort) => "<tr><td>" + (fort ? "<b>" + nom + "</b>" : nom) + "</td>" + [x, y, z, x == null ? null : x - (y || 0) - z].map((v, i) => '<td class="num right">' + (v == null ? '<span class="mut">' + (i === 1 && x != null ? "non suivi" : "pas saisi") + "</span>" : fort ? "<b>" + esc(eur(v)) + "</b>" : esc(eur(v))) + "</td>").join("") + "</tr>";
    el.innerHTML = tete() + (A.argent.essai() || incomplet(O)) + (O.entre || O.sorti ? "" : '<p class="ct-dit">Aucune recette ni dépense sur la période (' + esc(P.nom) + ").</p>") +
      A.compta.chiffres([{ l: "Encaissé", v: eur(O.entre), d: face("entre") || (U && !essai ? S.payes + " abonné(s) payant(s)" : "") }, { l: "Dépensé", v: eur(O.sorti), d: face("sorti") || (O.entre > 0 ? Math.round((O.sorti * 100) / O.entre) + " % des recettes" : "") }, { l: "Cotisations estimées", v: eur(coti), d: '<a href="#compta">Comment c\'est calculé</a>' }, { l: "Il te reste", v: eur(net), c: net < 0 ? "danger" : "green", d: "avant impôt" }]) +
      '<div class="grid-2"><div class="card"><h3>À retenir</h3>' + (dits.length ? dits.map((x) => A.dit(x.t, x.ton)).join("") : '<p class="vide">Rien à dire tant que rien n\'est entré ni sorti.</p>') + (av && !vu ? '<p class="mut tiny">Pas de comparaison : rien d\'enregistré ' + esc(av.nom) + ".</p>" : "") + '<p class="cx-pied"><a class="btn sm" href="#caventes">Analyser les ventes</a></p></div>' +
        '<div class="card"><div class="card-head"><h3>L\'entreprise</h3><span class="sub">' + esc(P.nom) + '</span></div><div class="tbl"><table class="ca-e' + (innerWidth >= 1100 ? " reste" : "") + '"><thead><tr><th>Activité</th><th class="right">Encaissé</th><th class="right">Dépensé</th><th class="right">Cotisations</th><th class="right">Reste</th></tr></thead><tbody>' + lgE("Referee Tracker", O.entre, O.sorti, coti) + lgE("LUMIVEL", LU.v, null, cotL) + lgE("Total", O.entre + (LU.v || 0), O.sorti, coti + (cotL || 0), true) + "</tbody></table></div>" +
        '<p class="mut tiny">' + (LU.v == null ? 'Total sans LUMIVEL : <a href="#compta">saisir ses recettes</a>.' : LU.manque ? LU.manque + ' mois LUMIVEL pas saisi(s) : <a href="#compta">compléter</a>. ' : "") + (LU.v == null ? "" : "Les dépenses de LUMIVEL ne sont pas notées ici.") + "</p></div></div>" +
      '<div class="grid-2">' + (P.mois.length > 1 ? '<div class="card"><h3>Ce qui rentre, ce qui sort</h3><p class="mut">' + (O.entre || O.sorti ? (() => { const i = ent.indexOf(Math.max(...ent)); return ent[i] > 0 ? "Meilleur mois : " + esc(nomMois(P.mois[i])) + ", " + esc(eur(ent[i])) + " encaissés." : "Que des dépenses pour l'instant."; })() : "Le graphique se remplit avec la première opération.") + "</p>" + VZ.aire([{ nom: "Encaissé", v: ent.map((v) => Math.max(0, Math.round(v / 100))), c: "#16A34A" }, { nom: "Dépensé", v: sor.map((v) => Math.round(v / 100)), c: "#D92D20" }], P.mois.map((m) => m.slice(5)), { type: "groupes", u: "\u00a0€" }) + "</div>" : "") +
        '<div class="card"><h3>D\'où vient l\'argent</h3><p class="mut">' + (src.length ? "Première source : " + esc(src[0][0]) + ", " + Math.round((src[0][1] * 100) / src.reduce((t, x) => t + x[1], 0)) + " % des ventes." : "Rien d'encaissé sur la période.") + (tot.retour < 0 ? " Remboursé\u00a0: " + esc(eur(-tot.retour)) + "." : "") + "</p>" + (src.length > 1 && src.length < 5 ? VZ.anneau(src.map(([l, v]) => ({ l: l + ", " + eur(v), v })), eur(src.reduce((t, x) => t + x[1], 0)), "encaissé") : src.length ? VZ.barresH(src.map(([l, v, c]) => ({ l, v, c })), (v) => esc(eur(v))) : "") + "</div>" +
        '<div class="card"><h3>Où part l\'argent</h3><p class="mut">' + (PO.length ? "Premier poste : " + esc(PO[0][0]) + ", " + Math.round((PO[0][1] * 100) / Math.max(1, O.sorti)) + " % des dépenses." : "Aucune dépense sur la période.") + "</p>" + (PO.length ? VZ.barresH((PO.length > 7 ? PO.slice(0, 6).concat([["Autres postes", PO.slice(6).reduce((t, x) => t + x[1], 0)]]) : PO).map(([l, v]) => ({ l, v, c: "#D92D20" })), (v) => esc(eur(v))) : "") + '<p class="cx-pied"><a class="btn sm" href="#grandlivre/resultat">Compte de résultat</a> <a class="btn sm" href="#budget">Comparer au budget</a></p></div>' + A.argent.carteNonTouche(N) + "</div>" +
      '<div class="grid-2">' + A.argent.derniers(O) + '<div class="ca-col"><div class="card"><h3>Où est l\'argent</h3><ul class="ct-l"><li><div><b>Encore chez Stripe</b><small>estimé, avant virement</small></div><b>' + (reste == null ? "Pas mesuré" : esc(eur(reste))) + '</b></li><li><div><b>Compte bancaire</b><small>' + (solde ? (solde.qonto ? "lu chez Qonto" : esc("solde noté le " + A.fmtD(solde.le))) : "pas encore noté") + '</small></div>' + (solde ? '<b>' + esc(eur(solde.solde)) + '</b>' : '<a class="btn sm" href="#finance">Noter le solde</a>') + '</li></ul></div>' +
      (faire.length ? '<div class="card"><h3>À faire</h3><ul class="ct-l">' + faire.map((x) => "<li><div><b>" + esc(x[0]) + "</b><small>" + esc(x[1]) + '</small></div><a class="btn sm" href="' + x[2] + '">' + x[3] + "</a></li>").join("") + "</ul></div>" : "") + "</div></div>" +
      '<details class="card pli"><summary class="card-head"><h3>Recettes mois par mois et par formule</h3><span class="sub">' + esc(eur(tot.total)) + ' au total</span></summary><p><button class="btn sm" id="caCsv">Exporter (CSV)</button></p><div class="tbl" id="caMois"></div>' + (soutienMele ? '<p class="mut tiny">' + soutienMele + " facture(s) mêlent formule et Soutien : le Soutien est compté dans la formule.</p>" : "") + "</details>";
    const cols = COLS.filter((c) => tot[c[0]]), cel = (v) => '<td class="num right">' + (v ? esc(eur(v)) : '<span class="mut">0</span>') + "</td>";
    $("caMois").innerHTML = "<table><thead><tr><th>Mois</th>" + cols.map((c) => '<th class="right">' + esc(c[1]) + "</th>").join("") + '<th class="right">Total</th></tr></thead><tbody>' + T.concat([tot]).map((r) => "<tr><td>" + (r === tot ? "<b>Total</b>" : esc(nomMois(r.m))) + "</td>" + cols.map((c) => cel(r[c[0]])).join("") + '<td class="num right"><b>' + esc(eur(r.total)) + "</b></td></tr>").join("") + "</tbody></table>";
    $("caCsv").onclick = () => A.csv([["Mois"].concat(cols.map((c) => c[1]), ["Total"])].concat(T.concat([tot]).map((r) => [r === tot ? "Total" : nomMois(r.m)].concat(cols.map((c) => n2(r[c[0]])), [n2(r.total)]))), "chiffre-affaires-" + P.nom.replace(/\s+/g, "-") + ".csv");
    brancherTete("ca");
  };
});
