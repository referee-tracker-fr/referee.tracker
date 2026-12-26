/* Comptabilité : opérations, budget, abonnements et services, trésorerie (refaite le 26/12/2026, revue de Clément, lot 3).
   Lecture seule, sauf le budget et la liste des abonnements (réglages « admin.budget » et « admin.services »).
   Recettes : livre Stripe de la fonction « paiement » quand elle répond (abonnements ET boutique), sinon les commandes de la boutique.
   Numéros du plan comptable, gardés pour l'expert-comptable et montrés seulement en détail : 706 services (abonnements), 707 marchandises
   (boutique), 607 achats, 624 transports (étiquettes), 627 frais bancaires (Stripe, ESTIMÉS d'après Paramètres), 628 autres charges.
   Ce ne sont pas des comptes bancaires. Les cotisations ne sont pas des écritures : ce sont des estimations. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, bq, badge, toast } = A, eur = (c) => bq.eurC(Math.round(Number(c) || 0));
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
    const K = (A.cache = A.cache || {}), G = (K.livres = (!force && K.livres) || {}), P = await A.docs.pieces(force);
    const livre = G[an] ? G[an].csv : await sur(A.livreRecettes(an + "-01-01", an + "-12-31")), E = [], dans = (d) => A.docs.jourParis(d).slice(0, 4) === String(an);   // jour de Paris (audit 13/12)
    if (typeof livre === "string") G[an] = { csv: livre };   // relu seulement sur « Actualiser »
    const L = typeof livre === "string" ? lignesLivre(livre) : null;
    if (L) L.forEach((x) => { E.push({ le: x.le, compte: x.compte, lib: (x.v < 0 ? "Remboursement " : "Paiement ") + (x.tiers || ""), piece: x.ref, v: x.v }); if (x.v > 0) E.push({ le: x.le, compte: 627, lib: "Frais Stripe sur " + (x.ref || "paiement"), piece: x.ref, v: -frais(x.v) }); });
    P.L.filter((p) => p.t === "CMD" && p.o.cout_envoi != null && dans(p.o.expediee_le || p.le)).forEach((p) => E.push({ le: p.o.expediee_le || p.le, compte: 624, lib: "Étiquette " + p.n, piece: p.n, v: -Number(p.o.cout_envoi) }));   // rangée à sa propre date
    P.L.filter((p) => dans(p.le)).forEach((p) => {
      if (p.t === "CMD") { if (!L) E.push({ le: p.le, compte: 707, lib: "Vente " + p.tiers, piece: p.n, v: p.montant }); if (!L) E.push({ le: p.le, compte: 627, lib: "Frais Stripe " + p.n, piece: p.n, v: -frais(p.montant) }); }
      if (p.t === "AV" && !L) E.push({ le: p.le, compte: 707, lib: "Avoir " + p.tiers, piece: p.n, v: p.montant });
      if (p.t === "ACH" && p.montant != null && p.o.statut !== "annule") E.push({ le: p.le, compte: 607, lib: "Achat " + p.tiers + (p.ref ? " " + p.ref : ""), piece: p.n, v: p.montant });
      if (p.t === "DEP" && (!A.compta.compte || A.compta.compte(p.o))) E.push({ le: p.le, compte: 628, lib: p.tiers + " (" + p.statut + ")", piece: p.n, v: p.montant, d: p.o });
    });
    E.forEach((e) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(e.le)) e.le = moisParis(e.le); });   // date et heure de la base → jour à Paris
    E.sort((x, y) => String(x.le).localeCompare(String(y.le)) || x.compte - y.compte);
    return { E, source: L ? "livre Stripe (abonnements et boutique)" : P.absent.boutique ? "aucune vente enregistrée (paiement et boutique pas encore installés)" : "commandes de la boutique (Stripe pas encore branché : abonnements absents)" };
  }
  A.finance = { ecritures, lignesLivre, COMPTES };
  // Les mêmes écritures, en mots simples, entre deux jours : une seule liste pour ce qui entre et ce qui sort. Les frais Stripe (un par paiement)
  // sont regroupés par mois. poste = la ligne du budget.
  const POSTE = { 607: "Achats boutique", 624: "Envois de colis", 627: "Banque et Stripe" }, GENRE = { 706: "Abonnement", 707: "Boutique", 607: "Achat fournisseur", 624: "Envoi de colis", 627: "Frais Stripe estimés" };
  async function operations(du, au, force) {
    const R = [], ans = []; for (let a = Number(du.slice(0, 4)); a <= Number(au.slice(0, 4)); a++) ans.push(a);
    for (const a of ans) R.push(await ecritures(a, force));
    const L = [], F = {};
    R.flatMap((r) => r.E).filter((e) => e.le >= du && e.le <= au).forEach((e) => {
      if (e.compte === 627) { const m = e.le.slice(0, 7), f = F[m] || (F[m] = { le: e.le, compte: 627, genre: GENRE[627], poste: POSTE[627], lib: "Frais Stripe de " + new Date(m + "-15T12:00:00").toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), piece: "", facture: null, v: 0, n: 0 }); f.v += e.v; f.n++; if (e.le > f.le) f.le = e.le; return; }
      L.push(Object.assign({}, e, { genre: e.d ? e.d.cat : (GENRE[e.compte] || "Autre") + (e.v < 0 && e.compte > 700 ? " remboursé" : ""), poste: e.compte > 700 ? "" : e.d ? e.d.cat : POSTE[e.compte] || "Autre", lib: e.d ? e.d.quoi : e.lib, facture: e.d ? A.compta.aPiece(e.d) : null }));
    });
    L.push(...Object.values(F)); L.sort((x, y) => y.le.localeCompare(x.le));
    const som = (T) => T.reduce((t, x) => t + x.v, 0), entre = som(L.filter((x) => x.compte > 700)), sorti = -som(L.filter((x) => x.compte < 700));
    return { L, entre, sorti, reste: entre - sorti, source: R[R.length - 1].source, stripe: R.some((r) => /Stripe \(/.test(r.source)) };
  }
  A.finance.operations = operations;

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


  // ---------- Présentation commune des pages de comptabilité : 3 tailles de texte, une phrase qui dit le résultat, puis le détail ----------
  // shortcut: styles posés ici tant que ce lot est à part ; à ranger dans admin.css par SITE ADMIN à l'assemblage.
  const CSS = ".ct-dit{font-size:15px;line-height:1.55;margin:0 0 16px;max-width:78ch}.ct-dit b{white-space:nowrap}.ct-att{border-left:3px solid var(--orange);padding-left:12px}" +
    ".ct-ch{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(170px,100%),1fr));gap:12px;margin:0 0 16px}.ct-ch>div{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-lg);padding:14px 16px;min-width:0}.ct-ch span{display:block;font-size:12px;color:var(--muted);line-height:1.4}.ct-ch b{display:block;font-size:22px;line-height:1.3;margin:2px 0;overflow-wrap:anywhere}" +
    ".ct-tete{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 8px;padding:6px 0;position:sticky;top:0;z-index:3;background:var(--bg)}.ct-tete .sp{flex:1}.ct-tete .btn.pri{min-height:40px}.ct-pages{justify-content:center;gap:12px;margin-top:12px}" +
    ".ct-pose{border:2px dashed var(--line);border-radius:var(--r-lg);padding:24px 16px;text-align:center}.ct-pose .row{justify-content:center;flex-wrap:wrap}.ct-pose .btn{min-height:44px;cursor:pointer}.ct-sur{border-color:var(--navy-600);background:var(--surface-2)}.ct-lit{opacity:.55;pointer-events:none}.ct-lit::after{content:\"Lecture de la facture, quelques secondes…\";display:block;margin-top:10px;font-weight:700}" +
    ".dlg-f{display:grid;gap:12px}.dlg-f label:not(.chk){display:grid;gap:4px}.dlg-f small.err{font-size:12px;font-weight:600}.dlg-f small.err:empty{display:none}.dlg-f [aria-invalid=true]{border-color:var(--danger)}.ct-j{display:block;height:7px;border-radius:4px;background:var(--surface-2);overflow:hidden;min-width:70px}.ct-j i{display:block;height:100%;background:var(--navy-600)}.ct-j i.o{background:var(--orange)}.ct-j i.r{background:var(--danger)}" +
    ".ct-l{list-style:none;margin:0;padding:0}.ct-l>li{display:flex;gap:12px;align-items:center;flex-wrap:wrap;padding:12px 0;border-top:1px solid var(--line)}.ct-l>li:first-child{border-top:0}.ct-l>li>div{flex:1 1 220px;min-width:0}.ct-l small{display:block;color:var(--muted);font-size:12px;line-height:1.45}.ct-b input{width:96px;text-align:right}.ct-sim{display:flex;gap:10px;flex-wrap:wrap;align-items:end}.ct-sim label{font-size:12px;color:var(--muted);display:grid;gap:4px}.sec .btn.sm{white-space:nowrap}";
  if (typeof document !== "undefined" && document.head) { const x = document.createElement("style"); x.textContent = CSS; document.head.appendChild(x); }   // absent dans les essais sans navigateur
  A.compta.chiffres = (L) => '<div class="ct-ch">' + L.map((x) => "<div><span>" + esc(x.l) + "</span><b" + (x.c ? ' style="color:var(--' + x.c + ')"' : "") + ">" + esc(x.v) + "</b><span>" + (x.d || "") + "</span></div>").join("") + "</div>";
  // Menu Comptabilité : l'ordre d'un logiciel de comptabilité (Pennylane, Indy, Tiime) : où j'en suis, les opérations, les factures, le budget, la banque, les documents.
  { const m = (A.MODULES || []).find((x) => x.id === "compta"); if (m) { m.pages = ["ca", "recettes", "charges", "services", "budget", "finance", "compta", "docs", "cloture", "dons", "connexions"];
    Object.assign(A.SECTIONS, { ca: "Tableau de bord", recettes: "Opérations", charges: "Factures", services: "Abonnements et services", budget: "Budget", finance: "Trésorerie", compta: "Cotisations estimées", docs: "Documents", cloture: "Clôture du mois", dons: "Dons", connexions: "Connexions" });
    Object.assign(A.ONGLETS || {}, { ca: "Tableau de bord", recettes: "Opérations", charges: "Factures", services: "Abonnements et services", budget: "Budget", finance: "Trésorerie", compta: "Cotisations", docs: "Documents", cloture: "Clôture du mois", dons: "Dons", connexions: "Connexions" });
    ["budget", "connexions"].forEach((id) => { if ($("sec-" + id)) return; const x = document.createElement("section"); x.id = "sec-" + id; x.className = "sec"; $("sec-finance").after(x); }); } }

  // ---------- Abonnements et services : une vraie liste, modifiable, avec les échéances ----------
  // Départ : INBOX/RETOURS-ADMIN-2026-12-26/COUTS.md (montants TTC prudents, 1 $ = 0,90 € + 20 %). Rien n'est marqué « payé » d'office : c'est Clément qui le dit.
  // Rangement : réglage « admin.services » { liste: [{ id, nom, poste, rythme, montant (centimes), etat, prochaine, lien, note }] }.
  const RYTHMES = { mois: "chaque mois", an: "chaque année", une: "une fois" }, ETATS = { paye: "payé", prevu: "prévu", arrete: "arrêté" };
  const DEPART = [["Supabase", "Hébergement", "mois", 2700, "https://supabase.com/dashboard", "Base de données et comptes, 25 $"], ["Cloudflare", "Hébergement", "mois", 540, "https://dash.cloudflare.com", "App, site et REF CLIPS en ligne, 5 $"], ["Resend", "Hébergement", "mois", 2160, "https://resend.com", "Envoi des mails, 20 $"], ["GitHub", "Outils et logiciels", "mois", 864, "https://github.com", "Code et contrôles, 8 $"],
    ["Pennylane", "Comptable et juridique", "mois", 2880, "https://app.pennylane.com", "Factures et comptabilité, 24 € HT"], ["Anthropic (IA de l'app)", "Intelligence artificielle", "mois", 1500, "https://console.anthropic.com", "À l'usage, entre 3 et 15 €"], ["Téléphone dédié", "Téléphone et internet", "mois", 500, "", "Estimation"], ["Compte bancaire", "Banque et Stripe", "mois", 1000, "", "Entre 0 et 10 €"], ["IONOS (nom de domaine)", "Hébergement", "mois", 100, "https://www.ionos.fr", "Environ 12 € par an"],
    ["Assurance RC pro", "Assurance", "an", 25000, "", "Devis à demander, entre 100 et 250 €"], ["Apple Developer", "Outils et logiciels", "an", 10692, "https://developer.apple.com/account", "99 $"],
    ["Expert-comptable, une heure", "Comptable et juridique", "une", 15000, "", "Estimation, entre 100 et 150 €"], ["Médiateur de la consommation", "Formalités", "une", 5000, "", "Pour 3 ans, entre 30 et 50 €"], ["Google Play", "Outils et logiciels", "une", 2700, "https://play.google.com/console", "25 $"], ["Marque à l'INPI", "Formalités", "une", 27000, "https://www.inpi.fr", "Un nom, 3 classes"],
    ["Publicités de lancement", "Publicité", "une", 30000, "", "Budget de départ"], ["Sifflets Fox 40 (12)", "Achats boutique", "une", 6300, "", "Environ 63 €"], ["Éco-contribution textile", "Formalités", "une", 3300, "", "Environ 33 €"]].map((x, i) => ({ id: "s" + (i + 1), nom: x[0], poste: x[1], rythme: x[2], montant: x[3], etat: "prevu", prochaine: "", lien: x[4], note: x[5] }));
  const lireServices = async () => { const v = await A.compta.lireCle("admin.services"); return v && Array.isArray(v.liste) ? v.liste : DEPART.map((x) => Object.assign({}, x)); };
  const POSTES = () => ["Achats boutique", "Envois de colis"].concat(A.compta.CATS);
  /** La date suivante, au même jour ; un 31 devient le dernier jour du mois. Une dépense « une fois » n'en a pas. */
  const suivante = (jour, rythme) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(jour || "") || !["mois", "an"].includes(rythme)) return ""; const [a, m, j] = jour.split("-").map(Number), y = rythme === "an" ? a + 1 : m === 12 ? a + 1 : a, mm = rythme === "an" ? m : m === 12 ? 1 : m + 1; return y + "-" + String(mm).padStart(2, "0") + "-" + String(Math.min(j, new Date(Date.UTC(y, mm, 0)).getUTCDate())).padStart(2, "0"); };
  /** Coût d'une année par poste (centimes), sans les services arrêtés. */
  const parPoste = (S, an) => { const P = {}; S.filter((x) => x.etat !== "arrete" && (x.rythme !== "une" || !x.prochaine || x.prochaine.startsWith(String(an)))).forEach((x) => (P[x.poste] = (P[x.poste] || 0) + x.montant * (x.rythme === "mois" ? 12 : 1))); return P; };
  Object.assign(A.finance, { suivante, parPoste, DEPART });
  const enregistrerServices = async (S, mot) => { await A.compta.ecrireCle("admin.services", { liste: S }); toast(mot, "ok"); await A.rendus.services(false); };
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
    const auj = A.jourIso(), som = (r, e) => S.filter((x) => x.rythme === r && (e ? x.etat === e : x.etat !== "arrete")).reduce((t, x) => t + x.montant, 0), paye = som("mois", "paye"), tout = som("mois"), an1 = tout * 12 + som("an"), retard = S.filter((x) => x.etat === "paye" && x.prochaine && x.prochaine <= auj);
    const derniere = (x) => { const m = A.compta.nomF(x.nom).split(/[^a-z0-9]+/)[0]; return m.length < 3 ? null : (dep || []).filter((d) => d.statut !== "annule" && A.compta.nomF((d.fournisseur || "") + " " + d.quoi).includes(m)).sort((a, b) => String(b.le).localeCompare(String(a.le)))[0]; };
    const table = (r, titre) => { const L = S.filter((x) => x.rythme === r).sort((a, b) => (a.etat === "arrete") - (b.etat === "arrete") || b.montant - a.montant); if (!L.length) return "";
      return '<div class="card"><div class="card-head"><h3>' + titre + '</h3><span class="sub">' + esc(eur(som(r))) + ' au plus</span></div><div class="tbl"><table><thead><tr><th>Service</th><th>Poste</th><th>' + (r === "une" ? "Date prévue" : "Prochain paiement") + '</th><th>État</th><th class="right">Montant</th><th></th></tr></thead><tbody>' + L.map((x) => { const d = derniere(x);
        return "<tr" + (x.etat === "arrete" ? ' class="dp-an"' : "") + "><td>" + (x.lien ? '<a target="_blank" rel="noopener" href="' + esc(x.lien) + '"><b>' + esc(x.nom) + "</b></a>" : "<b>" + esc(x.nom) + "</b>") + '<br><small class="mut">' + esc(x.note || "") + (d ? (x.note ? ". " : "") + "Dernière facture : " + esc(A.fmtD(d.le)) : "") + "</small></td><td>" + esc(x.poste) + "</td><td>" + (x.prochaine ? esc(A.fmtD(x.prochaine)) + (retard.includes(x) ? " " + badge("facture attendue", "orange") : "") : '<span class="mut">à noter</span>') + "</td><td>" + badge(ETATS[x.etat] || x.etat, x.etat === "paye" ? "green" : "gray") + '</td><td class="num right"><b>' + esc(eur(x.montant)) + '</b></td><td class="dp-b"><button class="btn sm" data-svf="' + esc(x.id) + '">Ajouter la facture</button><button class="btn sm" data-sv="' + esc(x.id) + '">Modifier</button></td></tr>'; }).join("") + "</tbody></table></div></div>"; };
    el.innerHTML = '<div class="ct-tete"><span class="sp"></span><button class="btn pri" id="svPlus">Ajouter un abonnement</button></div><p class="ct-dit">' + (paye ? "Tu paies aujourd'hui <b>" + esc(eur(paye)) + "</b> par mois. " : "Aucun abonnement n'est encore marqué « payé ». ") + "Avec tout ce qui est prévu, compte au plus <b>" + esc(eur(tout)) + "</b> par mois, soit <b>" + esc(eur(an1)) + "</b> par an, plus " + esc(eur(som("une"))) + " à payer une seule fois." + (retard.length ? " " + retard.length + " facture(s) attendue(s) : " + esc(retard.slice(0, 3).map((x) => x.nom).join(", ")) + "." : "") + "</p>" +
      table("mois", "Chaque mois") + table("an", "Chaque année") + table("une", "Une seule fois") + '<details class="card pli"><summary class="card-head"><h3>Où en sont les offres gratuites</h3><span class="sub">quand passer à l\'offre payante</span></summary><div id="svU"><p class="mut">Lecture…</p></div></details><p class="mut tiny">Montants en dollars convertis avec prudence : 1 $ = 0,90 €, plus 20 % de TVA. Les frais Stripe et les étiquettes Boxtal dépendent des ventes : ils sont dans les opérations.</p>';
    el.querySelector("#svPlus").onclick = () => editerService(S);
    el.querySelectorAll("[data-sv]").forEach((b) => (b.onclick = () => editerService(S, S.find((x) => x.id === b.dataset.sv))));
    el.querySelectorAll("[data-svf]").forEach((b) => (b.onclick = () => { const x = S.find((y) => y.id === b.dataset.svf);
      A.compta.nouvelleDepense({ quoi: x.nom, fournisseur: x.nom.replace(/\s*\(.*$/, ""), cat: POSTES().includes(x.poste) && x.poste !== "Achats boutique" ? x.poste : null, montant: x.montant || null, apres: async (id, le) => { const p = x.rythme === "une" ? x.prochaine : suivante(x.prochaine && x.prochaine > le ? x.prochaine : le, x.rythme); await enregistrerServices(S.map((y) => (y.id === x.id ? Object.assign({}, x, { etat: "paye", prochaine: p }) : y)), "Facture enregistrée" + (p ? ", prochain paiement le " + A.fmtD(p) : "") + " ✓"); } }); }));
    const U = await sur(A.cache.services ? Promise.resolve(A.cache.services) : A.rpcAdmin("rt_services_etat").then((x) => (A.cache.services = x))), z = $("svU"); if (!z) return;
    const J = U ? [["Base de données (Supabase)", U.db_mo, 500, "Mo"], ["Fichiers (Supabase)", U.storage_mo, 1024, "Mo"], ["Comptes actifs (Supabase)", U.mau_30j, 50000, ""], ["Adresses de réception (Cloudflare)", U.adresses_reception, 200, ""]] : [];
    z.innerHTML = J.length ? '<ul class="ct-l">' + J.map(([n, v, max, u]) => { const p = v == null ? null : Math.round((Number(v) / max) * 100); return "<li><div><b>" + esc(n) + "</b><small>" + (p == null ? "pas encore mesuré" : esc(Number(v).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " " + u + " sur " + max.toLocaleString("fr-FR") + " " + u) + (p >= 80 ? " : prends l'offre payante maintenant" : p >= 50 ? " : à surveiller" : " : large marge")) + '</small></div><div><span class="ct-j"><i class="' + (p >= 80 ? "r" : p >= 50 ? "o" : "") + '" style="width:' + Math.min(100, p || 0) + '%"></i></span></div></li>'; }).join("") + "</ul>" : '<p class="mut">Pas encore mesuré : le serveur ne répond pas.</p>';
  };
  if (A.aFaire) A.aFaire.ajouter({ id: "services", nom: "Comptabilité : abonnements", lire: async () => { const lim = A.jourIso(new Date(Date.now() + 7 * 864e5)); return (await lireServices()).filter((x) => x.etat === "paye" && x.prochaine && x.prochaine <= lim).map((x) => ({ cle: "serv|" + x.id + "|" + x.prochaine, s: x.prochaine < A.jourIso() ? 2 : 3, t: x.nom + " : " + (x.prochaine < A.jourIso() ? "facture attendue" : "paiement le " + A.fmtD(x.prochaine)), d: eur(x.montant) + ", " + RYTHMES[x.rythme], l: "#services" })); } });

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
    el.innerHTML = '<div class="ct-tete"><label class="chk">Année <select id="buAn">' + [an0 - 1, an0, an0 + 1].map((a) => "<option" + (String(a) === voulu ? " selected" : "") + ">" + a + '</option>').join("") + '</select></label><span class="sp"></span><button class="btn pri" id="buOk">Enregistrer le budget</button></div>' +
      '<p class="ct-dit">' + (pose ? "" : "Budget <b>proposé</b> d'après tes abonnements et services : corrige-le, puis enregistre. ") + (depasse.length ? "<b>" + depasse.length + " poste(s) dépassé(s)</b> : " + esc(depasse.slice(0, 3).map((l) => l.poste).join(", ")) + ". " : B.fait ? "Aucun poste dépassé. " : "Rien de dépensé en " + voulu + " pour l'instant. ") + "Il te reste <b>" + esc(eur(B.prevu - B.fait)) + "</b> sur " + esc(eur(B.prevu)) + ".</p>" +
      A.compta.chiffres([{ l: "Prévu en " + voulu, v: eur(B.prevu), d: "soit " + esc(eur(B.prevu / 12)) + " par mois" }, { l: "Déjà dépensé", v: eur(B.fait), d: B.prevu ? Math.round((B.fait / B.prevu) * 100) + " % du budget" : "" }, { l: "Déjà encaissé", v: eur(O.entre), d: obj ? "objectif " + esc(eur(obj)) : '<a href="#config/admin.compta">Fixer un objectif</a>' }]) +
      '<div class="card"><div class="card-head"><h3>Et si je dépense…</h3></div><div class="ct-sim"><label>Montant (€)<input id="siX" inputmode="decimal" maxlength="9" placeholder="300"></label><label>Pour<select id="siP">' + POSTES().map((p) => "<option" + (p === "Publicité" ? " selected" : "") + ">" + esc(p) + '</option>').join("") + '</select></label></div><p class="ct-dit" id="siR" role="status" style="margin:12px 0 0">Tape un montant : tu verras ce qu\'il reste, et combien d\'abonnés il faut pour le rembourser.</p></div>' +
      '<form class="card ct-b" id="buF"><div class="card-head"><h3>Par poste</h3><span class="sub">le prévu se modifie ici</span></div><div class="tbl"><table><thead><tr><th>Poste</th><th class="right">Prévu (€)</th><th class="right">Dépensé</th><th class="right">Reste</th><th>Utilisé</th></tr></thead><tbody>' + vus.map(ligne).join("") + "</tbody></table></div>" + (autres.length ? "<details><summary>Ajouter un autre poste (" + autres.length + ')</summary><div class="tbl"><table><tbody>' + autres.map(ligne).join("") + "</tbody></table></div></details>" : "") + "</form>";
    el.querySelector("#buAn").onchange = (e) => { anB = e.target.value; A.rendus.budget(false).catch(A.erreur); };
    const sim = () => { const x = A.compta.euros($("siX").value), z = $("siR"); if (!$("siX").value.trim()) return; if (!Number.isInteger(x) || x <= 0) { z.textContent = "Montant : chiffres seulement, par exemple 300."; return; }
      const p = $("siP").value, r = simuler(x, p, B); z.innerHTML = (r.restePoste < 0 ? "<b>Tu dépasserais</b> le poste « " + esc(p) + " » de <b>" + esc(eur(-r.restePoste)) + "</b>" : "Il te resterait <b>" + esc(eur(r.restePoste)) + "</b> pour « " + esc(p) + " »") + " et " + esc(eur(r.resteTotal)) + " sur le budget de l'année. Recettes moins dépenses de " + voulu + " : <b>" + esc(eur(r.resultat)) + "</b>, avant cotisations. " + (r.abonnes ? "Pour la rembourser, il faut <b>" + r.abonnes + " abonné(s) Pro à la saison</b> de plus (" + esc(eur(r.net)) + " gardés sur chacun, après Stripe et cotisations)." : ""); };
    $("siX").oninput = sim; $("siP").onchange = sim;
    const enregistrer = async (e) => { if (e) e.preventDefault(); const V = {}; for (const i of el.querySelectorAll("[data-p]")) { if (!i.value.trim()) continue; const m = A.compta.euros(i.value); if (!Number.isInteger(m) || m < 0) { i.setAttribute("aria-invalid", "true"); i.focus(); return toast(i.dataset.p + " : chiffres seulement, par exemple 300", "err"); } if (m) V[i.dataset.p] = m; }
      const b = $("buOk"); b.disabled = true; try { await A.compta.ecrireCle("admin.budget", Object.assign({}, tous, { [voulu]: V })); toast("Budget " + voulu + " enregistré ✓", "ok"); await A.rendus.budget(false); } catch (x) { b.disabled = false; toast(x.message, "err"); } };
    $("buOk").onclick = () => enregistrer(); $("buF").onsubmit = enregistrer;
  };

  // ---------- Trésorerie ----------
  let an = String(new Date().getFullYear()), glPage = 0;
  A.rendus.finance = async function (force) {
    const el = $("sec-finance"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture…</p>';
    const voulu = an, { E, source } = await ecritures(voulu, force), d = new Date(), cette = String(d.getFullYear()) === voulu;
    const Eprec = cette ? (await ecritures(String(Number(voulu) - 1), false)).E : [];   // la prévision de janvier à mars regarde aussi l'année d'avant (audit 13/12)
    if (A.courant() !== "finance" || voulu !== an) return;
    const bal = Object.keys(COMPTES).map((c) => [c, E.filter((e) => String(e.compte) === c).reduce((t, e) => t + e.v, 0)]), res = bal.reduce((t, x) => t + x[1], 0), T = Eprec.concat(E), il3 = new Date(d.getFullYear(), d.getMonth() - 3, 1).toLocaleDateString("sv-SE"), connu = T.some((e) => e.le >= il3 && e.le < A.jourIso().slice(0, 7) + "-01"), P = cette && connu ? prevision(T, Date.now()) : null, creux = P && P.find((x) => x.reste < 0);
    el.innerHTML = '<div class="ct-tete"><label class="chk">Année <select id="fiAn" aria-label="Année">' + [String(d.getFullYear()), String(d.getFullYear() - 1)].map((a) => "<option" + (a === an ? " selected" : "") + ">" + a + '</option>').join("") + '</select></label><span class="sp"></span><button class="btn" id="fiXlsx">Dossier Excel pour le comptable</button></div>' +
      '<p class="ct-dit">' + (P ? (creux ? "<b>Attention à " + esc(creux.mois) + "</b> : il sortirait " + esc(eur(-creux.reste)) + " de plus qu'il n'en rentre." : "Ce mois-ci et les deux suivants restent <b>positifs</b>, cotisations comprises.") : "La prévision s'affichera après un premier mois complet d'activité.") + " Le solde de ton compte bancaire n'est <b>pas encore relié</b> : cette page dit ce qui entre et ce qui sort, pas ce qu'il y a sur le compte.</p>" +
      A.compta.chiffres([{ l: "Solde du compte bancaire", v: "Pas encore relié", d: '<a href="#connexions">Voir les connexions</a>' }, { l: "Entrées moins sorties en " + voulu, v: E.length ? eur(res) : "Pas encore mesuré", d: "avant cotisations et impôt" }, { l: "Par mois en ce moment", v: P ? eur(P[0].flux) : "Pas encore mesuré", d: "moyenne des 3 derniers mois" }]) +
      (P ? '<div class="card"><div class="card-head"><h3>Ce mois-ci et les deux suivants</h3><span class="sub">estimation</span></div><div class="tbl"><table class="fi-tr"><thead><tr><th>Mois</th><th class="right">Reste habituel</th><th class="right">Cotisations à payer</th><th class="right">Il resterait</th></tr></thead><tbody>' + P.map((x) => "<tr><td>" + esc(x.mois) + '</td><td class="num right">' + esc(eur(x.flux)) + '</td><td class="num right">' + (x.coti ? "−" + esc(eur(x.coti)) : '<span class="mut">aucune</span>') + '</td><td class="num right"><b' + (x.reste < 0 ? ' class="err"' : "") + ">" + esc(eur(x.reste)) + "</b></td></tr>").join("") + "</tbody></table></div></div>" : "") +
      '<div id="fiVir"></div>' +
      '<details class="card pli"><summary class="card-head"><h3>Entrées et sorties par nature</h3><span class="sub">pour l\'expert-comptable</span></summary><div class="tbl"><table class="fi-bal"><thead><tr><th>Nature</th><th>Numéro comptable</th><th class="right">' + esc(voulu) + "</th></tr></thead><tbody>" + bal.map(([c, v]) => "<tr><td>" + esc(COMPTES[c]) + '</td><td class="mut">' + c + '</td><td class="num right">' + esc(eur(v)) + "</td></tr>").join("") + '</tbody></table></div><p class="mut tiny">Ces numéros sont ceux du plan comptable, une liste officielle pour classer les opérations. Ce ne sont pas des comptes bancaires. Source des recettes : ' + esc(source) + ".</p></details>" +
      '<details class="card pli" id="fiGl"><summary class="card-head"><h3>Grand livre</h3><span class="sub">' + (E.length ? E.length + " écritures, solde " + esc(eur(res)) : "aucune écriture en " + esc(voulu)) + '</span></summary><p><button class="btn sm" id="fiCsv"' + (E.length ? "" : " disabled") + '>Exporter (CSV)</button></p><div id="fiGlT"></div></details>';
    let solde = 0; const L = E.map((e) => { solde += e.v; return [e, solde]; }).reverse();
    const dessinerGl = () => { glPage = Math.min(glPage, Math.max(0, Math.ceil(L.length / 25) - 1)); const z = $("fiGlT"); z.innerHTML = L.length ? '<div class="tbl"><table class="fi-gl"><thead><tr><th>Date</th><th>Libellé</th><th>Pièce</th><th class="right">Entrée</th><th class="right">Sortie</th><th class="right">Solde</th></tr></thead><tbody>' + L.slice(glPage * 25, glPage * 25 + 25).map(([e, so]) => "<tr><td>" + esc(e.le.split("-").reverse().join("/")) + "</td><td>" + esc(e.lib) + ' <small class="mut">' + e.compte + "</small></td><td>" + esc(e.piece || "") + '</td><td class="num right">' + (e.v > 0 ? esc(eur(e.v)) : "") + '</td><td class="num right">' + (e.v < 0 ? esc(eur(-e.v)) : "") + '</td><td class="num right">' + esc(eur(so)) + "</td></tr>").join("") + "</tbody></table></div>" + A.compta.pagesHtml(glPage, L.length, 25, "glp") : '<p class="vide">Aucune écriture.</p>';
      z.querySelectorAll("[data-glp]").forEach((b) => (b.onclick = () => { glPage = Number(b.dataset.glp); dessinerGl(); })); };
    dessinerGl(); carteVirements($("fiVir"), an).catch(A.erreur);   // b236
    $("fiXlsx").onclick = () => A.dossierComptable(an).catch(A.erreur);
    $("fiAn").onchange = (e) => { an = e.target.value; glPage = 0; A.rendus.finance(false).catch(A.erreur); };
    $("fiCsv").onclick = () => A.csv([["Date", "Compte", "Intitulé du compte", "Libellé", "Pièce", "Débit", "Crédit"]].concat(E.map((e) => [e.le.split("-").reverse().join("/"), e.compte, COMPTES[e.compte], e.lib, e.piece || "", e.v < 0 ? (-e.v / 100).toFixed(2).replace(".", ",") : "", e.v > 0 ? (e.v / 100).toFixed(2).replace(".", ",") : ""])), "grand-livre-" + an + ".csv");
  };
});
