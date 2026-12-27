/* Pages « Automatismes » et « Mails automatiques » de l'admin (b203, refaites le 24/12/2026 : « trop de texte, trop compliqué »,
   « que j'y aille le moins possible »). Une seule liste (CATALOGUE), deux vues : Automatismes = tout ce qui tourne tout seul ;
   Mails automatiques = les mêmes lignes, mails seulement. Une ligne = un point de couleur (vert allumé, gris éteint, rouge en panne),
   le nom, à qui et quand, le dernier passage, un interrupteur. Le détail (une phrase, les boutons) s'ouvre au clic sur le nom.
   Règle : rien ne s'allume sans une confirmation ; ce qui écrit aux arbitres ou aux clients le dit en toutes lettres.
   Une ligne éteinte dit pourquoi, et ce qui l'allumera (fonction pourquoi) ; ce qui suit l'ouverture de la vente renvoie à #pret.
   Relevé d'où vient la liste : ETUDES-2026-12-24/automatismes/ETAT-DES-LIEUX.md (dossier général, hors dépôt).
   Chargé avant admin.js, qui lui passe ses outils (voir RT_ADMIN_PAGES à la fin de admin.js). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, fmt, depuis, toast, erreur, confirmer } = A;
  const AUTH = /AUTH_REQUIRED|MFA_REQUIRED/, J = 864e5;
  const nb = (n, mot) => n + " " + mot + (n > 1 ? "s" : "");
  const ech = (d) => (Array.isArray(d.echecs) ? d.echecs.length : Number(d.echecs) || 0);   // les échecs sont notés en liste de prénoms ou en nombre, selon la tâche

  // ---- Ce que dit le journal du dernier passage : [couleur, texte court]. Rouge = en panne ; orange = fait, avec des échecs.
  const envoi = (mot) => (x) => { const d = x.details || {}, e = ech(d); return [e ? "orange" : "green", nb(Number(d.envoyes) || 0, mot) + (e ? " · " + nb(e, "échec") : "")]; };
  const RES = {
    notif: envoi("notification"), bilan: envoi("bilan"), rappel: envoi("rappel"), mail: envoi("mail"),
    ia: (x) => { const d = x.details || {}; return x.action === "rapport_ia.echec" ? ["red", "échec : " + (d.erreur || d.erreur_mail || "raison inconnue")] : x.action === "rapport_ia.sans_ia" ? ["orange", "chiffres seuls, sans l'IA"] : ["green", "faite"]; },
    alerte: (x) => { const d = x.details || {}; return x.action === "surveillance.envoi_impossible" ? ["red", "envoi impossible"] : x.action === "surveillance.soir" ? ["green", "résumé du soir"]
      : x.action === "surveillance.heure" ? ["green", nb(Number(d.n) || 0, "point") + " de l'heure"] : ["green", String(d.texte || d.objet || "alerte").slice(0, 60)]; }
  };

  // ---- Le catalogue : une entrée = un automatisme. p = produits (le premier donne le groupe de la vue « Tous ») ; c = mail, notif ou tache ;
  //      a = à qui ; q = quand ; d = la phrase du détail ; page = où le régler ou le voir. D'où vient l'état :
  //        cle (réglage { actif }) · reg ([réglage, champ] de Paramètres) · bq (interrupteur de la boutique) · tache (minuteur du serveur) ·
  //        moteur (déclencheur publié par les moteurs Google ; un = un seul moteur le porte) · vente / boutique (suit l'ouverture) ·
  //        apercu : 1 (type = bq) ou le type du mail que le serveur sait montrer · robot (dernier passage du robot des factures) · fixe : "creer" (à créer), "attente" (prêt, pas en service), "verifier" (illisible d'ici).
  //      Rien de tout ça = toujours actif, lié à une action. sw = ce qui manœuvre l'interrupteur (ALLUMER) ; lancer = bouton « Lancer maintenant » ;
  //      j = lignes du journal d'audit, r = leur lecture (RES) ; trace + silence = ligne attendue à chaque passage, en jours (au-delà : en panne) ;
  //      ecrit = à qui ça écrit tout seul (confirmation renforcée). Les états « fixe » sont notés à la main : les corriger ici quand ils changent.
  const RT = ["rt", "otm"], MATIN = "boutique-matin";
  const CATALOGUE = [
    // Referee Tracker et OTM Tracker (même app, mêmes moteurs) — serveur
    { id: "rappel_brief", n: "Rappel la veille d'un match", p: RT, c: "notif", a: "arbitres", q: "chaque soir, 18 h", tache: "rt-rappel-brief", cle: "pub.rappel_brief", sw: "auto", ecrit: "aux arbitres",
      j: ["rappel_brief.envoye"], r: "notif", trace: "rappel_brief.envoye", silence: 3, page: "agenda", d: "Une notification par match 5x5 du lendemain, avec le lien vers le brief. Chaque arbitre peut la couper dans Mon profil." },
    { id: "bilan_mensuel", n: "Bilan du mois", p: RT, c: "mail", a: "arbitres", q: "le 1er à 8 h, puis les 2 et 3 pour ceux qui ne l'ont pas reçu", cle: "pub.bilan_mensuel", tache: "rt-bilan-mensuel", sw: "bilan", ecrit: "aux arbitres", verifier: "bilan",
      j: ["bilan.envoye"], r: "bilan", trace: "bilan.envoye", silence: 40, apercu: "bilan", page: "messages", d: "Matchs, indemnités, reçu et reste à percevoir du mois passé. L'arbitre peut l'arrêter en un clic." },
    { id: "rappel_convoc", n: "Rappel « aucune convocation »", p: RT, c: "mail", a: "arbitres", q: "lundi, 8 h", cle: "pub.rappel_convoc", tache: "rt-rappel-convocs", sw: "auto", ecrit: "aux arbitres",
      j: ["rappel_convoc.envoye"], r: "rappel", page: "analyses", d: "Après 21 jours sans convocation, pour faire vérifier le transfert des mails. Jamais en été." },
    { id: "envois", n: "Mails que tu as programmés", p: RT, c: "mail", a: "arbitres choisis", q: "à l'heure choisie", tache: "rt-envois-programmes", j: ["nouveautes.envoyer"], r: "mail", page: "communication",
      d: "Fait partir à l'heure prévue les nouveautés et les offres que tu as préparées. Sans mail programmé, il ne fait rien." },
    // — moteurs Google : un déclencheur par arbitre
    { id: "m_lecture", n: "Lecture des convocations", p: RT, c: "tache", q: "toutes les 15 min", moteur: "testMailInstant", page: "moteurs", d: "Chaque moteur lit les mails de son arbitre, range la convocation et met l'agenda à jour." },
    { id: "m_synchro", horsCentral: "sans objet : la base est écrite directement", n: "Synchronisation avec l'app", p: RT, c: "tache", q: "toutes les 30 min", moteur: "SB_SYNC_TOUT", page: "moteurs" },
    { id: "m_rappel_match", n: "Rappel du jour du match", p: RT, c: "notif", a: "arbitres", q: "7 h, et la veille à 18 h pour le 3x3", moteur: "NOTIF_RAPPEL_MATCH", page: "moteurs", d: "La veille d'un 5x5 est faite par le rappel de la veille, pas par le moteur." },
    { id: "m_retard", n: "Paiement en retard", p: RT, c: "notif", a: "arbitres", q: "chaque matin, 6 h", moteur: "RECALCULER_PAIEMENTS", page: "paiements", d: "Recalcule les échéances et prévient l'arbitre des nouveaux retards." },
    { id: "m_echeance", n: "Échéance dépassée", p: RT, c: "notif", a: "arbitres", q: "chaque matin, 8 h", moteur: "NOTIF_ECHEANCE_DEPASSEE", page: "paiements" },
    { id: "m_sur_place", n: "Payé sur place ?", p: RT, c: "notif", a: "arbitres", q: "8 h, après un match payé par le club", moteur: "NOTIF_PAYE_SUR_PLACE", page: "paiements" },
    { id: "m_collegue", n: "Collègue pas encore contacté", p: ["rt"], c: "notif", a: "arbitres", q: "8 h, 5 et 2 jours avant le match", moteur: "relanceContactCollegue", page: "moteurs" },
    { id: "m_recap", horsCentral: "coupé : le bilan du mois vient du serveur", n: "Récap du mois envoyé par le moteur", p: RT, c: "mail", a: "arbitres", q: "le 1er, 8 h", moteur: "envoiRecapMensuelRT_", page: "moteurs", d: "Fait double emploi avec le bilan du mois : deux mails le même matin." },
    { id: "m_carburant", n: "Prix du carburant", p: RT, c: "tache", q: "lundi, 6 h", moteur: "majPrixCarburant", page: "moteurs" },
    { id: "m_classements", horsCentral: "pas repris par le moteur central", n: "Classements des équipes", p: RT, c: "tache", q: "lundi, 7 h", moteur: "majClassementsFFBB", page: "moteurs" },
    { id: "m_sauvegarde", horsCentral: "sans objet : les données sont dans la base", n: "Sauvegarde des données de chaque arbitre", p: RT, c: "tache", q: "chaque nuit, 3 h", moteur: "SAUVEGARDE_DONNEES", page: "moteurs" },
    { id: "m_menage", n: "Ménage des vieilles alertes", p: RT, c: "tache", q: "chaque nuit, 4 h", moteur: "PURGER_ALERTES_OBSOLETES", page: "accueil" },
    { id: "m_rgpd", n: "Effacement des anciens numéros de téléphone", p: RT, c: "tache", q: "chaque nuit", moteur: "PURGE_RGPD", page: "moteurs", d: "Efface les téléphones des autres personnes des saisons anciennes (RGPD)." },
    // — moteurs Google : à chaque mail lu
    { id: "n_nouveau", n: "Nouveau match ajouté", p: RT, c: "notif", a: "arbitres", q: "à chaque convocation lue" },
    { id: "n_annule", n: "Match annulé, ou annulation à confirmer", p: RT, c: "notif", a: "arbitres", q: "à chaque annulation reçue" },
    { id: "n_releve", n: "Relevé de paiement reçu", p: RT, c: "notif", a: "arbitres", q: "à chaque relevé" },
    { id: "n_eval", n: "Évaluation importée", p: ["rt"], c: "notif", a: "arbitres", q: "à chaque fiche reçue" },
    { id: "n_gmail", n: "Transfert Gmail à confirmer", p: RT, c: "mail", a: "arbitres", q: "à la demande de transfert", d: "Un mail avec le lien, et le code en notification." },
    { id: "n_profil", n: "Modification du profil enregistrée", p: RT, c: "mail", a: "arbitres", q: "après un changement d'adresse, de véhicule ou de niveau" },
    { id: "mc", n: "Moteur central : rappels et mails", p: RT, c: "tache", q: "chaque heure", tache: "mc-taches", mc: 1, page: "moteurs",
      d: "Le programme commun du serveur, qui remplace un moteur Google par arbitre : il lit chaque convocation à son arrivée et fait les rappels et les recalculs chaque heure, pour les arbitres qui y sont passés." },
    // REF CLIPS
    { id: "rc_maj", n: "Annonce d'une nouvelle version", p: ["clips"], c: "tache", a: "utilisateurs", q: "au lancement du logiciel", page: "rctech", d: "Le logiciel compare sa version à celle du site et propose le téléchargement." },
    { id: "rc_signal", n: "Signalements reçus dans l'admin", p: ["clips"], c: "tache", q: "dès l'envoi depuis le logiciel", page: "tickets" },
    // Boutique — mails au client liés à une action (partent dès que la boutique est ouverte)
    { id: "bq_confirmee", n: "Commande confirmée", p: ["bq"], c: "mail", a: "client", q: "au paiement", boutique: 1, page: "boutique" },
    { id: "bq_route", n: "Commande en route, avec le suivi", p: ["bq"], c: "mail", a: "client", q: "quand tu l'expédies", boutique: 1, page: "bqexped" },
    { id: "bq_retract", n: "Rétractation reçue", p: ["bq"], c: "mail", a: "client", q: "à la demande du client", boutique: 1, page: "retours" },
    { id: "bq_sav", n: "Demande au service client reçue", p: ["bq"], c: "mail", a: "client", q: "à l'envoi du formulaire", boutique: 1, apercu: "sav", page: "bqsav" },
    { id: "bq_retour", n: "Étiquette de retour", p: ["bq"], c: "mail", a: "client", q: "quand tu la crées", boutique: 1, apercu: "etiquette_retour", page: "retours" },
    { id: "bq_echange", n: "Échange lancé", p: ["bq"], c: "mail", a: "client", q: "quand tu le lances", boutique: 1, apercu: "echange", page: "retours" },
    { id: "bq_code", n: "Code de connexion du compte client", p: ["bq", "cpt"], c: "mail", a: "client", q: "à la création du compte ou au mot de passe oublié", boutique: 1, page: "clients" },
    // Boutique — avec interrupteur (pub.boutique.auto) ; ceux qui ont « tache » partent avec la tâche du matin
    { id: "bq_lancee", bq: "lancee", n: "Commande lancée", p: ["bq"], c: "mail", a: "client", q: "quand ses pièces sont commandées", sw: "bq", ecrit: "aux clients", apercu: 1, page: "atelier" },
    { id: "bq_fabrication", bq: "fabrication", n: "Commande à l'atelier", p: ["bq"], c: "mail", a: "client", q: "quand ses pièces sont reçues", sw: "bq", ecrit: "aux clients", apercu: 1, page: "atelier" },
    { id: "bq_relais", bq: "relais", n: "Colis au point relais", p: ["bq"], c: "mail", a: "client", q: "quand le transporteur le signale", sw: "bq", ecrit: "aux clients", apercu: 1, page: "colis" },
    { id: "bq_livraison", bq: "livraison", n: "Commande livrée", p: ["bq"], c: "mail", a: "client", q: "à la livraison", sw: "bq", ecrit: "aux clients", apercu: 1, page: "colis" },
    { id: "bq_remboursement", bq: "remboursement", n: "Remboursement en route", p: ["bq"], c: "mail", a: "client", q: "à chaque remboursement", sw: "bq", ecrit: "aux clients", apercu: 1, page: "retours" },
    { id: "bq_annulation", bq: "annulation", n: "Annulation en ligne par le client", p: ["bq"], c: "mail", a: "client", q: "tant que rien n'est commandé", sw: "bq", ecrit: "aux clients", apercu: 1, page: "boutique", d: "Le client annule sur sa page de commande : remboursement intégral, et un mail de confirmation." },
    { id: "bq_nouvelles", bq: "nouvelles", n: "Des nouvelles de la commande", p: ["bq"], c: "mail", a: "client", q: "7 jours après, si elle n'est pas partie", tache: MATIN, sw: "bq", ecrit: "aux clients", apercu: 1, page: "boutique" },
    { id: "bq_retard", bq: "retard", n: "Petit retard", p: ["bq"], c: "mail", a: "client", q: "si la date promise est en danger", tache: MATIN, sw: "bq", ecrit: "aux clients", apercu: 1, page: "boutique" },
    { id: "bq_avis", bq: "avis", n: "Demande d'avis", p: ["bq"], c: "mail", a: "client", q: "5 jours après la livraison", tache: MATIN, sw: "bq", ecrit: "aux clients", apercu: 1, page: "boutique" },
    { id: "bq_incident", bq: "incident", n: "Incident de livraison", p: ["bq"], c: "mail", a: "client", q: "quand le transporteur le signale", sw: "bq", ecrit: "aux clients", apercu: 1, page: "colis", d: "Le client sait qu'on a vu l'incident et qu'on s'en occupe. Aucune promesse de date ni de remboursement." },
    { id: "bq_relais_rappel", bq: "relais_rappel", n: "Colis toujours au point relais", p: ["bq"], c: "mail", a: "client", q: "3 jours après son arrivée", tache: MATIN, sw: "bq", ecrit: "aux clients", apercu: 1, page: "colis" },
    { id: "bq_transporteur", bq: "transporteur", n: "Étiquettes et suivi des colis", p: ["bq"], c: "tache", q: "à chaque expédition", sw: "bq", page: "bqexped", d: "Étiquette en un clic, colis suivi, statut mis à jour tout seul. Demande un compte chez le transporteur." },
    { id: "bq_etiquette", bq: "etiquette_auto", n: "Étiquette achetée toute seule", p: ["bq"], c: "tache", q: "quand la dernière pièce est floquée", sw: "bq", page: "bqexped" },
    { id: "bq_matin", n: "Tâche du matin de la boutique", p: ["bq"], c: "tache", q: "chaque matin, vers 7 h", tache: MATIN, lancer: "matin", page: "bqreglages",
      d: "Fait partir les retards, les nouvelles, les demandes d'avis, ton récap et ton bilan : seulement ceux qui sont allumés, jamais deux fois." },
    // Comptes — inscription et connexion
    { id: "c_attente", n: "Liste d'attente", p: ["cpt"], c: "mail", a: "futur inscrit", q: "à la demande, s'il n'y a plus de place", page: "inscriptions" },
    { id: "c_recue", n: "Demande d'inscription reçue", p: ["cpt"], c: "mail", a: "futur inscrit", q: "dès la demande", page: "inscriptions" },
    { id: "c_guides", n: "Guide de démarrage et manuel", p: ["cpt"], c: "mail", a: "nouvel inscrit", q: "à la création du compte", page: "inscriptions" },
    { id: "c_pret", n: "Compte prêt, avec le code", p: ["cpt"], c: "mail", a: "nouvel inscrit", q: "quand son moteur est en marche", page: "inscriptions" },
    { id: "c_mdp", n: "Lien de mot de passe", p: ["cpt"], c: "mail", a: "arbitres", q: "mot de passe oublié", page: "tech", d: "Envoyé par Supabase à travers Resend (réglage vérifié le 24/12)." },
    { id: "c_supprime", n: "Compte supprimé", p: ["cpt"], c: "mail", a: "arbitres", q: "quand l'arbitre supprime son compte", page: "journal" },
    { id: "c_aide", n: "Aide après l'inscription", p: ["cpt"], c: "mail", a: "nouveaux inscrits", q: "1, 3 et 7 jours après, si l'action n'est pas faite", cle: "pub.aide_inscription", tache: "rt-aide-inscription", ecrit: "aux nouveaux inscrits", j: ["aide.passage"], trace: "aide.passage", silence: 3, page: "inscriptions",
      d: "Trois mails d'aide : faire arriver ses convocations, activer les notifications, le bilan du 1er. Chacun part une fois, et seulement si c'est utile." },
    { id: "c_un_an", n: "Mail « un an avec nous »", p: ["cpt"], c: "mail", a: "comptes d'un an qui ont au moins un match", q: "une fois, la semaine des un an", reg: ["pub.aide_inscription", "un_an"], tache: "rt-aide-inscription", ecrit: true, page: "inscriptions",
      d: "Un remerciement, une seule fois. Premier envoi vers fin octobre 2027." },
    { id: "c_parrain", n: "Mails de parrainage", p: ["cpt"], c: "mail", a: "le parrain", q: "à l'inscription du collègue, puis quand le parrainage est validé", fixe: "attente", note: "il manque la base du parrainage et la remise sur facture", page: "inscriptions",
      d: "« Ton collègue s'est inscrit », puis « parrainage validé ». Le mail « 1 mois offert » ne part que si la remise est réellement posée." },
    // Comptes — abonnement (partent à l'ouverture de la vente)
    { id: "a_confirme", n: "Abonnement confirmé", p: ["cpt"], c: "mail", a: "abonnés", q: "au paiement", vente: 1, page: "abos" },
    { id: "a_essai", n: "Fin d'essai", p: ["cpt"], c: "mail", a: "abonnés", q: "5 jours avant, puis la veille", vente: 1, page: "abos" },
    { id: "a_refuse", n: "Paiement refusé", p: ["cpt"], c: "mail", a: "abonnés", q: "au premier échec", vente: 1, page: "abos", d: "Un seul mail ; les nouvelles tentatives sont faites par Stripe." },
    { id: "a_septembre", n: "Reprise de septembre", p: ["cpt"], c: "mail", a: "abonnés", q: "à partir du 1er août", vente: 1, page: "abos" },
    { id: "a_saison", n: "Fin de saison", p: ["cpt"], c: "mail", a: "abonnés", q: "à partir du 1er juillet", vente: 1, page: "abos" },
    { id: "a_resiliation", n: "Résiliation confirmée", p: ["cpt"], c: "mail", a: "abonnés", q: "à la résiliation", vente: 1, page: "abos" },
    { id: "a_retract", n: "Rétractation enregistrée", p: ["cpt"], c: "mail", a: "abonnés", q: "à la demande", vente: 1, page: "abos" },
    { id: "a_passage", n: "Passage quotidien des abonnements", p: ["cpt"], c: "tache", q: "chaque matin, 8 h", tache: "rt-paiement-quotidien", page: "abos", d: "Rappels de fin d'essai, pause d'été, archive comptable du mois, contrôle avec Stripe." },
    { id: "a_licences", n: "Effacement des essais de plus de 3 ans", p: ["cpt"], c: "tache", q: "lundi matin", tache: "rt-essais-licences-menage", page: "abos" },
    // Pour toi
    { id: "t_alertes", n: "Alertes par mail", p: ["toi"], c: "mail", a: "toi", q: "tout de suite, chaque heure, et un résumé à 21 h", reg: ["admin.alertes", "mail"], tache: "rt-surveillance", sw: "reg",
      j: ["surveillance.soir", "surveillance.alerte", "surveillance.heure", "surveillance.envoi_impossible"], r: "alerte", trace: "surveillance.soir", silence: 3, lien: "config/admin.alertes",
      d: "Commande, paiement, moteur muet, ticket, inscription. Le résumé du soir part même quand il n'y a rien." },
    { id: "t_tel", n: "Alertes sur ton téléphone", p: ["toi"], c: "notif", a: "toi", q: "tout de suite, sauf la nuit", reg: ["admin.alertes", "push"], besoin: "push_user", tache: "rt-surveillance", sw: "reg", lien: "config/admin.alertes" },
    { id: "rapport_ia", n: "Synthèse du jour par l'IA", p: ["toi"], c: "tache", a: "toi", q: "chaque soir, 23 h 59", cle: "admin.rapport_ia", tache: "rt-rapport-ia", sw: "ia", lancer: "ia",
      j: ["rapport_ia.envoye", "rapport_ia.sans_ia", "rapport_ia.echec"], r: "ia", page: "synthese", d: "Ce qui s'est passé, ce qui ne va pas, ce qu'il y a à faire demain. L'IA ne reçoit aucun nom." },
    { id: "bq_recap", bq: "recap", n: "Récap du matin de la boutique", p: ["toi", "bq"], c: "mail", a: "toi", q: "vers 7 h, s'il y a quelque chose à faire", tache: MATIN, sw: "bq", page: "boutique" },
    { id: "bq_compta", bq: "compta", n: "Bilan du mois de la boutique", p: ["toi", "bq"], c: "mail", a: "toi", q: "le 1er du mois", tache: MATIN, sw: "bq", page: "compta", d: "Chiffre d'affaires à déclarer, livre des recettes et registre des achats en pièces jointes." },
    { id: "bq_alertes", n: "Alertes de la boutique", p: ["toi", "bq"], c: "mail", a: "toi", q: "nouvelle commande, litige, colis, étiquette", boutique: 1, page: "boutique", d: "Envoyées par la boutique, puis une seconde fois par les alertes : à regrouper." },
    { id: "bq_sav_toi", n: "Demande d'un client", p: ["toi", "bq"], c: "mail", a: "toi", q: "à chaque demande au service client", boutique: 1, page: "bqsav" },
    { id: "t_paiement", n: "Alerte de paiement", p: ["toi"], c: "mail", a: "toi", q: "remboursement, litige, doublon", j: ["paiement.alerte"], r: "alerte", page: "abos", d: "Envoyée par le paiement, puis une seconde fois par les alertes : à regrouper." },
    { id: "t_supprime", n: "Compte supprimé par un arbitre", p: ["toi"], c: "mail", a: "toi", q: "à chaque suppression", page: "journal" },
    { id: "t_supprime_j20", n: "Rappel : suppression de compte à finir", p: ["toi"], c: "mail", a: "toi", q: "20 jours après une suppression, une fois", tache: "rt-surveillance", page: "journal",
      d: "Le mail de l'arbitre promet le classeur et les copies de sauvegarde effacés sous 30 jours : ce rappel te laisse 10 jours pour le faire." },
    { id: "t_attente_48h", n: "Rappel : quelqu'un attend en liste d'attente", p: ["toi"], c: "mail", a: "toi", q: "après 48 h d'attente, une fois par personne", tache: "rt-surveillance", page: "inscriptions",
      d: "On a écrit à la personne « on te prévient dès que ton compte est prêt » : ce rappel évite de l'oublier." },
    { id: "t_ticket", n: "Nouveau ticket", p: ["toi"], c: "mail", a: "toi", q: "à chaque ticket", page: "tickets", d: "Envoyé par le moteur de l'arbitre, en plus de l'alerte groupée." },
    { id: "t_audit", horsCentral: "pas repris par le moteur central", n: "Audit des moteurs", p: ["toi"], c: "mail", a: "toi", q: "lundi, 9 h, s'il y a un point", moteur: "AUDIT_HEBDO", page: "moteurs" },
    { id: "t_relais", n: "Copie de contact@ et des autres adresses", p: ["toi"], c: "mail", a: "toi", q: "à chaque mail reçu", d: "Tout mail reçu par une adresse du domaine arrive dans tes deux boîtes." },
    { id: "t_support", n: "Brouillon de réponse aux mails du support", p: ["toi"], c: "tache", a: "toi", q: "à chaque mail reçu", d: "L'IA prépare la réponse dans la boîte du projet. Rien ne part sans toi." },
    { id: "t_compta", n: "Factures de charges lues dans la boîte", p: ["toi"], c: "tache", a: "toi", q: "toutes les 15 min", robot: 1, page: "charges", d: "Le robot range chaque facture reçue et l'ajoute aux charges. Il attend ton clic d'installation." },
    { id: "t_sauvegarde", n: "Sauvegarde de la base", p: ["toi"], c: "tache", q: "chaque nuit, 3 h 30", fixe: "attente", note: "espace de stockage et secrets à poser", page: "tech" },
    { id: "t_ticket_brouillon", n: "Brouillon de réponse aux tickets", p: ["toi"], c: "tache", q: "dans les 10 minutes après un ticket", reg: ["admin.ticket_brouillon", "actif"], tache: "rt-ticket-brouillon", page: "tickets",
      d: "L'IA lit le ticket (sans le nom, l'e-mail ni le téléphone) et prépare ta réponse à partir du manuel. Jamais pour une demande sur les données personnelles. 20 par jour au plus." },
    { id: "m_ticket_auto", n: "Réponse automatique aux questions simples", p: ["rt"], c: "mail", a: "l'arbitre qui a écrit le ticket", q: "dans les 10 minutes, si l'IA juge la question simple", reg: ["admin.ticket_brouillon", "auto"], tache: "rt-ticket-brouillon", page: "tickets", ecrit: true,
      d: "Une question sur la façon d'utiliser l'app, dont la réponse est dans le manuel, reçoit sa réponse par mail et notification. Le mail dit qu'elle est automatique et que tu réponds toi-même si besoin. Tu reçois une copie. Jamais pour un bug, l'abonnement, le compte ou les données. 5 par jour au plus." },
    { id: "t_publier", n: "Publication sur Instagram et Facebook", p: ["toi"], c: "tache", q: "à l'heure prévue, après ta validation", tache: "com-publier", page: "compub",
      d: "Fait partir les publications que tu as validées, une seule fois chacune. « Tout suspendre » l'arrête d'un clic. Elle n'écrit à aucun arbitre." },
    // À créer (propositions de l'état des lieux du 24/12 : aucune n'existe sur le serveur)
    
    { id: "a_relance", n: "Relance après un essai terminé", p: ["cpt"], c: "mail", a: "anciens essais qui acceptent les offres", q: "3 jours après la fin de l'essai, une fois", fixe: "attente", note: "écrite, pas encore en ligne, il faut ton accord", page: "abos", d: "Un seul mail, sans remise ni urgence, avec le lien pour ne plus en recevoir." },
    { id: "a_stripe", n: "Nouvelles tentatives et rappels après un paiement refusé", p: ["cpt"], c: "mail", a: "abonnés", q: "8 tentatives en 2 semaines, un mail à chaque échec", fixe: "attente", note: "réglé chez Stripe en mode test, à refaire en réel à l'ouverture de la vente", page: "abos", d: "Fait par Stripe : nouvelles tentatives, mail avec le lien pour changer de carte, avis de carte qui expire. À refaire côté production." },
    { id: "x_anniv", n: "Mail d'anniversaire", p: ["cpt"], c: "mail", a: "inscrits", q: "le jour de l'anniversaire", fixe: "creer", d: "La date de naissance n'est demandée nulle part aujourd'hui." },
    { id: "x_panier", n: "Relance de panier abandonné", p: ["bq"], c: "mail", a: "client", q: "après un panier laissé", fixe: "creer" },
    { id: "x_recap", n: "Un seul récapitulatif par jour", p: ["toi"], c: "mail", a: "toi", q: "le soir, seulement s'il y a quelque chose", fixe: "creer", d: "À la place des alertes séparées, sauf les vraies urgences." }
  ];
  const PRODUITS = [["rt", "Referee Tracker"], ["otm", "OTM Tracker"], ["clips", "REF CLIPS"], ["bq", "Boutique"], ["cpt", "Comptes"], ["toi", "Pour toi"]];
  const ACTIONS = [...new Set(CATALOGUE.flatMap((a) => a.j || []))];
  const CLES = [...new Set(CATALOGUE.map((a) => a.cle || (a.reg && a.reg[0])).filter(Boolean).concat(["pub.boutique", "pub.paiement", "admin.compta_robot"]))];

  // ---- Ce qui manœuvre un interrupteur. Chaque action ne touche que son réglage.
  const ALLUMER = {
    auto: (a, v) => A.admin("auto.regler", { id: a.id, actif: v }),
    bilan: (a, v) => A.bilanApi("activer", { actif: v }),
    ia: (a, v) => A.rapportApi("regler", { actif: v }),
    bq: (a, v) => A.admin("boutique.auto.set", { auto: { [a.bq]: v } }).then(() => { if (A.bq && A.bq.oublier) A.bq.oublier(); }),
    reg: async (a, v) => { const val = Object.assign({}, A.REGLES[a.reg[0]], { [a.reg[1]]: v }); await A.admin("config.set", { cle: a.reg[0], valeur: val }); if (A.reglages && A.reglages.appliquer) A.reglages.appliquer(a.reg[0], val); }
  };
  // Fonction « boutique » : aperçu des textes et tâche du matin (mêmes appels que l'ancienne carte des réglages de la boutique).
  const bqFn = async (action) => { const r = await fetch(A.SB_URL + "/functions/v1/boutique", { method: "POST", headers: { apikey: A.SB_KEY, Authorization: "Bearer " + (await A.jeton()), "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    const j = await r.json().catch(() => ({})); if (r.status === 401 || r.status === 403) throw new Error("AUTH_REQUIRED"); if (!r.ok || j.ok === false) throw new Error(j.error || "Erreur " + r.status); return j; };
  // b282 — « Vérifier avant le 1er » (demande de la session Automatismes) : le programme fait toutes ses lectures et dit qui recevrait, sans rien envoyer.
  const VERIFIER = { bilan: async () => { const j = await A.bilanApi("controle", {}); if (!j || j.controle !== true) throw new Error("le serveur ne sait pas encore faire ce contrôle");
    return "bilan de " + j.mois + " : " + j.a_ecrire + " arbitre(s) le recevraient · " + j.deja_recu + " l'ont déjà · " + j.ont_coupe + " l'ont coupé" + (j.allume ? "" : " · attention, l'envoi est éteint"); } };
  const LANCER = {
    ia: async () => { const j = await A.rapportApi("lancer", {}); if (j && j.ok === false) throw new Error(j.erreur || j.erreur_mail || "échec"); A.cache.acSynth = null; return "faite"; },
    matin: async () => { const x = (await bqFn("admin.tache")).resultat || {}; return "retards prévenus : " + (x.retard || 0) + " · nouvelles : " + (x.nouvelles || 0) + " · avis demandés : " + (x.avis || 0) + (x.recap ? " · récap envoyé" : "") + (x.compta ? " · bilan envoyé" : ""); }
  };

  // ---- État lu sur le serveur : minuteurs, dernières lignes du journal, réglages (une lecture), déclencheurs des moteurs (une autre).
  //      Si la première manque, on lit au moins les interrupteurs ; les minuteurs restent inconnus et la page le dit.
  async function lire() {
    const base = (async () => {
      try { const e = await A.rpcAdmin("rt_automatismes", { actions: ACTIONS, cles: CLES }); if (e && Array.isArray(e.taches)) return { complet: true, taches: e.taches, journal: e.journal || {}, reglages: e.reglages || {} }; throw new Error("réponse inattendue"); }
      catch (e) {
        if (AUTH.test(e.message)) throw e;
        const reglages = {};
        try { ((await A.sbRest("config_globale?select=cle,valeur&cle=in.(" + CLES.map(encodeURIComponent).join(",") + ")")) || []).forEach((c) => { reglages[c.cle] = c.valeur; }); } catch (e2) { if (AUTH.test(e2.message)) throw e2; }
        return { complet: false, taches: [], journal: {}, reglages };
      }
    })();
    // b285 — un arbitre servi par le moteur central n'a pas de déclencheur : il est compté à part, sinon tout passerait en « absent sur N moteurs ».
    const moteurs = A.admin("moteurs.liste").then((r) => r.data || [], (e) => { if (AUTH.test(e.message)) throw e; return null; });
    const [E, M] = await Promise.all([base, moteurs]), mc = (A.moteurCentral || {}).est || (() => false);
    E.moteurs = M && M.filter((m) => !mc(m)).map((m) => (m.etat || {}).declencheurs).filter(Array.isArray); E.centraux = M ? M.filter(mc).length : 0; return E;
  }

  // ---- Un automatisme → son état. k : on (vert), off (gris), panne (rouge), creer / attente / verifier / inconnu (point vide).
  //      on = position de l'interrupteur ; pq = pourquoi (court) ; d = dernier passage { at, c, t }.
  function etatDe(a, E, now) {
    const R = E.reglages || {}, T = a.tache ? (E.taches || []).find((t) => t.nom === a.tache) : null;
    const der = (a.j || []).map((k) => ((E.journal || {})[k] ? Object.assign({ action: k }, E.journal[k]) : null)).filter(Boolean).sort((x, y) => new Date(y.at) - new Date(x.at))[0];
    const res = der ? (RES[a.r] ? RES[a.r](der) : ["green", ""]) : null;
    const s = { k: "on", on: true, pq: "", d: der ? { at: der.at, c: res[0], t: res[1] } : T && T.dernier ? { at: T.dernier, c: "", t: "" } : null };
    const dit = (k, pq) => { s.k = k; s.pq = pq || ""; return s; };
    if (a.fixe === "creer") return dit("creer");
    if (a.fixe) return dit(a.fixe, a.note);
    const nc = E.centraux || 0;
    if (a.mc && E.moteurs && !nc) return dit("attente", "aucun arbitre sur le moteur central pour l'instant");
    if (a.cle) s.on = !!(R[a.cle] && R[a.cle].actif === true);
    else if (a.reg) s.on = ((A.REGLES || {})[a.reg[0]] || R[a.reg[0]] || {})[a.reg[1]] === true;   // réglage de Paramètres, sinon réglage du serveur
    else if (a.bq) s.on = ((R["pub.boutique"] || {}).auto || {})[a.bq] === true;
    if (a.vente && (R["pub.paiement"] || {}).actif !== true) return dit("off", "vente fermée");
    if (a.boutique && (R["pub.boutique"] || {}).actif !== true) return dit("off", "boutique fermée");
    const regle = !!(a.cle || a.reg || a.bq);   // il a un interrupteur
    if (!s.on) return dit("off", a.tache && E.complet && !T ? "pas installé" : "");
    if (a.tache) {
      if (!E.complet) return dit("inconnu", "minuteur illisible");
      if (!T) return regle ? dit("panne", "allumé, mais son minuteur n'est pas installé") : dit("attente", "pas installé");
      if (!T.actif) return regle ? dit("panne", "allumé, mais son minuteur est arrêté") : dit("off", "arrêté sur le serveur");
      if (T.statut === "failed") return dit("panne", "dernier passage du minuteur en erreur");
    }
    if (a.moteur) {
      if (!E.moteurs) return dit("inconnu", "moteurs illisibles");
      const tot = E.moteurs.length, n = E.moteurs.filter((L) => L.includes(a.moteur)).length;
      if (!tot && !nc) return dit("inconnu", "aucun moteur");
      if (!tot) { if (a.horsCentral) return dit("off", a.horsCentral); s.d = { at: null, c: "", t: "fait par le moteur central pour " + nb(nc, "arbitre") }; return s; }   // tout le monde a basculé
      s.d = { at: null, c: "", t: n + " moteur" + (n > 1 ? "s" : "") + " Google sur " + tot + (nc ? " · " + nc + " sur le moteur central" : "") };
      if (a.un ? !n : n < tot - 1) return dit("panne", "absent sur " + nb(tot - n, "moteur"));   // un moteur d'écart est toléré : le moteur principal n'a pas tous les déclencheurs
    }
    if (a.robot) {
      const v = R["admin.compta_robot"];
      if (!v || !v.passage) return dit("attente", "pas encore lancé");
      s.d = { at: v.passage, c: "", t: "" };
      if (now - Date.parse(v.passage) > 6 * 36e5) return dit("panne", "muet depuis " + depuis(v.passage).replace("il y a ", ""));
      if (v.erreur_archive) return dit("panne", "archive en échec");
    }
    if (res && res[0] === "red") return dit("panne", res[1]);
    const tr = a.trace && (E.journal || {})[a.trace];
    if (tr && now - Date.parse(tr.at) > a.silence * J) return dit("panne", "aucune trace depuis " + Math.floor((now - Date.parse(tr.at)) / J) + " jours");
    return s;
  }
  // Peut-on manœuvrer l'interrupteur ? Pas tant qu'il n'existe pas sur le serveur.
  const reglable = (a, s) => !!a.sw && !["creer", "attente", "verifier"].includes(s.k);
  A.autos = { CATALOGUE, PRODUITS, ALLUMER, etatDe };   // lu par tests/automatismes.test.js

  // ---- Pourquoi une ligne est éteinte, et ce qui l'allumera : { t, l (page), b (texte du lien) }, ou null quand il n'y a rien à dire.
  const PRET = { l: "pret", b: "Ouvrir la vente" }, A_PART = ["transporteur", "etiquette_auto"];   // ces deux-là achètent des étiquettes : l'ouverture ne les touche pas
  function pourquoi(a, s, E) {
    const R = E.reglages || {}, ouverte = (R["pub.boutique"] || {}).actif === true;
    if (s.k === "creer") return { t: "Pas encore écrit." + (a.d ? " " + a.d : "") };
    if (a.fixe) return { t: "En attente : " + (a.note || "à vérifier à la main") + "." };
    if (s.k !== "off" && s.k !== "attente") return null;
    if (a.horsCentral && s.pq === a.horsCentral) return { t: "Rien à allumer : " + a.horsCentral + "." };
    if (a.vente && s.pq === "vente fermée") return Object.assign({ t: "La vente des abonnements n'est pas ouverte. Il s'allume tout seul le jour où tu l'ouvres." }, PRET);
    if (a.boutique && s.pq === "boutique fermée") return Object.assign({ t: "La boutique n'est pas ouverte. Il s'allume tout seul le jour où tu l'ouvres." }, PRET);
    if (a.bq && A_PART.includes(a.bq)) return { t: "Il manque le compte du transporteur. Ouvrir la boutique ne l'allume pas, car il achète des étiquettes : tu l'allumes ici quand le compte est prêt." };
    if (a.bq && !ouverte) return Object.assign({ t: "La boutique n'est pas ouverte. L'ouvrir l'allume avec les autres mails." }, PRET);
    if (s.pq === "pas installé" || s.pq === "arrêté sur le serveur") return { t: "Sa tâche " + (s.pq === "pas installé" ? "n'est pas installée" : "est arrêtée") + " sur le serveur. Elle se met en marche avec ton accord, pas depuis cette page." };
    if (s.k === "attente") return { t: a.robot ? "Il manque ton accès : le robot attend ton clic d'installation." : "En attente : " + s.pq + "." };
    if (a.besoin && !((A.REGLES || {})[a.reg[0]] || {})[a.besoin]) return { t: "Il manque ton téléphone : choisis-le, puis allume-le ici.", l: a.lien, b: "Choisir mon téléphone" };
    return { t: "Éteint par choix. " + (a.sw ? "L'interrupteur le rallume." : "Il se rallume avec ton accord, pas depuis cette page.") };
  }
  Object.assign(A.autos, { pourquoi });

  // ---- L'aperçu d'un mail tel qu'il part, avec un exemple inventé. Lecture seule : rien n'est envoyé.
  async function voirMail(a) {
    let m; if (a.apercu === "bilan") m = { html: (await A.bilanApi("apercu")).html };
    else { const type = a.bq || a.apercu; m = ((await bqFn("admin.apercu")).mails || []).find((x) => x.type === type); }
    if (!m || !(m.html || m.texte)) throw new Error("le serveur ne sait pas encore montrer ce mail");
    A.dialogue(a.n, (m.sujet ? "<p>Objet : <b>" + esc(m.sujet) + "</b></p>" : "") + (m.html ? '<iframe class="am-mail" sandbox="" title="Aperçu du mail"></iframe>' : '<pre class="bq-apercu">' + esc(m.texte) + '</pre><p class="mut tiny">Le texte seulement : le serveur ne renvoie pas encore la mise en page.</p>') + '<p class="mut tiny">Exemple inventé, rien n\'est envoyé.</p>',
      (z) => { if (m.html) z.querySelector("iframe").srcdoc = m.html; });
  }
  A.autos.voirMail = async (a) => { try { await voirMail(a); } catch (e) { if (AUTH.test(e.message)) throw e; toast("Aperçu impossible : " + e.message, "err"); } };   // aussi pour la page E-mails

  // ---- Ce que les automatismes versent dans la liste « À faire » : tout ce qui est en panne. Tant que l'état n'est pas lisible : rien.
  const charger = async (force) => { if (force || !A.cache.auto) A.cache.auto = await lire(); return A.cache.auto; };
  A.autos.charger = charger;   // b282 : la page Communication › E-mails lit l'état des mails automatiques (sans les redessiner : pas de doublon)
  if (A.aFaire) A.aFaire.ajouter({ id: "auto", nom: "Automatismes", lire: async (force) => {
    const E = await charger(force), now = Date.now(); if (!E.complet) return [];
    return CATALOGUE.map((a) => { const s = etatDe(a, E, now); return s.k === "panne" ? { cle: a.id + "|" + ((s.d && s.d.at) || s.pq), s: 2, t: a.n + " : en panne", d: s.pq, l: "#auto" } : null; }).filter(Boolean);
  } });

  // ---- Affichage. Les styles propres à ces deux pages sont posés ici (admin.css est tenu par une autre session).
  if (typeof document !== "undefined" && !document.getElementById("am-style")) {
    const st = document.createElement("style"); st.id = "am-style";
    st.textContent = ".am-top{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:14px 0 10px}" +
      ".am-top button{font:inherit;text-align:left;color:var(--text);background:var(--surface);border:1px solid var(--line);border-left:4px solid #9AA5B8;border-radius:10px;padding:8px 10px;cursor:pointer;min-width:0}" +
      ".am-top b{display:block;font:700 22px/1.1 var(--mono)}.am-top span{font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.3px}" +
      ".am-top .on{border-left-color:var(--green)}.am-top .panne.y{border-left-color:var(--danger)}.am-top .panne.y b{color:var(--danger)}.am-top button[aria-pressed=true]{outline:2px solid var(--gold);outline-offset:-2px}" +
      ".am-g{padding:0;overflow:hidden}.am-g>h3{margin:0;padding:10px 14px;font-size:14px;display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;border-bottom:1px solid var(--line)}.am-g>h3 small{font-weight:600;font-size:12px;color:var(--muted)}" +
      ".am-r{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto) auto;gap:4px 12px;align-items:center;padding:8px 14px 8px 11px;border-bottom:1px solid var(--line);border-left:3px solid transparent}" +
      ".am-g>.am-r:last-child,.am-plus>.am-r:last-child{border-bottom:0}.am-r.am-red{border-left-color:var(--danger);background:var(--red-soft)}" +
      ".am-n{font:inherit;color:inherit;background:none;border:0;padding:0;text-align:left;cursor:pointer;display:grid;grid-template-columns:10px minmax(0,1fr);gap:2px 8px;align-items:center;min-width:0}" +
      ".am-n i{width:10px;height:10px;border-radius:50%;box-sizing:border-box;border:2px dashed #9AA5B8}.am-green .am-n i{border:0;background:var(--green)}.am-red .am-n i{border:0;background:var(--danger)}.am-gray .am-n i{border:0;background:#9AA5B8}" +
      ".am-n b{font-size:13.5px;overflow-wrap:anywhere}.am-n span{grid-column:2;font-size:12px;color:var(--muted);overflow-wrap:anywhere}" +
      ".am-x{font-size:12px;color:var(--muted);text-align:right;overflow-wrap:anywhere;min-width:0}.am-x.am-red{color:var(--danger);font-weight:700}.am-x.am-orange{color:var(--orange)}" +
      ".am-sw{position:relative;display:block;width:40px;height:24px;border-radius:999px;border:0;padding:0;background:#CBD2DC;cursor:pointer;transition:background .15s}" +
      ".am-sw::after{content:'';position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:left .15s}" +
      ".am-sw[aria-checked=true]{background:#16A34A}.am-sw[aria-checked=true]::after{left:19px}.am-sw:disabled{opacity:.5;cursor:default}" +
      ".am-sw:focus-visible,.am-n:focus-visible,.am-top button:focus-visible{outline:2px solid var(--gold);outline-offset:2px}" +
      ".am-w{grid-column:1/-1;margin:0;padding-left:18px;font-size:12px;line-height:1.45;color:var(--muted);overflow-wrap:anywhere}.am-w a{font-weight:700;white-space:nowrap}.am-mail{width:100%;height:60vh;border:1px solid var(--line);border-radius:10px;background:#fff}" +
      ".am-p{font-size:11px;font-weight:700;color:var(--muted);white-space:nowrap}" +
      ".am-d{grid-column:1/-1;font-size:13px;line-height:1.5;color:var(--muted);padding:2px 0 4px 18px}.am-d p{margin:0 0 8px}.am-d .row{display:flex;flex-wrap:wrap;gap:8px}" +
      ".am-plus>summary{padding:8px 14px;font-size:12.5px;font-weight:700;color:var(--muted);cursor:pointer}.am-plus[open]>summary{border-bottom:1px solid var(--line)}" +
      "@media (max-width:700px){.am-r{grid-template-columns:minmax(0,1fr) auto}.am-x{grid-column:1;grid-row:2;text-align:left;padding-left:18px}.am-x:empty{display:none}.am-s{grid-column:2;grid-row:1}}";
    document.head.appendChild(st);
  }
  const COUL = { on: "green", off: "gray", panne: "red" };
  const PASTILLE = { creer: "à créer", attente: "pas en service", verifier: "à vérifier", inconnu: "inconnu", panne: "en panne" };
  function ligne(a, s, dejaDit) {
    const w0 = pourquoi(a, s, A.cache.auto), w = w0 && w0.t === dejaDit ? null : w0, txt = w0 ? "" : s.k === "panne" || (s.pq && s.k !== "on") ? s.pq : s.d ? [s.d.at ? depuis(s.d.at) : "", s.d.t].filter(Boolean).join(" · ") : "";
    const cx = s.k === "panne" ? " am-red" : s.k === "on" && s.d && s.d.c === "orange" ? " am-orange" : "";
    const droite = reglable(a, s) ? '<button type="button" class="am-sw" role="switch" aria-checked="' + (s.on ? "true" : "false") + '" aria-label="' + esc(a.n) + '"></button>'
      : '<span class="am-p">' + (PASTILLE[s.k] || (s.k === "off" ? (a.vente ? "avec la vente" : a.boutique ? "avec la boutique" : "arrêté") : "toujours")) + "</span>";
    const lien = a.lien || a.page, bout = (a.lancer && !["creer", "attente", "verifier", "inconnu"].includes(s.k) ? '<button type="button" class="btn sm" data-act="lancer">Lancer maintenant</button>' : "") +
      (a.verifier ? '<button type="button" class="btn sm" data-act="verifier">Vérifier avant le 1er</button>' : "") + (a.apercu ? '<button type="button" class="btn sm" data-act="apercu">Voir le mail</button>' : "") + (lien ? '<a class="btn sm" href="#' + esc(lien) + '">Ouvrir ' + esc(A.SECTIONS[a.page || lien.split("/")[0]] || "la page") + " ›</a>" : "");
    return '<div class="am-r am-' + (COUL[s.k] || "vide") + '" data-id="' + esc(a.id) + '"><button type="button" class="am-n" aria-expanded="false"><i></i><b>' + esc(a.n) + "</b><span>" + esc([a.a, a.q].filter(Boolean).join(" · ")) + "</span></button>" +
      '<span class="am-x' + cx + '"' + (s.d && s.d.at ? ' title="' + esc(fmt(s.d.at)) + '"' : "") + ">" + esc(txt) + '</span><span class="am-s">' + droite + '<button type="button" class="am-m" data-act="blocs" aria-label="Voir et modifier : ' + esc(a.n) + '" title="Voir et modifier">⋯</button></span>' +
      (w ? '<p class="am-w">' + esc(w.t) + (w.l ? ' <a href="#' + w.l + '">' + esc(w.b) + " ›</a>" : "") + "</p>" : "") +
      '<div class="am-d" hidden>' + (a.d && s.k !== "creer" ? "<p>" + esc(a.d) + "</p>" : "") + (bout ? '<div class="row">' + bout + "</div>" : "") + "</div></div>";
  }
  // « Est-ce que l'IA fonctionne vraiment pour solutionner les choses dans l'app ? » : ce que fait la fonction « ticket-brouillon », ni plus ni moins.
  const ia = (S) => { const b = S.get("t_ticket_brouillon").k === "on", r = S.get("m_ticket_auto").k === "on";
    return A.replier({ cle: "am-ia", titre: "Ce que l'IA règle seule, et ce qu'elle te passe", resume: r ? "elle répond seule aux questions simples" : b ? "elle prépare, tu envoies" : "éteinte",
      corps: "<p><b>Elle ne répare rien dans l'app.</b> Elle répond aux tickets, à partir du manuel.</p>" +
        "<p><b>Seule" + (r ? "" : " (éteint pour l'instant)") + " :</b> une question sur la façon d'utiliser l'app, quand la réponse est dans le manuel. 5 réponses par jour au plus, tu reçois une copie, et c'est toi qui fermes le ticket.</p>" +
        "<p><b>Elle te passe, avec un brouillon" + (b ? "" : " (éteint pour l'instant)") + " :</b> un bug, un ticket urgent, le compte, l'abonnement, une facture, un remboursement, la sécurité, et tout ce qu'elle ne juge pas simple. 20 brouillons par jour au plus.</p>" +
        "<p><b>Elle ne lit jamais</b> une demande sur les données personnelles : celle-là t'attend sans brouillon.</p>" + '<a class="btn sm" href="#tickets">Ouvrir les tickets ›</a>' }); };
  // b281 (retour de Clément du 26/12 : « pas de doublons entre Automatismes et Mails automatiques ») — une seule page ; « Mails » est un filtre.
  const fermes = {};   // groupes repliés ou dépliés à la main, tant que l'admin reste ouvert
  const F = { auto: { p: "", k: "", c: "" } };   // filtres : produit, état, type (mail, notif, tache)
  const TYPES_C = [["", "Tout"], ["mail", "Mails"], ["notif", "Notifications"], ["tache", "Tâches"]];
  function dessiner(page) {
    const el = $("sec-" + page), E = A.cache.auto, f = F[page], now = Date.now();
    const S = new Map(CATALOGUE.map((a) => [a.id, etatDe(a, E, now)])), k = (a) => S.get(a.id).k;
    const base = CATALOGUE.filter((a) => (!f.c || a.c === f.c) && (!f.p || a.p.includes(f.p)));
    const n = (x) => base.filter((a) => k(a) === x).length, vus = base.filter((a) => !f.k || k(a) === f.k);
    const rang = (a) => (k(a) === "panne" ? 0 : reglable(a, S.get(a.id)) ? 1 : k(a) === "on" ? 3 : 2);
    const carte = (titre, L, plie) => {
      if (!L.length) return "";
      const T = L.slice().sort((x, y) => rang(x) - rang(y)), devant = plie ? T.filter((a) => rang(a) < 3) : T, replis = plie ? T.filter((a) => rang(a) === 3) : [];
      const c = (x) => L.filter((a) => k(a) === x).length, resume = [c("panne") ? c("panne") + " en panne" : "", c("on") ? nb(c("on"), "allumé") : "", c("off") ? nb(c("off"), "éteint") : ""].filter(Boolean).join(" · ");
      const W = devant.map((a) => pourquoi(a, S.get(a.id), E)).filter(Boolean), dit = W.find((w) => W.filter((x) => x.t === w.t).length > 2), dt = dit && dit.t;   // la même raison sur trois lignes ou plus : dite une fois, en tête du groupe
      return '<details class="card am-g" data-g="' + esc(titre) + '"' + (fermes[titre] === undefined ? (c("panne") || c("on") > c("off") || f.p || f.k ? " open" : "") : fermes[titre] ? "" : " open") + "><summary><h3>" + esc(titre) + (resume ? " <small>" + esc(resume) + "</small>" : "") + '</h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary>' + (dit ? '<p class="am-w am-tous">' + esc(dit.t) + (dit.l ? ' <a href="#' + dit.l + '">' + esc(dit.b) + " ›</a>" : "") + "</p>" : "") + devant.map((a) => ligne(a, S.get(a.id), dt)).join("") +
        (replis.length ? '<details class="am-plus"><summary>' + nb(replis.length, "autre") + ", toujours actif" + (replis.length > 1 ? "s" : "") + "</summary>" + replis.map((a) => ligne(a, S.get(a.id))).join("") + "</details>" : "") + "</details>";
    };
    const faits = vus.filter((a) => k(a) !== "creer"), plie = !f.c && !f.k;
    const groupes = f.p ? carte(PRODUITS.find((x) => x[0] === f.p)[1], faits, plie)
      : PRODUITS.map(([id, nom]) => carte(id === "rt" ? "Referee Tracker et OTM Tracker" : nom, faits.filter((a) => a.p[0] === id), plie)).join("");
    const tuile = (x, lib, cl) => '<button type="button" class="' + cl + (x === "panne" && n(x) ? " y" : "") + '" data-k="' + x + '" aria-pressed="' + (f.k === x ? "true" : "false") + '"><b>' + n(x) + "</b><span>" + lib + "</span></button>";
    const R = E.reglages || {}, ferme = (x) => (R[x] || {}).actif !== true, mails = CATALOGUE.filter((a) => a.bq && !A_PART.includes(a.bq)).length, pn = n("panne");
    el.innerHTML = (pn ? A.encadre("urg", pn + (pn > 1 ? " automatismes en panne." : " automatisme en panne."), "La raison est en rouge sur la ligne.") : A.encadre("ok", "Rien n'est en panne.", nb(n("on"), "automatisme") + (n("on") > 1 ? " tournent." : " tourne."))) +
      (ferme("pub.boutique") || ferme("pub.paiement") ? A.dit("Ouvrir la vente allume ses mails toute seule : " + (ferme("pub.boutique") ? "la boutique en allume " + mails + " d'un coup" : "") + (ferme("pub.boutique") && ferme("pub.paiement") ? ", " : "") + (ferme("pub.paiement") ? "les abonnements allument les leurs" : "") + ". Seules les étiquettes de colis restent à part.", "", '<a class="btn sm" href="#pret">Ouverture de la vente ›</a>') : "") +
      '<div class="am-top">' + tuile("on", "Allumés", "on") + tuile("off", "Éteints", "off") + tuile("panne", "En panne", "panne") + "</div>" +
      '<div class="filtres">' + [["", "Tous"]].concat(PRODUITS).map(([id, nom]) => '<button type="button" data-p="' + id + '" class="' + (f.p === id ? "on" : "") + '">' + nom + "</button>").join("") +
      '<span class="sp"></span><button type="button" class="btn sm" data-act="relire" aria-label="Relire l\'état">↻</button></div>' +
      '<div class="filtres">' + TYPES_C.map(([id, nom]) => '<button type="button" data-c="' + id + '" class="' + (f.c === id ? "on" : "") + '">' + nom + (id ? " (" + CATALOGUE.filter((a) => a.c === id && (!f.p || a.p.includes(f.p))).length + ")" : "") + "</button>").join("") + "</div>" +
      (E.complet ? "" : '<div class="card au-note">L\'état des minuteurs n\'est pas lisible pour l\'instant. Les interrupteurs, eux, sont justes.</div>') +
      (groupes + carte("À créer", vus.filter((a) => k(a) === "creer"), false) || '<p class="mut">Rien ici pour l\'instant.</p>') + ia(S);
    el.querySelectorAll(".am-g > summary").forEach((s) => (s.onclick = () => (fermes[s.parentElement.dataset.g] = s.parentElement.open)));
    el.onclick = (ev) => { const t = ev.target.closest("[data-p], [data-k], [data-c], .am-n, .am-sw, [data-act]"); if (!t || !el.contains(t)) return;
      const r = t.closest(".am-r"), a = r && CATALOGUE.find((x) => x.id === r.dataset.id);
      if (t.dataset.p !== undefined) { f.p = t.dataset.p; dessiner(page); }
      else if (t.dataset.k) { f.k = f.k === t.dataset.k ? "" : t.dataset.k; dessiner(page); }
      else if (t.dataset.c !== undefined) { f.c = t.dataset.c; dessiner(page); }
      else if (t.dataset.act === "blocs" && a) blocs(page, a);
      else if (t.classList.contains("am-n")) { const d = r.querySelector(".am-d"); d.hidden = !d.hidden; t.setAttribute("aria-expanded", String(!d.hidden)); }
      else if (t.dataset.act === "relire") A.rendus[page](true).catch(erreur);
      else if (a) agir(page, a, t.classList.contains("am-sw") ? "regler" : t.dataset.act, t).catch(erreur);
    };
  }
  // b281 (retour du 26/12 : « ajoute des … pour modifier, avec une interface simple comme Scratch ») — l'automatisme en quatre blocs emboîtés :
  // QUAND (le déclencheur), POUR (à qui), ALORS (ce qui est fait), ÉTAT (allumé ou non). Ce qui se règle d'ici se règle dans le bloc ;
  // ce qui est écrit dans le programme du serveur (l'heure, les destinataires, le texte) est montré avec un cadenas, pas avec un faux champ.
  // shortcut: seul l'état se change dans la fenêtre ; pour changer l'heure ou le texte d'ici, il faut que chaque programme du serveur lise ses réglages dans la base.
  const VERBE = { mail: "envoyer le mail", notif: "envoyer la notification", tache: "lancer la tâche" };
  function blocs(page, a) {
    const s = etatDe(a, A.cache.auto, Date.now()), lien = a.lien || a.page, cadenas = '<i class="bl-c" title="Écrit dans le programme du serveur">fixe</i>';
    const etat = reglable(a, s) ? '<button type="button" class="am-sw" role="switch" aria-checked="' + (s.on ? "true" : "false") + '" aria-label="' + esc(a.n) + '" data-b="regler"></button><b>' + (s.on ? "allumé" : "éteint") + "</b>"
      : "<b>" + esc(PASTILLE[s.k] || (s.k === "off" ? (a.vente ? "suit l'ouverture de la vente" : a.boutique ? "suit l'ouverture de la boutique" : "arrêté") : "toujours actif")) + "</b>" + cadenas;
    const bloc = (cl, mot, corps) => '<div class="bl-b bl-' + cl + '"><small>' + mot + "</small><div>" + corps + "</div></div>";
    A.dialogue(a.n, '<div class="bl">' +
      bloc("q", "Quand", "<b>" + esc(a.q || "à chaque fois que l'action a lieu") + "</b>" + cadenas) +
      bloc("a", "Pour", "<b>" + esc(a.a || "toi") + "</b>" + cadenas) +
      bloc("f", "Alors", "<b>" + esc(VERBE[a.c] || "faire") + " « " + esc(a.n) + " »</b>" + (a.d ? "<p>" + esc(a.d) + "</p>" : "") + (a.apercu ? '<button type="button" class="btn sm" data-b="apercu">Voir le mail</button>' : "")) +
      bloc("e", "État", etat) + "</div>" +
      '<div class="row" style="margin-top:12px">' + (a.verifier ? '<button type="button" class="btn" data-b="verifier">Vérifier avant le 1er</button>' : "") + (a.lancer && !["creer", "attente", "verifier", "inconnu"].includes(s.k) ? '<button type="button" class="btn" data-b="lancer">Lancer maintenant</button>' : "") +
        (lien ? '<a class="btn" href="#' + esc(lien) + '" data-b="ouvrir">Ouvrir ' + esc(A.SECTIONS[a.page || lien.split("/")[0]] || "la page") + " ›</a>" : "") + "</div>" +
      '<p class="mut tiny">Les blocs marqués « fixe » sont écrits dans le programme du serveur : ils ne se changent pas encore d\'ici.</p>', (z) => {
      z.querySelectorAll("[data-b]").forEach((b) => (b.onclick = () => { const act = b.dataset.b; A.fermerDlg(); if (act !== "ouvrir") agir(page, a, act, b).catch(erreur); }));
    });
  }
  let occupe = false;
  async function agir(page, a, act, b) {
    if (occupe) return;
    const s = etatDe(a, A.cache.auto, Date.now()), v = !s.on, serveur = (m) => (/Action inconnue|pas encore installé|injoignable|NOT_FOUND|introuvable/i.test(m) ? "Pas encore possible : la partie serveur n'est pas installée" : m);
    if (act === "verifier") { occupe = true; try { toast(a.n + " : " + (await VERIFIER[a.verifier]()), "ok"); } catch (e) { if (AUTH.test(e.message)) throw e; toast(a.n + " : " + serveur(e.message), "err"); } finally { occupe = false; } return; }   // lecture seule : pas de confirmation
    if (act === "apercu") { occupe = true; try { await A.autos.voirMail(a); } finally { occupe = false; } return; }
    if (act === "regler" && a.besoin && v && !((A.REGLES || {})[a.reg[0]] || {})[a.besoin]) { toast("Choisis d'abord ton téléphone dans « Alertes pour toi »", "err"); location.hash = "#" + a.lien; return; }
    const txt = act === "lancer" ? "« " + esc(a.n) + " » part tout de suite. Compte une à deux minutes. Lancer ?"
      : !v ? "« " + esc(a.n) + " » ne partira plus tant que tu ne le rallumes pas. Éteindre ?"
      : a.ecrit ? "« " + esc(a.n) + " » <strong>écrira tout seul " + esc(a.ecrit) + "</strong> (" + esc(a.q) + "), sans validation de ta part. Allumer ?" : "« " + esc(a.n) + " » partira tout seul (" + esc(a.q) + "). Allumer ?";
    const verbe = act === "lancer" ? "Lancer" : v ? "Allumer" : "Éteindre";
    if (!(await confirmer(verbe + " : " + a.n, txt, verbe))) return;
    occupe = true; b.disabled = true;
    try {
      if (act === "lancer") toast(a.n + " : " + (await LANCER[a.lancer]()), "ok");
      else { await ALLUMER[a.sw](a, v); toast(a.n + " : " + (v ? "allumé" : "éteint"), "ok"); }
      A.cache.journal = null; A.cache.config = null;
    } catch (e) { if (AUTH.test(e.message)) throw e; toast(a.n + " : " + serveur(e.message), "err"); }
    finally { occupe = false; }
    await A.rendus[page](true);
  }
  const rendu = (page) => async function (force) {
    const el = $("sec-" + page);
    if (force || !A.cache.auto) { if (!el.innerHTML) el.innerHTML = '<p class="mut">Lecture des automatismes…</p>'; await charger(true); }
    if (A.courant() === page) dessiner(page);
  };
  A.SECTIONS.auto = "Automatismes";
  A.rendus.auto = rendu("auto");
});
