/* Finance (b218), bloc 3 du modèle Business Central : grand livre simplifié, trésorerie prévue sur 3 mois, objectif comparé au réel.
   Lecture seule. Recettes : livre Stripe de la fonction « paiement » quand elle répond (abonnements ET boutique), sinon les commandes de la boutique.
   Comptes du plan comptable général, pour l'expert-comptable : 706 services (abonnements), 707 marchandises (boutique), 607 achats,
   624 transports (étiquettes), 627 frais bancaires (Stripe, ESTIMÉS d'après Paramètres › Comptabilité), 628 autres charges (dépenses notées).
   Les cotisations ne sont pas des écritures : ce sont des estimations, montrées dans la trésorerie prévue. Le rapprochement avec les
   virements Stripe demande une fonction serveur qui les lise : pas encore faite (rien n'est déployé sans l'accord de Clément). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, bq, badge } = A, eur = (c) => bq.eurC(Math.round(Number(c) || 0));
  const COMPTES = { 706: "Prestations de services (abonnements)", 707: "Ventes de marchandises (boutique)", 607: "Achats de marchandises", 624: "Transports (étiquettes)", 627: "Frais bancaires (Stripe, estimés)", 628: "Autres charges (dépenses notées)" };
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
    const P = await A.docs.pieces(force), livre = await sur(A.livreRecettes(an + "-01-01", an + "-12-31")), E = [], dans = (d) => A.docs.jourParis(d).slice(0, 4) === String(an);   // jour de Paris (audit 13/12)
    const L = typeof livre === "string" ? lignesLivre(livre) : null;
    if (L) L.forEach((x) => { E.push({ le: x.le, compte: x.compte, lib: (x.v < 0 ? "Remboursement " : "Paiement ") + (x.tiers || ""), piece: x.ref, v: x.v }); if (x.v > 0) E.push({ le: x.le, compte: 627, lib: "Frais Stripe sur " + (x.ref || "paiement"), piece: x.ref, v: -frais(x.v) }); });
    P.L.filter((p) => p.t === "CMD" && p.o.cout_envoi != null && dans(p.o.expediee_le || p.le)).forEach((p) => E.push({ le: p.o.expediee_le || p.le, compte: 624, lib: "Étiquette " + p.n, piece: p.n, v: -Number(p.o.cout_envoi) }));   // rangée à sa propre date
    P.L.filter((p) => dans(p.le)).forEach((p) => {
      if (p.t === "CMD") { if (!L) E.push({ le: p.le, compte: 707, lib: "Vente " + p.tiers, piece: p.n, v: p.montant }); if (!L) E.push({ le: p.le, compte: 627, lib: "Frais Stripe " + p.n, piece: p.n, v: -frais(p.montant) }); }
      if (p.t === "AV" && !L) E.push({ le: p.le, compte: 707, lib: "Avoir " + p.tiers, piece: p.n, v: p.montant });
      if (p.t === "ACH" && p.montant != null && p.o.statut !== "annule") E.push({ le: p.le, compte: 607, lib: "Achat " + p.tiers + (p.ref ? " " + p.ref : ""), piece: p.n, v: p.montant });
      if (p.t === "DEP" && (!A.compta.compte || A.compta.compte(p.o))) E.push({ le: p.le, compte: 628, lib: p.tiers + " (" + p.statut + ")", piece: p.n, v: p.montant });
    });
    E.forEach((e) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(e.le)) e.le = moisParis(e.le); });   // date et heure de la base → jour à Paris
    E.sort((x, y) => String(x.le).localeCompare(String(y.le)) || x.compte - y.compte);
    return { E, source: L ? "livre Stripe (abonnements et boutique)" : P.absent.boutique ? "aucune vente enregistrée (paiement et boutique pas encore installés)" : "commandes de la boutique (Stripe pas encore branché : abonnements absents)" };
  }
  A.finance = { ecritures, lignesLivre, COMPTES };

  // Trésorerie : moyenne des 3 derniers mois complets, puis les cotisations de chaque échéance à venir dans la fenêtre.
  function prevision(E, maintenant) {
    const d = new Date(maintenant), cle = (y, m) => y + "-" + String(m + 1).padStart(2, "0"), passes = [1, 2, 3].map((k) => { const x = new Date(d.getFullYear(), d.getMonth() - k, 1); return cle(x.getFullYear(), x.getMonth()); });
    const net = (m) => E.filter((e) => e.le.slice(0, 7) === m).reduce((t, e) => t + e.v, 0), moy = Math.round(passes.reduce((t, m) => t + net(m), 0) / 3);
    const rec = (m, c) => E.filter((e) => e.le.slice(0, 7) === m && e.compte === c).reduce((t, e) => t + e.v, 0);   // remboursements compris (audit 13/12)
    return [0, 1, 2].map((k) => {   // le mois en cours et les deux suivants
      const x = new Date(d.getFullYear(), d.getMonth() + k, 1), m = cle(x.getFullYear(), x.getMonth()), ech = A.compta.echeance(new Date(x.getFullYear(), x.getMonth(), 1));
      let coti = 0;   // cotisations dont l'échéance tombe dans ce mois : calculées sur les recettes de la période déclarée
      if (moisParis(ech.le).slice(0, 7) === m) { const fin = new Date(ech.le), n = A.regle("admin.compta").rythme === "mois" ? 1 : 3;
        const t = { m: 0, s: 0 }; let mm = "";
        for (let i = 1; i <= n; i++) { const p = new Date(fin.getFullYear(), fin.getMonth() - i, 1); mm = cle(p.getFullYear(), p.getMonth()); t.m += rec(mm, 707); t.s += rec(mm, 706); }
        coti = A.compta.cotisations(t, mm + "-15"); }   // une seule fois sur toute la période déclarée (plancher à 0 sur la période)
      return { mois: x.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), flux: moy, coti, reste: moy - coti };
    });
  }
  A.finance.prevision = prevision;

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
  let versements = null, releve = null, versAn = null;
  async function carteVirements(z, an) {
    if (versAn !== an) { versements = null; versAn = an; }   // autre année : on relit
    const d = new Date(), du = an + "-01-01", au = an === String(d.getFullYear()) ? A.jourIso() : an + "-12-31";
    const dessiner = () => {
      const R = versements ? rapprocher(versements, releve || []) : [], eur2 = (c) => (c == null ? "—" : eur(c)), tot = (k) => (versements || []).reduce((t, v) => t + (v[k] || 0), 0);
      z.innerHTML = '<div class="card"><div class="card-head"><h3>Virements Stripe et banque ' + esc(an) + '</h3><span class="sub">frais Stripe réels · rapprochement avec ton relevé</span></div>' +
        (versements ? (versements.length ? '<div class="tbl"><table><thead><tr><th>Arrivée</th><th class="right">Virement</th><th class="right">Encaissé</th><th class="right">Remboursé</th><th class="right">Frais Stripe</th><th>Banque</th></tr></thead><tbody>' +
          R.map((x) => x.v ? "<tr><td>" + esc(A.fmtD(x.v.arrivee)) + (x.v.statut !== "paid" ? " " + badge(x.v.statut === "in_transit" ? "en route" : x.v.statut, "orange") : "") + '</td><td class="num right"><b>' + esc(eur(x.v.montant)) + '</b></td><td class="num right">' + esc(eur(x.v.brut)) + " (" + x.v.paiements + ')</td><td class="num right">' + esc(eur2(x.v.remboursements || null)) + '</td><td class="num right">' + esc(eur(x.v.frais)) + "</td><td>" +
            (!releve ? '<span class="mut tiny">relevé non chargé</span>' : x.ligne ? badge("trouvé le " + A.fmtD(x.ligne.le), "green") : badge("pas dans le relevé", "red")) + "</td></tr>"
            : '<tr><td>' + esc(A.fmtD(x.ligne.le)) + '</td><td class="num right">' + esc(eur(x.ligne.v)) + '</td><td colspan="3" class="tiny">' + esc(x.ligne.lib) + "</td><td>" + badge("crédit Stripe sans virement connu", "orange") + "</td></tr>").join("") +
          '<tr><td><b>Total</b></td><td class="num right"><b>' + esc(eur(tot("montant"))) + '</b></td><td class="num right">' + esc(eur(tot("brut"))) + '</td><td class="num right">' + esc(eur(tot("remboursements"))) + '</td><td class="num right">' + esc(eur(tot("frais"))) + "</td><td></td></tr></tbody></table></div>"
          : '<p class="vide">Aucun virement Stripe sur la période.</p>') : '<p class="mut tiny">Lis les virements que Stripe a faits vers ton compte bancaire, avec les frais réellement prélevés.</p>') +
        '<div class="row"><button class="btn sm" id="viLire">' + (versements ? "Relire les virements" : "Lire les virements Stripe") + '</button><label class="btn sm">Charger le relevé bancaire (CSV)<input type="file" id="viCsv" accept=".csv,text/csv,.txt" hidden></label>' + (releve ? '<span class="mut tiny">' + releve.length + " ligne(s) lues dans le relevé (gardé dans cette page seulement)</span>" : "") + "</div></div>";
      z.querySelector("#viLire").onclick = async () => { const b = z.querySelector("#viLire"); b.disabled = true;
        try { const r = await fetch(A.SB_URL + "/functions/v1/paiement", { method: "POST", headers: { apikey: A.SB_KEY, Authorization: "Bearer " + (await A.jeton()), "Content-Type": "application/json" }, body: JSON.stringify({ action: "admin_versements", du, au }) });
          const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error === "PAIEMENT_FERME" ? "le paiement n'est pas branché" : j.error === "ACTION" || r.status === 400 && !j.error ? "la fonction « paiement » doit être mise à jour" : j.error || "Erreur " + r.status);
          versements = j.versements; if (j.plus) A.toast("Plus de 100 virements : seuls les 100 premiers sont affichés", "err"); dessiner(); }
        catch (e) { b.disabled = false; A.toast("Virements illisibles : " + e.message, "err"); } };
      z.querySelector("#viCsv").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; releve = lireReleve(await f.text()); if (!releve.length) A.toast("Aucune ligne reconnue : il faut une date et un montant par ligne", "err"); dessiner(); };
    };
    dessiner();
  }

  let an = String(new Date().getFullYear()), compte = "";
  A.rendus.finance = async function (force) {
    const el = $("sec-finance"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const voulu = an, { E, source } = await ecritures(voulu, force), cette = String(new Date().getFullYear()) === voulu;
    const Eprec = cette ? (await ecritures(String(Number(voulu) - 1), false)).E : [];   // la trésorerie de janvier à mars regarde aussi l'année d'avant (audit 13/12)
    if (A.courant() !== "finance" || voulu !== an) return;
    const L = E.filter((e) => !compte || String(e.compte) === compte); let solde = 0;
    const bal = Object.keys(COMPTES).map((c) => [c, E.filter((e) => String(e.compte) === c).reduce((t, e) => t + e.v, 0)]), res = bal.reduce((t, x) => t + x[1], 0);
    const obj = Number(A.regle("admin.compta").objectif) || 0, ca = E.filter((e) => e.compte === 706 || e.compte === 707).reduce((t, e) => t + e.v, 0), d = new Date();
    const fait = String(d.getFullYear()) === an ? (d.getMonth() + d.getDate() / 31) / 12 : 1, projete = fait > 0 ? Math.round(ca / fait) : 0;
    const P = cette ? prevision(Eprec.concat(E), Date.now()) : null;
    el.innerHTML = '<div class="toolbar fi-t"><select id="fiAn" aria-label="Année">' + [String(d.getFullYear()), String(d.getFullYear() - 1)].map((a) => "<option" + (a === an ? " selected" : "") + ">" + a + "</option>").join("") + '</select><span class="mut tiny">Source des recettes : ' + esc(source) + '</span><span class="sp"></span><button class="btn sm" id="fiXlsx">Dossier Excel pour l\'expert-comptable</button><button class="btn sm" id="fiCsv">Grand livre (CSV)</button></div>' +
      '<div class="grid-2"><div class="card"><div class="card-head"><h3>Balance ' + esc(an) + '</h3><span class="sub">par compte</span></div><table class="fi-bal"><tbody>' + bal.map(([c, v]) => '<tr><td><button type="button" class="af-lien" data-c="' + c + '">' + c + "</button> " + esc(COMPTES[c]) + '</td><td class="num right">' + esc(eur(v)) + "</td></tr>").join("") +
      '<tr class="fi-res"><td>Résultat avant cotisations et impôt</td><td class="num right"><b>' + esc(eur(res)) + "</b></td></tr></tbody></table></div>" +
      '<div class="card"><div class="card-head"><h3>Objectif ' + esc(an) + '</h3><span class="sub">chiffre d\'affaires, réglé dans Paramètres › Comptabilité</span></div>' + (obj ? '<div class="an-stock"><div><b>' + esc(eur(ca)) + "</b><span>réalisé</span></div><div><b>" + esc(eur(obj * 100)) + "</b><span>objectif</span></div><div><b>" + Math.round((ca / (obj * 100)) * 100) + " %</b><span>atteint</span></div><div><b>" + esc(eur(projete)) + "</b><span>au rythme actuel, fin d'année</span></div></div>" +
        '<div class="fi-barre" role="img" aria-label="' + Math.round((ca / (obj * 100)) * 100) + ' % de l\'objectif"><i style="width:' + Math.min(100, (ca / (obj * 100)) * 100).toFixed(1) + '%"></i><s style="left:' + Math.min(100, fait * 100).toFixed(1) + '%" title="où il faudrait être aujourd\'hui"></s></div>' : '<p class="mut">Aucun objectif. <a href="#config/admin.compta">Le fixer</a></p>') + "</div></div>" +
      (P ? '<div class="card"><div class="card-head"><h3>Trésorerie prévue</h3><span class="sub">moyenne des 3 derniers mois, moins les cotisations à payer · estimation</span></div><div class="tbl"><table class="fi-tr"><thead><tr><th>Mois</th><th class="right">Flux habituel</th><th class="right">Cotisations à payer</th><th class="right">Reste</th></tr></thead><tbody>' +
        P.map((x) => "<tr><td>" + esc(x.mois) + '</td><td class="num right">' + esc(eur(x.flux)) + '</td><td class="num right">' + (x.coti ? "−" + esc(eur(x.coti)) : '<span class="mut">—</span>') + '</td><td class="num right"><b' + (x.reste < 0 ? ' class="err"' : "") + ">" + esc(eur(x.reste)) + "</b></td></tr>").join("") + "</tbody></table></div><p class=\"mut tiny\">Le solde du compte bancaire n'est pas connu de l'admin : ce tableau donne ce qui entre et sort, pas ce qui reste sur le compte.</p></div>" : "") +
      '<div class="card"><div class="card-head"><h3>Grand livre ' + esc(an) + "</h3><span class=\"sub\">" + (compte ? "compte " + esc(compte) + ' · <button type="button" class="af-lien" data-c="">tout afficher</button>' : L.length + " écriture(s)") + '</span></div><div class="tbl"><table class="fi-gl"><thead><tr><th>Date</th><th>Compte</th><th>Libellé</th><th>Pièce</th><th class="right">Recette</th><th class="right">Charge</th><th class="right">Solde</th></tr></thead><tbody>' +
      (L.length ? L.map((e) => { solde += e.v; return "<tr><td>" + esc(e.le.split("-").reverse().join("/")) + "</td><td>" + e.compte + "</td><td>" + esc(e.lib) + "</td><td>" + esc(e.piece || "") + '</td><td class="num right">' + (e.v > 0 ? esc(eur(e.v)) : "") + '</td><td class="num right">' + (e.v < 0 ? esc(eur(-e.v)) : "") + '</td><td class="num right">' + esc(eur(solde)) + "</td></tr>"; }).join("") : '<tr><td colspan="7" class="vide">Aucune écriture.</td></tr>') +
      '</tbody></table></div></div><div id="fiVir"></div>';
    carteVirements($("fiVir"), an).catch(A.erreur);   // b236
    $("fiXlsx").onclick = () => A.dossierComptable(an).catch(A.erreur);
    $("fiAn").onchange = (e) => { an = e.target.value; A.rendus.finance(false).catch(A.erreur); };
    el.querySelectorAll("[data-c]").forEach((b) => (b.onclick = () => { compte = b.dataset.c; A.rendus.finance(false).catch(A.erreur); }));
    $("fiCsv").onclick = () => A.csv([["Date", "Compte", "Intitulé du compte", "Libellé", "Pièce", "Débit", "Crédit"]].concat(E.map((e) => [e.le.split("-").reverse().join("/"), e.compte, COMPTES[e.compte], e.lib, e.piece || "", e.v < 0 ? (-e.v / 100).toFixed(2).replace(".", ",") : "", e.v > 0 ? (e.v / 100).toFixed(2).replace(".", ",") : ""])), "grand-livre-" + an + ".csv");
  };
});
