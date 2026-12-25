/* Réglages de l'admin décrits par une liste (b213) : un champ ici = une ligne dans Paramètres + sa valeur d'origine + ses bornes.
   Chaque champ est lu quelque part : REGLES[cle].champ (voir regle() dans admin.js). Ne pas ajouter un champ que rien ne lit.
   Mêmes clés et mêmes bornes dans la fonction serveur « admin » (REGLAGES_BORNES). Tant que le serveur ne connaît pas une clé, la valeur
   est gardée dans ce navigateur (local: true) : le réglage marche quand même, sur cet appareil seulement. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, fmt, confirmer } = A;
  const n = (k, l, d, min, max, u, aide, pas) => ({ k, l, t: "nombre", d, min, max, u, aide, pas }), b = (k, l, d, aide) => ({ k, l, t: "oui", d, aide });
  const tx = (k, l, d, max, aide, ph) => ({ k, l, t: "texte", d, max, aide, ph }), lg = (k, l, d, max, aide) => ({ k, l, t: "long", d, max, aide }), ch = (k, l, d, opts, aide) => ({ k, l, t: "choix", d, opts, aide });
  const NIVEAUX = [["immediat", "Tout de suite"], ["heure", "Groupé chaque heure"], ["soir", "Dans le résumé du soir"], ["non", "Jamais"]], niv = (k, l, d, aide) => ch("n_" + k, l, d, NIVEAUX, aide);
  const PAGES = [["accueil", "Accueil"], ["atelier", "Boutique › Atelier"], ["boutique", "Boutique › Commandes"], ["arbitres", "Arbitres"], ["suivi", "Arbitres › À relancer"], ["tickets", "Tickets"], ["compta", "Comptabilité"], ["assistant", "Assistant IA"], ["moteurs", "Moteurs"]];
  const S = [
    { cle: "admin.interface", local: true, rub: "general", ic: "◐", coul: "#0F766E", titre: "Affichage de l'admin", desc: "Page d'ouverture, thème, taille du texte, menu, actualisation", mots: "couleur sombre clair police zoom menu masquer module animation accueil",
      groupes: [["À l'ouverture", [ch("page", "Page affichée à l'ouverture", "accueil", PAGES), n("actualiser_min", "Actualiser la page toute seule toutes les", 0, 0, 120, "minutes", "0 = jamais. Seulement si l'onglet est visible, sans saisie ni fenêtre ouverte.", 5)]],
        ["Apparence", [ch("theme", "Thème", "auto", [["auto", "Comme l'ordinateur"], ["light", "Clair"], ["dark", "Sombre"]]), n("zoom", "Taille de l'affichage", 100, 80, 130, "%", "", 5), b("compact", "Affichage compact", false, "Moins d'espace entre les blocs, plus de lignes à l'écran."), b("animations", "Animations", true)]],
        ["Menu", [{ k: "masques", l: "Modules cachés du menu", t: "modules", d: [], aide: "Un module caché reste joignable par la recherche. Accueil et Paramètres ne se cachent pas." }]]] },
    { cle: "admin.assistant", local: true, rub: "ia", ic: "✦", coul: "#7C3AED", titre: "Assistant", desc: "Modèle, style des réponses, ce qu'il doit savoir, ce qu'il a le droit de proposer", mots: "ia claude modèle opus sonnet haiku consigne ton prompt",
      groupes: [["Réponses", [ch("modele", "Modèle", "equilibre", [["rapide", "Rapide (Haiku 5.5) : le moins cher"], ["equilibre", "Équilibré (Sonnet 5.5) : conseillé"], ["puissant", "Puissant (Opus 5.5) : pour les questions difficiles"]], "Prix moyen d'une question : moins de 1 centime, environ 3 centimes, environ 6 centimes."), ch("style", "Longueur", "court", [["court", "Va droit au but"], ["detaille", "Détaille et explique"]]), n("etapes", "Recherches au plus par question", 12, 3, 30, "", "Une recherche = une lecture dans l'admin. Plus haut : questions plus complexes, plus cher.")]],
        ["Ce qu'il doit savoir", [lg("consignes", "Consignes permanentes", "", 3000, "Exemple : « Je traite la boutique le mardi soir. Préviens-moi toujours si un paiement de la ligue a plus de 15 jours de retard. » N'y mets pas de donnée personnelle.")]],
        ["Ce qu'il peut préparer (tu valides toujours)", [b("actions", "Préparer des actions", true, "Messages, réponses aux tickets, notes, commandes au moteur, changements de réglages. Rien ne part sans ton clic."), b("boutique", "Lire la boutique et la comptabilité", true)]],
        ["Questions proposées", [{ k: "exemples", l: "Une question par ligne", t: "lignes", d: ["Qu'est-ce que je dois faire aujourd'hui ?", "Quels arbitres risquent de décrocher ?", "Quels paiements sont les plus en retard ?", "Où en sont les commandes de la boutique ?"], max: 8, maxl: 140 }]]] },
    { cle: "admin.suivi", local: true, rub: "arbitres", ic: "↺", coul: "#0EA5E9", titre: "Arbitres à relancer", desc: "À partir de quand un arbitre « décroche », et le message proposé", mots: "décrochage inactif relance absence connexion message",
      groupes: [["Quand le signaler", [n("sans_connexion_j", "Pas ouvert l'app depuis", 21, 5, 120, "jours"), n("sans_convoc_j", "Aucune convocation reçue depuis", 21, 7, 120, "jours"), b("jamais_venu", "Signaler un compte jamais ouvert", true), n("repos_j", "Ne plus le signaler après une relance pendant", 14, 1, 90, "jours"), b("ete", "Faire une pause en juin, juillet et août", true)]],
        ["Messages proposés ({prenom} est remplacé)", [lg("msg_jamais", "Compte jamais ouvert", "Salut {prenom}, ton accès Referee Tracker est prêt mais tu ne l'as pas encore ouvert. Tu as besoin d'un coup de main pour te connecter ?", 600), lg("msg_absent", "Ne vient plus", "Salut {prenom}, ça fait un moment qu'on ne t'a pas vu sur Referee Tracker. Quelque chose te bloque ou te manque ? Dis-le nous, on regarde.", 600), lg("msg_convoc", "Plus de convocation", "Salut {prenom}, on n'a plus reçu de convocation pour toi depuis un moment. Si tu en as eu, vérifie que le transfert automatique de tes mails est toujours actif. On peut t'aider si besoin.", 600)]],
        ["Tickets", [n("ticket_h", "Ticket « en attente depuis trop longtemps » après", 48, 2, 240, "heures")]]] },
    { cle: "admin.modeles", local: true, rub: "echanges", ic: "❏", coul: "#EA580C", titre: "Réponses toutes prêtes", desc: "Tes textes réutilisables, dans les messages, les tickets et les relances", mots: "modèle texte réponse type message raccourci",
      groupes: [["Tes modèles", [{ k: "liste", l: "Modèles", t: "modeles", d: [{ nom: "Merci pour le signalement", texte: "Merci pour ton signalement, c'est bien noté. On regarde et on te tient au courant ici." }, { nom: "C'est corrigé", texte: "C'est corrigé. Ferme puis rouvre l'app pour avoir la nouvelle version, et dis-nous si tout est bon." }, { nom: "Besoin de précisions", texte: "Pour t'aider, il nous faut un peu plus de détails : sur quelle page étais-tu, et qu'est-ce qui s'est affiché ? Une capture d'écran aide beaucoup." }], max: 40, maxl: 2000, aide: "{prenom} est remplacé par le prénom de l'arbitre." }]]] },
    { cle: "admin.atelier", local: true, rub: "boutique", ic: "✂", coul: "#B45309", titre: "Atelier et stock", desc: "Rythme des commandes, alertes, stock bas, colis, douchette", mots: "délai flocage fournisseur expédition retard stock poids emballage étiquette scan son",
      groupes: [["Rythme d'une commande (jours après le paiement)", [n("commander_j", "Commandée au fournisseur au plus tard à", 5, 1, 20, "jours"), n("recevoir_j", "Pièces reçues au plus tard à", 10, 2, 40, "jours"), n("expedier_j", "Expédiée au plus tard à", 15, 3, 60, "jours", "La date promise au client (21 jours) est fixée par la fonction « boutique », pas ici."), n("marge_j", "Commander au moins … avant la date promise", 7, 1, 20, "jours"), n("rouge_j", "Alerte rouge à … de la date promise", 3, 0, 15, "jours"), n("orange_j", "Alerte orange à … de la date promise", 7, 1, 20, "jours")]],
        ["Stock et service client", [n("stock_bas", "Stock de sécurité des 5 meilleures ventes", 2, 0, 100, "pièces", "Règle D20 : 2 pièces de chacune des 5 meilleures ventes, rien d'autre en stock."), n("sav_h", "Client « en attente » après", 48, 4, 240, "heures")]],
        ["Colis et étiquettes", [n("emballage_g", "Poids de l'emballage", 40, 0, 1000, "g"), n("emballage_cout", "Coût de l'emballage", 0.4, 0, 10, "€ par colis", "Sachet, étiquette, carte : compté dans la règle « aucune vente à perte ».", 0.05), n("marge_pack", "Marge minimale d'un pack", 30, 0, 90, "% après frais Stripe"), ch("etiquettes", "Étiquettes de sachets par rangée", "2", [["1", "1"], ["2", "2"], ["3", "3"]], "", "")]],
        ["Douchette", [b("double", "Valider en scannant deux fois", true), b("son", "Bip à chaque lecture", true)]]] },
    { cle: "admin.compta", local: true, rub: "compta", ic: "▤", coul: "#16A34A", titre: "Entreprise et cotisations", desc: "Taux, plafonds, rythme de déclaration, objectif de l'année", mots: "urssaf micro tva plafond acre impôt versement libératoire stripe frais objectif chiffre d'affaires",
      groupes: [["Déclaration", [ch("rythme", "Rythme", "trimestre", [["trimestre", "Tous les trimestres"], ["mois", "Tous les mois"]]), n("rappel_j", "Me prévenir dans « À faire »", 10, 0, 45, "jours avant", "0 = jamais. Commence quand la date de création est remplie."), { k: "creation", l: "Date de création de l'entreprise", t: "date", d: "", aide: "Vide = pas encore créée." }, { k: "premiere", l: "Date limite de la première déclaration", t: "date", d: "", aide: "Vide = calculée (création entre janvier et mars : 31 juillet). La vraie date est sur ton espace URSSAF." }, b("comparer_pennylane", "Comparer avec Pennylane", false, "Stripe reste la source du livre des recettes et de l'URSSAF. Pennylane ne sert qu'à vérifier le total."),
        ch("mode_defaut", "Mode de règlement habituel", "Carte bancaire", ["Carte bancaire", "Virement", "Prélèvement", "Espèces", "Chèque", "PayPal"].map((m) => [m, m]), "Écrit dans le registre des achats quand une ligne n'a pas le sien."),
        n("autres_m", "Autres activités de l'entreprise : ventes encaissées cette année", 0, 0, 1e7, "€", "Hors Referee Tracker. Ajouté aux plafonds, qui valent pour toute l'entreprise.", 100),
        n("autres_s", "Autres activités de l'entreprise : prestations encaissées cette année", 0, 0, 1e7, "€", "Hors Referee Tracker. À remettre à 0 chaque 1er janvier.", 100)]],
        ["Cotisations (à confirmer avec l'URSSAF)", [n("taux_m", "Vente de marchandises", 12.4, 0, 60, "%", "", 0.1), n("taux_s", "Abonnements (services)", 21.4, 0, 60, "%", "", 0.1), b("acre", "ACRE", false, "Réduit les cotisations jusqu'à la date ci-dessous."), n("acre_pct", "Réduction ACRE", 25, 0, 100, "%"), { k: "acre_fin", l: "Fin de l'ACRE", t: "date", d: "" }, b("liberatoire", "Versement libératoire de l'impôt", false, "Ajoute 1 % sur les marchandises et 1,7 % sur les services.")]],
        ["Plafonds de l'année (€)", [n("pl_micro", "Micro-entreprise, total", 203100, 0, 1e7, "€", "", 100), n("pl_services", "Micro-entreprise, services", 83600, 0, 1e7, "€", "", 100), n("pl_tva", "Franchise de TVA, total", 85000, 0, 1e7, "€", "", 100), n("pl_tva_s", "Franchise de TVA, services", 37500, 0, 1e7, "€", "", 100), n("pl_tva_maj", "TVA, seuil majoré, total", 93500, 0, 1e7, "€", "Au-delà, la TVA est due dès le jour du dépassement.", 100), n("pl_tva_maj_s", "TVA, seuil majoré, services", 41250, 0, 1e7, "€", "", 100), n("pl_alerte", "Alerte à partir de", 80, 10, 100, "%")]],
        ["Frais et objectif", [n("stripe_pct", "Frais Stripe", 1.5, 0, 10, "%", "", 0.1), n("stripe_fixe", "Frais Stripe par paiement", 0.25, 0, 5, "€", "", 0.01), n("objectif", "Objectif de chiffre d'affaires de l'année", 0, 0, 1e7, "€", "0 = pas d'objectif.", 100)]]] },
    { cle: "admin.validations", local: true, rub: "general", ic: "✓", coul: "#B91C1C", titre: "Validations", desc: "Au-delà de quels montants une action demande une validation renforcée (motif, délai)", mots: "validation approbation remboursement envoi prix sécurité motif",
      groupes: [["Seuils (0 = jamais)", [n("rb_eur", "Remboursement à partir de", 50, 0, 10000, "€"), n("envoi_n", "Envoi à partir de", 5, 0, 500, "arbitres"), n("prix_pct", "Baisse de prix à partir de", 20, 0, 100, "%")]],
        ["Comment", [b("motif", "Motif écrit obligatoire", true), n("delai_s", "Délai avant de pouvoir valider", 5, 0, 30, "secondes", "Évite le clic réflexe.")]]] },
    { cle: "admin.alertes", rub: "technique", ic: "◉", coul: "#DC2626", titre: "Alertes pour toi", desc: "Ce qui te prévient, quand et comment : tout de suite, chaque heure ou le soir, par mail ou sur ton téléphone", mots: "notification téléphone mail prévenir urgence silence nuit commande litige paiement moteur rgpd résumé soir", serveur: "surveillance",
      groupes: [["Comment", [b("mail", "Par e-mail", true), tx("destinataire", "Adresse", "", 120, "Vide = l'adresse de contact de Referee Tracker."), b("push", "Par notification sur le téléphone", false), { k: "push_user", l: "Téléphone de", t: "arbitre", d: "", aide: "Choisis ton compte d'arbitre : la notification arrive sur l'app où tu es connecté." }]],
        ["Silence", [n("silence_de", "Pas de notification à partir de", 22, 0, 23, "h"), n("silence_a", "jusqu'à", 7, 0, 23, "h", "Le mail, lui, part toujours. Même heure des deux côtés = pas de silence."), n("soir_h", "Résumé du soir à", 21, 17, 23, "h", "Chiffre du jour, inscriptions et tout ce que tu as rangé « dans le résumé du soir ».")]],
        ["Tout de suite (le plus grave)", [niv("commande", "Nouvelle commande de la boutique", "immediat"), niv("paiement", "Problème de paiement d'un abonnement", "immediat", "Paiement échoué, double paiement, accès coupé, écart avec Stripe."), niv("litige", "Litige bancaire (contestation d'un client)", "immediat"),
          niv("moteur", "Moteur Google muet", "immediat"), n("moteur_min", "Moteur muet après", 120, 60, 1440, "minutes"), niv("central", "Moteur central bloqué ou mail abandonné", "immediat", "File arrêtée, mail en cours depuis plus de 10 min, mail abandonné après 5 essais."),
          niv("rgpd", "Demande sur les données personnelles", "immediat", "Compte supprimé par l'arbitre, ou ticket qui parle de ses données."), niv("ia", "Coût de l'IA trop élevé", "immediat"), n("ia_usd", "Total du mois à partir de", 20, 1, 1000, "$"), n("ia_arbitre_usd", "Ou un arbitre seul à partir de", 3, 0.5, 100, "$ dans le mois", "", 0.5)]],
        ["Groupé chaque heure", [niv("convoc", "Convocation mal lue ou mail mis de côté", "heure", "Mission « À vérifier », alerte posée, PDF illisible, adresse inconnue."), niv("ticket", "Nouveau ticket d'un arbitre", "heure"), niv("boutique", "Autres alertes de la boutique", "heure", "Remboursement, rétractation, retour reçu, incident de livraison, client qui attend."), n("sav_h", "Client sans réponse après", 24, 1, 240, "heures")]],
        ["Dans le résumé du soir", [niv("inscription", "Inscriptions du jour (et celles en erreur)", "soir"), niv("chiffre", "Chiffre du jour (boutique et abonnements)", "soir")]]] },
    { cle: "pub.rappel_convoc", rub: "echanges", ic: "▦", coul: "#2563EB", titre: "Rappel « aucune convocation »", desc: "Délai et pause d'été du mail envoyé le lundi aux arbitres sans convocation", mots: "rappel transfert mail lundi trêve été", serveur: "rappel-convocs", garder: ["actif", "maj"],
      groupes: [["Envoi (s'allume dans Automatismes)", [n("jours", "Écrire après", 21, 14, 90, "jours sans convocation", "C'est aussi le délai entre deux rappels au même arbitre."), n("treve_de", "Pause du mois", 6, 1, 12, "(1 = janvier)"), n("treve_a", "au mois", 8, 1, 12, "(compris)")]]] },
    // b226 : lu par le site vitrine (fonction publique rt_site_public) ; le lien ne peut viser que le site lui-même.
    { cle: "pub.site", garder: ["preparation"], rub: "general", ic: "◎", coul: "#0F766E", titre: "Bandeau du site", desc: "Une annonce en haut de toutes les pages du site vitrine : nouveauté, fermeture de la boutique, maintenance", mots: "site vitrine bandeau annonce message haut page information",
      groupes: [["Bandeau", [b("actif", "Afficher le bandeau", false), tx("texte", "Texte", "", 160, "Une phrase courte. Vide = pas de bandeau."), tx("lien", "Lien (facultatif)", "", 200, "Une page du site, par exemple /boutique/ ou https://www.referee-tracker.fr/otm/.", "/boutique/"), ch("ton", "Couleur", "info", [["info", "Information (bleu)"], ["alerte", "Important (orange)"]])]]] },
  ];
  const PAR = Object.fromEntries(S.map((s) => [s.cle, s])), champs = (s) => s.groupes.flatMap((g) => g[1]), CLE_LOCAL = "rt_admin_regles";
  const lireLocal = () => { try { return JSON.parse(localStorage.getItem(CLE_LOCAL) || "{}") || {}; } catch (e) { return {}; } };
  // Une valeur hors limites ou du mauvais type est remplacée par la valeur d'origine : un réglage abîmé ne casse jamais une page.
  function propre(c, v) {
    if (v === undefined || v === null) return c.d;
    if (c.t === "nombre") { const x = Number(v); return v !== "" && Number.isFinite(x) && x >= c.min && x <= c.max ? x : c.d; }
    if (c.t === "oui") return typeof v === "boolean" ? v : c.d;
    if (c.t === "choix") return c.opts.some((o) => o[0] === v) ? v : c.d;
    if (c.t === "date") return v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : c.d;
    if (c.t === "lignes") return Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).slice(0, c.max).map((x) => x.slice(0, c.maxl)) : c.d;
    if (c.t === "modules") return Array.isArray(v) ? v.filter((x) => typeof x === "string") : c.d;
    if (c.t === "modeles") return Array.isArray(v) ? v.filter((m) => m && typeof m.nom === "string" && typeof m.texte === "string" && m.nom.trim() && m.texte.trim()).slice(0, c.max) : c.d;
    return typeof v === "string" ? (c.max ? v.slice(0, c.max) : v) : c.d;
  }
  const complet = (s, v) => Object.fromEntries(champs(s).map((c) => [c.k, propre(c, (v || {})[c.k])]));
  const ecouteurs = [];
  function appliquer(cle, v) { const s = PAR[cle]; if (!s) return; A.REGLES[cle] = complet(s, v); ecouteurs.forEach((f) => { try { f(cle, A.REGLES[cle]); } catch (e) { console.error(e); } }); }
  S.forEach((s) => appliquer(s.cle, (s.local && lireLocal()[s.cle]) || null));
  A.reglages.schemas = S; A.reglages.appliquer = appliquer; A.reglages.surChangement = (f) => { ecouteurs.push(f); S.forEach((s) => f(s.cle, A.REGLES[s.cle])); };
  // Au démarrage : les valeurs de la base (elles priment sur celles de cet appareil).
  A.reglages.lire = async () => { const L = (await A.sbRest("config_globale?select=cle,valeur&cle=in.(" + S.map((s) => s.cle).join(",") + ")")) || []; L.forEach((x) => { if (x && x.cle && x.valeur) appliquer(x.cle, x.valeur); });
    // b236 : un réglage gardé sur cet appareil (serveur d'avant) part sur le serveur, pour le retrouver partout ; déjà sur le serveur : la copie locale est oubliée.
    // L'affichage (thème, zoom, page d'ouverture) reste propre à chaque appareil.
    const ici = lireLocal(), base = new Set(L.map((x) => x && x.cle));
    for (const k of Object.keys(ici)) { if (!PAR[k] || k === "admin.interface") continue;
      if (base.has(k)) { A.reglages.oublierIci(k); continue; }
      try { await A.admin("config.set", { cle: k, valeur: ici[k] }); A.reglages.oublierIci(k); } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; } }   // serveur ancien : gardé ici, réessayé au prochain démarrage
  };
  A.reglages.garderIci = (cle, v) => { if (!(PAR[cle] || {}).local) return false; try { const o = lireLocal(); o[cle] = v; localStorage.setItem(CLE_LOCAL, JSON.stringify(o)); } catch (e) { return false; } appliquer(cle, v); return true; };
  A.reglages.oublierIci = (cle) => { try { const o = lireLocal(); delete o[cle]; localStorage.setItem(CLE_LOCAL, JSON.stringify(o)); } catch (e) { /* rien à oublier */ } };
  const locales = () => lireLocal();

  // ---------- Formulaire fabriqué d'après la liste ----------
  A.reglages.formulaire = function (F, cle, brut) {
    const s = PAR[cle], v = complet(s, brut || A.REGLES[cle]), id = (k) => "rg_" + k;
    const modele = (m) => '<div class="rg-m"><input placeholder="Nom du modèle" maxlength="80" value="' + esc(m.nom || "") + '"><textarea rows="3" maxlength="2000" placeholder="Texte">' + esc(m.texte || "") + '</textarea><button type="button" class="btn sm" data-del>Supprimer</button></div>';
    const un = (c) => { const x = v[c.k], aide = c.aide ? "<small>" + esc(c.aide) + "</small>" : "", orig = c.t === "nombre" ? '<small class="rg-o">d\'origine : ' + esc(String(c.d).replace(".", ",")) + " · de " + c.min + " à " + c.max.toLocaleString("fr-FR") + "</small>" : "", lab = (e) => '<div class="rg-c"><label for="' + id(c.k) + '">' + esc(c.l) + "</label>" + e + aide + orig + "</div>";
      if (c.t === "oui") return '<div class="rg-c"><label class="chk"><input type="checkbox" id="' + id(c.k) + '"' + (x ? " checked" : "") + "><span>" + esc(c.l) + "</span></label>" + aide + "</div>";
      if (c.t === "nombre") return lab('<span class="rg-n"><input type="number" id="' + id(c.k) + '" min="' + c.min + '" max="' + c.max + '" step="' + (c.pas || 1) + '" value="' + esc(x) + '"> ' + esc(c.u || "") + "</span>");
      if (c.t === "choix") return lab('<select id="' + id(c.k) + '">' + c.opts.map((o) => '<option value="' + esc(o[0]) + '"' + (o[0] === x ? " selected" : "") + ">" + esc(o[1]) + "</option>").join("") + "</select>");
      if (c.t === "date") return lab('<input type="date" id="' + id(c.k) + '" value="' + esc(x) + '">');
      if (c.t === "long") return lab('<textarea id="' + id(c.k) + '" rows="4" maxlength="' + c.max + '">' + esc(x) + "</textarea>");
      if (c.t === "lignes") return lab('<textarea id="' + id(c.k) + '" rows="5">' + esc(x.join("\n")) + "</textarea>");
      if (c.t === "modules") return '<fieldset class="rg-c rg-mod"><legend>' + esc(c.l) + "</legend>" + A.MODULES.filter((m) => m.pages && !["accueil", "config"].includes(m.id)).map((m) => '<label class="chk"><input type="checkbox" data-mod="' + esc(m.id) + '"' + (x.includes(m.id) ? " checked" : "") + "><span>" + esc(m.nom) + "</span></label>").join("") + aide + "</fieldset>";
      if (c.t === "modeles") return '<div class="rg-c rg-ms" id="' + id(c.k) + '">' + x.map(modele).join("") + '</div><button type="button" class="btn sm" id="rgPlus">+ Nouveau modèle</button>' + aide;
      if (c.t === "arbitre") return lab('<select id="' + id(c.k) + '"><option value="">— personne —</option>' + (A.cache.arbitres || []).map((a) => '<option value="' + esc(a.id) + '"' + (a.id === x ? " selected" : "") + ">" + esc(A.nomDe(a.profil, a.email)) + "</option>").join("") + (x && !(A.cache.arbitres || []).some((a) => a.id === x) ? '<option value="' + esc(x) + '" selected>compte enregistré</option>' : "") + "</select>");
      return lab('<input id="' + id(c.k) + '" maxlength="' + (c.max || 200) + '" value="' + esc(x) + '">'); };
    const ici = s.local && locales()[cle] !== undefined;
    F.innerHTML = (s.serveur ? '<p class="rg-note">Ce réglage est lu par le serveur (fonction « ' + esc(s.serveur) + " »). Il agit quand cette fonction est installée dans sa nouvelle version.</p>" : "") + (ici ? '<p class="rg-note">Gardé sur cet appareil seulement, en attendant la mise à jour du serveur.</p>' : "") +
      s.groupes.map((g) => '<section class="rg-g"><h3>' + esc(g[0]) + "</h3>" + g[1].map(un).join("") + "</section>").join("") + '<p><button type="button" class="btn sm" id="rgOrig">Remettre les valeurs d\'origine</button></p>';
    const plus = F.querySelector("#rgPlus"); if (plus) plus.onclick = () => { const z = F.querySelector(".rg-ms"); z.insertAdjacentHTML("beforeend", modele({})); z.lastElementChild.querySelector("input").focus(); };
    if (!F._rg) { F._rg = true; F.addEventListener("click", (e) => { const d = e.target.closest(".rg-m [data-del]"); if (d) d.closest(".rg-m").remove(); }); }
    F.querySelector("#rgOrig").onclick = () => { A.reglages.formulaire(F, cle, complet(s, {})); toast("Valeurs d'origine affichées : enregistre pour les garder", ""); };
    return () => { const o = {}; let pb = ""; (s.garder || []).forEach((k) => { if (brut && brut[k] !== undefined) o[k] = brut[k]; });
      champs(s).forEach((c) => { const e = F.querySelector("#" + id(c.k));
        if (c.t === "oui") o[c.k] = e.checked;
        else if (c.t === "nombre") { const x = Number(e.value); if (e.value.trim() === "" || !Number.isFinite(x) || x < c.min || x > c.max) pb = pb || c.l + " : un nombre entre " + c.min + " et " + c.max; o[c.k] = x; }
        else if (c.t === "lignes") { const L = e.value.split("\n").map((x) => x.trim()).filter(Boolean); if (L.length > c.max) pb = pb || c.l + " : " + c.max + " lignes au plus"; o[c.k] = L.map((x) => x.slice(0, c.maxl)); }
        else if (c.t === "modules") o[c.k] = [...F.querySelectorAll("[data-mod]:checked")].map((x) => x.dataset.mod);
        else if (c.t === "modeles") { o[c.k] = [...F.querySelectorAll(".rg-m")].map((z) => ({ nom: z.querySelector("input").value.trim(), texte: z.querySelector("textarea").value.trim() })).filter((m) => m.nom || m.texte); if (o[c.k].some((m) => !m.nom || !m.texte)) pb = pb || "Chaque modèle a besoin d'un nom et d'un texte"; if (o[c.k].length > c.max) pb = pb || c.max + " modèles au plus"; }
        else o[c.k] = e.value.trim(); });
      if (cle === "admin.atelier" && !pb && !(o.commander_j < o.recevoir_j && o.recevoir_j < o.expedier_j)) pb = "Les délais doivent se suivre : commander, puis recevoir, puis expédier";
      if (cle === "admin.atelier" && !pb && o.orange_j <= o.rouge_j) pb = "L'alerte orange doit venir avant la rouge (plus de jours)";
      if (cle === "admin.alertes" && !pb && o.mail && o.destinataire && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(o.destinataire)) pb = "Adresse e-mail invalide";
      if (cle === "admin.alertes" && !pb && o.push && !o.push_user) pb = "Choisis le compte dont le téléphone reçoit les notifications";
      $("cfgErr").textContent = pb; return pb ? null : o; };
  };

  // ---------- Vue d'ensemble : l'état en un coup d'œil, les derniers changements, sauvegarde et reprise ----------
  A.reglages.vue = async function (box) {
    const c = A.cache.config || (A.cache.config = await A.admin("config.get")), rows = c.data || [], val = (k) => (rows.find((r) => r.cle === k) || {}).valeur;
    const tous = A.reglages.liste(), nom = (k) => (tous.find((x) => x.id === k) || {}).titre || k, oui = (v, si, sinon, cs, cn) => badge(v ? si : sinon, v ? cs : cn);
    const tx2 = val("pub.textes") || {}, be = val("pub.beta") || {}, ia = val("pub.ia") || {}, bo = val("pub.boutique") || {}, rc = val("pub.rappel_convoc") || {}, bm = val("pub.bilan_mensuel") || {}, rb = val("pub.rappel_brief") || {}, m = A.reglages.maintenance(tx2);
    const etat = [["App des arbitres", oui(m, "en maintenance", "ouverte", "red", "green"), "pub.textes"], ["Inscriptions", oui(be.ouvert, "ouvertes", "fermées", "green", "gray") + (be.max != null ? " " + esc(be.max) + " places" : ""), "pub.beta"], ["Plafond de l'IA", esc(ia.plafond_usd != null ? ia.plafond_usd + " $ par arbitre et par mois" : "valeur du moteur"), "pub.ia"],
      ["Boutique", oui(bo.actif, "ouverte", "fermée", "green", "gray"), "boutique_page"], ["Bilan mensuel", oui(bm.actif, "allumé", "éteint", "green", "gray"), "automatismes"], ["Rappel sans convocation", oui(rc.actif, "allumé", "éteint", "green", "gray"), "automatismes"], ["Rappel la veille d'un match", oui(rb.actif, "allumé", "éteint", "green", "gray"), "automatismes"]];
    const recents = rows.filter((r) => r.maj_le && nom(r.cle) !== r.cle).sort((x, y) => String(y.maj_le).localeCompare(String(x.maj_le))).slice(0, 8), L = locales(), changes = S.filter((s) => JSON.stringify(A.REGLES[s.cle]) !== JSON.stringify(complet(s, {})));
    const lien = (k) => '<a href="#config/' + encodeURIComponent(k) + '">';
    // b269 (retour du 24/12 : « si un clic me renvoie sur une autre page, ça n'a rien à faire là ») — ce qui se règle ailleurs reste lisible ici, sans lien.
    const AILLEURS = { boutique_page: "se règle dans Boutique", automatismes: "se règle dans Automatismes" };
    const lib = (k, l) => (AILLEURS[k] ? "<span>" + esc(l) + ' <small class="mut">' + AILLEURS[k] + "</small></span>" : lien(k) + esc(l) + "</a>");
    // b254 (D39, retour « centre de contrôle : trop de texte ») — les états importants se lisent comme des interrupteurs : vert allumé, gris éteint, rouge à regarder.
    const inter = (v) => (/badge red/.test(v) ? "alerte" : /badge green/.test(v) ? "on" : "off");
    // b259 (D39, retours de Clément : « centre de contrôle trop faible ») — comme la « mise en route assistée » de Business Central :
    // une check-list d'ouverture avec sa progression, puis les réglages par catégorie (une carte par thème, comme la page Paramètres de Shopify).
    const R = A.REGLES || {}, al = R["admin.alertes"] || {}, md = R["admin.modeles"] || {}, sauv = String(localStorage.getItem("rt_admin_sauvegarde") || "");
    const CHK = [
      ["Boutique ouverte à la vente", bo.actif === true, "boutique_page"],
      ["Inscriptions des arbitres ouvertes", be.ouvert === true, "pub.beta"],
      ["Alertes pour toi (mail ou téléphone)", !!((al.mail && al.destinataire) || (al.push && al.push_user)), "admin.alertes"],
      ["Modèles de réponse au service client", ((md.liste) || []).length > 0, "admin.modeles"],
      ["Bilan mensuel des arbitres allumé", bm.actif === true, "automatismes"],
      ["Rappel « aucune convocation » allumé", rc.actif === true, "automatismes"],
      ["Sauvegarde des réglages ce mois-ci", sauv.slice(0, 7) === new Date().toISOString().slice(0, 7), "vue"],
    ], faits = CHK.filter((x) => x[1]).length;
    const E = A.cfgEntrees || [], RUBS = (A.cfgRubriques || []).filter(([r]) => r !== "vue" && E.some((e) => e.rub === r));
    const cats = RUBS.map(([rid, nom]) => { const L = E.filter((e) => e.rub === rid), mod = L.filter((e) => /^modifié/.test(e.pied || "")).length;
      return '<a class="cfg-cat" href="#config/' + encodeURIComponent(L[0].id) + '"><b>' + esc(nom) + "</b><span>" + L.length + " réglage(s)" + (mod ? " · " + mod + " modifié(s)" : "") + "</span><small>" + L.slice(0, 3).map((e) => esc(e.titre)).join(" · ") + (L.length > 3 ? "…" : "") + "</small></a>"; }).join("");
    box.innerHTML = '<div class="card ouv"><div class="card-head"><h3>Check-list d\'ouverture</h3><span class="sub">' + faits + " / " + CHK.length + (faits === CHK.length ? " · tout est en place" : " · clique un point pour le régler") + '</span></div><div class="ouv-barre"><i style="width:' + Math.round((faits * 100) / CHK.length) + '%"></i></div>' +
      '<ul class="ouv">' + CHK.map(([l, ok, k]) => '<li class="' + (ok ? "ok" : "") + '">' + lib(k, l) + "<span>" + (ok ? "fait" : "à faire") + "</span></li>").join("") + "</ul></div>" +
      (cats ? '<h3 class="rg-h">Réglages par thème</h3><div class="cfg-cats">' + cats + "</div>" : "") +
      '<h3 class="rg-h">Interrupteurs <span class="mut tiny">clique pour changer</span></h3><div class="rg-e">' + etat.map(([l, v, k]) => '<div class="inter ' + inter(v) + '">' + lib(k, l) + "<span>" + v + "</span><i aria-hidden=\"true\"></i></div>").join("") + "</div>" +
      '<div class="grid-2"><div><h3>Derniers changements</h3>' + (recents.length ? '<ul class="an-l">' + recents.map((r) => "<li>" + lien(r.cle) + esc(nom(r.cle)) + '</a><br><span class="mut tiny">' + esc(fmt(r.maj_le)) + "</span></li>").join("") + "</ul>" : '<p class="vide">Aucun</p>') + "</div>" +
      "<div><h3>Différents des valeurs d'origine</h3>" + (changes.length ? '<ul class="an-l">' + changes.map((s) => "<li>" + lien(s.cle) + esc(s.titre) + "</a>" + (L[s.cle] !== undefined ? " " + badge("sur cet appareil", "orange") : "") + "</li>").join("") + "</ul>" : '<p class="vide">Tout est d\'origine</p>') + "</div></div>" +
      '<h3>Sauvegarde</h3><p class="mut tiny">Le fichier contient les réglages, aucune clé et aucun mot de passe. Garde-le pour toi : il peut contenir l\'adresse du vendeur.</p><div class="row"><button class="btn" id="rgExp">Télécharger tous les réglages</button><label class="btn" for="rgImp">Reprendre un fichier…</label><input type="file" id="rgImp" accept="application/json,.json" hidden></div><div id="rgDiff"></div>';
    box.querySelector("#rgExp").onclick = () => { localStorage.setItem("rt_admin_sauvegarde", new Date().toISOString()); const o = { quoi: "reglages-referee-tracker", le: new Date().toISOString(), reglages: Object.fromEntries(rows.filter((r) => c.cles ? c.cles.includes(r.cle) : true).map((r) => [r.cle, r.valeur]).concat(Object.entries(L))) };
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(o, null, 2)], { type: "application/json" })); a.download = "reglages-" + o.le.slice(0, 10) + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
    box.querySelector("#rgImp").onchange = async (e) => { const z = box.querySelector("#rgDiff"), f = e.target.files[0]; e.target.value = ""; if (!f) return;
      let o; try { if (f.size > 1e6) throw 0; o = JSON.parse(await f.text()); if (o.quoi !== "reglages-referee-tracker" || !o.reglages || typeof o.reglages !== "object") throw 0; } catch (x) { z.innerHTML = '<p class="err">Ce fichier n\'est pas une sauvegarde de réglages.</p>'; return; }
      // Les réglages gardés sur l'appareil (clés « local » que le serveur ne connaît pas encore) sont repris aussi (audit 13/12).
      const D = Object.keys(o.reglages).filter((k) => ((c.cles || []).includes(k) || (PAR[k] || {}).local) && JSON.stringify(o.reglages[k]) !== JSON.stringify(PAR[k] && PAR[k].local && !(c.cles || []).includes(k) ? A.REGLES[k] : val(k)));
      z.innerHTML = D.length ? "<h3>" + D.length + " réglage(s) différent(s) dans ce fichier</h3><p class=\"mut tiny\">Coche ce que tu veux reprendre. La valeur actuelle reste dans l'historique.</p>" + D.map((k) => '<label class="chk rg-d"><input type="checkbox" value="' + esc(k) + '"><span>' + esc(nom(k)) + "</span></label>").join("") + '<button class="btn pri" id="rgOk">Reprendre les réglages cochés</button>' : '<p class="ok-l">✓ Rien à reprendre : tout est déjà identique.</p>';
      const bt = z.querySelector("#rgOk"); if (bt) bt.onclick = async () => { const K = [...z.querySelectorAll("input:checked")].map((x) => x.value); if (!K.length) return toast("Coche au moins un réglage", "err");
        if (!(await confirmer("Reprendre " + K.length + " réglage(s)", "Ils remplacent les valeurs actuelles : <strong>" + esc(K.map(nom).join(", ")) + "</strong>. Ceux de l'app s'appliquent tout de suite aux arbitres.", "Reprendre", true))) return;
        bt.disabled = true; const rates = []; for (const k of K) { try { await A.admin("config.set", { cle: k, valeur: o.reglages[k] }); A.reglages.oublierIci(k); appliquer(k, o.reglages[k]); } catch (x) { if (/Clé de configuration inconnue/.test(x.message) && A.reglages.garderIci(k, o.reglages[k])) continue; rates.push(nom(k) + " : " + x.message); } }
        toast(rates.length ? "Non repris : " + rates.join(" · ") : "Réglages repris ✓", rates.length ? "err" : "ok"); A.cache.config = null; A.cache.journal = null; A.rendus.config(true).catch(A.erreur); }; };
  };
});
