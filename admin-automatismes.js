/* Page « Automatismes » de l'admin (b203) — tout ce qui tourne tout seul, au même endroit :
   ce que fait chaque tâche, quand, à qui elle écrit, si elle est allumée, son dernier passage et son résultat.
   Chargé avant admin.js, qui lui passe ses outils (voir RT_ADMIN_PAGES à la fin de admin.js).
   Règle : rien ne s'allume sans une confirmation ; une tâche qui écrit aux arbitres le dit en toutes lettres. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, fmt, depuis, toast, erreur, confirmer, VZ } = A;
  const nb = (n, mot) => n + " " + mot + (n > 1 ? "s" : "");
  const h59 = (h) => String(h).padStart(2, "0") + " h 59";
  const ech = (d) => (Array.isArray(d.echecs) ? d.echecs.length : Number(d.echecs) || 0);   // les échecs sont notés en liste de prénoms ou en nombre, selon la tâche

  // ---- Le catalogue. tache = nom du minuteur sur le serveur ; journal = actions écrites dans le journal d'audit ;
  //      cle = réglage qui porte l'interrupteur « actif » ; arbitres = la tâche écrit aux arbitres (confirmation renforcée).
  const AUTOS = [
    { id: "rapport_ia", ic: "✦", nom: "Rapport de l'assistant", module: "Assistant IA", page: "synthese", pour: "toi",
      desc: "Le rapport du jour par e-mail : ce qui s'est passé, ce qui ne va pas, ce qu'il y a à faire demain. L'IA ne reçoit aucun nom.",
      quand: (r) => "chaque soir à " + h59(r && Number.isInteger(r.heure) ? r.heure : 23), tache: "rt-rapport-ia", cle: "admin.rapport_ia",
      journal: ["rapport_ia.envoye", "rapport_ia.sans_ia", "rapport_ia.echec"],
      allumer: (v) => A.rapportApi("regler", { actif: v }), lancer: () => A.rapportApi("lancer", {}),
      resultat: (x) => { const d = x.details || {}; return x.action === "rapport_ia.echec" ? ["red", "échec : " + (d.erreur || d.erreur_mail || "raison inconnue")]
        : x.action === "rapport_ia.sans_ia" ? ["orange", "envoyé avec les chiffres seuls (IA : " + (d.erreur_ia || "indisponible") + ")"] : ["green", (d.envoye_a ? "envoyé à " + d.envoye_a : "fait sans envoi") + (d.titre ? " · " + d.titre : "")]; } },
    { id: "envois", ic: "✉", nom: "Envois programmés", module: "Échanges", page: "messages", pour: "les arbitres que tu as choisis", arbitres: true,
      desc: "Fait partir à l'heure prévue les mails que tu as programmés (nouveautés, offres). Sans envoi programmé, il ne fait rien.",
      quand: () => "toutes les 10 minutes", tache: "rt-envois-programmes", journal: ["nouveautes.envoyer"],
      resultat: (x) => { const d = x.details || {}; return [ech(d) ? "orange" : "green", nb(Number(d.envoyes) || 0, "mail") + " envoyé" + (d.envoyes > 1 ? "s" : "") + (d.sujet ? " · « " + d.sujet + " »" : "") + (ech(d) ? " · " + nb(ech(d), "échec") : "")]; } },
    { id: "bilan_mensuel", ic: "€", nom: "Bilan mensuel des arbitres", module: "Échanges", page: "messages", pour: "les arbitres actifs", arbitres: true,
      desc: "Chaque arbitre qui a eu de l'activité reçoit le bilan de son mois : matchs, indemnités, reçu, reste à percevoir. Il peut l'arrêter en un clic.",
      quand: () => "le 1er du mois à 8 h", tache: "rt-bilan-mensuel", cle: "pub.bilan_mensuel", journal: ["bilan.envoye"],
      allumer: (v) => A.bilanApi("activer", { actif: v }),
      resultat: (x) => { const d = x.details || {}; return [ech(d) ? "orange" : "green", nb(Number(d.envoyes) || 0, "bilan") + " envoyé" + (d.envoyes > 1 ? "s" : "") + (d.mois ? " pour " + d.mois : "") + (ech(d) ? " · " + nb(ech(d), "échec") : "")]; } },
    { id: "rappel_convoc", ic: "▦", nom: "Rappel « aucune convocation »", module: "Matchs & argent", page: "analyses", pour: "les arbitres concernés", arbitres: true,
      desc: "Écrit à un arbitre qui n'a reçu aucune convocation depuis 21 jours, pour qu'il vérifie le transfert de ses mails. Jamais pendant l'été, un rappel au plus toutes les 3 semaines.",
      quand: () => "le lundi à 8 h", tache: "rt-rappel-convocs", cle: "pub.rappel_convoc", journal: ["rappel_convoc.envoye"],
      allumer: (v) => A.admin("auto.regler", { id: "rappel_convoc", actif: v }),
      resultat: (x) => { const d = x.details || {}; return [ech(d) ? "orange" : "green", nb(Number(d.envoyes) || 0, "rappel") + " envoyé" + (d.envoyes > 1 ? "s" : "") + (ech(d) ? " · " + nb(ech(d), "échec") : "")]; } },
    { id: "rappel_brief", ic: "◷", nom: "Rappel la veille d'un match", module: "Matchs & argent", page: "agenda", pour: "les arbitres qui ont un match 5x5 le lendemain, par notification", arbitres: true,
      desc: "Envoie une notification sur le téléphone : l'affiche, l'heure du match et le lien vers le brief. Chaque arbitre peut le couper dans Mon profil.",
      quand: () => "chaque soir à 18 h", tache: "rt-rappel-brief", cle: "pub.rappel_brief", journal: ["rappel_brief.envoye"],
      allumer: (v) => A.admin("auto.regler", { id: "rappel_brief", actif: v }),
      resultat: (x) => { const d = x.details || {}, n = Number(d.envoyes) || 0, sans = Number(d.sans_appareil) || 0; return [ech(d) ? "orange" : "green", nb(n, "notification") + " envoyée" + (n > 1 ? "s" : "") + " pour " + nb(Number(d.matchs) || 0, "match") + (sans ? " · " + sans + " sans appareil" : "") + (ech(d) ? " · " + nb(ech(d), "échec") : "")]; } },
    { id: "surveillance", ic: "♥", nom: "Surveillance des moteurs", module: "Technique", page: "moteurs", pour: "toi",
      desc: "Te prévient par e-mail quand le moteur d'un arbitre ne donne plus de nouvelles depuis 2 h 30 (une alerte par moteur et par jour).",
      quand: () => "chaque heure", tache: "rt-surveillance", journal: ["surveillance.moteur_muet"],
      resultat: () => ["orange", "un moteur muet signalé"] }
  ];
  const ACTIONS = AUTOS.flatMap((a) => a.journal), CLES = AUTOS.map((a) => a.cle).filter(Boolean);

  // ---- État lu sur le serveur. Avant l'installation de la base (fonction rt_automatismes absente), on lit au moins
  //      les interrupteurs ; les minuteurs et les derniers passages restent inconnus et la page le dit.
  async function lire() {
    try { const e = await A.rpcAdmin("rt_automatismes", { actions: ACTIONS, cles: CLES }); if (e && Array.isArray(e.taches)) return { complet: true, taches: e.taches, journal: e.journal || {}, reglages: e.reglages || {} }; throw new Error("réponse inattendue"); }
    catch (e) {
      if (/AUTH_REQUIRED/.test(e.message)) throw e;
      let reglages = {};
      try { ((await A.sbRest("config_globale?select=cle,valeur&cle=in.(" + CLES.map(encodeURIComponent).join(",") + ")")) || []).forEach((c) => { reglages[c.cle] = c.valeur; }); } catch (e2) { if (/AUTH_REQUIRED/.test(e2.message)) throw e2; }
      return { complet: false, taches: [], journal: {}, reglages };
    }
  }
  // Un automatisme → son état : [couleur, libellé], dernier travail, minuteur.
  function etatDe(a, E) {
    const r = a.cle ? E.reglages[a.cle] : null, T = a.tache ? E.taches.find((t) => t.nom === a.tache) : null;
    const allume = a.cle ? !!(r && r.actif === true) : true, installe = a.tache ? !!(T && T.actif) : true;
    const dernier = a.journal.map((k) => (E.journal[k] ? Object.assign({ action: k }, E.journal[k]) : null)).filter(Boolean).sort((x, y) => new Date(y.at) - new Date(x.at))[0] || null;
    const res = dernier ? a.resultat(dernier) : null;
    let etat;
    if (a.tache && !E.complet) etat = ["gray", "état inconnu", "inconnu"];
    else if (!installe) etat = allume && a.cle ? ["orange", "allumé, minuteur absent", "absent"] : ["gray", "pas installé", "absent"];
    else if (!allume) etat = ["gray", "éteint", "eteint"];
    else if (res && res[0] === "red") etat = ["red", "dernier passage en échec", "echec"];
    else etat = ["green", "en marche", "marche"];
    return { r, T, allume, installe, dernier, res, etat };
  }
  function carteAuto(a, E) {
    const s = etatDe(a, E), peutRegler = !!a.allumer && (E.complet || !!a.cle);
    return '<article class="card au" data-auto="' + esc(a.id) + '"><div class="au-h"><span class="au-ic" aria-hidden="true">' + esc(a.ic) + "</span><div><h3>" + esc(a.nom) + '</h3><span class="mut tiny">' + esc(a.module) + "</span></div>" + badge(s.etat[1], s.etat[0]) + "</div>" +
      '<p class="au-d">' + esc(a.desc) + "</p>" +
      '<dl class="au-f"><div><dt>Quand</dt><dd>' + esc(a.quand(s.r)) + "</dd></div><div><dt>Écrit à</dt><dd>" + esc(a.pour) + "</dd></div>" +
      "<div><dt>Dernier travail</dt><dd>" + (s.dernier ? esc(fmt(s.dernier.at)) + " · " + '<span class="au-r au-' + s.res[0] + '">' + esc(s.res[1]) + "</span>" : E.complet ? "aucun pour l'instant" : "inconnu") + "</dd></div>" +
      (a.tache ? "<div><dt>Minuteur</dt><dd>" + (!E.complet ? "inconnu" : !s.T ? "pas installé sur le serveur" : !s.T.actif ? "installé mais arrêté" : s.T.dernier ? "dernier passage " + esc(depuis(s.T.dernier)) + (s.T.statut === "failed" ? ' · <span class="au-r au-red">en erreur</span>' : "") : "installé, pas encore passé") + "</dd></div>" : "") + "</dl>" +
      '<div class="au-a">' + (peutRegler ? '<button class="btn sm ' + (s.allume ? "bd-off" : "pri") + '" data-act="' + (s.allume ? "eteindre" : "allumer") + '">' + (s.allume ? "Éteindre" : "Allumer") + "</button>" : "") +
      (a.lancer && s.installe && E.complet ? '<button class="btn sm" data-act="lancer">Lancer maintenant</button>' : "") +
      '<a class="btn sm" href="#' + esc(a.page) + '">Ouvrir ' + esc(A.SECTIONS[a.page] || a.module) + " ›</a></div></article>";
  }

  // b205 — ce que les automatismes versent dans la liste « À faire » : un dernier passage raté, ou une tâche allumée
  // dont le minuteur n'existe pas sur le serveur (elle ne partirait jamais). Tant que l'état n'est pas lisible : rien.
  if (A.aFaire) A.aFaire.ajouter({ id: "auto", nom: "Automatismes", lire: async (force) => {
    if (force || !A.cache.auto) A.cache.auto = await lire();
    const E = A.cache.auto; if (!E.complet) return [];
    return AUTOS.map((a) => { const s = etatDe(a, E);
      return s.etat[2] === "echec" ? { cle: a.id + "|echec|" + (s.dernier ? s.dernier.at : ""), s: 2, t: a.nom + " : dernier passage en échec", d: s.res[1], l: "#auto" }
        : s.etat[2] === "absent" && s.allume && a.cle ? { cle: a.id + "|absent", s: 3, t: a.nom + " : allumé, mais son minuteur n'est pas installé", d: "il ne partira pas tant que le serveur n'est pas mis à jour", l: "#auto" } : null; }).filter(Boolean);
  } });

  A.SECTIONS.auto = "Automatismes";
  let filtreA = "";
  A.rendus.auto = async function (force) {
    const el = $("sec-auto");
    if (force || !A.cache.auto) { if (!el.innerHTML) el.innerHTML = '<p class="mut">Lecture des automatismes…</p>'; A.cache.auto = await lire(); }
    if (A.courant() !== "auto") return;
    const E = A.cache.auto, S = AUTOS.map((a) => etatDe(a, E).etat[2]), n = (k) => S.filter((x) => x === k).length;
    el.innerHTML = '<div class="toolbar"><span class="mut tiny">Tout ce qui tourne tout seul. Rien ne s\'allume sans ta confirmation.</span><span class="sp"></span><button class="btn sm" id="auRelire">↻ Relire</button></div>' +
      (E.complet ? "" : '<div class="card au-note"><b>État des minuteurs pas encore lisible.</b> La base n\'a pas reçu sa mise à jour (elle se fait avec ton accord, en même temps que l\'installation du rapport automatique). Les interrupteurs ci-dessous sont justes ; les derniers passages s\'afficheront ensuite.</div>') +
      VZ.hero([
        { v: VZ.n(n("marche")), l: "En marche", s: "allumés et installés", c: "green", ic: "✓" },
        { v: VZ.n(n("eteint")), l: "Éteints", s: "installés, à allumer quand tu veux", c: "navy", ic: "◼" },
        { v: VZ.n(n("absent") + n("inconnu")), l: E.complet ? "Pas installés" : "État inconnu", s: E.complet ? "prêts, à installer avec ton accord" : "en attente de la mise à jour de la base", c: "gold", ic: "⏳" },
        { v: VZ.n(n("echec")), l: "En échec", s: n("echec") ? "dernier passage raté : voir la carte" : "aucun passage raté", c: n("echec") ? "red" : "cyan", ic: n("echec") ? "!" : "♥" }]) +
      // b264 — filtres par produit ; la boutique a son bloc ici (plus dans ses réglages) ; les mails toujours actifs sont listés dans Mails automatiques.
      '<div class="filtres">' + [["", "Tous"], ["rt", "Referee Tracker et OTM Tracker"], ["bq", "Boutique"], ["toi", "Pour toi"]].map(([k, l]) => '<button type="button" data-fa="' + k + '" class="' + (filtreA === k ? "on" : "") + '">' + l + "</button>").join("") + '<span class="sp"></span><a class="btn sm" href="#mails">Mails automatiques ›</a></div>' +
      '<div class="au-g">' + AUTOS.filter((a) => !filtreA || filtreA === (a.arbitres ? "rt" : "toi")).map((a) => carteAuto(a, E)).join("") + "</div>" +
      (!filtreA || filtreA === "bq" ? '<div class="card"><div class="card-head"><h3>Boutique</h3><span class="sub">mails au client à chaque étape, récap du matin, bilan du mois, étiquettes</span></div><div id="auBq"><p class="mut tiny">Lecture…</p></div></div>' : "");
    el.querySelectorAll("[data-fa]").forEach((b) => (b.onclick = () => { filtreA = b.dataset.fa; A.rendus.auto(false).catch(erreur); }));
    const zb = el.querySelector("#auBq"); if (zb && A.bq && A.bq.autos) A.bq.autos(zb, () => A.rendus.auto(false).catch(erreur)).catch((e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) return erreur(e); zb.innerHTML = '<p class="mut tiny">' + esc(A.bq.absente && A.bq.absente(e) ? "La boutique n\'est pas encore installée sur le serveur." : e.message) + "</p>"; });
    $("auRelire").onclick = () => A.rendus.auto(true).catch(erreur);
    let occupe = false;
    el.querySelectorAll(".au [data-act]").forEach((b) => (b.onclick = async () => {
      const a = AUTOS.find((x) => x.id === b.closest(".au").dataset.auto), act = b.dataset.act;
      if (occupe || !a) return;
      const txt = act === "allumer" ? (a.arbitres ? "Cette tâche <strong>écrit aux arbitres</strong> (" + esc(a.pour) + "), " + esc(a.quand(etatDe(a, E).r)) + ", sans validation de ta part. Allumer ?" : "« " + esc(a.nom) + " » partira tout seul, " + esc(a.quand(etatDe(a, E).r)) + ". Allumer ?")
        : act === "eteindre" ? "« " + esc(a.nom) + " » ne partira plus tout seul tant que tu ne le rallumes pas. Éteindre ?"
        : "« " + esc(a.nom) + " » va partir tout de suite (écrit à : " + esc(a.pour) + "). Compte 1 à 2 minutes. Lancer ?";
      if (!(await confirmer((act === "allumer" ? "Allumer : " : act === "eteindre" ? "Éteindre : " : "Lancer : ") + a.nom, txt, act === "allumer" ? "Allumer" : act === "eteindre" ? "Éteindre" : "Lancer"))) return;
      occupe = true; el.querySelectorAll(".au button").forEach((x) => (x.disabled = true)); if (act === "lancer") b.textContent = "En cours…";
      try {
        if (act === "lancer") { const j = await a.lancer(); toast(j && j.ok === false ? a.nom + " : échec (" + (j.erreur || j.erreur_mail || "raison inconnue") + ")" : a.nom + " : fait", j && j.ok === false ? "err" : "ok"); A.cache.acSynth = null; }
        else { await a.allumer(act === "allumer"); toast(a.nom + " : " + (act === "allumer" ? "allumé" : "éteint"), "ok"); }
        A.cache.journal = null; A.cache.config = null;
      } catch (e) {
        if (/AUTH_REQUIRED/.test(e.message)) { erreur(e); return; }
        toast(/Action inconnue|pas encore installé|injoignable/.test(e.message) ? "Pas encore possible : la partie serveur n'est pas installée" : e.message, "err");
      } finally { occupe = false; }
      A.rendus.auto(true).catch(erreur);
    }));
  };
});

/* Page « Mails automatiques » (b257, retour de Clément : « les mails automatiques sont trop pauvres ») — en fait ils existent, mais
   rien ne les montrait. Ici : chaque mail que le serveur envoie tout seul, à qui, quand, et où on l'allume ou l'éteint.
   Les textes sont dans la fonction serveur « boutique » (français et anglais selon le client) : pour en changer un, demander à Claude. */
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc } = A;
  A.SECTIONS.mails = "Mails automatiques";
  // [groupe, mail, qui le reçoit, quand il part, réglage]
  const MAILS = [
    ["Boutique · commande", "Commande reçue", "le client", "dès le paiement Stripe", "toujours"],
    ["Boutique · commande", "Commande lancée chez le fournisseur", "le client", "quand le bon de commande part (Atelier)", "toujours"],
    ["Boutique · commande", "En fabrication (flocage)", "le client", "quand les pièces sont reçues et floquées", "toujours"],
    ["Boutique · commande", "Expédiée, numéro de suivi", "le client", "quand tu passes la commande en « expédiée » avec un n° de suivi", "toujours"],
    ["Boutique · commande", "Colis au point relais", "le client", "quand le transporteur signale l'arrivée", "toujours"],
    ["Boutique · commande", "Livrée", "le client", "à la livraison", "toujours"],
    ["Boutique · commande", "Petit retard", "le client", "le matin, si la date promise est en danger", "#bqreglages|Automatisations › retard"],
    ["Boutique · commande", "Demande d'avis", "le client", "3 jours après la livraison", "#bqreglages|Automatisations › avis"],
    ["Boutique · commande", "Remboursement effectué", "le client", "à chaque remboursement Stripe (avoir)", "toujours"],
    ["Boutique · commande", "Commande annulée", "le client", "à l'annulation", "toujours"],
    ["Boutique · retours", "Rétractation reçue", "le client", "bouton « Je me rétracte » du site ou saisie dans la commande", "toujours"],
    ["Boutique · retours", "Étiquette de retour", "le client", "quand tu cliques « Étiquette retour » dans la demande", "toujours"],
    ["Boutique · retours", "Échange lancé", "le client", "quand tu cliques « Lancer l'échange »", "toujours"],
    ["Boutique · service client", "Accusé de réception", "le client", "dès l'envoi du formulaire « Service client » du site", "toujours"],
    ["Boutique · service client", "Réponse", "le client", "quand tu envoies la réponse depuis la demande", "toi"],
    ["Boutique · compte", "Code de connexion ou de création", "le client", "espace client du site", "toujours"],
    ["Boutique · compte", "Compte déjà existant", "le client", "inscription avec un mail connu", "toujours"],
    ["Boutique · pour toi", "Récap du matin", "toi", "chaque matin vers 7 h", "#bqreglages|Automatisations › récap"],
    ["Boutique · pour toi", "Bilan du mois + livre des recettes et registre des achats (CSV)", "toi", "le 1er du mois", "#bqreglages|Automatisations › compta"],
    ["Boutique · pour toi", "Alerte boutique", "toi", "paiement en échec, stock à zéro, erreur d'envoi", "toujours"],
    ["App des arbitres", "Rapport du soir (IA)", "toi", "chaque soir à 23 h 59", "#auto|Automatismes"],
    ["App des arbitres", "Bilan mensuel des arbitres", "les arbitres actifs", "le 1er du mois à 8 h", "#auto|Automatismes"],
    ["App des arbitres", "Rappel « aucune convocation »", "les arbitres concernés", "le lundi à 8 h, après 21 jours sans convocation", "#auto|Automatismes"],
    ["App des arbitres", "Rappel la veille d'un match", "les arbitres concernés", "la veille à 18 h", "#auto|Automatismes"],
    ["App des arbitres", "Envois programmés (nouveautés, offres)", "les arbitres choisis", "à l'heure prévue", "#communication|Dans l'app"],
    ["App des arbitres", "Message ciblé", "un arbitre ou un groupe", "quand tu l'envoies", "#messages|Envois aux arbitres"],
    // b268 (retour du 23/12 : « il manque les mails de création de compte, l'anniversaire… ») — ceux qui existent déjà, puis ceux qui restent à créer.
    ["Comptes · inscription", "Liste d'attente", "le futur arbitre", "à la demande d'inscription, s'il n'y a plus de place", "#config|Textes dans le Centre de contrôle"],
    ["Comptes · inscription", "Demande reçue", "le futur arbitre", "dès la demande d'inscription", "#config|Textes dans le Centre de contrôle"],
    ["Comptes · inscription", "Guide et manuel", "le nouvel arbitre", "à la création du compte", "#config|Textes dans le Centre de contrôle"],
    ["Comptes · inscription", "Compte prêt", "le nouvel arbitre", "quand son moteur est en marche", "#config|Textes dans le Centre de contrôle"],
    ["Comptes · connexion", "Lien de mot de passe", "l'arbitre", "mot de passe oublié, ou bouton « Lien mot de passe » de sa fiche", "toujours"],
    ["À créer", "Anniversaire avec un code de 10 %", "l'arbitre ou le client", "le jour de son anniversaire", "absent|la date de naissance n'est demandée nulle part aujourd'hui"],
    ["À créer", "Suite de mails après l'inscription (prise en main)", "le nouvel arbitre", "J+1, J+3, J+7 après la création du compte", "absent|à écrire, puis à valider par toi avant tout envoi"],
  ];
  let filtreM = "";   // b261 : Tous, Boutique, Arbitres, Pour toi
  const gardeM = (m) => !filtreM || (filtreM === "toi" ? m[2] === "toi" : m[0].startsWith(filtreM));
  A.rendus.mails = function () {
    const el = $("sec-mails"), V = MAILS.filter(gardeM), G = [...new Set(V.map((m) => m[0]))];
    const existe = (m) => !/^absent/.test(m[4]), EX = MAILS.filter(existe);
    const regle = (r) => (r === "toujours" ? '<span class="badge green">toujours</span>' : /^absent/.test(r) ? '<span class="badge orange">pas encore créé</span><br><span class="mut tiny">' + esc(r.split("|")[1] || "") + "</span>" : r === "toi" ? '<span class="badge gray">à ta main</span>' : '<a href="' + esc(r.split("|")[0]) + '">' + esc(r.split("|")[1]) + "</a>");
    el.innerHTML = '<div class="ensuite ok"><div><b>' + EX.length + " mails partent tout seuls.</b><span>" + (MAILS.length - EX.length) + " restent à créer. Les interrupteurs sont dans Automatismes.</span></div></div>" +
      '<div class="tiles"><div class="tile green"><b>' + MAILS.filter((m) => m[4] === "toujours").length + '</b><span>Toujours actifs</span><small>liés à une action</small></div><div class="tile gold"><b>' + MAILS.filter((m) => /^#/.test(m[4])).length + '</b><span>Avec interrupteur</span><small>à allumer ou éteindre</small></div><div class="tile"><b>' + MAILS.filter((m) => m[2] === "toi").length + '</b><span>Pour toi</span><small>récap, bilan, alertes, rapport</small></div><div class="tile ' + (MAILS.length - EX.length ? "orange" : "") + '"><b>' + (MAILS.length - EX.length) + '</b><span>À créer</span><small>demandés, pas encore faits</small></div></div>' +
      '<div class="filtres">' + [["", "Tous"], ["Boutique", "Boutique"], ["App des arbitres", "Referee Tracker et OTM Tracker"], ["Comptes", "Comptes"], ["toi", "Pour toi"], ["À créer", "À créer"]].map(([k, l]) => '<button type="button" data-fm="' + k + '" class="' + (filtreM === k ? "on" : "") + '">' + l + " (" + MAILS.filter((m) => !k || (k === "toi" ? m[2] === "toi" : m[0].startsWith(k))).length + ")</button>").join("") + "</div>" +
      G.map((g) => '<div class="card sans"><div class="card-head"><h3>' + esc(g) + '</h3></div><table class="dense"><thead><tr><th>Mail</th><th>Qui le reçoit</th><th>Quand il part</th><th>Réglage</th></tr></thead><tbody>' +
        V.filter((m) => m[0] === g).map((m) => "<tr><td><b>" + esc(m[1]) + "</b></td><td>" + esc(m[2]) + "</td><td>" + esc(m[3]) + "</td><td>" + regle(m[4]) + "</td></tr>").join("") + "</tbody></table></div>").join("");
    el.querySelectorAll("[data-fm]").forEach((b) => (b.onclick = () => { filtreM = b.dataset.fm; A.rendus.mails(); }));
  };
});
