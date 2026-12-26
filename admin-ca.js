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

  // ---------- Pages : tableau de bord, opérations, factures (refaites le 26/12/2026, revue de Clément, lot 3) ----------
  // Les trois pages lisent la même liste (A.finance.operations) : un chiffre du tableau de bord se retrouve toujours dans les opérations.
  const auj = new Date(), saisonEnCours = auj.getMonth() >= 8 ? auj.getFullYear() : auj.getFullYear() - 1;
  const mois1 = (d) => { const a = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, "0"), k = a + "-" + m; return { cle: "mois:" + k, du: k + "-01", au: k + "-" + String(new Date(a, d.getMonth() + 1, 0).getDate()).padStart(2, "0"), mois: [k], nom: d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) }; };
  const CHOIX = [periode("annee:" + auj.getFullYear()), periode("saison:" + saisonEnCours), mois1(auj), mois1(new Date(auj.getFullYear(), auj.getMonth() - 1, 1)), periode("annee:" + (auj.getFullYear() - 1)), periode("saison:" + (saisonEnCours - 1))];
  let choix = CHOIX[0].cle, cherche = "", type = "", page = 0;
  const lire = async (du, au, force) => { A.cache.ca = (!force && A.cache.ca) || {}; const k = du + "|" + au; return A.cache.ca[k] || (A.cache.ca[k] = await A.comptaSource.recettes(du, au)); };
  const nomMois = (m) => new Date(m + "-15").toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), n2 = (v) => (v / 100).toFixed(2).replace(".", ",");
  const P0 = () => CHOIX.find((p) => p.cle === choix), tete = (bouton) => '<div class="ct-tete"><label class="chk">Période <select id="caP">' + CHOIX.map((p) => '<option value="' + p.cle + '"' + (p.cle === choix ? " selected" : "") + ">" + esc(p.nom) + "</option>").join("") + '</select></label><span class="sp"></span>' + (bouton || '<button class="btn pri" id="dpAjouter" type="button">Ajouter une dépense</button>') + "</div>";
  const brancherTete = (id) => { $("sec-" + id).querySelector("#caP").onchange = (e) => { choix = e.target.value; page = 0; A.rendus[id](false).catch(A.erreur); }; const b = $("sec-" + id).querySelector("#dpAjouter"); if (b) b.onclick = () => A.compta.nouvelleDepense(); };
  const incomplet = (O) => (O.stripe ? "" : '<p class="ct-dit ct-att"><b>Chiffres incomplets.</b> Stripe ne répond pas ou la vente n\'est pas ouverte : les abonnements manquent, seule la boutique est comptée.</p>');
  // Une seule page de ce groupe est gardée dans le document : les boutons portent le même nom d'une page à l'autre.
  const seule = (id) => ["ca", "recettes", "charges"].forEach((p) => { if (p !== id) $("sec-" + p).innerHTML = ""; });

  A.SECTIONS.ca = "Tableau de bord"; A.SECTIONS.recettes = "Opérations"; A.SECTIONS.charges = "Factures";
  A.rendus.ca = async function (force) {
    const el = $("sec-ca"), P = P0(), voulu = choix; if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture des comptes…</p>';
    const O = await A.finance.operations(P.du, P.au, force), [R, dep, U] = await Promise.all([lire(P.du, P.au, force), A.cache.depenses || A.admin("compta.depenses.liste").then((j) => (A.cache.depenses = j.data || []), () => []), A.comptaSource.abonnes()]);
    if (A.courant() !== "ca" || voulu !== choix) return; seule("ca");
    const { T, tot, soutienMele } = tableau(R.L, P.mois), S = abonnes(U && U.liste, P.du, P.au), par = (m, s) => s * O.L.filter((x) => x.le.slice(0, 7) === m && (s > 0 ? x.compte > 700 : x.compte < 700)).reduce((t, x) => t + x.v, 0), g = { m: 0, s: 0 };
    O.L.filter((x) => x.compte > 700).forEach((x) => (g[x.compte === 707 ? "m" : "s"] += x.v)); const coti = A.compta.cotisations(g), net = O.reste - coti, ent = P.mois.map((m) => par(m, 1)), sor = P.mois.map((m) => par(m, -1));
    const ce = A.jourIso().slice(0, 7), av = (() => { const d = new Date(auj.getFullYear(), auj.getMonth() - 1, 15); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); })(), diff = P.mois.includes(ce) && P.mois.includes(av) ? par(ce, 1) - par(av, 1) : null;
    const postes = {}; O.L.filter((x) => x.compte < 700).forEach((x) => (postes[x.poste] = (postes[x.poste] || 0) - x.v)); const PO = Object.entries(postes).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    const verif = dep.filter((d) => d.statut === "a_verifier").length, sans = dep.filter(A.compta.sansPiece).length, E = A.compta.echeance(new Date()), creee = A.regle("admin.compta").creation, faire = [];
    if (verif) faire.push([verif + " facture(s) à vérifier", "Elles ne comptent pas tant que tu ne les as pas validées.", "#charges", "Vérifier"]); if (sans) faire.push([sans + " dépense(s) sans facture", "Joins la photo ou le PDF.", "#charges", "Joindre"]);
    if (creee && creee <= A.jourIso() && E.dans <= 30) faire.push(["Déclaration de cotisations : " + E.quoi, "À faire avant le " + E.le.toLocaleDateString("fr-FR") + ", même à 0 €.", "#compta", "Voir"]);
    const src = [["Abonnements Referee Tracker", tot.essentiel + tot.pro + tot.elite + tot.fondateur + tot.soutien, "#257de0"], ["OTM Tracker", tot.otm, "#0FB5AE"], ["REF CLIPS", tot.clips, "#f2a600"], ["App Store", tot.apple, "#64748B"], ["Boutique", tot.boutique, "#f47230"], ["Autre", tot.autre, "#94A3B8"]].filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]);
    el.innerHTML = tete() + incomplet(O) + '<p class="ct-dit">' + (O.entre || O.sorti ? (net >= 0 ? "Sur la période (" + esc(P.nom) + "), il te reste environ <b>" + esc(eur(net)) + "</b> une fois les dépenses et les cotisations retirées." : "Sur la période (" + esc(P.nom) + "), tu as dépensé <b>" + esc(eur(-net)) + "</b> de plus que ce qui est rentré.") + (diff == null ? "" : diff ? " Ce mois-ci, " + esc(eur(Math.abs(diff))) + " de recettes en " + (diff > 0 ? "plus" : "moins") + " que le mois dernier." : " Autant de recettes ce mois-ci que le mois dernier.") : "Aucune recette ni dépense sur la période (" + esc(P.nom) + ").") + "</p>" +
      A.compta.chiffres([{ l: "Encaissé", v: eur(O.entre), d: U ? S.payes + " abonné(s) payant(s), " + S.essais + " en essai" : "" }, { l: "Dépensé", v: eur(O.sorti), d: O.entre > 0 ? Math.round((O.sorti * 100) / O.entre) + " % des recettes" : "" }, { l: "Cotisations estimées", v: eur(coti), d: '<a href="#compta">Comment c\'est calculé</a>' }, { l: "Il te reste", v: eur(net), c: net < 0 ? "danger" : "green", d: "avant impôt" }]) +
      (faire.length ? '<div class="card"><h3>À faire</h3><ul class="ct-l">' + faire.map((x) => "<li><div><b>" + esc(x[0]) + "</b><small>" + esc(x[1]) + '</small></div><a class="btn sm" href="' + x[2] + '">' + x[3] + "</a></li>").join("") + "</ul></div>" : "") +
      '<div class="grid-2">' + (P.mois.length > 1 ? '<div class="card"><h3>Ce qui rentre, ce qui sort</h3><p class="mut">' + (O.entre || O.sorti ? (() => { const i = ent.indexOf(Math.max(...ent)); return ent[i] > 0 ? "Meilleur mois : " + esc(nomMois(P.mois[i])) + ", " + esc(eur(ent[i])) + " encaissés." : "Que des dépenses pour l'instant."; })() : "Le graphique se remplit avec la première opération.") + "</p>" + VZ.aire([{ nom: "Encaissé", v: ent.map((v) => Math.max(0, Math.round(v / 100))), c: "#16A34A" }, { nom: "Dépensé", v: sor.map((v) => Math.round(v / 100)), c: "#D92D20" }], P.mois.map((m) => m.slice(5)), { h: 170 }) + "</div>" : "") +
        '<div class="card"><h3>D\'où vient l\'argent</h3><p class="mut">' + (src.length ? "Première source : " + esc(src[0][0]) + ", " + Math.round((src[0][1] * 100) / src.reduce((t, x) => t + x[1], 0)) + " % des ventes." : "Rien d'encaissé sur la période.") + (tot.retour < 0 ? " Remboursé : " + esc(eur(-tot.retour)) + "." : "") + "</p>" + (src.length ? VZ.barresH(src.map(([l, v, c]) => ({ l, v, c })), (v) => esc(eur(v))) : "") + "</div>" +
        '<div class="card"><h3>Où part l\'argent</h3><p class="mut">' + (PO.length ? "Premier poste : " + esc(PO[0][0]) + ", " + Math.round((PO[0][1] * 100) / Math.max(1, O.sorti)) + " % des dépenses." : "Aucune dépense sur la période.") + "</p>" + (PO.length ? VZ.barresH(PO.slice(0, 7).map(([l, v]) => ({ l, v, c: "#D92D20" })), (v) => esc(eur(v))) : "") + '<p><a class="btn sm" href="#budget">Comparer au budget</a></p></div></div>' +
      '<details class="card pli"><summary class="card-head"><h3>Recettes mois par mois et par formule</h3><span class="sub">' + esc(eur(tot.total)) + ' au total</span></summary><p><button class="btn sm" id="caCsv">Exporter (CSV)</button></p><div class="tbl" id="caMois"></div>' + (soutienMele ? '<p class="mut tiny">' + soutienMele + " facture(s) mêlent formule et Soutien : le Soutien est compté dans la formule.</p>" : "") + "</details>";
    const cols = COLS.filter((c) => tot[c[0]]), cel = (v) => '<td class="num right">' + (v ? esc(eur(v)) : '<span class="mut">0</span>') + "</td>";
    $("caMois").innerHTML = "<table><thead><tr><th>Mois</th>" + cols.map((c) => '<th class="right">' + esc(c[1]) + "</th>").join("") + '<th class="right">Total</th></tr></thead><tbody>' + T.concat([tot]).map((r) => "<tr><td>" + (r === tot ? "<b>Total</b>" : esc(nomMois(r.m))) + "</td>" + cols.map((c) => cel(r[c[0]])).join("") + '<td class="num right"><b>' + esc(eur(r.total)) + "</b></td></tr>").join("") + "</tbody></table>";
    $("caCsv").onclick = () => A.csv([["Mois"].concat(cols.map((c) => c[1]), ["Total"])].concat(T.concat([tot]).map((r) => [r === tot ? "Total" : nomMois(r.m)].concat(cols.map((c) => n2(r[c[0]])), [n2(r.total)]))), "chiffre-affaires-" + P.nom.replace(/\s+/g, "-") + ".csv");
    brancherTete("ca");
  };

  // Opérations : tout ce qui rentre (automatique) et tout ce qui sort, dans une seule liste.
  A.rendus.recettes = async function (force) {
    const el = $("sec-recettes"), P = P0(), voulu = choix; if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture des opérations…</p>';
    const O = await A.finance.operations(P.du, P.au, force); if (A.courant() !== "recettes" || voulu !== choix) return; seule("recettes");
    el.innerHTML = tete() + incomplet(O) + '<p class="ct-dit">' + (O.L.length ? "<b>" + esc(eur(O.entre)) + "</b> rentrés et <b>" + esc(eur(O.sorti)) + "</b> sortis sur la période (" + esc(P.nom) + "). " : "Aucune opération sur la période (" + esc(P.nom) + "). ") + "Les recettes arrivent toutes seules depuis Stripe et la boutique. Les dépenses entrent avec leur facture.</p>" +
      '<div class="card"><div class="toolbar"><input id="caQ" type="search" placeholder="Nom, objet, numéro…" aria-label="Rechercher une opération" value="' + esc(cherche) + '">' + [["", "Tout"], ["e", "Recettes"], ["s", "Dépenses"]].map(([k, t]) => '<button type="button" class="pill' + (type === k ? " on" : "") + '" data-t="' + k + '">' + t + "</button>").join("") + '<span class="sp"></span><button class="btn sm" id="caLCsv">Exporter (CSV)</button></div><div id="caL"></div></div>';
    const q = () => cherche.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), dans = (x) => (!type || (type === "e" ? x.compte > 700 : x.compte < 700)) && (!cherche || (x.lib + " " + x.genre + " " + (x.piece || "")).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(q()));
    const dessiner = () => { const L = O.L.filter(dans); page = Math.min(page, Math.max(0, Math.ceil(L.length / 25) - 1));
      $("caL").innerHTML = L.length ? '<div class="tbl"><table><thead><tr><th>Date</th><th>Opération</th><th>Nature</th><th>Facture</th><th class="right">Montant</th></tr></thead><tbody>' + L.slice(page * 25, page * 25 + 25).map((x) => "<tr><td>" + esc(x.le.split("-").reverse().join("/")) + "</td><td><b>" + esc(x.lib) + "</b>" + (x.piece ? '<br><small class="mut">' + esc(x.piece) + "</small>" : "") + "</td><td>" + esc(x.genre) + "</td><td>" +
        (x.facture === null ? (x.compte === 627 ? '<span class="mut">relevé Stripe</span>' : x.compte > 700 ? '<span class="mut">automatique</span>' : '<a href="#charges">Boutique</a>') : x.facture ? '<a href="#charges">jointe</a>' : '<a href="#charges">' + badge("manquante", "red") + "</a>") + '</td><td class="num right"><b' + (x.v > 0 ? ' style="color:var(--green)"' : "") + ">" + (x.v > 0 ? "+" : x.v < 0 ? "−" : "") + esc(eur(Math.abs(x.v))) + "</b></td></tr>").join("") + "</tbody></table></div>" + A.compta.pagesHtml(page, L.length, 25, "cap") : '<p class="vide">Aucune opération pour ce choix.</p>';
      el.querySelectorAll("[data-cap]").forEach((b) => (b.onclick = () => { page = Number(b.dataset.cap); dessiner(); })); };
    dessiner(); brancherTete("recettes");
    $("caQ").oninput = (e) => { cherche = e.target.value.trim(); page = 0; dessiner(); };
    el.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => { type = b.dataset.t; page = 0; el.querySelectorAll("[data-t]").forEach((y) => y.classList.toggle("on", y === b)); dessiner(); }));
    $("caLCsv").onclick = () => A.csv([["Date", "Opération", "Nature", "Pièce", "Facture", "Montant (€)"]].concat(O.L.filter(dans).map((x) => [x.le.split("-").reverse().join("/"), x.lib, x.genre, x.piece || "", x.facture === false ? "manquante" : "", n2(x.v)])), "operations-" + P.nom.replace(/\s+/g, "-") + ".csv");
  };

  // Factures : celles que tu reçois (dépenses). Celles que tes clients reçoivent sont faites par Stripe.
  A.rendus.charges = async function (force) {
    const el = $("sec-charges"), P = P0(), voulu = choix; if (force) A.cache.depenses = null; seule("charges");
    el.innerHTML = tete('<button class="btn pri" id="dpAjouter" type="button">Ajouter une facture</button>') + '<div id="caDepZ"><p class="mut">Lecture des factures…</p></div><p class="mut">Les factures de tes clients sont faites par Stripe : <a href="#factures">voir les factures clients</a>.</p>'; brancherTete("charges");
    const z = $("caDepZ"); try { await A.compta.depensesDans(z, { du: P.du, au: P.au, nom: P.nom }, () => A.rendus.charges(false)); } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; if (voulu === choix && z.isConnected) z.innerHTML = '<div class="card"><p class="err">Factures illisibles : ' + esc(x.message) + "</p></div>"; }
  };
});
