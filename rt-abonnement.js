/* b173 — Abonnements : pages ouvertes selon la formule, compte en lecture seule, rubrique « Mon abonnement » du profil.
   b176 — l'app ne modifie plus rien : payer, changer de formule, résilier, factures et carte se font sur le site,
   page « Mon compte » (choix de Clément, 26/11). L'app affiche seulement la formule et renvoie vers le site.
   Tant que la vente n'est pas ouverte côté base (pub.paiement.actif faux), le pack vaut « complet » : rien ne change pour l'arbitre.
   La règle (essai, dates, formule) est calculée par la base (rt_mon_acces) ; le moteur et le serveur de paiement appliquent la même.
   Ce fichier ne fait que l'affichage : les vraies barrières sont côté serveur (moteur pour les convocations et l'IA, Stripe pour l'argent).
   b200 — app des stores (App Store / Google Play) : aucun prix, aucun lien ni aucune invitation à payer sur le site
   (Apple 3.1.1 et 3.1.3, facturation Google Play). Seul l'état de la formule est affiché ; tout le reste se passe sur le site.
   b200 (06/12) : Élite = « Progresser » (Progression et son coach, REF CLIPS inclus, Règlement sans limite) ; Règlement, Rapports et
   Équipement passent en Pro. Page sans formule listée = Élite. Procédures suit Contacts. */
(function () {
  "use strict";
  const COMPTE = "https://www.referee-tracker.fr/mon-compte.html";
  const CHOIX = COMPTE + "#choisir";   // b230 (D26) — page de choix de formule du site (refaite par la session SITE)
  const RANG = { essentiel: 1, pro: 2, elite: 3 };
  // Formule minimale de chaque page. Page absente = Élite (« toute l'app »).
  const PAGES = {
    accueil: "essentiel", matchs: "essentiel", troisx3: "essentiel", paiements: "essentiel", alertes: "essentiel",
    export: "pro", stats: "pro", estimation: "pro", hotel: "pro", monespace: "pro", contacts: "pro", elicence: "pro", qcm: "pro",
    reglement: "pro", rapports: "pro", equipement: "pro",   // b200 (choix de Clément, 06/12) : outils pratiques en Pro ; Règlement limité en Pro (moteur)
  };
  // Lecture seule : les données et les exports restent visibles.
  const LECTURE_SEULE = { accueil: 1, matchs: 1, troisx3: 1, paiements: 1, export: 1 };
  // b211 (D14 corrigée le 12/12) — nom affiché « Élite » partout ; liste officielle : ETUDES-2026-12-12/liste-officielle-packs.json.
  const NOMS = { essentiel: "Essentiel", pro: "Pro", elite: "Élite", clips: "REF CLIPS seul", fondateur: "Fondateur" };
  const store = () => { try { return document.documentElement.classList.contains("rt-store") || (typeof estAppStore_ === "function" && estAppStore_()); } catch (e) { return false; } };
  const msgLecture = () => store() ? "Ton compte est en lecture seule : tes données restent visibles, mais tu ne peux plus les modifier."
    : "Ton compte est en lecture seule : choisis une formule sur referee-tracker.fr, « Mon compte », pour modifier tes données.";
  let A = { pack: "complet", paiement_actif: false };

  const date = (s) => (s ? new Date(s).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }) : "");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  // App iPhone : l'achat Apple remplace le lien vers le site (règle Apple 3.1.3(b)) ; Android : rien (Google : app sans vente).
  const achatApple = () => !!(window.RT_NATIF && RT_NATIF.achats);
  const lienCompte = (texte, url) => store() ? (achatApple() && !/^Gérer/.test(texte) ? `<button type="button" class="rt-btn" data-rt-achat="1">Choisir ma formule</button>` : "") : `<a class="rt-btn rt-web-only" href="${url || COMPTE}" target="_blank" rel="noopener">${texte}</a>`;
  // b230 (D25) — badges du profil : Fondateur (offre Fondateur) et Soutien (supplément choisi, champ « soutien » de rt_mon_acces).
  const badges = (x) => (x.formule === "fondateur" || x.fondateur ? `<span class="badge gold">Fondateur</span>` : "") + (Number(x.soutien) > 0 ? `<span class="badge green">Soutien</span>` : "");
  // b230 (D26) — « Choisir ma formule » pendant l'essai (payer avant la fin est permis) et en lecture seule.
  const aChoisir = (x) => !!(x.paiement_actif && (x.essai || x.pack === "lecture_seule"));

  function permis(page) {
    if (A.pack === "complet") return true;
    if (A.pack === "lecture_seule") return !!LECTURE_SEULE[page];
    return (RANG[A.pack] || 0) >= (RANG[PAGES[page] || "elite"] || 3);
  }
  const lectureSeule = () => A.pack === "lecture_seule";
  // b200 — fonctions Élite à l'intérieur d'une page ouverte (brief de match, coach de progression).
  const FONCTIONS = { brief: "elite", coach: "elite" };
  function permisFonction(nom) {
    if (A.pack === "complet") return true;
    if (A.pack === "lecture_seule") return false;
    return (RANG[A.pack] || 0) >= (RANG[FONCTIONS[nom] || "elite"] || 3);
  }
  function verrouFonction(nom, titre) {
    return `<div class="rt-verrou rt-verrou--fonction"><h2>${esc(titre)}</h2><p>Cette fonction fait partie de la formule Élite.${store() ? "" : " Tu peux changer de formule sur referee-tracker.fr."}</p>${lienCompte("Voir les formules")}</div>`;
  }

  /* ---------- Pages fermées ---------- */
  function appliquer() {
    document.querySelectorAll(".tab[data-tab], .tab-more-item[data-goto]").forEach((b) => b.classList.toggle("rt-tab-verrou", !permis(b.dataset.tab || b.dataset.goto)));
    document.querySelectorAll(".panel.rt-verrouille").forEach((p) => { if (permis(p.id)) { p.classList.remove("rt-verrouille"); const v = p.querySelector(":scope > .rt-verrou"); if (v) v.remove(); } });
    bandeau();
  }
  function verrou(page) {
    const p = document.getElementById(page);
    if (!p) return;
    p.classList.add("rt-verrouille");
    let v = p.querySelector(":scope > .rt-verrou");
    if (!v) { v = document.createElement("div"); v.className = "rt-verrou"; p.prepend(v); }
    const besoin = PAGES[page] || "elite";
    v.innerHTML = `<h2>${lectureSeule() ? "Compte en lecture seule" : "Fonction de la formule " + NOMS[besoin]}</h2>
      <p>${lectureSeule() ? "Tes matchs, tes paiements et tes exports restent visibles." + (store() ? "" : " Pour retrouver cette page, choisis une formule sur referee-tracker.fr.") : "Cette page fait partie de la formule " + NOMS[besoin] + (besoin === "elite" ? "" : " et Élite") + "." + (store() ? "" : " Tu peux changer de formule sur referee-tracker.fr.")}</p>
      ${lienCompte("Voir les formules")}`;
  }
  function bandeau() {
    let b = document.getElementById("rtAboBandeau");
    const jours = A.essai && A.essai_fin ? Math.ceil((Date.parse(A.essai_fin) - Date.now()) / 86400000) : 99;
    const texte = !A.paiement_actif ? "" : lectureSeule() ? "Ton compte est en lecture seule : tes données restent visibles, mais les nouvelles convocations ne sont plus lues."
      : jours <= 5 ? "Ton essai gratuit se termine " + (jours <= 1 ? "demain" : "dans " + jours + " jours") + "." : "";
    if (!texte) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("div"); b.id = "rtAboBandeau"; b.className = "rt-abo-bandeau"; b.setAttribute("role", "status"); const m = document.querySelector("main.content") || document.body; m.prepend(b); }
    b.innerHTML = `<span>${esc(texte)}</span>${lienCompte("Choisir ma formule", CHOIX)}`;
  }

  async function charger() {
    if (typeof SB === "undefined" || !SB.actif) return;
    try { const r = await SB.write("POST", "rpc/rt_mon_acces", {}); if (r && typeof r.pack === "string") A = r; }
    catch (e) { /* fonction pas encore créée, réseau coupé : accès complet, comme aujourd'hui */ }
    appliquer();
    if (typeof state !== "undefined" && state.activeTab && !permis(state.activeTab)) verrou(state.activeTab);
  }

  /* ---------- Profil : « Mon abonnement » (lecture seule, gestion sur le site) ---------- */
  function resume() {
    const f = A.formule ? NOMS[A.formule] + (A.option_clips ? " + REF CLIPS" : "") + (A.periode === "mois" ? ", au mois" : A.periode === "saison" ? ", à la saison" : "") : "";
    if (A.pack === "complet") return "Accès complet offert pendant la phase de test.";
    if (A.essai) return "Essai gratuit, toutes les fonctions ouvertes, jusqu'au " + date(A.essai_fin) + ".";
    if (A.pack === "lecture_seule") return "Compte en lecture seule" + (A.payee_jusqu_au ? " depuis le " + date(A.payee_jusqu_au) : "") + ".";
    if (A.formule === "fondateur") return "Offre Fondateur : toutes les fonctions jusqu'au " + date(A.payee_jusqu_au) + ".";
    if (A.resilie_le) return f + ". Contrat résilié : accès jusqu'au " + date(A.payee_jusqu_au) + ", plus aucun prélèvement.";
    const suite = A.formule_suivante ? " À la saison prochaine : " + NOMS[A.formule_suivante] + (A.clips_suivant ? " + REF CLIPS" : "") + "." : "";
    return f + (A.periode === "mois" ? ". Prélèvement chaque mois de septembre à juin (rien en juillet et août), accès en cours jusqu'au " + date(A.payee_jusqu_au) + "."
      : ". Accès jusqu'au " + date(A.payee_jusqu_au) + ". Paiement à la saison : rien ne se renouvelle tout seul.") + suite;
  }
  function profil() {
    const d = document.getElementById("pfAboD"), z = document.getElementById("pfAbo");
    if (!d || !z) return;
    d.hidden = !A.paiement_actif;
    if (!A.paiement_actif) return;
    const bg = badges(A);
    z.innerHTML = `${bg ? `<div class="badges">${bg}</div>` : ""}<p class="rt-abo-etat">${esc(resume())}</p>
      ${store() ? "" : `<p class="rt-help">Choisir ou changer de formule, résilier, voir tes factures et ta carte : sur le site, « Mon compte », avec tes identifiants habituels.</p>`}
      ${store() ? (achatApple() ? `<div class="rt-abo-actions">${aChoisir(A) ? lienCompte("Choisir ma formule") : ""}<button type="button" class="rt-btn-ghost" data-rt-restaurer="1">Restaurer mes achats</button></div><p class="rt-help">Formule achetée sur iPhone : remboursement et rétractation auprès d'Apple (reportaproblem.apple.com).</p>` : "")
        : `<div class="rt-abo-actions">${aChoisir(A) ? lienCompte("Choisir ma formule", CHOIX) : lienCompte("Gérer mon abonnement sur le site")}</div>`}`;
  }

  /* ---------- App iPhone : achat Apple d'une saison (abonnement non renouvelable, jusqu'au 31 août) ---------- */
  const CONTENU = {
    essentiel: "Tes matchs et convocations lues, trajets, paiements et alertes.",
    pro: "Essentiel, plus exports, statistiques, estimation, hôtel, QCM, règlement, rapports et équipement.",
    elite: "Toute l'app, dont la progression, le coach et le dossier complet de chaque match."
  };
  const finSaison = () => { const d = new Date(); return new Date(d.getFullYear() + (d.getMonth() >= 6 ? 1 : 0), 7, 31); };
  async function fenetreAchat() {
    if (document.getElementById("rtAchat")) return;
    const d = document.createElement("div"); d.id = "rtAchat"; d.className = "rt-modal is-visible"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true");
    d.innerHTML = `<div class="rt-modal-card rt-modal-lg"><div class="rt-modal-head"><h2>Choisir ma formule</h2><button type="button" class="rt-modal-close" data-rt-achat-fermer aria-label="Fermer">&times;</button></div>
      <div class="rt-profile-body"><p class="rt-help">Accès jusqu'au ${esc(date(finSaison()))}, sans renouvellement automatique. Paiement par ton compte Apple.</p><div id="rtAchatListe"><p class="rt-help">Chargement des formules…</p></div>
      <p class="rt-help" id="rtAchatMsg" role="status"></p>
      <p class="rt-help">Achat sur iPhone : c'est Apple qui encaisse et qui rembourse. Pour te rétracter ou demander un remboursement : reportaproblem.apple.com.</p>
      <p class="rt-help"><a href="./cgu.html" target="_blank" rel="noopener">Conditions d'utilisation</a> · <a href="./confidentialite.html" target="_blank" rel="noopener">Confidentialité</a></p></div></div>`;
    document.body.appendChild(d);
    const msg = (t, err) => { const m = d.querySelector("#rtAchatMsg"); if (m) { m.textContent = t; m.style.color = err ? "var(--red, #c62828)" : ""; } };
    d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-rt-achat-fermer]")) d.remove(); });
    let produits = [];
    try { produits = await RT_NATIF.achats.produits(); } catch (e) { msg(String((e && e.message) || e), true); }
    const par = Object.fromEntries(produits.map((p) => [p.id, p]));
    const L = d.querySelector("#rtAchatListe");
    L.innerHTML = ["essentiel", "pro", "elite"].map((k) => { const p = par[RT_NATIF.achats.PRODUITS[k]]; return p ? `<div class="rt-sect"><h3>${esc(NOMS[k])} · ${esc(p.prix)}</h3><p class="rt-help">${esc(CONTENU[k])}</p><button type="button" class="rt-btn" data-rt-acheter="${k}">Choisir ${esc(NOMS[k])}</button></div>` : ""; }).join("")
      || `<p class="rt-help">Les formules ne sont pas disponibles pour le moment. Réessaie plus tard.</p>`;
    L.querySelectorAll("[data-rt-acheter]").forEach((b) => b.addEventListener("click", async () => {
      L.querySelectorAll("button").forEach((x) => { x.disabled = true; }); msg("Vérification de ton compte…");
      try {
        // Double paiement : formule déjà payée (sur le site ou ailleurs) depuis l'ouverture de la fenêtre → rien à acheter.
        await charger();
        if (!aChoisir(A)) { msg("Tu as déjà une formule active : rien à acheter."); return; }
        msg("Paiement en cours…");
        const r = await RT_NATIF.achats.acheter(b.dataset.rtAcheter);
        if (r === "achete") { await charger(); profil(); d.remove(); if (typeof toast === "function") toast("Formule " + NOMS[b.dataset.rtAcheter] + " ouverte jusqu'au " + date(finSaison()) + "."); return; }
        msg(r === "en_attente" ? "Paiement en attente de validation : ta formule s'ouvrira dès qu'Apple l'aura confirmé." : "");
      } catch (e) { msg(String((e && e.message) || e), true); }
      L.querySelectorAll("button").forEach((x) => { x.disabled = false; });
    }));
  }
  document.addEventListener("click", async (e) => {
    if (!achatApple()) return;
    if (e.target.closest && e.target.closest("[data-rt-achat]")) { fenetreAchat(); return; }
    const rb = e.target.closest && e.target.closest("[data-rt-restaurer]"); if (!rb) return;
    rb.disabled = true;
    try { const n = await RT_NATIF.achats.restaurer(); await charger(); profil(); if (typeof toast === "function") toast(n ? "Achats restaurés." : "Aucun achat à restaurer sur ce compte Apple."); }
    catch (err) { if (typeof toast === "function") toast(String((err && err.message) || err), true); }
    rb.disabled = false;
  });

  window.rtAbonnement = { charger, permis, verrou, lectureSeule, profil, permisFonction, verrouFonction, get MSG_LECTURE() { return msgLecture(); }, _poser: (x) => { A = x; appliquer(); }, _badges: badges, _aChoisir: aChoisir };
})();
