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
  const RANG = { decouverte: 1, essentiel: 2, pro: 3, elite: 4 };   // b239 — Découverte : la formule gratuite
  // Formule minimale de chaque page. Page absente = Élite (« toute l'app »).
  const PAGES = {
    accueil: "decouverte", matchs: "decouverte", troisx3: "essentiel", paiements: "essentiel", alertes: "essentiel",
    monespace: "decouverte", contacts: "decouverte", elicence: "decouverte",   // b239 (Clément, 24/12) : Mon espace ouvert dès Découverte
    export: "pro", stats: "pro", estimation: "pro", hotel: "pro", qcm: "pro",
    reglement: "pro", rapports: "pro", equipement: "pro",   // b200 (choix de Clément, 06/12) : outils pratiques en Pro ; Règlement limité en Pro (moteur)
  };
  // Lecture seule : les données et les exports restent visibles.
  const LECTURE_SEULE = { accueil: 1, matchs: 1, troisx3: 1, paiements: 1, export: 1 };
  // b211 (D14 corrigée le 12/12) — nom affiché « Élite » partout ; liste officielle : ETUDES-2026-12-12/liste-officielle-packs.json.
  const NOMS = { decouverte: "Découverte", essentiel: "Essentiel", pro: "Pro", elite: "Élite", clips: "REF CLIPS seul", fondateur: "Fondateur" };
  const store = () => { try { return document.documentElement.classList.contains("rt-store") || (typeof estAppStore_ === "function" && estAppStore_()); } catch (e) { return false; } };
  const msgLecture = () => store() ? "Ton compte est en lecture seule : tes données restent visibles, mais tu ne peux plus les modifier."
    : "Ton compte est en lecture seule : choisis une formule sur referee-tracker.fr, « Mon compte », pour modifier tes données.";
  const msgDecouverte = "Cette action n'est pas incluse dans Découverte.";
  let A = { pack: "complet", paiement_actif: false };

  const date = (s) => (s ? new Date(s).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }) : "");
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lienCompte = (texte, url) => store() ? "" : `<a class="rt-btn rt-web-only" href="${url || COMPTE}" target="_blank" rel="noopener">${texte}</a>`;
  // b230 (D25) — badges du profil : Fondateur (offre Fondateur) et Soutien (supplément choisi, champ « soutien » de rt_mon_acces).
  const badges = (x) => (x.formule === "fondateur" || x.fondateur ? `<span class="badge gold">Fondateur</span>` : "") + (Number(x.soutien) > 0 ? `<span class="badge green">Soutien</span>` : "");
  // b230 (D26) — « Choisir ma formule » pendant l'essai (payer avant la fin est permis) et en lecture seule.
  const aChoisir = (x) => !!(x.paiement_actif && (x.essai || x.pack === "lecture_seule" || x.pack === "decouverte"));

  function permis(page) {
    if (A.pack === "complet") return true;
    if (A.pack === "lecture_seule") return !!LECTURE_SEULE[page];
    return (RANG[A.pack] || 0) >= (RANG[PAGES[page] || "elite"] || 4);
  }
  const lectureSeule = () => A.pack === "lecture_seule";
  // b239 — Découverte : seules ces modifications restent possibles (la base applique la même règle, rt_action_minimum).
  const ECRIT_DECOUVERTE = { addContact: 1, updateContact: 1, deleteContact: 1, addProcedure: 1, updateProcedure: 1, deleteProcedure: 1, "elicence.set": 1, "elicence.document": 1, "elicence.carte": 1, "emarque.set": 1,
    "settings.profil": 1, "settings.vehicule.add": 1, "settings.vehicule.del": 1, "ticket.add": 1, setContact: 1, "alerte.ignorer": 1, "mission.ecarter": 1, "mission.annuler": 1 };
  function refusEcriture(action) {
    if (lectureSeule()) return msgLecture();
    if (A.pack !== "decouverte" || ECRIT_DECOUVERTE[action]) return "";
    return action === "match.ajouter" && otm() ? "" : msgDecouverte;
  }
  const otm = () => { try { return officielUtilisateur_() === "otm"; } catch (e) { return false; } };
  // b200 — fonctions Élite à l'intérieur d'une page ouverte (brief de match, coach de progression).
  const FONCTIONS = { brief: "elite", coach: "elite", rapport: "pro" };
  function permisFonction(nom) {
    if (A.pack === "complet") return true;
    if (A.pack === "lecture_seule") return false;
    return (RANG[A.pack] || 0) >= (RANG[FONCTIONS[nom] || "elite"] || 4);
  }
  function verrouFonction(nom, titre) {
    return `<div class="rt-verrou rt-verrou--fonction"><h2>${esc(titre)}</h2><p>Cette fonction ${FONCTIONS[nom] === "pro" ? "est comprise à partir de la formule Pro" : "fait partie de la formule Élite"}.${store() ? "" : " Tu peux changer de formule sur referee-tracker.fr."}</p>${lienCompte("Voir les formules")}</div>`;
  }

  // b290 — refus venu du serveur ou de la base (formule changée depuis l'ouverture de l'app) : la raison en clair, rien d'autre ne bouge à l'écran.
  const refusServeur = (f) => f === "elite" ? "Cette action fait partie de la formule Élite." : f === "pro" || f === "essentiel" ? "Cette action est comprise à partir de la formule " + NOMS[f] + "." : "Cette action n'est pas comprise dans ta formule.";

  /* ---------- Pages fermées ---------- */
  function appliquer() {
    document.querySelectorAll(".tab[data-tab], .tab-more-item[data-goto]").forEach((b) => b.classList.toggle("rt-tab-verrou", A.pack !== "decouverte" && !permis(b.dataset.tab || b.dataset.goto)));
    rtDecouverte.menus((p) => (permis(p) ? "" : PAGES[p] || "elite"));
    document.querySelectorAll(".panel.rt-verrouille").forEach((p) => { if (permis(p.id)) { p.classList.remove("rt-verrouille"); const v = p.querySelector(":scope > .rt-verrou"); if (v) v.remove(); } });
    bandeau();
  }
  function verrou(page) {
    const p = document.getElementById(page);
    if (!p) return;
    p.classList.add("rt-verrouille");
    let v = p.querySelector(":scope > .rt-verrou");
    if (!v) { v = document.createElement("div"); v.className = "rt-verrou"; p.prepend(v); }
    v.classList.toggle("dec-page", A.pack === "decouverte");
    if (A.pack === "decouverte") { v.innerHTML = rtDecouverte.page(page); return; }
    const besoin = PAGES[page] || "elite";
    v.innerHTML = `<h2>${lectureSeule() ? "Compte en lecture seule" : "Fonction de la formule " + NOMS[besoin]}</h2>
      <p>${lectureSeule() ? "Tes matchs, tes paiements et tes exports restent visibles." + (store() ? "" : " Pour retrouver cette page, choisis une formule sur referee-tracker.fr.") : "Cette page fait partie de la formule " + NOMS[besoin] + (besoin === "elite" ? "" : " et Élite") + "." + (store() ? "" : " Tu peux changer de formule sur referee-tracker.fr.")}</p>
      ${lienCompte("Voir les formules")}`;
  }
  /** Jours du calendrier à Paris, pas des tranches de 24 h. Une fin à minuit appartient au jour qui s'achève. */
  function finEssaiDit(iso, maintenant) {
    const P = { timeZone: "Europe/Paris" }, f = new Date(Date.parse(iso) - 60000), jour = (d) => Date.parse(new Date(d).toLocaleDateString("sv-SE", P));
    const jours = Math.round((jour(f) - jour(maintenant || Date.now())) / 86400000), h = new Date(iso).toLocaleTimeString("fr-FR", { ...P, hour: "2-digit", minute: "2-digit" });
    return { jours, dit: (jours <= 0 ? "aujourd'hui" : jours === 1 ? "demain" : "dans " + jours + " jours") + ", " + f.toLocaleDateString("fr-FR", { ...P, weekday: "long", day: "numeric", month: "long" }) + " à " + (/^(00:00|23:59)$/.test(h) ? "minuit" : h.replace(":", " h ")) };
  }
  function bandeau() {
    let b = document.getElementById("rtAboBandeau");
    const fin = A.essai && A.essai_fin ? finEssaiDit(A.essai_fin) : null;
    const texte = !A.paiement_actif ? "" : lectureSeule() ? "Ton compte est en lecture seule : tes données restent visibles, mais les nouvelles convocations ne sont plus lues."
      : fin && fin.jours <= 5 ? "Ton essai gratuit se termine " + fin.dit + "." + (A.decouverte_ouverte ? " Ensuite, tu passes en Découverte : gratuit, sans limite de durée, avec moins de fonctions." : "") : "";
    if (!texte) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("div"); b.id = "rtAboBandeau"; b.className = "rt-abo-bandeau"; b.setAttribute("role", "status"); const m = document.querySelector("main.content") || document.body; m.prepend(b); }
    b.innerHTML = `<span>${esc(texte)}</span>${lienCompte("Choisir ma formule", CHOIX)}`;
  }

  function poser(a, d) { A = a; rtDecouverte.poser(a.pack === "decouverte", d); }
  // b239 — formule du dernier passage : le premier affichage est déjà le bon (et hors ligne aussi).
  const CLE = "rt_acces";
  function reprendre() {
    try { const g = JSON.parse(localStorage.getItem(CLE) || "null"); if (g && g.a && g.a.pack === "decouverte" && g.sub && g.sub === window.rtSub_()) { poser(g.a, g.d); appliquer(); } } catch (e) {}
  }

  async function charger() {
    if (typeof SB === "undefined" || !SB.actif) return;
    const avant = A.pack;
    try {
      const r = await SB.write("POST", "rpc/rt_mon_acces", {});
      if (r && typeof r.pack === "string") {
        const d = r.pack === "decouverte" ? await SB.write("POST", "rpc/rt_decouverte", {}) : null;
        poser(r, d);
        try { localStorage.setItem(CLE, JSON.stringify({ sub: window.rtSub_(), a: r, d })); } catch (e) {}
      }
    } catch (e) { /* fonction pas encore créée, réseau coupé : dernière formule connue, sinon accès complet */ }
    appliquer();
    if (A.pack === "decouverte") rtDecouverte.finEssai(A.decouverte_depuis, A.etat === "essai", window.rtSub_(), store());
    if (typeof state === "undefined" || !state.activeTab) return;
    if (A.pack === "decouverte" || avant === "decouverte") renderAllSoon_();   // les écrans ouverts changent aussi
    else if (!permis(state.activeTab)) verrou(state.activeTab);
  }

  /* ---------- Profil : « Mon abonnement » (lecture seule, gestion sur le site) ---------- */
  function resume() {
    const f = A.formule ? NOMS[A.formule] + (A.option_clips ? " + REF CLIPS" : "") + (A.periode === "mois" ? ", au mois" : A.periode === "saison" ? ", à la saison" : "") : "";
    if (A.pack === "complet") return "Accès complet offert pendant la phase de test.";
    if (A.essai) return "Essai gratuit, toutes les fonctions ouvertes, jusqu'au " + date(A.essai_fin) + ".";
    if (A.pack === "decouverte") return "Découverte : gratuit, sans limite de durée. Tes matchs 5x5 s'ajoutent tout seuls.";
    if (A.pack === "lecture_seule") return "Compte en lecture seule" + (A.payee_jusqu_au ? " depuis le " + date(A.payee_jusqu_au) : "") + ".";
    if (A.formule === "fondateur") return "Offre Fondateur : toutes les fonctions jusqu'au " + date(A.payee_jusqu_au) + ".";
    if (A.resilie_le) return f + ". Contrat résilié : accès jusqu'au " + date(A.payee_jusqu_au) + ", plus aucun prélèvement.";
    const suite = A.formule_suivante ? (A.periode === "mois" ? " Au prochain prélèvement : " : " À la saison prochaine : ") + NOMS[A.formule_suivante] + (A.clips_suivant ? " + REF CLIPS" : "") + "." : "";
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
      ${store() ? "" : `<div class="rt-abo-actions">${aChoisir(A) ? lienCompte("Choisir ma formule", CHOIX) : lienCompte("Gérer mon abonnement sur le site")}</div>`}`;
  }

  window.rtAbonnement = { charger, permis, verrou, lectureSeule, refusEcriture, refusServeur, reprendre, profil, permisFonction, verrouFonction, _poser: (x, d) => { poser(x, d); appliquer(); }, _badges: badges, _finEssai: finEssaiDit, _resume: (a) => { A = Object.assign({}, a); return resume(); }, _aChoisir: aChoisir };
})();
