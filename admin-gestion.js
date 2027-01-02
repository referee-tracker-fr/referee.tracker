/* Module « Comptabilité » de l'admin (b212). Les abonnements sont dans admin-abonnes.js.
   Comptabilité : ne fait que LIRE. Recettes = livre de la fonction « paiement » (Stripe : abonnements ET boutique) quand elle répond ;
   sinon, les commandes de la boutique seules, et la page le dit. Achats = achats fournisseur saisis dans l'Atelier.
   Une seule entreprise (LUMIVEL), deux activités : la marque Referee Tracker (lue ici) et l'activité LUMIVEL (saisie par mois, page Déclarations).
   Une seule déclaration : les cotisations, les plafonds et la TVA se calculent sur le total des deux.
   Taux et plafonds : SOURCES ci-dessous, relus le 30/12/2026 (barèmes 2026). À relire en janvier 2027. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, VZ, bq } = A;
  // Taux, plafonds et rythme : Paramètres › Comptabilité (valeurs 2026 par défaut).
  // b278 (audit de l'argent) — sans date de fin, l'ACRE s'arrête à la fin du 3e trimestre civil qui suit celui de la création (règle des
  // micro-entrepreneurs ; avant : appliquée sans fin). Sans date de création non plus : pas appliquée, la provision reste prudente.
  const acreFin = () => { const c = C0(); if (c.acre_fin) return c.acre_fin; const m = /^(\d{4})-(\d{2})/.exec(c.creation || ""); return m ? new Date(Number(m[1]), Math.floor((Number(m[2]) - 1) / 3) * 3 + 12, 0, 12).toLocaleDateString("sv-SE") : ""; };
  const C0 = () => A.regle("admin.compta"), acreLe = (jour) => { const f = acreFin(); return !!C0().acre && !!f && jour <= f; };
  // Trois genres de recettes : "m" vente de marchandises, "s" prestations de services (BIC), "l" activité libérale (BNC).
  // Activité libérale : 25,6 % de cotisations + 0,2 % de formation (2026). shortcut: taux écrit ici, à passer dans Réglages si LUMIVEL est libéral et que le taux change.
  const TAUX_L = 25.8;
  // Versement libératoire : 1 % sur les ventes ; sur les services 1,7 % (commerciales, le cas des abonnements), réglage lib_s ; 2,2 % en libéral.
  const taux = (genre, jour) => { const c = C0(), base = genre === "m" ? c.taux_m : genre === "l" ? TAUX_L : c.taux_s; return (acreLe(jour || A.jourIso()) ? base * (1 - c.acre_pct / 100) : base) + (c.liberatoire ? (genre === "m" ? 1 : genre === "l" ? 2.2 : c.lib_s != null && c.lib_s !== "" ? Number(c.lib_s) : 1.7) : 0); };
  // b271 — l'année de création, les seuils sont réduits au prorata des jours d'activité (URSSAF, impots.gouv.fr : sources dans ETUDES-2026-12-24/admin-v3, § 10).
  // debutAnnee(an) : premier jour compté (1er janvier, ou la date de création si elle tombe dans l'année) ; part = jours d'activité ÷ jours de l'année.
  // 30/12/2026 — l'activité LUMIVEL, saisie à UN seul endroit (page Déclarations) : { nature: "" | "m" | "s" | "l", mois: { "AAAA-MM": centimes } }.
  // La nature n'est jamais supposée. Un mois absent est « pas saisi », pas zéro. Le solde bancaire noté (page Banque) est rangé avec : même clé « admin.entreprise ».
  const CLE_ENT = "admin.entreprise", LOCAL_ENT = "rt_admin_entreprise", NATURES = { m: "Vente de marchandises", s: "Prestations de services (BIC)", l: "Activité libérale (BNC)" };
  let ENT = { lumivel: { nature: "", mois: {} }, banque: null, local: false };
  const formeEnt = (v, local) => ({ lumivel: { nature: NATURES[((v || {}).lumivel || {}).nature] ? v.lumivel.nature : "", mois: ((v || {}).lumivel || {}).mois || {} }, banque: (v || {}).banque || null, local });
  async function lireEntreprise() {
    let v = null; try { v = await A.compta.lireCle(CLE_ENT); } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; }
    let l = null; if (!v) try { l = JSON.parse(localStorage.getItem(LOCAL_ENT) || "null"); } catch (e) { l = null; }
    return (ENT = formeEnt(v || l, !v && !!l));
  }
  /** Enregistre { lumivel } ou { banque }. Rend false si le serveur ne connaît pas encore la clé : c'est alors gardé sur cet appareil seulement. */
  async function ecrireEntreprise(plus) {
    const v = Object.assign({ lumivel: ENT.lumivel, banque: ENT.banque }, plus);
    try { await A.admin("config.set", { cle: CLE_ENT, valeur: v }); A.cache.config = null; ENT = formeEnt(v, false); try { localStorage.removeItem(LOCAL_ENT); } catch (e) { /* rien à effacer */ } return true; }
    catch (e) { if (!/Clé de configuration inconnue/.test(e.message)) throw e; localStorage.setItem(LOCAL_ENT, JSON.stringify(v)); ENT = formeEnt(v, true); return false; }
  }
  const lumiMois = (cle) => ENT.lumivel.mois[cle];   // undefined = pas saisi
  /** Ce que LUMIVEL a encaissé dans l'année, rangé dans sa nature : { m, s, l } en centimes. S'ajoute partout où la loi regarde l'entreprise entière. */
  const autres = (an) => { const o = { m: 0, s: 0, l: 0 }, n = ENT.lumivel.nature; if (n) Object.keys(ENT.lumivel.mois).forEach((k) => { if (k.startsWith(an + "-")) o[n] += ENT.lumivel.mois[k]; }); return o; };
  /** Les mois de la marque + LUMIVEL = les mois de l'entreprise. */
  const avecLumivel = (T) => T.map((x) => { const o = { nom: x.nom, cle: x.cle, m: x.m, s: x.s, l: 0 }, n = ENT.lumivel.nature; if (n) o[n] += lumiMois(x.cle) || 0; return o; });
  const debutAnnee = (an) => { const cr = String(C0().creation || ""); return cr.slice(0, 4) === String(an) ? cr : an + "-01-01"; };
  const joursEntre = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
  const partAnnee = (an) => (joursEntre(debutAnnee(an), an + "-12-31") + 1) / (joursEntre(an + "-01-01", an + "-12-31") + 1);
  // [nom, plafond en centimes (au prorata si « an » est l'année de création), valeur, seuil majoré de TVA en centimes ou 0]
  const plafonds = (an) => { const c = C0(), k = an ? partAnnee(an) : 1; return [["Plafond micro, total", c.pl_micro, (t) => t.m + t.s + (t.l || 0), 0], ["Plafond micro, services", c.pl_services, (t) => t.s + (t.l || 0), 0], ["Franchise de TVA, total", c.pl_tva, (t) => t.m + t.s + (t.l || 0), c.pl_tva_maj], ["Franchise de TVA, services", c.pl_tva_s, (t) => t.s + (t.l || 0), c.pl_tva_maj_s]].filter((x) => x[1] > 0).map((x) => [x[0], Math.round(x[1] * 100 * k), x[2], Math.round((Number(x[3]) || 0) * 100 * k)]); };
  // Où en sera-t-on le 31/12 au rythme actuel, et quel jour le plafond serait atteint (null si pas cette année).
  const projection = (an, v, max, auj) => { const d0 = debutAnnee(an), ecoules = joursEntre(d0, auj) + 1, total = joursEntre(d0, an + "-12-31") + 1; if (ecoules < 1 || ecoules > total || v <= 0) return null;
    const fin = Math.round((v / ecoules) * total), j = Math.ceil((max / v) * ecoules); return { fin, le: v < max && fin >= max ? new Date(Date.parse(d0 + "T12:00:00Z") + (j - 1) * 864e5).toISOString().slice(0, 10) : null }; };
  const MOIS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
  const moisParis = (d) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }).slice(0, 7);

  // ---------- b236 : tarifs des formules (config_globale « pub.tarifs », centimes), suivis par la fonction paiement ----------
  // Grille du code = celle de SUPABASE/paiement/paiement/logique.ts (PRIX) : sert de valeur de départ et de repli.
  // 02/01/2027 : OTM Tracker a ses deux formules (Table, Table Pro), à côté de celles des arbitres.
  const PRIX_CODE = { essentiel: { mois: 249, saison: 1999 }, pro: { mois: 499, saison: 3999 }, elite: { mois: 699, saison: 5599 }, otm_table: { mois: 199, saison: 1599 }, otm_table_pro: { mois: 349, saison: 2799 }, clips: { mois: 399, saison: 3199 }, option_clips: { mois: 249, saison: 1999 }, fondateur: { unique: 3499 } };
  const NOMS_F = { essentiel: "Essentiel", pro: "Pro", elite: "Élite", otm_table: "Table (OTM Tracker)", otm_table_pro: "Table Pro (OTM Tracker)", clips: "REF CLIPS seul", option_clips: "Option REF CLIPS (avec Essentiel ou Pro)", fondateur: "Fondateur (une fois)" };
  const virgule = (c) => (c / 100).toFixed(2).replace(".", ",");
  /** Grille à envoyer : une formule OTM restée au prix du code et jamais réglée n'est pas envoyée (un serveur pas encore mis à jour refuserait toute la grille). */
  const grilleAEnvoyer = (T, regle) => Object.fromEntries(Object.entries(T).filter(([k, g]) => !/^otm_/.test(k) || (regle || {})[k] || JSON.stringify(g) !== JSON.stringify(PRIX_CODE[k])));
  A.tarifs = { PRIX_CODE, NOMS_F, grilleAEnvoyer };   // lu par tests/gestion.test.js
  if (A.reglages) A.reglages.ajouter({ id: "tarifs", rub: "compta", ic: "€", coul: "#B45309", titre: "Tarifs des formules", desc: "Prix au mois et à la saison, Fondateur : suivis par le paiement", mots: "prix tarif formule abonnement essentiel pro élite fondateur clips otm table",
    rendre: async (box) => {
      const c = A.cache.config || (A.cache.config = await A.admin("config.get")), regle = ((c.data || []).find((r) => r.cle === "pub.tarifs") || {}).valeur || null;
      const G = Object.fromEntries(Object.keys(PRIX_CODE).map((k) => [k, Object.assign({}, PRIX_CODE[k], (regle || {})[k] || {})]));
      box.innerHTML = '<p class="rg-note">Les nouvelles ventes et les changements de formule suivent cette grille. Un abonnement au mois déjà ouvert garde son prix (Stripe). Le site et les CGV doivent afficher les mêmes prix : vérifie-les ci-dessous avant de mettre en ligne. Une hausse se prévient aux abonnés à l\'avance.</p>' +
        (regle ? "" : '<p class="mut tiny">Aucune grille réglée : le paiement suit la grille écrite dans le code (affichée ici).</p>') +
        '<div class="tbl"><table><thead><tr><th>Formule</th><th>Au mois (€)</th><th>À la saison (€)</th><th>Saison / 10 mois</th></tr></thead><tbody>' + Object.keys(PRIX_CODE).map((k) => "<tr><td>" + esc(NOMS_F[k]) + "</td>" +
          (G[k].unique != null ? '<td colspan="2"><input data-t="' + k + '.unique" inputmode="decimal" style="width:90px" value="' + virgule(G[k].unique) + '"></td><td></td>'
            : '<td><input data-t="' + k + '.mois" inputmode="decimal" style="width:90px" value="' + virgule(G[k].mois) + '"></td><td><input data-t="' + k + '.saison" inputmode="decimal" style="width:90px" value="' + virgule(G[k].saison) + '"></td><td class="tiny" data-eco="' + k + '"></td>') + "</tr>").join("") + "</tbody></table></div>" +
        '<div class="row"><button class="btn pri" id="taOk">Enregistrer la grille</button><button class="btn" id="taVerif">Vérifier le site et les CGV</button><button class="btn" id="taCode">Revenir aux prix du code</button></div><div id="taRes" class="tiny"></div>';
      const lire = () => { const T = {}; let err = ""; box.querySelectorAll("[data-t]").forEach((i) => { const [k, p] = i.dataset.t.split("."), v = Math.round(Number(i.value.trim().replace(/\s/g, "").replace(",", ".")) * 100); if (!Number.isInteger(v) || v < 50) err = err || NOMS_F[k] + " : prix mal écrit (0,50 € au moins)"; (T[k] = T[k] || {})[p] = v; }); return { T, err }; };
      const eco = () => { const { T } = lire(); Object.keys(T).forEach((k) => { const z = box.querySelector('[data-eco="' + k + '"]'); if (z && T[k].mois && T[k].saison) { const e = Math.round((1 - T[k].saison / (10 * T[k].mois)) * 100); z.textContent = e > 0 ? "−" + e + "\u00a0%" : "pas moins cher"; z.className = "tiny " + (e > 0 ? "" : "err"); } }); };
      box.addEventListener("input", eco); eco();
      box.querySelector("#taVerif").onclick = async () => { const { T, err } = lire(), out = box.querySelector("#taRes"); if (err) return toast(err, "err"); out.textContent = "Lecture du site…";
        const prix = [...new Set(Object.values(T).flatMap((g) => Object.values(g)).map(virgule))];
        let j; try { j = await A.admin("site.verifier_prix", { prix }); } catch (e) { out.innerHTML = '<p class="err">' + esc(/Action inconnue/.test(e.message) ? "Vérification du site : la fonction « admin » doit être mise à jour." : e.message) + "</p>"; return; }
        const lignes = (j.pages || []).map((x) => "<li>" + esc(x.page) + " : " + (x.erreur ? badge("illisible : " + x.erreur, "gray") : x.absents.length ? badge("absents : " + x.absents.join(", ") + "\u00a0€", "orange") : badge("tous les prix y sont", "green")) + "</li>");
        out.innerHTML = "<ul class=\"an-l\">" + lignes.join("") + '</ul><p class="mut tiny">Un prix « absent » d\'une page qui ne le montre pas (ex. Fondateur sur le panier) peut être normal ; sur les CGV, tous doivent y être.</p>'; };
      const enregistrer = async (T, quoi) => {
        const diff = Object.keys(T).flatMap((k) => Object.keys(T[k]).filter((p) => T[k][p] !== G[k][p]).map((p) => NOMS_F[k] + " " + (p === "unique" ? "" : p === "mois" ? "au mois" : "à la saison") + " : " + virgule(G[k][p]) + " € → <b>" + virgule(T[k][p]) + " €</b>"));
        if (!diff.length) return toast("Aucun prix n'a changé", "");
        if (!(await A.confirmer(quoi, "<ul class=\"an-l\"><li>" + diff.join("</li><li>") + "</li></ul>Les nouvelles ventes suivent ces prix dans la minute. Abonnés au mois en cours : prix inchangé. Pense au site et aux CGV.", "Enregistrer", true))) return;
        try { await A.admin("config.set", { cle: "pub.tarifs", valeur: grilleAEnvoyer(T, regle) }); A.cache.config = null; toast("Grille enregistrée (tracée dans le journal)", "ok"); await A.rendus.config(false); }
        catch (e) { toast(/Clé de configuration inconnue/.test(e.message) ? "Le serveur ne connaît pas encore les tarifs réglables : la fonction « admin » doit être mise à jour." : /formule inconnue : otm/.test(e.message) ? "Le serveur ne connaît pas encore les formules OTM : les fonctions « admin » et « paiement » doivent être mises à jour. Rien n'a changé." : e.message, "err"); } };
      box.querySelector("#taOk").onclick = () => { const { T, err } = lire(); if (err) return toast(err, "err"); enregistrer(T, "Changer les tarifs"); };
      box.querySelector("#taCode").onclick = () => enregistrer(JSON.parse(JSON.stringify(PRIX_CODE)), "Revenir aux prix du code");
    } });

  // ---------- Comptabilité : calculs ----------
  // Une recette : { mois: "AAAA-MM", genre: "m" (marchandises) | "s" (services), v: centimes (négatif = remboursement) }
  function recettesBoutique(commandes) {
    const R = [];
    (commandes || []).forEach((c) => {
      R.push({ mois: moisParis(c.cree_le), genre: "m", v: Number(c.total) || 0 });
      const L = c.remboursements || [], dit = L.reduce((t, x) => t + (Number(x.montant) || 0), 0), reel = c.statut === "remboursee" ? Number(c.total) || 0 : Math.max(Number(c.rembourse) || 0, dit);
      L.forEach((x) => R.push({ mois: moisParis(x.le || c.cree_le), genre: "m", v: -(Number(x.montant) || 0) }));   // sans date : rangé au mois de la vente (audit 13/12)
      if (reel > dit) R.push({ mois: moisParis(c.cree_le), genre: "m", v: dit - reel });   // remboursement sans date connue : rangé au mois de la vente
    });
    return R;
  }
  // Livre des recettes de la fonction « paiement » : date ; référence ; client ; nature ; montant ; mode (séparateur « ; », guillemets doublés).
  // « 12,90 », « 12,90 € », « 1 234,56 », « 1.234,56 », « -10,00 » → centimes (audit 13/12 : un symbole donnait 0 sans rien dire).
  const montantLivre = (x) => { let t = String(x == null ? "" : x).replace(/[^\d,.-]/g, ""); if (t.includes(",")) t = t.replace(/\./g, "").replace(",", "."); return Math.round(Number(t) * 100) || 0; };
  // b278 (audit de l'argent) — services ou marchandises : le livre le dit lui-même (colonne « Activité » du CSV, champ « activite » du détail,
  // posés par la fonction paiement). Le mot « marchandise » dans le libellé ne sert plus que pour un serveur pas encore à jour.
  const estM = (activite, nature) => (activite ? /^marchandise/i.test(String(activite).trim()) : /marchandise/i.test(nature || ""));
  function recettesLivre(texte) {
    const R = [];
    String(texte || "").replace(/^﻿/, "").split(/\r?\n/).slice(1).forEach((l) => {
      const c = [...l.matchAll(/(?:^|;)(?:"((?:[^"]|"")*)"|([^;]*))/g)].map((m) => (m[1] != null ? m[1].replace(/""/g, '"') : m[2]));
      const fr = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(c[0] || ""), iso = /^(\d{4})-(\d{2})-\d{2}/.exec(c[0] || "");
      if (!fr && !iso) return;   // ligne « Total » ou vide
      R.push({ mois: fr ? fr[3] + "-" + fr[2] : iso[1] + "-" + iso[2], genre: estM(c[6], c[3]) ? "m" : "s", v: montantLivre(c[4]) });
    });
    return R;
  }
  function parMois(an, recettes, achats, commandes, depenses) {
    const T = MOIS.map((nom, i) => ({ nom, cle: an + "-" + String(i + 1).padStart(2, "0"), m: 0, s: 0, achats: 0, port: 0, dep: 0 })), de = (k) => T.find((x) => x.cle === k);
    recettes.forEach((r) => { const x = de(r.mois); if (x) x[r.genre] += r.v; });
    (achats || []).forEach((a) => { if (a.statut === "annule" || a.cout == null) return; const x = de(moisParis(a.cree_le)); if (x) x.achats += Number(a.cout) || 0; });
    (commandes || []).forEach((c) => { if (c.cout_envoi == null) return; const x = de(moisParis(c.expediee_le || c.cree_le)); if (x) x.port += Number(c.cout_envoi) || 0; });
    (depenses || []).filter(compte).forEach((d) => { const x = de(String(d.le).slice(0, 7)); if (x) x.dep += Number(d.montant) || 0; });   // D35 : justificatifs hors totaux
    return T;
  }
  const cotisations = (t, jour) => Math.round(Math.max(0, t.m) * taux("m", jour) / 100 + Math.max(0, t.s) * taux("s", jour) / 100 + Math.max(0, t.l || 0) * taux("l", jour) / 100);
  // b277 (audit de l'argent, lot 2) — les cotisations se calculent sur la PÉRIODE déclarée (trimestre ou mois), pas mois par mois : un mois de
  // remboursements réduit la base du trimestre (essai : 100 €, −50 €, 0 € → 10,70 €, pas 21,40 €). Pose x.cot sur chaque mois (peut être
  // négatif) et rend le total de l'année, plancher à 0 par période. T = les mois dans l'ordre, depuis janvier.
  function cotiser(T) { const n = C0().rythme === "mois" ? 1 : 3; let total = 0;
    T.forEach((x) => { const j = x.cle ? x.cle + "-15" : undefined; x.cot = Math.round(x.m * taux("m", j) / 100 + x.s * taux("s", j) / 100 + (x.l || 0) * taux("l", j) / 100); });
    for (let i = 0; i < T.length; i += n) { const G = T.slice(i, i + n), f = G[G.length - 1]; total += cotisations({ m: G.reduce((t, x) => t + x.m, 0), s: G.reduce((t, x) => t + x.s, 0), l: G.reduce((t, x) => t + (x.l || 0), 0) }, f.cle ? f.cle + "-15" : undefined); }
    return total; }
  // Déclarations URSSAF (à faire même à 0 €). Au trimestre : 30/04, 31/07, 31/10, 31/01 ; au mois : avant la fin du mois suivant.
  // b276 (audit de l'argent du 25/12, défaut 7) — rien n'est dû avant la création ; la PREMIÈRE déclaration est regroupée : elle couvre
  // de la création à la fin du trimestre suivant (création entre janvier et mars : à déclarer avant le 31 juillet). La date exacte se lit
  // sur l'espace URSSAF : le réglage « premiere » la remplace quand il est rempli. Sans date de création : calendrier simple, comme avant.
  const jourDe = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"), fr2 = (iso) => iso.slice(8) + "/" + iso.slice(5, 7) + "/" + iso.slice(2, 4);
  // Toutes les périodes à déclarer dont l'échéance tombe entre « du » et « au » (objets Date) : [{ quoi, le (Date) }].
  function periodes(du, au) {
    const c = C0(), mois = c.rythme === "mois", cr = /^\d{4}-\d{2}-\d{2}$/.test(c.creation || "") ? new Date(c.creation + "T12:00:00") : null, L = [];
    for (let a = du.getFullYear() - 1; a <= au.getFullYear() + 1; a++) for (let k = 0; k < (mois ? 12 : 4); k++) {
      const fin = mois ? new Date(a, k + 1, 0, 23, 59) : new Date(a, 3 * k + 3, 0, 23, 59), le = mois ? new Date(a, k + 2, 0) : new Date(a, 3 * k + 4, 0);   // « le » à minuit : comparé à des jours
      const mm = (x) => a + "-" + String(x + 1).padStart(2, "0");
      L.push({ quoi: mois ? MOIS[k] + " " + a : ["1er", "2e", "3e", "4e"][k] + " trimestre " + a, fin, le, mois: mois ? [mm(k)] : [mm(3 * k), mm(3 * k + 1), mm(3 * k + 2)] });
    }
    let P = L;
    if (cr) { P = L.filter((x) => x.fin >= cr);   // rien avant la création
      const suivante = P[1] || P[0], premiere = /^\d{4}-\d{2}-\d{2}$/.test(c.premiere || "") ? new Date(c.premiere + "T00:00:00") : suivante.le, groupe = P.filter((x) => x.le <= premiere);
      if (groupe.length) P = [{ quoi: "1re déclaration (" + fr2(c.creation) + " au " + fr2(jourDe(groupe[groupe.length - 1].fin)) + ")", le: premiere, mois: groupe.flatMap((x) => x.mois).filter((m) => m >= c.creation.slice(0, 7)) }].concat(P.filter((x) => x.le > premiere)); }
    return P.filter((x) => x.le >= du && x.le <= au).map((x) => ({ quoi: x.quoi, le: x.le, mois: x.mois }));
  }
  // La prochaine déclaration à partir du jour d.
  function echeance(d) {
    const jour = new Date(d.getFullYear(), d.getMonth(), d.getDate()), x = periodes(jour, new Date(jour.getFullYear() + 2, 0, 31))[0];
    return { le: x.le, quoi: x.quoi, mois: x.mois, dans: Math.round((x.le - jour) / 864e5) };
  }
  // Les déclarations dont la date est passée et que Clément n'a pas notées « faites » (12 mois en arrière au plus) : elles restent affichées.
  function enRetard(d, faites) {
    const jour = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return periodes(new Date(jour.getFullYear() - 1, jour.getMonth(), jour.getDate()), new Date(jour.getTime() - 864e5)).filter((x) => !(faites || []).includes(x.quoi));
  }
  A.compta = { estM, acreFin, taux, recettesBoutique, recettesLivre, montantLivre, parMois, cotisations, cotiser, echeance, enRetard };
  Object.assign(A.compta, { periodes, lireEntreprise, ecrireEntreprise, lumiMois, avecLumivel, entreprise: () => ENT, NATURES });
  A.compta.plafonds = plafonds; A.compta.projection = projection; A.compta.partAnnee = partAnnee; A.compta.autres = autres;   // b271 : testés dans tests/gestion.test.js
  // b236 — essai d'un code promo dans l'admin : MÊME règle que le serveur (validerPromo, SUPABASE/boutique/boutique/logique.ts), sans consommer d'usage.
  // Garder les deux identiques : SUPABASE/boutique/boutique/promo-parite.test.ts les compare.
  A.promoEssai = function (p, sousTotal, jour) {
    if (!p || p.actif !== true) return { erreur: "PROMO" };
    const j = jour || new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
    if (p.debut && j < String(p.debut)) return { erreur: "PROMO" };
    if (p.fin && j > String(p.fin)) return { erreur: "PROMO" };
    if (p.max_usages != null && Number(p.usages) >= Number(p.max_usages)) return { erreur: "PROMO" };
    if (Number(p.min_panier) > 0 && sousTotal < Number(p.min_panier)) return { erreur: "PROMO_MIN", min: Number(p.min_panier) };
    const v = Number(p.valeur); let remise = 0;
    if (p.type === "pourcent" && Number.isInteger(v) && v >= 1 && v <= 100) remise = Math.floor(sousTotal * v / 100);
    else if (p.type === "montant" && Number.isInteger(v) && v > 0) remise = Math.min(v, sousTotal);
    else return { erreur: "PROMO" };
    return remise > 0 ? { remise } : { erreur: "PROMO" };
  };   // pour l'essai automatique du banc

  // ---------- Autres dépenses (outils, hébergement, matériel…) : table compta_depenses, par la fonction « admin » ----------
  const CATS = ["Outils et logiciels", "Hébergement", "Intelligence artificielle", "Matériel", "Emballage", "Publicité", "Banque et Stripe", "Assurance", "Téléphone et internet", "Comptable et juridique", "Formalités", "Don cancer du sein", "Don cancers masculins", "Autre"];
  A.compta.CATS = CATS;
  // b277 (audit de l'argent, lot 2) : le registre des achats doit donner le mode de règlement de chaque ligne. Liste fermée, la même que le serveur.
  const MODES = ["Carte bancaire", "Virement", "Prélèvement", "Espèces", "Chèque", "PayPal"], modeSel = (v) => '<select name="mode" aria-label="Mode de règlement">' + MODES.map((m) => "<option" + (m === (v || MODES[0]) ? " selected" : "") + ">" + esc(m) + "</option>").join("") + "</select>";
  A.compta.MODES = MODES;   // b274 : l'ajout rapide de la page Charges propose les mêmes catégories
  // b234 (D34/D35) : une dépense compte dans les totaux si elle a un montant et n'est pas un justificatif (TopTex, Boxtal, Stripe : déjà comptés ailleurs).
  // b277 (audit de l'argent, lot 2) : ni « à vérifier » (pas encore validée : montant peut-être faux ou en devise) ni annulée.
  // 30/12/2026 : ni rattachée à une commande fournisseur (d.commande, posé par « charges ») : c'est la commande qui compte.
  function compte(d) { return !!d && d.montant != null && !d.commande && !d.justificatif && d.statut !== "a_verifier" && d.statut !== "annule"; }
  A.compta.compte = compte;
  // ---------- 30/12/2026 : les charges, sans oubli ni double compte ----------
  // Règle unique : une commande fournisseur compte UNE fois, à sa date, au montant payé ; s'il n'a pas été noté, au montant de sa facture. La facture rattachée ne s'ajoute jamais.
  // Deux origines : les achats de l'Atelier (boutique_achats) et les bons passés pour le stock, qui n'ont pas d'achat dans l'Atelier et n'étaient comptés nulle part.
  function achatsComptes(achats, bons, depenses) {
    const D = (depenses || []).filter((d) => d.montant != null && d.statut !== "a_verifier" && d.statut !== "annule"), som = (F) => (F.length ? F.reduce((t, d) => t + Number(d.montant), 0) : null);
    return (achats || []).filter((a) => a.statut !== "annule").map((a) => { const F = D.filter((d) => d.achat_id === a.id); return Object.assign({}, a, { cout: a.cout ?? som(F), facture: F.length > 0 }); })
      .concat((bons || []).filter((b) => !b.ancien_achat_id && ["commande", "recu_partiel", "recu", "facture"].includes(b.statut)).map((b) => { const ids = (b.factures || []).map((f) => f.id), F = D.filter((d) => ids.includes(d.id) || d.erp_bon_id === b.id);
        return { id: "b" + b.id, bon: b.id, factures: ids, numero: b.numero, fournisseur: (b.fournisseurs || {}).nom || "", ref: b.ref_fournisseur || "", cree_le: b.commande_le || b.cree_le, recu_le: b.recu_le, statut: b.statut, cout: b.total ?? som(F), facture: F.length > 0 }; })); }
  /** Pose d.commande sur chaque facture rattachée à une commande vivante. */
  const marquer = (depenses, L) => { (depenses || []).forEach((d) => { const a = L.find((x) => (x.bon ? x.factures.includes(d.id) || d.erp_bon_id === x.bon : x.id === d.achat_id)); if (a) d.commande = a.id; else delete d.commande; }); return depenses; };
  /** Tout ce qui sort : { boutique, achats (comptés), dep (marquées), err }. Une source absente vaut null. */
  async function charges(force) {
    let err = null; const sur = (p) => p.then((v) => v, (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return null; });
    const [boutique, bons, dep] = await Promise.all([sur(bq.charger(force)), sur(A.achats ? A.achats.charger(force) : A.admin("erp.bons.liste").then((j) => j.data)), !force && A.cache.depenses ? A.cache.depenses : A.admin("compta.depenses.liste").then((j) => (A.cache.depenses = j.data || []), (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; err = e; return null; })]);
    const L = achatsComptes((boutique || {}).achats, bons, dep); marquer(dep, L); return { boutique, achats: L, dep, err };
  }
  Object.assign(A.compta, { achatsComptes, marquer, charges });
  const PDF_OK = /^https:\/\/drive\.google\.com\//;
  // b237 (D34) — facture fournisseur ↔ achat de l'Atelier : achats proposés (même fournisseur d'abord, montant le plus proche), écart signalé.
  const nomF = (n) => String(n || "").replace(/\s*\(.*\)\s*$/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const numAch = (a) => "ACH-" + String(a.id).padStart(4, "0");
  const ecartAchat = (d, a) => (a && a.cout != null && d.montant != null ? d.montant - a.cout : null);
  function achatHtml(d, achats) {
    if (!achats) return "";
    if (d.achat_id) { const a = achats.find((x) => x.id === d.achat_id), e = ecartAchat(d, a);
      return '<br><span class="tiny">' + (a ? "Achat " + esc(numAch(a)) + " · " + esc(a.fournisseur || "") : "Achat n° " + esc(d.achat_id)) + " " + (e == null ? badge(d.montant == null ? "montant de la facture à lire" : "montant de l'achat inconnu", "gray") : e === 0 ? badge("montant identique", "green") : badge("écart " + bq.eurC(e), "red")) + ' <button type="button" class="af-lien" data-delier="' + esc(d.id) + '">détacher</button></span>'; }
    if (d.source !== "mail" && !d.fournisseur) return "";
    const L = achats.filter((a) => a.statut !== "annule").map((a) => ({ a, meme: d.fournisseur && nomF(a.fournisseur) === nomF(d.fournisseur), ec: Math.abs(ecartAchat(d, a) ?? 1e9) }))
      .sort((x, y) => (y.meme - x.meme) || (x.ec - y.ec)).slice(0, 15);
    return L.length ? '<br><select class="tiny" data-lier="' + esc(d.id) + '" aria-label="Rattacher à un achat"><option value="">Rattacher à un achat de l\'Atelier…</option>' + L.map(({ a, meme }) => '<option value="' + a.id + '">' + esc(numAch(a) + " · " + (a.fournisseur || "?") + " · " + A.fmtD(a.cree_le) + (a.cout != null ? " · " + bq.eurC(a.cout) : "")) + (meme ? " ★" : "") + "</option>").join("") + "</select>" : "";
  }
  A.compta.ecartAchat = ecartAchat;
  // b282 : « an » = une année (2026) ou une période { du, au, nom }, pour que l'onglet Dépenses suive la période choisie.
  const periodeDe = (an) => (an && typeof an === "object" ? { nom: an.nom, dans: (j) => String(j).slice(0, 10) >= an.du && String(j).slice(0, 10) <= an.au } : { nom: String(an), dans: (j) => String(j).startsWith(String(an)) });
  const jourP = (d) => new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  // 26/12/2026 (revue de Clément, lot 3) — page Factures : ce qui est à vérifier d'abord, puis la liste par pages de 25. Une dépense sans facture se voit.
  const aPiece = (d) => !!(d.sha256 || PDF_OK.test(d.pdf_url || ""));
  A.compta.sansPiece = (d) => d.auto ? d.montant != null && !d.auto.facture : !["a_verifier", "annule"].includes(d.statut) && !d.justificatif && !aPiece(d);
  // Une facture d'achat boutique dite « déjà comptée ailleurs », mais rattachée à aucune commande : elle ne compte nulle part, le coût est perdu.
  const orpheline = (d) => d.justificatif && !d.commande && d.statut === "ok" && /achats? boutique/i.test(d.cat);
  A.compta.orpheline = orpheline;
  const ETAT_DEP = { "commande fournisseur": "blue", "montant à noter": "orange", "avec sa commande": "gray", "comptée nulle part": "red", "à vérifier": "orange", "facture manquante": "red", "en ordre": "green", "déjà comptée ailleurs": "gray", "annulée": "gray" };
  const etatDep = (d) => (d.auto ? (d.montant == null ? "montant à noter" : "commande fournisseur") : d.commande ? "avec sa commande" : orpheline(d) ? "comptée nulle part" : d.statut === "annule" ? "annulée" : d.statut === "a_verifier" ? "à vérifier" : d.justificatif ? "déjà comptée ailleurs" : aPiece(d) ? "en ordre" : "facture manquante");
  const boutonDep = (act, d, t, pri) => '<button type="button" class="btn sm' + (pri ? " pri" : "") + '" data-dep="' + act + '" data-id="' + esc(d.id) + '">' + t + "</button>";
  const colsDep = [{ t: "Date", k: "le", r: (d) => esc(A.fmtD(d.le)) }, { t: "Pièce", k: "quoi", r: (d) => '<b data-cle="' + esc(d.id) + '">' + esc(d.quoi) + "</b>" + '<br><small class="mut">' + esc((d.justificatif || d.commande ? "" : A.finance.compteDe(d.cat) + " ") + d.cat + (d.piece ? " · n° " + d.piece : "")) + "</small>" },
    { t: "État", k: etatDep, r: (d) => badge(etatDep(d), ETAT_DEP[etatDep(d)]) },
    { t: "Montant", k: "montant", cl: "num right", r: (d) => (d.montant == null ? badge(d.auto ? "à noter" : "à lire", "orange") : esc(bq.eurC(d.montant))) }];
  // La fiche de la pièce choisie : ce qu'elle dit, ce qu'on peut en faire. Le PDF est dessous.
  const panneauDep = (d, achats) => d.auto ? A.compta.fichePiece([["Fournisseur", d.fournisseur], ["Numéro", d.piece], ["Commandé le", A.fmtD(d.le)], ["Montant payé", d.montant == null ? "à noter" : bq.eurC(d.montant)], ["Compte", A.finance.nomCompte(607)]]) + '<p class="mut">' + (d.montant == null ? "Le montant payé n'est pas noté et aucune facture n'est rattachée : cette commande ne compte pas encore." : "Ajoutée toute seule quand tu as noté la commande. Sa facture, une fois rattachée, ne s'ajoute pas une deuxième fois.") + '</p><div class="row"><a class="btn sm" href="' + (d.auto.bon ? "#bons/" + d.auto.bon : "#atelier") + '">Ouvrir la commande</a></div>' : A.compta.fichePiece([["Fournisseur", d.fournisseur], ["Numéro", d.piece], ["Date", A.fmtD(d.le)], ["Montant", d.montant == null ? "à saisir" : bq.eurC(d.montant)], ["Compte", d.justificatif ? "déjà comptée ailleurs" : A.finance.nomCompte(A.finance.compteDe(d.cat))], ["Poste", d.cat], ["Réglée par", d.mode], ["Note", d.note]]).replace("</dl>", "<div><dt>État</dt><dd>" + badge(etatDep(d), ETAT_DEP[etatDep(d)]) + "</dd></div></dl>") + (achatHtml(d, achats).replace(/^<br>/, '<div class="cx-ach">') + (achatHtml(d, achats) ? "</div>" : "")) +
    '<div class="row">' + (d.statut === "a_verifier" && d.montant != null ? boutonDep("valider", d, "Valider", true) : "") + (aPiece(d) ? boutonDep("voir", d, "Ouvrir") : d.statut === "annule" ? "" : boutonDep("joindre", d, "Joindre la facture", true)) + (d.statut === "annule" ? "" : boutonDep("corriger", d, "Corriger") + boutonDep("annuler", d, "Annuler")) + "</div>";
  async function apercuDep(z, d) {
    if (d.auto) { d = (A.cache.depenses || []).find((x) => x.commande === d.auto.id && aPiece(x)) || {}; if (!d.id) { z.innerHTML = '<p class="vide">Facture pas encore rattachée. Ajoute-la, puis rattache-la à cette commande.</p>'; return; } }
    if (!aPiece(d)) { z.innerHTML = '<p class="vide">Aucune facture jointe.</p>'; return; }
    if (!d.sha256) { z.innerHTML = '<p class="vide">Cette facture est rangée dans Drive : le bouton « Ouvrir » l\'affiche.</p>'; return; }
    try { await A.compta.pdfDans(z, (await A.admin("compta.piece.lien", { id: d.id })).url); } catch (e) { z.innerHTML = '<p class="vide">Aperçu impossible ici : ' + esc(pasAJour(e, "ouvrir cette facture")) + "</p>"; }
  }

  // ---------- Dépense = facture d'abord : photo ou fichier → lecture automatique → vérification → enregistrement ----------
  // Tout devient un PDF ici, dans l'appareil : une seule sorte de fichier pour les archives, Pennylane et le robot. Redessiner la photo l'allège et
  // enlève la position GPS qu'elle contient. Plusieurs photos = plusieurs pages du même PDF.
  const MAX_PDF = 9.5e6;
  const enB64 = (octets) => { let t = ""; for (let i = 0; i < octets.length; i += 32768) t += String.fromCharCode.apply(null, octets.subarray(i, i + 32768)); return btoa(t); };
  async function enPdf(fichiers) {
    const F = [...fichiers]; if (!F.length) throw new Error("Aucun fichier choisi.");
    const pdfs = F.filter((f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name));
    if (pdfs.length && F.length > 1) throw new Error("Un seul PDF à la fois : une dépense, une facture.");
    if (pdfs.length) { const o = new Uint8Array(await pdfs[0].arrayBuffer()); if (String.fromCharCode(...o.subarray(0, 5)) !== "%PDF-") throw new Error("Ce fichier n'est pas un vrai PDF."); if (o.length > MAX_PDF) throw new Error("Ce PDF est trop lourd (9 Mo au plus)."); return o; }
    const jsPDF = await A.docs.jsPDF(); let doc = null;
    for (const f of F.slice(0, 10)) {
      let im; try { im = await createImageBitmap(f, { imageOrientation: "from-image" }); } catch (e) { throw new Error("Cette image ne s'ouvre pas ici. Reprends la photo, ou choisis un fichier JPG, PNG ou PDF."); }
      const k = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      const paysage = c.width > c.height, W = paysage ? 297 : 210, H = paysage ? 210 : 297, e = Math.min(W / c.width, H / c.height), o = paysage ? "landscape" : "portrait";
      if (!doc) doc = new jsPDF({ unit: "mm", format: "a4", orientation: o }); else doc.addPage("a4", o);
      doc.addImage(c.toDataURL("image/jpeg", 0.82), "JPEG", (W - c.width * e) / 2, (H - c.height * e) / 2, c.width * e, c.height * e);
    }
    return new Uint8Array(doc.output("arraybuffer"));
  }
  const pasAJour = (e, quoi) => (/Action inconnue/.test(e.message) ? "Le serveur ne sait pas encore " + quoi + " : la fonction « admin » doit être mise à jour." : e.message);
  const choixFichier = '<div class="ct-pose" id="ndPose"><p><b>Commence par la facture ou le ticket.</b></p><p class="mut">Sans facture, la dépense ne s\'enregistre pas.</p><div class="row"><label class="btn pri">Prendre en photo<input type="file" data-nd accept="image/*" capture="environment" hidden></label><label class="btn">Choisir un fichier<input type="file" data-nd accept="application/pdf,image/*" multiple hidden></label></div><p class="mut tiny">PDF, JPG ou PNG. Tu peux aussi déposer le fichier ici.</p><p class="err" id="ndErr" role="alert"></p></div>';
  function brancherFichier(z, suite) {
    const err = (t) => { const x = z.querySelector("#ndErr"); if (x) x.textContent = t; }, pose = z.querySelector("#ndPose");
    const prendre = async (F) => { if (!F.length) return; err(""); pose.classList.add("ct-lit"); try { await suite(await enPdf(F)); } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) return A.erreur(e); err(pasAJour(e, "ranger une facture")); } finally { pose.classList.remove("ct-lit"); } };
    z.querySelectorAll("[data-nd]").forEach((i) => (i.onchange = () => prendre([...i.files])));
    pose.ondragover = (e) => { e.preventDefault(); pose.classList.add("ct-sur"); }; pose.ondragleave = () => pose.classList.remove("ct-sur");
    pose.ondrop = (e) => { e.preventDefault(); pose.classList.remove("ct-sur"); prendre([...e.dataTransfer.files]); };
  }
  /** o : valeurs déjà connues { quoi, cat, fournisseur, montant } et apres(id) appelé une fois la dépense enregistrée. */
  A.compta.nouvelleDepense = (o) => { o = o || {};
    A.dialogue("Ajouter une dépense", choixFichier, (z) => brancherFichier(z, async (pdf) => {
      const r = await A.admin("compta.piece.lire", { pdf: enB64(pdf) }), lu = r.lu || {};
      if (r.deja) { z.querySelector("#ndErr").textContent = "Cette facture est déjà enregistrée (dépense du " + A.fmtD(r.deja.le) + ", " + r.deja.quoi + ")."; return; }
      const v = Object.assign({}, lu, Object.fromEntries(Object.entries(o).filter(([k, x]) => x != null && x !== "" && k !== "apres" && (lu[k] == null || k === "cat")))), url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" })), cats = CATS.includes(v.cat) || !v.cat ? CATS : [v.cat].concat(CATS);
      z.innerHTML = '<p class="ct-dit">' + (r.lue ? "Facture lue. <b>Vérifie les champs</b>, surtout le montant et la date." : "Facture rangée, mais <b>pas lue automatiquement</b>. Recopie les champs.") + (lu.note ? " <span class=\"mut\">" + esc(lu.note) + "</span>" : "") + ' <a target="_blank" rel="noopener" href="' + url + '">Voir la facture</a></p>' +
        '<form class="dlg-f" id="ndF" novalidate><label>Montant payé, taxes comprises (€) <input name="montant" inputmode="decimal" maxlength="12" placeholder="12,90" value="' + (v.montant == null ? "" : (v.montant / 100).toFixed(2).replace(".", ",")) + '"><small class="err" data-e="montant"></small></label><label>Date de la facture <input type="date" name="le" max="' + A.jourIso() + '" value="' + esc(v.le || "") + '"><small class="err" data-e="le"></small></label>' +
        '<label>Fournisseur <input name="fournisseur" maxlength="80" value="' + esc(v.fournisseur || "") + '"><small class="err" data-e="fournisseur"></small></label><label>Pour quoi <input name="quoi" maxlength="120" placeholder="Abonnement de décembre" value="' + esc(v.quoi || "") + '"><small class="err" data-e="quoi"></small></label>' +
        '<label>Poste du budget <select name="cat">' + cats.map((c) => "<option" + (c === (v.cat || "Autre") ? " selected" : "") + ">" + esc(c) + "</option>").join("") + "</select></label><label>Payé par " + modeSel(((A.regle && C0()) || {}).mode_defaut) + '</label><label>N° de la facture <input name="piece" maxlength="60" value="' + esc(v.piece || "") + '"></label>' +
        '<label class="chk"><input type="checkbox" name="justificatif"' + (v.justificatif ? " checked" : "") + '><span>Déjà comptée ailleurs (achat de la boutique, étiquette Boxtal, frais Stripe) : ne pas l\'ajouter au total</span></label><div class="row"><button class="btn pri">Enregistrer la dépense</button></div></form>';
      const f = z.querySelector("#ndF"), dit = (n, t) => { z.querySelector('[data-e="' + n + '"]').textContent = t; f[n].setAttribute("aria-invalid", t ? "true" : "false"); return !t; };
      const juge = { montant: () => { const m = euros(f.montant.value); return dit("montant", !f.montant.value.trim() ? "Écris le montant payé." : !Number.isInteger(m) || !m ? "Chiffres seulement, par exemple 12,90." : ""); }, le: () => dit("le", !f.le.value ? "Choisis la date de la facture." : f.le.value > A.jourIso() ? "Cette date n'est pas encore passée." : ""),
        fournisseur: () => dit("fournisseur", f.fournisseur.value.trim() ? "" : "Écris le nom de l'entreprise qui facture."), quoi: () => dit("quoi", f.quoi.value.trim() ? "" : "Écris en quelques mots ce que tu as acheté.") };
      Object.keys(juge).forEach((n) => { f[n].oninput = () => { if (f[n].getAttribute("aria-invalid") === "true") juge[n](); }; f[n].onblur = juge[n]; });
      f.onsubmit = async (e) => { e.preventDefault(); const faux = Object.keys(juge).filter((n) => !juge[n]()); if (faux.length) return f[faux[0]].focus();
        const b = f.querySelector("button.pri"); b.disabled = true;
        try { const j = await A.admin("compta.depenses.ajouter", { sha256: r.sha256, le: f.le.value, quoi: f.quoi.value.trim(), cat: f.cat.value, montant: euros(f.montant.value), fournisseur: f.fournisseur.value.trim(), piece: f.piece.value.trim(), justificatif: f.justificatif.checked, mode: f.mode.value });
          A.fermerDlg(); URL.revokeObjectURL(url); A.cache.depenses = null; toast("Dépense enregistrée ✓", "ok"); if (o.apres) await o.apres(j.id, f.le.value); else if (A.rendus[A.courant()]) await A.rendus[A.courant()](false); }
        catch (x) { b.disabled = false; toast(pasAJour(x, "enregistrer une facture"), "err"); } };
      f.montant.focus();
    }));
  };
  // Joindre la facture d'une dépense déjà notée (avant ce jour, on pouvait noter sans facture).
  const joindre = (d, relire) => A.dialogue("Joindre la facture : " + d.quoi, choixFichier, (z) => brancherFichier(z, async (pdf) => { await A.admin("compta.depenses.joindre", { id: d.id, pdf: enB64(pdf) }); A.fermerDlg(); toast("Facture jointe ✓", "ok"); await relire(); }));
  const voirPiece = async (d) => { if (!d.sha256) return window.open(d.pdf_url, "_blank", "noopener"); try { const r = await A.admin("compta.piece.lien", { id: d.id }); window.open(r.url, "_blank", "noopener"); } catch (e) { if (PDF_OK.test(d.pdf_url || "")) return window.open(d.pdf_url, "_blank", "noopener"); toast(pasAJour(e, "ouvrir cette facture"), "err"); } };
  const euros = (v) => Math.round(Number(String(v).trim().replace(/\s/g, "").replace(",", ".")) * 100);
  function corriger(d, relire) {
    const cats = CATS.includes(d.cat) ? CATS : [d.cat].concat(CATS);
    A.dialogue("Corriger la dépense", '<form class="dlg-f" id="dpcF"><label>Date <input type="date" name="le" required value="' + esc(d.le) + '"></label><label>Fournisseur <input name="fournisseur" maxlength="80" value="' + esc(d.fournisseur || "") + '"></label>' +
      '<label>N° de la pièce <input name="piece" maxlength="60" value="' + esc(d.piece || "") + '"></label><label>Quoi <input name="quoi" required maxlength="120" value="' + esc(d.quoi) + '"></label>' +
      '<label>Catégorie <select name="cat">' + cats.map((c) => "<option" + (c === d.cat ? " selected" : "") + ">" + esc(c) + "</option>").join("") + '</select></label>' +
      "<label>Mode de règlement " + modeSel(d.mode) + "</label>" +
      '<label>Montant TTC en € (négatif pour un avoir) <input name="montant" required inputmode="decimal" maxlength="12" value="' + (d.montant == null ? "" : String(d.montant / 100).replace(".", ",")) + '"></label>' +
      '<label class="chk"><input type="checkbox" name="justificatif"' + (d.justificatif ? " checked" : "") + '><span>Justificatif seulement (déjà compté ailleurs : fournisseur de la boutique, Boxtal, Stripe), hors totaux</span></label>' +
      (PDF_OK.test(d.pdf_url || "") ? '<p><a target="_blank" rel="noopener" href="' + esc(d.pdf_url) + '">Ouvrir le PDF</a></p>' : "") + '<div class="row"><button class="btn pri">Enregistrer et valider</button></div></form>', (z) => {
      const f = z.querySelector("#dpcF");
      f.onsubmit = async (e) => { e.preventDefault(); const m = euros(f.montant.value); if (!Number.isInteger(m) || !m) return toast("Montant mal écrit : chiffres seulement, ex. 12,90 ou -4,00", "err");
        try { await A.admin("compta.depenses.corriger", { id: d.id, le: f.le.value, quoi: f.quoi.value.trim(), cat: f.cat.value, montant: m, fournisseur: f.fournisseur.value.trim(), piece: f.piece.value.trim(), justificatif: f.justificatif.checked, mode: f.mode.value }); A.fermerDlg(); toast("Dépense validée ✓", "ok"); await relire(); }
        catch (x) { toast(/Action inconnue/.test(x.message) ? "Le serveur ne sait pas encore corriger une dépense : la fonction « admin » doit être mise à jour." : x.message, "err"); } };
    });
  }
  const ONGLET_DEP = { achats: () => true, verifier: (d) => d.statut === "a_verifier" || orpheline(d) || (!!d.auto && d.montant == null), manquantes: (d) => A.compta.sansPiece(d) }, VIDE_DEP = { achats: "Aucune charge sur la période. Ajoute la première avec le bouton ci-dessus.", verifier: "Rien à vérifier : tout est en ordre.", manquantes: "Aucune facture ne manque." };
  function brancherDepenses(el, dep, relire2, annee, onglet) {
    if (dep.err) { el.innerHTML = '<div class="card"><p class="mut">' + (/Action inconnue|compta_depenses/.test(dep.err.message) ? "Prêt, mais pas encore installé sur le serveur." : "Lecture impossible : " + esc(dep.err.message)) + "</p></div>"; return; }
    const relire = () => { A.cache.depenses = null; return relire2(); }, an = annee, T = dep.L.filter((d) => periodeDe(an).dans(d.le) && ONGLET_DEP[onglet](d)).sort((x, y) => String(y.le).localeCompare(String(x.le)));
    const trouve = (id) => dep.L.find((x) => String(x.id) === String(id));
    const lier = async (id, achat) => { try { await A.admin("compta.depenses.lier", { id: Number(id), achat_id: achat }); toast(achat ? "Facture rattachée à l'achat ✓" : "Facture détachée", "ok"); await relire(); } catch (x) { toast(pasAJour(x, "rattacher une facture"), "err"); } };   // b237
    const FAIRE = { voir: voirPiece, joindre: (d) => joindre(d, relire), corriger: (d) => corriger(d, relire),
      annuler: async (d) => { if (!(await A.confirmer("Annuler la dépense", esc(d.quoi) + (d.montant == null ? "" : " · " + esc(bq.eurC(d.montant))) + ". Elle sort des totaux mais reste dans la liste, marquée annulée : en comptabilité, rien ne s'efface.", "Marquer annulée", true))) return; await A.admin("compta.depenses.supprimer", { id: d.id }); await relire(); },
      valider: async (d) => { await A.admin("compta.depenses.corriger", { id: d.id, le: d.le, quoi: d.quoi, cat: d.cat, montant: d.montant, fournisseur: d.fournisseur || "", piece: d.piece || "", justificatif: !!d.justificatif, mode: d.mode || MODES[0] }); toast("Validée ✓", "ok"); await relire(); } };
    const brancher = (z, x, dlg) => {
      z.onclick = async (e) => { const b = e.target.closest("[data-dep]"), l = e.target.closest("[data-delier]"); if (l) { if (dlg) A.fermerDlg(); return lier(l.dataset.delier, null); } if (!b) return; b.disabled = true; if (dlg && b.dataset.dep !== "voir") A.fermerDlg(); try { await FAIRE[b.dataset.dep](trouve(b.dataset.id)); } catch (x2) { toast(pasAJour(x2, "faire ça"), "err"); } finally { b.disabled = false; } };
      z.onchange = (e) => { const s = e.target.closest("[data-lier]"); if (s && s.value) { if (dlg) A.fermerDlg(); lier(s.dataset.lier, Number(s.value)); } }; };
    A.compta.listeApercu(el, { L: T, cols: colsDep, cle: (d) => d.id, titre: (d) => d.quoi, panneau: (d) => panneauDep(d, dep.achats), brancher, ouvrir: apercuDep, pied: T.length ? '<p class="cx-pied"><button class="btn sm" id="dpCsv">Exporter (CSV)</button></p>' : "",
      tableau: { chercher: T.length ? "Trouver une charge" : "", vide: VIDE_DEP[onglet], texte: (d) => d.quoi + " " + (d.fournisseur || "") + " " + d.cat + " " + (d.piece || ""), cases: T.length ? [{ t: "État", v: etatDep }, { t: "Poste", v: (d) => d.cat }] : [] } });
    const c = el.querySelector("#dpCsv"); if (c) c.onclick = () => A.csv([["Date", "Quoi", "Fournisseur", "N° de pièce", "Catégorie", "Mode de règlement", "Montant", "Compté dans les totaux", "État", "PDF"]].concat(T.map((d) => [A.fmtD(d.le), d.quoi, d.fournisseur || "", d.piece || "", d.cat, d.mode || "", d.montant == null ? "" : (d.montant / 100).toFixed(2).replace(".", ","), d.auto ? (d.montant == null ? "non" : "oui") : compte(d) ? "oui" : "non", d.statut === "a_verifier" ? "à vérifier" : d.statut === "annule" ? "annulée" : "", d.pdf_url || ""])), "depenses-" + periodeDe(an).nom.replace(/[^0-9A-Za-z-]+/g, "-") + ".csv");
  }
  // ---------- Robot RT Compta (D33/D34) : état écrit par la fonction compta-entree dans config_globale « admin.compta_robot » ----------
  // b236 — archives comptables figées (livre du mois et du trimestre, PDF des factures et avoirs clients), 10 ans, lecture seule.
  async function archivesCarte(z, an) {
    if (!z) return; z.innerHTML = '<div class="card"><div class="card-head"><h3>Archives comptables ' + an + '</h3></div><p class="mut tiny">Lecture…</p></div>';
    let j; try { j = await A.admin("compta.archives", { an }); } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e;
      z.innerHTML = '<div class="card"><div class="card-head"><h3>Archives comptables</h3></div><p class="mut tiny">' + (/Action inconnue/.test(e.message) ? "Consultation des archives : la fonction « admin » doit être mise à jour." : esc(e.message)) + "</p></div>"; return; }
    const nom = (c) => c.split("/").pop(), ko = (t) => (t ? Math.max(1, Math.round(t / 1024)) + " Ko" : ""), lien = (c) => '<button type="button" class="af-lien" data-arch="' + esc(c) + '">' + esc(nom(c)) + "</button>";
    const MOIS_C = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"], P = Object.entries(j.pieces || {});
    z.innerHTML = '<div class="card"><div class="card-head"><h3>Archives comptables ' + an + '</h3><span class="sub">figées chaque mois, gardées 10 ans · copie aussi dans Drive</span></div>' +
      (j.livres.length || P.length ? (j.livres.length ? '<p class="tiny"><b>Livres des recettes :</b> ' + j.livres.map((x) => lien(x.chemin) + ' <span class="mut">' + ko(x.taille) + "</span>").join(" · ") + "</p>" : "") +
        P.map(([mm, L]) => "<details><summary class=\"tiny\">" + MOIS_C[Number(mm) - 1] + " : " + L.length + " pièce(s)</summary><p class=\"tiny\">" + L.map((x) => lien(x.chemin)).join(" · ") + "</p></details>").join("")
        : '<p class="mut tiny">Aucune archive pour ' + an + ". La fonction paiement fige chaque mois écoulé (livre + factures et avoirs) entre le 1er et le 7 du mois suivant, quand la vente est ouverte.</p>") + "</div>";
    z.querySelectorAll("[data-arch]").forEach((b) => (b.onclick = async () => { try { const r = await A.admin("compta.archive.lien", { chemin: b.dataset.arch }); window.open(r.url, "_blank", "noopener"); } catch (e) { toast(e.message, "err"); } }));
  }
  // b249 (21/12/2026) — Pennylane : ce que l'admin lui envoie (ventes App Store du mois en brouillon, factures fournisseurs avec PDF) et ce qu'il
  // lit (factures et avoirs, page Finance). Les factures Stripe ne partent pas d'ici : Pennylane se relie à Stripe tout seul (réglage dans Pennylane).
  async function pennylaneCarte(z, an) {
    if (!z) return;
    const du = an + "-01-01", au = an + "-12-31";
    let r; try { r = await A.admin("compta.pennylane.envoyer", { du, au, essai: true }); } catch (e) { z.innerHTML = '<div class="card-head"><h3>Pennylane</h3>' + badge("pas installé", "gray") + '</div><p class="mut tiny">' + esc(/Action inconnue/.test(e.message) ? "La fonction serveur doit être mise à jour (lot 4)." : e.message) + "</p>"; return; }
    if (!z.isConnected) return;
    r.apple = r.apple || []; r.depenses = r.depenses || [];   // b256 : réponse d'un serveur pas encore à jour
    const nA = r.apple.reduce((t, x) => t + x.n, 0), tA = r.apple.reduce((t, x) => t + x.total, 0);
    const dessiner = (faits) => { z.innerHTML = '<div class="card-head"><h3>Pennylane</h3>' + (r.cle ? badge("clé posée", "green") : badge("clé à poser dans Supabase", "orange")) + '<span class="sp"></span>' +
        (r.cle ? '<button class="btn sm pri" id="plEnv"' + (r.apple.length || r.depenses.length ? "" : " disabled") + ">Envoyer à Pennylane</button>" : "") + "</div>" +
        '<div class="pl-g"><div><b>' + r.apple.length + '</b><span>mois de ventes App Store à envoyer</span><small>' + (nA ? nA + " vente(s) · " + bq.eurC(Math.round(tA * 100)) + " TTC · factures en brouillon, à finaliser par le comptable" : r.apple_vue ? "aucune vente App Store à envoyer sur " + an : "vue des ventes Apple pas installée") + (r.apple_en_cours ? " · le mois en cours partira une fois fini" : "") + "</small></div>" +
        '<div><b>' + r.depenses.length + '</b><span>facture(s) fournisseur à envoyer</span><small>' + (r.depenses_sans_pdf ? r.depenses_sans_pdf + " sans PDF joignable : à déposer à la main" : "avec leur PDF, lues par le robot") + "</small></div>" +
        '<div><b>Stripe</b><span>pas envoyé d\'ici</span><small>Pennylane se relie à Stripe directement : à activer dans Pennylane › Connexions</small></div></div>' +
        (faits ? '<ul class="pl-faits">' + faits.map((f) => "<li>" + badge(f.etat === "cree" ? "envoyé" : f.etat === "deja" ? "déjà là" : f.etat === "sans_pdf" ? "PDF illisible d'ici : à déposer à la main" : "erreur", f.etat === "cree" ? "green" : f.etat === "erreur" ? "red" : "gray") + " " + esc(f.quoi) + (f.detail ? ' <span class="mut tiny">' + esc(f.detail) + "</span>" : "") + "</li>").join("") + "</ul>" : "");
      const b = z.querySelector("#plEnv"); if (b) b.onclick = async () => {
        if (!(await A.confirmer("Envoyer à Pennylane", "<p>" + r.apple.length + " facture(s) brouillon de ventes App Store et " + r.depenses.length + " facture(s) fournisseur vont être créées dans Pennylane. Rien n'est finalisé : tu relis dans Pennylane.</p>", "Envoyer"))) return;
        b.disabled = true; try { const j = await A.admin("compta.pennylane.envoyer", { du, au, essai: false }); A.cache.depenses = null; r = await A.admin("compta.pennylane.envoyer", { du, au, essai: true }); dessiner(j.faits || []); A.toast("Envoi à Pennylane terminé", "ok"); } catch (e) { b.disabled = false; A.toast(e.message, "err"); } };
    };
    dessiner(null);
  }
  const urssafFaites = async () => { const c = A.cache.config || (A.cache.config = await A.admin("config.get").catch(() => null)); return (c ? (((c.data || []).find((r) => r.cle === "admin.urssaf") || {}).valeur || {}).declarations : null) || []; };   // b236
  const robotEtat = async () => { const c = A.cache.config || (A.cache.config = await A.admin("config.get").catch(() => null)); return c ? (((c.data || []).find((r) => r.cle === "admin.compta_robot") || {}).valeur || null) : null; };
  const MUET_MS = 2 * 864e5;
  function robotHtml(e) {
    if (!e || !e.passage) return '<div class="card"><div class="card-head"><h3>Robot des factures</h3>' + badge("pas encore installé", "gray") + '</div><p class="mut tiny">Une fois installé (commande rt-compta.sh), il lit les factures reçues à compta@, les range dans Drive et les inscrit ci-dessous ; chaque mois il copie aussi les archives comptables dans Drive et les envoie à compta@.</p></div>';
    const muet = Date.now() - Date.parse(e.passage) > MUET_MS, mois = new Date().toISOString().slice(0, 7), ia = e.ia && e.ia.mois === mois ? Number(e.ia.usd) || 0 : 0;
    return '<div class="card"><div class="card-head"><h3>Robot des factures</h3>' + badge(muet ? "muet depuis " + A.depuis(e.passage) : "actif", muet ? "red" : "green") + '</div><dl class="kv"><dt>Dernier passage</dt><dd>' + esc(A.depuis(e.passage)) + "</dd><dt>Lecture automatique ce mois-ci</dt><dd>" + esc(ia.toFixed(2).replace(".", ",")) + " $ sur 2 $" + (ia >= 2 ? " " + badge("plafond atteint : pièces à vérifier", "orange") : "") + "</dd>" +
      "<dt>Archives copiées dans Drive</dt><dd>" + esc((e.archives || []).slice(-3).join(", ") || "aucune encore") + (e.erreur_archive ? " " + badge("échec " + e.erreur_archive.periode + " : " + e.erreur_archive.erreur, "red") : "") + "</dd></dl>" +
      ((e.sans_pdf || []).length ? '<p class="tiny"><b>Mails sans PDF joint</b> (pièce à télécharger, libellé « À vérifier » dans Gmail) :</p><ul class="an-l">' + e.sans_pdf.slice(0, 5).map((x) => "<li>" + esc(A.fmtD(x.le)) + " · " + esc(x.de) + " · " + esc(x.sujet) + "</li>").join("") + "</ul>" : "") + "</div>";
  }

  // Les mêmes chiffres que la page, pour l'assistant (euros, rien de nominatif).
  A.compta.resume = async (annee) => {
    const a = Number(annee); if (!(a >= 2020 && a <= 2100)) throw new Error("Année invalide");
    const [ch, l] = await Promise.all([charges(false), A.livreRecettes(a + "-01-01", a + "-12-31").catch(() => null), lireEntreprise()]), b = ch.boutique, d = ch.dep;
    const T = parMois(a, l ? recettesLivre(l) : recettesBoutique((b || {}).commandes), ch.achats, (b || {}).commandes, d), e = (v) => Math.round(v) / 100, E = echeance(new Date()), c = C0(), TE = avecLumivel(T), cotAn = cotiser(TE); T.forEach((x, i) => (x.cot = TE[i].cot));
    return { annee: a, source: l ? "Stripe (boutique et abonnements)" : b ? "commandes de la boutique seulement, Stripe pas branché" : "aucune : ni boutique ni Stripe installés", mois: T.map((x) => ({ mois: x.nom, boutique: e(x.m), abonnements: e(x.s), achats_fournisseurs: e(x.achats), etiquettes: e(x.port), autres_depenses: d ? e(x.dep) : "pas installé", cotisations_estimees: e(x.cot) })), cotisations_de_l_annee: e(cotAn),
      taux_cotisations: { marchandises: taux("m"), services: taux("s"), a_confirmer: true }, plafonds: plafonds(a).map((p) => ({ nom: p[0], euros: e(p[1]) })), prochaine_declaration: { periode: E.quoi, avant_le: A.jourIso(E.le) }, perimetre: "recettes de la marque Referee Tracker ; cotisations et plafonds calculés avec LUMIVEL, l'autre activité de la même entreprise", lumivel: { nature: NATURES[ENT.lumivel.nature] || "pas encore choisie", encaisse: Object.keys(ENT.lumivel.mois).some((k) => k.startsWith(a + "-")) ? e(Object.values(autres(a)).reduce((t, v) => t + v, 0)) : "pas saisi" }, entreprise_creee_le: c.creation || "pas encore", objectif: c.objectif || "aucun" };
  };

  // ---------- Comptabilité : page ----------
  let an = new Date().getFullYear();
  A.SECTIONS.compta = "Déclarations";
  // Réglages rangés dans config_globale (abonnements, budget) : lus avec le reste des réglages, écrits avec leur historique.
  A.compta.lireCle = async (cle) => { const c = A.cache.config || (A.cache.config = await A.admin("config.get")); return ((c.data || []).find((r) => r.cle === cle) || {}).valeur || null; };
  A.compta.ecrireCle = async (cle, valeur) => { try { await A.admin("config.set", { cle, valeur }); } catch (e) { if (/Clé de configuration inconnue/.test(e.message)) throw new Error("Pas enregistré : la fonction « admin » du serveur doit être mise à jour."); throw e; } A.cache.config = null; };
  // Taux et seuils : d'où ils viennent et quand ils ont été relus. Affichés en bas de la page Déclarations.
  const RELU = "30 décembre 2026", SOURCES = [["Cotisations", "https://entreprendre.service-public.gouv.fr/vosdroits/F36232", "Barème 2026 : ventes 12,3 %, services 21,2 %, libéral 25,6 %. La page ajoute la contribution formation (0,1 % en vente, 0,2 % en service et en libéral)."],
    ["Aide au démarrage (Acre)", "https://entreprendre.service-public.gouv.fr/actualites/A18795", "25 % de cotisations en moins pour une entreprise créée depuis le 1er juillet 2026. Elle se demande, dans les 60 jours qui suivent l'ouverture."],
    ["Plafonds de la micro-entreprise", "https://entreprendre.service-public.gouv.fr/vosdroits/F32353", "203 100 € au total, dont 83 600 € au plus de services et de libéral."],
    ["TVA", "https://entreprendre.service-public.gouv.fr/vosdroits/F21746", "85 000 € au total, dont 37 500 € au plus de services. Au-delà de 93 500 € ou 41 250 €, la TVA est due dès le jour du dépassement."]];
  A.rendus.compta = async function (force) {
    const el = $("sec-compta"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture des recettes…</p>';
    const voulu = an; A.cache.livres = (!force && A.cache.livres) || {}; if (force) A.cache.config = null;
    const [ch, livre, , decl] = await Promise.all([charges(force), A.cache.livres[voulu] || A.livreRecettes(voulu + "-01-01", voulu + "-12-31").then((csv) => ({ csv }), (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return { err: e }; }), lireEntreprise(), urssafFaites().catch(() => [])]);
    if (!livre.err) A.cache.livres[voulu] = livre; if (A.courant() !== "compta" || voulu !== an) return;
    const C = (ch.boutique || {}).commandes || [], stripe = !livre.err, T = parMois(an, stripe ? recettesLivre(livre.csv) : recettesBoutique(C), ch.achats, C, ch.dep), TE = avecLumivel(T), cot = cotiser(TE);   // TE : l'entreprise, LUMIVEL compris
    const R = C0(), E = echeance(new Date()), dE = decl.find((d) => d.periode === E.quoi), eur = bq.eurC, nat = ENT.lumivel.nature, total = (L) => L.reduce((t, x) => ({ m: t.m + x.m, s: t.s + x.s, l: t.l + (x.l || 0) }), { m: 0, s: 0, l: 0 }), som = (t) => t.m + t.s + t.l;
    const rt = total(T), lu = autres(an), tot = total(TE), auj = A.jourIso(), mCour = auj.slice(0, 7), debut = String(R.creation || "").slice(0, 7), dit = (v) => (v == null ? '<span class="mut">pas saisi</span>' : esc(eur(v)));
    const manque = (mois) => mois.filter((m) => m < mCour && (!debut || m >= debut) && lumiMois(m) === undefined);   // mois finis sans saisie LUMIVEL
    const ans = [...new Set([new Date().getFullYear(), new Date().getFullYear() - 1, an])].sort((x, y) => y - x), nomM = (m) => MOIS[Number(m.slice(5)) - 1].toLowerCase();
    const pct = (g) => String(Math.round(taux(g) * 10) / 10).replace(".", ",") + "\u00a0%", connu = E.mois.length > 0 && E.mois.every((m) => m.startsWith(String(an)));
    const retard = R.creation ? enRetard(new Date(), decl.map((d) => d.periode)) : [], pl = plafonds(an).concat(R.objectif ? [["Objectif de l'année", R.objectif * 100, som, 0]] : []).map(([nom, max, val, maj]) => { const but = nom === "Objectif de l'année", v = Math.max(0, val(tot)), pr = projection(an, v, max, auj); return { nom, max, maj, but, v, pr, p: Math.round((v / max) * 100) }; }), haut = pl.filter((x) => !x.but).sort((x, y) => y.p - x.p)[0];
    // La période à déclarer : ce que la marque a encaissé, ce que LUMIVEL a encaissé, et la case à remplir sur le site de l'URSSAF.
    const cases = (mois) => { const a = total(T.filter((x) => mois.includes(x.cle))), b = total(TE.filter((x) => mois.includes(x.cle))); return ["m", "s", "l"].filter((g) => g !== "l" || nat === "l").map((g) => ({ g, rt: a[g], lu: nat === g ? b[g] - a[g] : null, v: b[g] })); };
    const periodeHtml = () => { const K = cases(E.mois), trous = nat ? manque(E.mois) : []; return '<div class="tbl"><table class="co-d"><thead><tr><th>Case à remplir</th><th class="right">Referee Tracker</th><th class="right">LUMIVEL</th><th class="right">À déclarer</th></tr></thead><tbody>' +
        K.map((x) => "<tr><td>" + NATURES[x.g] + ' <small class="mut">' + pct(x.g) + '</small></td><td class="num right">' + esc(eur(x.rt)) + '</td><td class="num right">' + (x.lu == null ? '<span class="mut">' + (nat ? "aucune" : "à choisir") + "</span>" : esc(eur(x.lu))) + '</td><td class="num right"><b>' + esc(eur(Math.max(0, x.v))) + "</b></td></tr>").join("") +
        '<tr><td><b>Cotisations estimées</b></td><td></td><td></td><td class="num right"><b>' + esc(eur(cotisations(Object.fromEntries(K.map((x) => [x.g, x.v]).concat(nat === "l" ? [] : [["l", 0]]))))) + "</b></td></tr></tbody></table></div>" +
        (!nat ? '<p class="mut">LUMIVEL n\'est pas compté : choisis d\'abord la nature de son activité, plus bas.</p>' : trous.length ? '<p class="err">LUMIVEL n\'est pas saisi pour ' + esc(trous.map(nomM).join(", ")) + " : le total serait incomplet.</p>" : ""); };
    el.innerHTML = '<div class="ct-tete"><label class="chk">Année <select id="cpAn">' + ans.map((a) => "<option" + (a === an ? " selected" : "") + ">" + a + "</option>").join("") + "</select></label></div>" + (stripe ? "" : '<p class="ct-dit ct-att"><b>Chiffres incomplets.</b> Stripe ne répond pas : seules les commandes de la boutique sont comptées.</p>') +
      A.compta.chiffres([{ l: "À déclarer en " + an, v: eur(som(tot)), d: "Referee Tracker " + esc(eur(som(rt))) + ", LUMIVEL " + (nat && Object.keys(ENT.lumivel.mois).some((k) => k.startsWith(an + "-")) ? esc(eur(som(lu))) : "pas saisi") }, { l: "Cotisations estimées", v: eur(cot), d: "à garder de côté" }, { l: "Prochaine échéance", v: R.creation ? E.le.toLocaleDateString("fr-FR") : "À venir", d: R.creation ? esc(E.quoi) : "après la création" }, { l: "Plafond le plus proche", v: haut ? haut.p + "\u00a0%" : "Aucun", d: haut ? esc(haut.nom) : "" }]) +
      retard.map((x) => '<p class="ct-dit ct-att"><b>En retard : ' + esc(x.quoi) + "</b>, c'était avant le " + esc(x.le.toLocaleDateString("fr-FR")) + '. <button class="btn sm" data-decl="' + esc(x.quoi) + '">C\'est fait</button></p>').join("") +
      '<div class="grid-2"><div class="card"><div class="card-head"><h3>Prochaine déclaration</h3>' + (dE ? badge("faite le " + A.fmtD(dE.le), "green") : badge(!R.creation ? "après la création" : E.dans === 0 ? "aujourd'hui" : "dans " + E.dans + " jours", R.creation && E.dans <= 10 ? "red" : R.creation && E.dans <= 30 ? "orange" : "gray")) + "</div>" +
      (R.creation ? "<p><b>" + esc(E.quoi) + "</b>, avant le " + esc(E.le.toLocaleDateString("fr-FR")) + ". À faire même à 0 €.</p>" + (dE ? '<p class="mut">Déclaré : ventes ' + esc(eur(dE.ca_m)) + ", services " + esc(eur(dE.ca_s)) + (dE.ca_l ? ", libéral " + esc(eur(dE.ca_l)) : "") + ", cotisations " + esc(eur(dE.cotisations)) + ".</p>" : (connu ? periodeHtml() : "") + '<p class="row"><button class="btn pri" id="cpDecl">Noter que c\'est déclaré</button><a class="btn" target="_blank" rel="noopener" href="https://www.autoentrepreneur.urssaf.fr">Ouvrir le site de l\'URSSAF</a></p>')
        : '<p>L\'entreprise n\'est pas encore créée, donc rien à déclarer. Une fois créée, <a href="#config/admin.compta">note la date ici</a> : les échéances se calculent toutes seules.</p><p class="mut">Referee Tracker est une marque de l\'entreprise : une seule entreprise, une seule déclaration, avec les recettes de la marque et celles de LUMIVEL.</p>') +
        (decl.length ? '<p class="mut tiny">Déjà faites : ' + decl.slice(-4).reverse().map((d) => esc(d.periode) + " (" + esc(A.fmtD(d.le)) + ")").join(", ") + "</p>" : "") + "</div>" +
      '<div class="card"><div class="card-head"><h3>Plafonds de l\'entreprise</h3>' + (haut ? badge(haut.p >= 100 ? "dépassé" : haut.p >= R.pl_alerte ? "à surveiller" : "large marge", haut.p >= 100 ? "red" : haut.p >= R.pl_alerte ? "orange" : "green") : "") + "</div>" + (haut ? "" : "<p>Aucun plafond réglé.</p>") +
        '<div class="cp-p">' + pl.map((x) => '<div><span>' + esc(x.nom) + "</span><b>" + x.p + ' %</b><i class="cp-j"><em class="' + (x.but ? "" : x.p >= 100 ? "r" : x.p >= R.pl_alerte ? "o" : "") + '" style="width:' + Math.min(100, x.p) + '%"></em></i><small class="mut">' + esc(eur(x.v)) + " sur " + esc(eur(x.max)) + (x.pr ? ", " + esc(eur(x.pr.fin)) + " au 31/12 à ce rythme" : "") + "</small>" +
          (x.pr && x.pr.le && !x.but ? '<small class="cp-al">' + badge("atteint vers le " + A.fmtD(x.pr.le), "orange") + "</small>" : "") + "</div>").join("") + '</div><p class="mut tiny cx-pied">' + (nat ? "Referee Tracker et LUMIVEL ensemble." : "Referee Tracker seulement, tant que LUMIVEL n'est pas saisi.") + "</p></div></div>" +
      '<details class="card pli" id="luZ"' + (R.creation && (!nat || manque(T.map((x) => x.cle)).length) ? " open" : "") + '><summary class="card-head"><h3>LUMIVEL, ton autre activité</h3><span class="sub">' + (nat ? esc(NATURES[nat]) + ", " + esc(eur(som(lu))) + " en " + an : "à remplir ici, une fois par mois") + '</span></summary><form id="luF" novalidate><p class="mut">Ce que LUMIVEL a encaissé, sans Referee Tracker. C\'est le seul endroit où ça se saisit : plafonds, cotisations et tableau de bord suivent. Laisse vide un mois que tu ne connais pas, écris 0 si rien n\'est rentré.</p>' +
        '<label class="lu-n">Nature de l\'activité LUMIVEL <select name="nature"><option value="">À choisir</option>' + Object.entries(NATURES).map(([k, t]) => '<option value="' + k + '"' + (k === nat ? " selected" : "") + ">" + t + '</option>').join("") + '</select></label><div class="lu-m">' + T.map((x) => '<label>' + x.nom + '<input data-lu="' + x.cle + '" inputmode="decimal" maxlength="12"' + (x.cle > mCour || (debut && x.cle < debut) ? " disabled" : "") + ' value="' + (lumiMois(x.cle) === undefined ? "" : virgule(lumiMois(x.cle)).replace(/,00$/, "")) + '"></label>').join("") + '</div><p class="err" role="alert" id="luE"></p><p class="row"><button class="btn pri">Enregistrer LUMIVEL</button></p></form>' +
        (ENT.local ? '<p class="mut tiny">Gardé sur cet appareil seulement : le serveur ne connaît pas encore cette rubrique.</p>' : "") + "</details>" +
      '<details class="card pli"><summary class="card-head"><h3>Mois par mois</h3><span class="sub">' + esc(eur(som(tot))) + ' encaissés, ' + esc(eur(cot)) + ' de cotisations</span></summary><p><button class="btn sm" id="cpCsv">Exporter (CSV)</button></p><div class="tbl"><table><thead><tr><th>Mois</th><th class="right">Boutique</th><th class="right">Abonnements</th><th class="right">LUMIVEL</th><th class="right">À déclarer</th><th class="right">Cotisations</th></tr></thead><tbody>' +
        T.map((x, i) => "<tr><td>" + x.nom + '</td><td class="num right">' + esc(eur(x.m)) + '</td><td class="num right">' + esc(eur(x.s)) + '</td><td class="num right">' + dit(lumiMois(x.cle)) + '</td><td class="num right"><b>' + esc(eur(som(TE[i]))) + '</b></td><td class="num right">' + esc(eur(TE[i].cot)) + "</td></tr>").join("") +
        '<tr><td><b>Total</b></td><td class="num right">' + esc(eur(rt.m)) + '</td><td class="num right">' + esc(eur(rt.s)) + '</td><td class="num right">' + esc(eur(som(lu))) + '</td><td class="num right"><b>' + esc(eur(som(tot))) + '</b></td><td class="num right">' + esc(eur(cot)) + "</td></tr></tbody></table></div></details>" +
      '<details class="card pli"><summary class="card-head"><h3>Taux et seuils utilisés</h3><span class="sub">relus le ' + RELU + '</span></summary><ul class="ct-l">' + SOURCES.map((x) => "<li><div><b>" + x[0] + "</b><small>" + x[2] + '</small></div><a class="btn sm" target="_blank" rel="noopener" href="' + x[1] + '">Page officielle</a></li>').join("") + '</ul><p class="mut">Barèmes de 2026. Ceux de 2027 n\'étaient pas publiés ce jour-là : à revérifier en janvier 2027. Les montants se changent dans <a href="#config/admin.compta">Entreprise et cotisations</a>.</p></details>';

    const fL = el.querySelector("#luF"); fL.onsubmit = async (e) => { e.preventDefault(); const err = (t) => { $("luE").textContent = t; }, n = fL.nature.value, mois = Object.assign({}, ENT.lumivel.mois); err("");
      for (const i of fL.querySelectorAll("[data-lu]:not([disabled])")) { const t = i.value.trim(), v = euros(t); i.removeAttribute("aria-invalid"); if (!t) { delete mois[i.dataset.lu]; continue; } if (!Number.isInteger(v) || v < 0) { i.setAttribute("aria-invalid", "true"); i.focus(); return err("Montant : chiffres seulement, par exemple 1200 ou 0."); } mois[i.dataset.lu] = v; }
      if (!n) { fL.nature.focus(); return err("Choisis d'abord la nature de l'activité. En cas de doute, demande à l'URSSAF ou à un comptable : elle change le taux et les plafonds."); }
      const b = fL.querySelector(".pri"); b.disabled = true;
      try { toast((await ecrireEntreprise({ lumivel: { nature: n, mois } })) ? "LUMIVEL enregistré ✓" : "Enregistré sur cet appareil seulement", "ok"); await A.rendus.compta(false); } catch (x) { b.disabled = false; if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) return A.erreur(x); err(x.message); } };
    const noter = (P) => {   // b236 : les montants proposés sont ceux de la page ; mets ceux que tu as vraiment déclarés. b276 : aussi pour une déclaration en retard.
      const cles = P.mois || [], ok = stripe && cles.length > 0 && cles.every((m) => T.some((x) => x.cle === m)), K = cases(cles), v = (c) => (ok ? String(Math.max(0, c) / 100).replace(".", ",") : ""), trous = !nat || manque(cles).length;
      A.dialogue("Déclaration URSSAF : " + P.quoi, '<form class="dlg-f" id="dcF"><label>Déclarée le <input type="date" name="le" required value="' + auj + '"></label>' + K.map((x) => "<label>" + NATURES[x.g] + ' (€) <input name="' + x.g + '" required inputmode="decimal" value="' + v(x.v) + '"></label>').join("") +
        '<label>Cotisations payées (€) <input name="c" required inputmode="decimal" value="' + v(cotisations(Object.assign({ m: 0, s: 0, l: 0 }, Object.fromEntries(K.map((x) => [x.g, x.v]))))) + '"></label><p class="mut tiny">' + (ok ? (trous ? "<b class=\"err\">Referee Tracker seulement : LUMIVEL n'est pas saisi pour toute la période.</b> Ajoute ses recettes avant de déclarer." : "Referee Tracker et LUMIVEL ensemble. Mets ce que tu as vraiment déclaré sur autoentrepreneur.urssaf.fr.") : stripe ? "Indique les montants que tu as déclarés sur autoentrepreneur.urssaf.fr." : "<b class=\"err\">Stripe ne répond pas : aucun montant n'est proposé, pour ne pas te faire déclarer 0 € d'abonnements.</b> Reprends les montants sur ton tableau de bord Stripe, ou réessaie plus tard.") + '</p><div class="row"><button class="btn pri">Noter la déclaration</button></div></form>', (z) => {
        const fo = z.querySelector("#dcF");
        fo.onsubmit = async (e) => { e.preventDefault(); const V = Object.fromEntries(K.map((x) => [x.g, euros(fo[x.g].value)])), co = euros(fo.c.value); if (Object.values(V).concat(co).some((x) => !Number.isInteger(x) || x < 0)) return toast("Montants mal écrits : chiffres seulement, ex. 120,50", "err");
          try { const r = await A.admin("compta.urssaf.noter", Object.assign({ periode: P.quoi, le: fo.le.value, ca_s: V.s, ca_m: V.m, cotisations: co }, V.l ? { ca_l: V.l } : {})); A.fermerDlg(); A.cache.config = null; toast(V.l && (r || {}).ca_l == null ? "Déclaration notée, sauf la partie libérale : le serveur doit être mis à jour" : "Déclaration notée ✓", V.l && (r || {}).ca_l == null ? "err" : "ok"); await A.rendus.compta(false); }
          catch (x) { toast(/Action inconnue/.test(x.message) ? "Le serveur ne sait pas encore noter une déclaration : la fonction « admin » doit être mise à jour." : x.message, "err"); } };
      });
    };
    const bD = el.querySelector("#cpDecl"); if (bD) bD.onclick = () => noter(E);
    el.querySelectorAll("[data-decl]").forEach((b) => (b.onclick = () => { const x = enRetard(new Date(), decl.map((d) => d.periode)).find((y) => y.quoi === b.dataset.decl); if (x) noter(x); }));
    $("cpAn").onchange = (e) => { an = Number(e.target.value); A.rendus.compta(false).catch(A.erreur); };
    const n2 = (v) => (v / 100).toFixed(2).replace(".", ",");
    el.querySelector("#cpCsv").onclick = () => A.csv([["Mois", "Boutique (marchandises)", "Abonnements (services)", "LUMIVEL", "Total à déclarer", "Cotisations estimées"]].concat(T.map((x, i) => [x.nom + " " + an, n2(x.m), n2(x.s), lumiMois(x.cle) === undefined ? "pas saisi" : n2(lumiMois(x.cle)), n2(som(TE[i])), n2(TE[i].cot)])), "declarations-" + an + ".csv");
  };

  // ---------- b282 (retour de Clément du 26/12 : « revoir toute la rubrique comptabilité ») — blocs posés dans leur onglet ----------
  // Pièces (admin-journaux.js) : la liste complète avec validation et correction, le registre des achats, le robot des factures.
  /** Toutes les charges : les dépenses notées, plus les commandes fournisseurs comptées, présentées comme les autres lignes. */
  A.compta.listeCharges = (C) => (C.dep || []).concat(C.achats.map((a) => ({ id: "a" + a.id, auto: a, le: jourP(a.cree_le), quoi: "Commande " + (a.fournisseur || "fournisseur"), cat: "Achats boutique", fournisseur: a.fournisseur, piece: a.ref || a.numero || numAch(a), montant: a.cout, statut: "ok" })));
  /** Pose la liste dans « box » et rend le nombre de lignes de chaque onglet. */
  A.compta.depensesDans = async function (box, annee, relire, onglet) {
    const C = await charges(false); if (!box.isConnected) return {};
    const dep = { L: A.compta.listeCharges(C), achats: C.boutique ? C.boutique.achats || [] : null, err: C.err }, dans = dep.L.filter((d) => periodeDe(annee).dans(d.le));
    box.innerHTML = '<div id="dpT"></div>'; brancherDepenses(box.querySelector("#dpT"), dep, relire, annee, onglet || "achats");
    return Object.fromEntries(Object.keys(ONGLET_DEP).map((k) => [k, dans.filter(ONGLET_DEP[k]).length]));
  };
  // Documents : le livre des recettes, Pennylane et les archives comptables (10 ans).
  A.compta.livresDans = function (box, an) {
    box.innerHTML = '<p class="mut tiny">Livre des recettes pour Excel, d\'après les factures Stripe :</p><p>' + A.periodesRecettes().map((p) => '<button class="btn sm" type="button" data-recettes="' + esc(p.nom) + '" data-du="' + p.du + '" data-au="' + p.au + '">' + esc(p.libelle) + "</button>").join(" ") + ' <span id="recMsg" class="mut tiny" role="status"></span></p><div id="cpArch"></div>';
    archivesCarte(box.querySelector("#cpArch"), an).catch((e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) A.erreur(e); });
  };
  // Connexions : Pennylane et le robot des factures.
  A.compta.pennylaneDans = (z, an) => pennylaneCarte(z, an).catch((e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) return A.erreur(e); z.innerHTML = '<div class="card-head"><h3>Pennylane</h3>' + badge("illisible", "orange") + '</div><p class="mut tiny">' + esc(e.message) + "</p>"; });
  A.compta.robotDans = async (z) => { z.innerHTML = robotHtml(await robotEtat()); };
  A.compta.urssafFaites = urssafFaites; A.compta.lireClotures = lireClotures; A.compta.aPiece = aPiece; A.compta.apercuDep = apercuDep; A.compta.PRIX = PRIX_CODE; A.compta.nomF = nomF; A.compta.pasAJour = pasAJour; A.compta.euros = euros;

  // ---------- b284 (liste de Clément du 24/12 : « clôture du mois ») — Comptabilité › Clôture du mois ----------
  // Comme la clôture mensuelle des logiciels de comptabilité : pour chaque mois fini, une courte liste de contrôle, puis « Clôturer ».
  // Clôturer ne fige rien de plus (le livre du mois est déjà figé tout seul par la fonction paiement) : c'est TA validation que le mois est en ordre.
  // Rangement : réglage « admin.clotures » { mois: { "AAAA-MM": "AAAA-MM-JJ" } } ; si le serveur ne connaît pas encore la clé, gardé sur cet appareil.
  /** Les points d'un mois. etat : "ok" | "afaire" (empêche de clôturer) | "avenir" (pas encore dû, n'empêche pas). */
  function pointsCloture(cle, D) {
    const dep = (D.dep || []).filter((d) => String(d.le).slice(0, 7) === cle && d.statut !== "annule"), av = dep.filter((d) => d.statut === "a_verifier"), P = [];
    P.push(av.length ? { etat: "afaire", t: av.length + " facture(s) à vérifier", d: av.slice(0, 3).map((d) => d.quoi).join(" · "), l: "#charges" } : { etat: "ok", t: "Factures du mois vérifiées", d: dep.length + " dépense(s) notée(s)" });
    const ecarts = dep.filter((d) => d.achat_id && D.ecart && D.ecart(d));
    if (ecarts.length) P.push({ etat: "afaire", t: ecarts.length + " facture(s) d'un autre montant que l'achat rattaché", d: ecarts.slice(0, 3).map((d) => d.quoi).join(" · "), l: "#charges" });
    if (D.archives == null) P.push({ etat: "avenir", t: "Livre des recettes du mois : archive illisible pour l'instant", d: "le serveur ne donne pas encore la liste des archives" });
    else P.push(D.archives.some((c) => new RegExp("livre-des-recettes-" + cle + "\\.csv$").test(c)) ? { etat: "ok", t: "Livre des recettes du mois archivé", d: "figé par le serveur, gardé 10 ans" } : { etat: "afaire", t: "Livre des recettes du mois pas encore archivé", d: "l'archive se fait toute seule au début du mois suivant ; si elle manque encore, regarde les alertes", l: "#docs" });
    if (D.lumivel !== undefined) P.push(D.lumivel == null ? { etat: "afaire", t: "Recettes LUMIVEL du mois pas saisies", d: "écris 0 si rien n'est rentré", l: "#compta" } : { etat: "ok", t: "Recettes LUMIVEL du mois saisies" });
    const per = (D.periodes || []).find((x) => (x.mois || []).slice(-1)[0] === cle);   // la déclaration dont ce mois est le dernier
    if (per) P.push((D.faites || []).includes(per.quoi) ? { etat: "ok", t: "Déclaration URSSAF notée : " + per.quoi }
      : { etat: D.auj && jourDe(per.le) < D.auj ? "afaire" : "avenir", t: "Déclaration URSSAF : " + per.quoi, d: (D.auj && jourDe(per.le) < D.auj ? "en retard, c'était avant le " : "à faire avant le ") + fr2(jourDe(per.le)), l: "#compta" });
    return P;
  }
  A.compta.pointsCloture = pointsCloture;
  const CLE_CLOT = "admin.clotures", LOCAL_CLOT = "rt_admin_clotures";
  async function lireClotures() {
    let serveur = null; try { const c = A.cache.config || (A.cache.config = await A.admin("config.get")); serveur = ((c.data || []).find((r) => r.cle === CLE_CLOT) || {}).valeur; } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; }
    let local = null; try { local = JSON.parse(localStorage.getItem(LOCAL_CLOT) || "null"); } catch (e) { local = null; }
    return Object.assign({}, (local && local.mois) || {}, (serveur && serveur.mois) || {});
  }
  async function ecrireClotures(mois) {
    try { localStorage.setItem(LOCAL_CLOT, JSON.stringify({ mois })); } catch (e) { /* gardé seulement côté serveur */ }
    try { await A.admin("config.set", { cle: CLE_CLOT, valeur: { mois } }); A.cache.config = null; }
    catch (e) { if (!/Clé de configuration inconnue/.test(e.message)) throw e; }   // shortcut: clé pas encore connue du serveur → gardé sur cet appareil
  }
  A.SECTIONS.cloture = "Clôture et exports";
  A.rendus.cloture = async function (force) {
    const el = $("sec-cloture"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture du mois…</p>';
    const AUTH = /AUTH_REQUIRED|MFA_REQUIRED/, auj = A.jourIso(), d0 = new Date(), M6 = [];
    for (let i = 1; i <= 6; i++) { const d = new Date(d0.getFullYear(), d0.getMonth() - i, 15); M6.push(d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0")); }   // les 6 derniers mois finis
    const ans = [...new Set(M6.map((m) => Number(m.slice(0, 4))))], sur = (p) => p.then((v) => v, (e) => { if (AUTH.test(e.message)) throw e; return null; });
    const [ch, , faites, clot, ...parAn] = await Promise.all([charges(force), lireEntreprise(), urssafFaites().catch(() => []), lireClotures()]
      .concat(ans.map((an2) => Promise.all([sur(A.livreRecettes(an2 + "-01-01", an2 + "-12-31")), sur(A.admin("compta.archives", { an: an2 }))]))));
    if (A.courant() !== "cloture") return;
    const bout = ch.boutique, dep = ch.dep, C = (bout || {}).commandes || [], achats = (bout || {}).achats || [], T = {}, archives = parAn.some((x) => x[1]) ? parAn.flatMap((x) => ((x[1] || {}).livres || []).map((f) => f.chemin)) : null;
    ans.forEach((an2, k) => parMois(an2, parAn[k][0] != null ? recettesLivre(parAn[k][0]) : recettesBoutique(C), ch.achats, C, dep || []).forEach((x) => (T[x.cle] = x)));
    const P = periodes(new Date(d0.getFullYear() - 1, d0.getMonth(), 1), new Date(d0.getFullYear() + 1, 0, 31)), cr = String(C0().creation || "").slice(0, 7);
    const L = M6.filter((m) => cr && m >= cr).map((cle) => { const pts = pointsCloture(cle, { dep, archives, faites: faites.map((x) => x.periode), periodes: P, auj, lumivel: ENT.lumivel.nature ? lumiMois(cle) ?? null : undefined, ecart: (d) => ecartAchat(d, achats.find((a) => a.id === d.achat_id)) }), x = T[cle] || { m: 0, s: 0, achats: 0, port: 0, dep: 0 };
      return { cle, nom: MOIS[Number(cle.slice(5)) - 1] + " " + cle.slice(0, 4), pts, reste: pts.filter((p) => p.etat === "afaire").length, rec: x.m + x.s, ch: x.achats + x.port + x.dep, clos: clot[cle] || "" }; });
    const eur = bq.eurC, aClore = L.filter((x) => !x.clos), ET = { ok: ["fait", "green"], afaire: ["à faire", "red"], avenir: ["à venir", "gray"] };
    el.innerHTML = (!L.length ? '<div class="ensuite ok"><div><b>Aucun mois à clôturer.</b><span>' + (cr ? "L'entreprise existe depuis " + esc(MOIS[Number(cr.slice(5)) - 1].toLowerCase() + " " + cr.slice(0, 4)) + " : le premier mois se clôturera quand il sera fini." : "La page se remplit le premier mois suivant la création de l'entreprise. Il suffit de noter la date de création.") + '</span></div>' + (cr ? "" : '<a class="btn" href="#config/admin.compta">Noter la date</a>') + "</div>" +
          '<div class="card"><h3>À quoi sert la clôture ?</h3><p>Une fois par mois, tu vérifies que tout est rangé, puis tu fermes le mois. En pratique, trois questions :</p><ul class="an-l"><li>Toutes les factures du mois sont-elles là et vérifiées ?</li><li>Le livre des recettes du mois est-il archivé ? (automatique)</li><li>La déclaration de cotisations est-elle faite, si c\'est la fin d\'une période ?</li></ul></div>'
        : aClore.length ? '<div class="ensuite' + (aClore.some((x) => x.reste) ? "" : " ok") + '"><div><b>' + aClore.length + " mois à clôturer.</b><span>" + (aClore.some((x) => x.reste) ? "Règle d'abord les points « à faire », puis clôture le mois." : "Tout est en ordre : il ne reste qu'à clôturer.") + "</span></div></div>"
        : L.some((x) => x.reste) ? '<div class="ensuite"><div><b>Un mois déjà clôturé a changé.</b><span>Une facture ou un point s\'est ajouté depuis : ouvre le mois marqué en rouge, règle-le ; pas besoin de le rouvrir.</span></div></div>'
        : '<div class="ensuite ok"><div><b>Tous les mois finis sont clôturés.</b><span>Prochaine clôture au début du mois prochain.</span></div></div>') +
      L.map((x) => '<details class="card pli cl-m"' + (!x.clos && x === aClore[0] ? " open" : "") + '><summary class="card-head"><h3>' + esc(x.nom) + "</h3>" + (x.clos ? badge("clôturé le " + A.fmtD(x.clos), "green") + (x.reste ? " " + badge(x.reste + " point(s) à revoir depuis", "red") : "") : x.reste ? badge(x.reste + " point(s) à faire", "red") : badge("prêt à clôturer", "orange")) +
        '<span class="sub">recettes ' + esc(eur(x.rec)) + " · dépenses " + esc(eur(x.ch)) + '</span></summary><ul class="pr-l">' + x.pts.map((p) => '<li class="pr-i pr-' + ET[p.etat][1] + '"><span class="pr-e">' + badge(ET[p.etat][0], ET[p.etat][1]) + "</span><div><b>" + esc(p.t) + "</b>" + (p.d ? "<p>" + esc(p.d) + "</p>" : "") + (p.l && p.etat !== "ok" ? '<a class="tiny" href="' + esc(p.l) + '">Ouvrir ›</a>' : "") + "</div></li>").join("") + "</ul>" +
        '<div class="row" style="margin-top:10px">' + (x.clos ? '<button class="btn sm" data-rouvrir="' + x.cle + '">Rouvrir le mois</button>' : '<button class="btn pri" data-clore="' + x.cle + '"' + (x.reste ? ' disabled title="Règle d\'abord les points à faire"' : "") + ">Clôturer " + esc(x.nom.toLowerCase()) + "</button>") + "</div></details>").join("") +
      '<p class="mut tiny">Clôturer, c\'est noter que tu as vérifié le mois. Le livre des recettes est figé tout seul par le serveur ; rien n\'est déclaré ni payé d\'ici.</p>';
    const noter = async (cle, v) => { const m = Object.assign({}, clot); if (v) m[cle] = auj; else delete m[cle]; try { await ecrireClotures(m); toast(v ? "Mois clôturé ✓" : "Mois rouvert", "ok"); } catch (e) { if (AUTH.test(e.message)) return A.erreur(e); toast(e.message, "err"); } A.rendus.cloture(false).catch(A.erreur); };
    el.querySelectorAll("[data-clore]").forEach((b) => (b.onclick = () => noter(b.dataset.clore, true)));
    el.querySelectorAll("[data-rouvrir]").forEach((b) => (b.onclick = async () => { if (await A.confirmer("Rouvrir le mois", "Le mois redevient « à clôturer ». Rien d'autre ne change.", "Rouvrir")) noter(b.dataset.rouvrir, false); }));
  };

  // ---------- Liste « À faire » ----------
  // b234 (D34) : pièces à vérifier, robot muet, archive en échec, mails sans PDF.
  A.aFaire.ajouter({ id: "comptarobot", nom: "Comptabilité : factures", lire: async (force) => {
    if (force || !A.cache.depenses) { try { A.cache.depenses = (await A.admin("compta.depenses.liste")).data || []; } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return []; } }
    if (force) A.cache.config = null;
    const P = [], av = A.cache.depenses.filter((d) => d.statut === "a_verifier"), e = await robotEtat().catch(() => null);
    if (av.length) P.push({ cle: "dpav|" + av.map((d) => d.id).join(), s: 2, t: av.length + " facture(s) fournisseur à vérifier", d: av.slice(0, 3).map((d) => d.quoi + (d.note ? " (" + d.note + ")" : "")).join(" · "), l: "#charges" });
    if (e && e.passage && Date.now() - Date.parse(e.passage) > MUET_MS) P.push({ cle: "robotmuet|" + e.passage, s: 1, t: "Le robot des factures ne passe plus", d: "dernier passage " + A.depuis(e.passage) + " : vérifier le script RT Compta sur referee.tracker@", l: "#charges" });
    if (e && e.erreur_archive) P.push({ cle: "archive|" + e.erreur_archive.periode + e.erreur_archive.le, s: 2, t: "Copie des archives " + e.erreur_archive.periode + " en échec", d: e.erreur_archive.erreur + " (retentée demain)", l: "#docs" });
    const bqd = await bq.charger(false).catch(() => null), ach = (bqd && bqd.achats) || [];   // b237 : factures rattachées dont le montant diffère de l'achat
    const ecarts = A.cache.depenses.filter((d) => d.achat_id && ecartAchat(d, ach.find((a) => a.id === d.achat_id))).filter((d) => ecartAchat(d, ach.find((a) => a.id === d.achat_id)) !== 0);
    if (ecarts.length) P.push({ cle: "ecart|" + ecarts.map((d) => d.id + ":" + d.montant).join(), s: 2, t: ecarts.length + " facture(s) fournisseur d'un autre montant que l'achat", d: ecarts.slice(0, 3).map((d) => d.quoi).join(" · "), l: "#charges" });
    if (e && (e.sans_pdf || []).length) P.push({ cle: "sanspdf|" + e.sans_pdf.map((x) => x.le).join(), s: 3, t: e.sans_pdf.length + " mail(s) de facture sans PDF joint", d: "pièce à télécharger à la main : " + e.sans_pdf.slice(0, 2).map((x) => x.de).join(" · "), l: "#charges" });
    return P;
  } });
  // b277 (audit de l'argent, lot 2) — UN seul calcul des plafonds pour la page Comptabilité, la tuile de Finance et l'alerte : encaissé de l'année
  // civile, face au plafond au prorata de l'année de création. [{ nom, v, max, maj, p (%) }], dans l'ordre de plafonds().
  async function etatPlafonds(an) {
    A.cache.livres = A.cache.livres || {}; await lireEntreprise();
    const L = A.cache.livres[an] || (await A.livreRecettes(an + "-01-01", an + "-12-31").then((csv) => (A.cache.livres[an] = { csv }), (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return null; }));
    const R = L ? recettesLivre(L.csv) : recettesBoutique(((await bq.charger(false).catch(() => null)) || {}).commandes || []).filter((r) => String(r.mois).startsWith(String(an))), tot = autres(an);
    R.forEach((r) => { tot[r.genre] += r.v; });
    return plafonds(an).map(([nom, max, val, maj]) => { const v = Math.max(0, val(tot)); return { nom, v, max, maj, p: Math.round((v / max) * 100) }; });
  }
  A.compta.etatPlafonds = etatPlafonds;
  // Alerte dans « À faire » dès le seuil d'alerte (80 % par défaut), urgente à 100 %. shortcut: pas de mail, l'alerte se lit dans l'admin ; à envoyer par mail quand la synthèse du soir saura la reprendre.
  A.aFaire.ajouter({ id: "plafonds", nom: "Comptabilité : plafonds", lire: async () => { const c = C0(), an = new Date().getFullYear(); if (!c.creation || c.creation > A.jourIso()) return [];
    return (await etatPlafonds(an)).filter((x) => x.p >= (c.pl_alerte || 80)).map((x) => ({ cle: x.nom + "|" + an + "|" + (x.p >= 100 ? 100 : c.pl_alerte || 80), s: x.p >= 100 ? 1 : 2, t: x.nom + " : " + x.p + "\u00a0%",
      d: bq.eurC(x.v) + " encaissés sur " + bq.eurC(x.max) + (x.p >= 100 ? (/TVA/.test(x.nom) ? " : franchise dépassée" + (x.maj && x.v >= x.maj ? ", seuil majoré aussi : TVA due dès le jour du dépassement" : "") : " : plafond dépassé") : ""), l: "#compta" })); } });
  A.aFaire.ajouter({ id: "urssaf", nom: "Comptabilité", lire: async () => { const c = C0(); if (!c.creation || c.creation > A.jourIso() || !c.rappel_j) return [];
    const faites = (await urssafFaites().catch(() => [])).map((d) => d.periode), E = echeance(new Date());   // b236 : déjà déclarée
    // b276 : une déclaration dont la date est passée ne disparaît plus : elle reste en tête tant qu'elle n'est pas notée faite.
    return enRetard(new Date(), faites).map((x) => ({ cle: x.quoi + "|retard", s: 1, t: "Déclaration URSSAF : " + x.quoi, d: "en retard : c'était avant le " + x.le.toLocaleDateString("fr-FR"), l: "#compta" }))
      .concat(!faites.includes(E.quoi) && E.dans <= c.rappel_j ? [{ cle: E.quoi, s: E.dans <= 3 ? 1 : 2, t: "Déclaration URSSAF : " + E.quoi, d: "avant le " + E.le.toLocaleDateString("fr-FR") + ", même à 0 €", l: "#compta" }] : []); } });
  // ---------- Coût d'une pièce vendue seule, au prix affiché : LE seul calcul de l'admin (règle D20, page Coût réel, fiche produit). Montants en centimes. ----------
  /** X : ce qui se mesure ailleurs que sur la fiche, tout facultatif : { cmp (coût moyen du stock), port (étiquette moins ce que paie le client, par pièce), rates (part des pièces ratées, 0 à 1) }.
      Rend { prix, lignes: [{ k, t, v }], connu, manque: [k], net, pct }. v null = inconnu : jamais compté comme 0. net = null sans prix ni coût d'achat. */
  A.coutPiece = (f, X) => {
    const at = (f && f.atelier) || {}, prix = Number(f && f.prix) || 0, K = A.regle("admin.compta"), x = X || {}, textile = x.cmp > 0 ? x.cmp : at.cout ?? null, tout_fait = !!f && f.fabrique === false, marquage = at.cout_marquage ?? (tout_fait ? 0 : null);
    const lignes = [["textile", tout_fait ? "Achat de l'article" : "Textile vierge", textile], !tout_fait && ["marquage", "Flocage", marquage], at.port_fournisseur > 0 && ["livraison", "Port payé au fournisseur", at.port_fournisseur],
      ["emballage", "Emballage", Math.round(A.regle("admin.atelier").emballage_cout * 100)], ["port", "Port à ta charge", x.port ?? null], ["stripe", "Commission Stripe", prix ? Math.round(prix * K.stripe_pct / 100 + K.stripe_fixe * 100) : null],
      !tout_fait && ["rates", "Pièces ratées", x.rates == null || textile == null ? null : Math.round(x.rates * (textile + (marquage || 0)))], ["cotisations", "Cotisations", prix ? Math.round(prix * taux("m") / 100) : null]].filter(Boolean).map(([k, t, v]) => ({ k, t, v }));
    const connu = lignes.reduce((t, l) => t + (l.v || 0), 0), net = prix && textile != null ? prix - connu : null;
    return { prix, lignes, connu, manque: lignes.filter((l) => l.v == null).map((l) => l.k), net, pct: net == null ? null : Math.round((net / prix) * 1000) / 10 };
  };
  // ---------- D20 : aucun article vendu à perte ; packs avec au moins 30 % de marge après Stripe ; stock de sécurité ----------
  // Pack (id « pack-… ») : marge après Stripe (sans cotisations) / prix.
  A.prixD20 = (f) => {
    const { prix, net, lignes } = A.coutPiece(f), R = A.regle("admin.atelier"); if (net == null) return { etat: "inconnu", texte: "coût d'achat non saisi : impossible de vérifier la règle « aucune vente à perte »" };
    const v = (k) => lignes.find((l) => l.k === k).v, stripe = v("stripe"), cout = prix - net - stripe - v("cotisations");
    if (net < 0) return { etat: "perte", net, texte: "vendu à perte : il manque " + bq.eurC(-net) + " par pièce (prix " + bq.eurC(prix) + ", coûts " + bq.eurC(cout) + ", Stripe et cotisations " + bq.eurC(prix - net - cout) + ")" };
    if (/^pack-/.test(f.id || "")) { const pct = Math.round(((prix - stripe - cout) / prix) * 1000) / 10; if (pct < R.marge_pack) return { etat: "pack", net, pct, texte: "pack à " + String(pct).replace(".", ",") + " % de marge après Stripe (minimum " + R.marge_pack + " %)" }; return { etat: "ok", net, pct, texte: "pack : " + String(pct).replace(".", ",") + " % de marge après Stripe" }; }
    return { etat: "ok", net, texte: "il reste " + bq.eurC(net) + " par pièce" };
  };
  // Les 5 meilleures ventes parmi les articles achetés tout faits (stocke(id) ; les vêtements sont fabriqués à la commande, jamais stockés) ; stock à tenir = stock de sécurité pour elles, rien pour les autres.
  A.stockD20 = (commandes, stock, stocke) => {
    const v = {}, depuis = Date.now() - 90 * 864e5;
    (commandes || []).filter((c) => c.statut !== "remboursee" && c.statut !== "annulee" && new Date(c.cree_le) >= depuis).forEach((c) => (c.lignes || []).filter((l) => !stocke || stocke(l.id)).forEach((l) => { const k = l.id + "|" + (l.couleur || ""); v[k] = (v[k] || 0) + (Number(l.qte) || 1); }));
    const top = Object.entries(v).sort((a, b) => b[1] - a[1]).slice(0, 5).map((x) => x[0]), S = A.regle("admin.atelier").stock_bas, q = (k) => Number(((stock || []).find((s) => s.article + "|" + (s.couleur || "") === k) || {}).qte) || 0;
    return { top, manque: top.filter((k) => q(k) < S).map((k) => ({ k, qte: q(k), voulu: S })), enTrop: (stock || []).filter((s) => Number(s.qte) > 0 && !top.includes(s.article + "|" + (s.couleur || ""))) };
  };
  A.aFaire.ajouter({ id: "prix", nom: "Boutique : prix", lire: async (force) => {
    let c; try { c = await bq.catalogue(); } catch (e) { if (bq.absente(e)) return []; throw e; }
    const L = ((c && c.produits) || []).filter((p) => p.fiche && p.fiche.drop !== 0 && p.fiche.visible !== false).map((p) => [p, A.prixD20(Object.assign({ id: p.id }, p.fiche))]);
    const mauvais = L.filter((x) => x[1].etat === "perte" || x[1].etat === "pack"), inconnus = L.filter((x) => x[1].etat === "inconnu"), P = [];
    if (mauvais.length) P.push({ cle: "d20|" + mauvais.map((x) => x[0].id + x[0].fiche.prix).join(), s: 1, t: mauvais.length + " produit(s) en vente sous la règle de prix", d: mauvais.slice(0, 3).map((x) => x[0].fiche.nom[0] + " : " + x[1].texte).join(" · "), l: "#catalogue/" + mauvais[0][0].id });
    if (inconnus.length) P.push({ cle: "d20i|" + inconnus.length, s: 3, t: inconnus.length + " produit(s) en vente sans coût d'achat", d: "la règle « aucune vente à perte » ne peut pas être vérifiée : " + inconnus.slice(0, 3).map((x) => x[0].fiche.nom[0]).join(", "), l: "#catalogue/" + inconnus[0][0].id });
    return P;
  } });
  A.aFaire.ajouter({ id: "boutique", nom: "Boutique", lire: async (force) => {
    let d; try { d = await bq.charger(force); } catch (e) { if (bq.absente(e)) return []; throw e; }   // boutique pas installée : rien à faire, la page l'explique
    const P = [], nb = (n, un, pl) => n + " " + (n > 1 ? pl : un), C = d.commandes || [], enCours = C.filter((c) => bq.ENCOURS.includes(c.statut));
    const al = enCours.map((c) => [c, bq.alerte(c)]).filter((x) => x[1]), rouges = al.filter((x) => x[1][1] === "red"), neuves = C.filter((c) => c.statut === "payee"), sav = (d.sav || []).filter((s) => s.statut === "ouvert"), tard = sav.filter(bq.savEnRetard);
    const prets = enCours.filter((c) => { const L = bq.lignesAt(c).filter((x) => !x.x); return L.length && L.every((x) => x.m); }), floquer = enCours.reduce((t, c) => t + bq.lignesAt(c).filter((x) => !x.x && x.r && !x.m).length, 0);
    if (rouges.length) P.push({ cle: "retard|" + rouges.map((x) => bq.refCmd(x[0].session)).join(), s: 1, t: nb(rouges.length, "commande de la boutique demande une action", "commandes de la boutique demandent une action"), d: rouges.slice(0, 3).map((x) => bq.refCmd(x[0].session) + " : " + x[1][0]).join(" · "), l: "#atelier" });
    if (tard.length) P.push({ cle: "savtard|" + tard.length, s: 1, t: nb(tard.length, "client attend depuis plus de " + A.regle("admin.atelier").sav_h + " h", "clients attendent depuis plus de " + A.regle("admin.atelier").sav_h + " h"), d: "réponse promise sous 2 jours ouvrés", l: "#bqsav" });
    if (sav.length > tard.length) P.push({ cle: "sav|" + (sav.length - tard.length), s: 2, t: nb(sav.length - tard.length, "demande client à traiter", "demandes clients à traiter"), d: "service client de la boutique", l: "#bqsav" });
    if (neuves.length) P.push({ cle: "neuves|" + neuves.length, s: 2, t: nb(neuves.length, "commande à lancer chez le fournisseur", "commandes à lancer chez le fournisseur"), d: "bons de commande prêts dans l'Atelier", l: "#atelier" });
    if (floquer) P.push({ cle: "floquer|" + floquer, s: 3, t: nb(floquer, "pièce à floquer", "pièces à floquer"), d: "reçues, prêtes pour la presse", l: "#atelier" });
    if (prets.length) P.push({ cle: "colis|" + prets.length, s: 2, t: nb(prets.length, "colis à expédier", "colis à expédier"), d: "tout est floqué", l: "#atelier" });
    await bq.catalogue().catch(() => null);   // fiches du catalogue : « fabrique » dit si l'article est fait à la commande
    const D20 = A.stockD20(C, d.stock, (id) => (bq.fiche(id) || {}).fabrique === false);   // D20 : stock de sécurité pour les 5 meilleures ventes seulement
    D20.manque.forEach((m) => { const [a, co] = m.k.split("|"); P.push({ cle: "d20s|" + m.k + "|" + m.qte, s: 3, t: "Stock de sécurité : " + bq.nomStock({ article: a, couleur: co }) + " (" + m.qte + " sur " + m.voulu + ")", d: "une des 5 meilleures ventes : à recommander", l: "#articles" }); });
    if (D20.enTrop.length) P.push({ cle: "d20t|" + D20.enTrop.map((s) => s.article + s.couleur + s.qte).join(), s: 4, t: D20.enTrop.length + " article(s) en stock hors des 5 meilleures ventes", d: "règle D20 : ne pas les racheter (" + D20.enTrop.slice(0, 3).map(bq.nomStock).join(", ") + ")", l: "#articles" });
    return P;
  } });
});
