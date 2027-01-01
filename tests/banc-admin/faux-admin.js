/* Banc local de l'ADMIN Referee Tracker : faux serveur (fonction « admin », RPC, tables, fonctions annexes) avec des
   données INVENTÉES (6 arbitres fictifs). Chargé avant tous les scripts de admin.html, seulement par /banc-admin.html
   du serveur de test. Aucun appel vers Supabase ni Google : tout est répondu ici. Le dossier tests/ n'est jamais publié.
   Réglages : ?lent=800 ajoute 800 ms à chaque réponse (pour voir les chargements) ; ?vide=1 = base vide (0 arbitre). */
(function () {
  "use strict";
  const P = new URLSearchParams(location.search), LENT = Number(P.get("lent")) || 0, VIDE = P.get("vide") === "1";
  const ADMIN = "00000000-0000-4000-8000-00000000ad01";
  const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  const exp = Math.floor(Date.now() / 1000) + 10 * 365 * 86400;
  const JETON = b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: ADMIN, email: "admin@example.com", role: "authenticated", aal: "aal2", exp }) + ".banc";
  try { localStorage.setItem("rt_admin_session", JSON.stringify({ access_token: JETON, refresh_token: "banc", expires_at: exp })); } catch (e) {}

  /* ---------- Données inventées ---------- */
  const J = 864e5, now = Date.now(), iso = (t) => new Date(t).toISOString(), jour = (n) => iso(now - n * J).slice(0, 10);
  const SAISON = "2026/2027";
  const A = VIDE ? [] : [
    { id: "00000000-0000-4000-8000-0000000000a1", prenom: "Alex", nom: "MARTIN ALEX", statut: "actif", niveau: "Région 2", cd: "CD67", ligue: "LRGEB", cf: false, min: 340, mfa: true, moteur: true },
    { id: "00000000-0000-4000-8000-0000000000a2", prenom: "Sam", nom: "DURAND SAM", statut: "actif", niveau: "Fédéral Bleu", cd: "CD68", ligue: "LRGEB", cf: true, min: 120, mfa: true, moteur: true },
    { id: "00000000-0000-4000-8000-0000000000a3", prenom: "Lou", nom: "PETIT LOU", statut: "actif", niveau: "Départemental groupe 1", cd: "CD57", ligue: "LRGEB", cf: false, min: 0, mfa: false, moteur: true },
    { id: "00000000-0000-4000-8000-0000000000a4", prenom: "Jules", nom: "BERNARD-LEFEBVRE JULES", statut: "actif", niveau: "Région 1", cd: "CD54", ligue: "LRGEB", cf: false, min: 55, mfa: false, moteur: true },
    { id: "00000000-0000-4000-8000-0000000000a5", prenom: "Eden", nom: "ROUX EDEN", statut: "inscrit", niveau: "EAR", cd: "CD88", ligue: "LRGEB", cf: false, min: 0, mfa: false, moteur: false },
    { id: "00000000-0000-4000-8000-0000000000a6", prenom: "Camille", nom: "FAURE <b>CAMILLE</b>", statut: "moteur_pret", niveau: "Région 3", cd: "CD67", ligue: "LRGEB", cf: false, min: 8, mfa: false, moteur: true },
  ];
  const email = (a) => a.prenom.toLowerCase() + "@example.com";
  const CLUBS = ["AS STRASBOURG OUEST", "BC MULHOUSE SUD", "ES METZ NORD", "SLUC NANCY BASKET", "UNION SPORTIVE COLMAR", "BASKET CLUB SÉLESTAT"];
  const PAYEURS = ["LE COMITE DEPARTEMENTAL", "LA LIGUE REGIONALE", "L'ASSOCIATION SPORTIVE", "LA FEDERATION"];
  const STATP = ["Reçu", "À recevoir", "En retard", "À vérifier", "Reçu", "Bénévole"];
  const MATCHS = [];
  A.forEach((a, ia) => {
    if (a.statut === "inscrit") return;
    for (let k = 0; k < 14 - ia * 2; k++) {
      const d = 60 - k * 7 + ia, fut = d < 0;
      MATCHS.push({ user_id: a.id, uid: "BANC-" + ia + "-" + k, saison: SAISON, format: k % 6 === 5 ? "3x3" : "5x5", statut: k === 3 ? "Annulé" : "Actif",
        date_match: jour(d), heure_rdv: "18:30", libelle_competition: ["RM2 (Poule B)", "PNF (Poule A)", "U17M Région", "NM3 (Poule E)"][k % 4],
        niveau_administratif: ["Régional", "Départemental", "National"][k % 3], recevant: CLUBS[k % 6], visiteur_evenement: CLUBS[(k + 2) % 6],
        ville: ["Strasbourg", "Mulhouse", "Metz", "Nancy", "Colmar", "Sélestat"][k % 6], salle: "Gymnase " + (k + 1), adresse: (k + 3) + " rue du Stade",
        mon_role: k % 2 ? "Arbitre n°2" : "Crew Chief", collegue_nom: "COLLÈGUE Test", km_a_r_stats: 20 + k * 7, indemnite_totale: 45 + (k % 4) * 12.5,
        montant_recu: STATP[k % 6] === "Reçu" ? 45 + (k % 4) * 12.5 : 0, statut_paiement: fut ? "À recevoir" : STATP[k % 6], date_attendue: jour(d - 30),
        indemnise_par: PAYEURS[k % 4], warning_general: k === 4 ? "Adresse salle manquante" : null, warning_finance: k === 6 ? "Indemnité manquante | Kilométrage manquant" : k === 9 ? "Écart barème CD67 : convocation 35 € / barème 33 € (Officiel désigné)" : null,
        warning_fbi: null, alerte_traitee_sig: null, created_at: iso(now - (d + 5) * J), updated_at: iso(now - Math.max(0, d) * J / 3) });
    }
  });
  const mDe = (id) => MATCHS.filter((m) => m.user_id === id);
  const usage = (a) => { const pj = []; for (let i = 29; i >= 0; i--) if (a.min && (i * 7 + a.prenom.length) % 3) pj.push({ jour: jour(i), minutes: Math.round(a.min / 20), tel: Math.round(a.min / 30), pc: Math.round(a.min / 60) });
    const s = (l, k) => l.reduce((t, x) => t + x[k], 0), p7 = pj.filter((x) => x.jour >= jour(7));
    return { minutes_7j: s(p7, "minutes"), minutes_30j: s(pj, "minutes"), jours_actifs_30j: pj.length, jours_actifs_7j: p7.length, tel_30j: s(pj, "tel"), pc_30j: s(pj, "pc"), tab_30j: 0, tel_7j: s(p7, "tel"), pc_7j: s(p7, "pc"),
      moy_jour_actif: pj.length ? Math.round(s(pj, "minutes") / pj.length) : 0, derniere_activite: pj.length ? iso(now - 3 * 36e5 * (a.prenom.length)) : null, par_jour: pj }; };
  // b285 — ?central=oui : les deux premiers arbitres qui ont un moteur sont servis par le moteur central ; ?central=tous ou panne : voir « moteur.central »
  const MC_URL = "https://jlstedchnmdteazuqbly.supabase.co/functions/v1/mc-api", estMC = (a) => { const c = P.get("central"); return !!a.moteur && (c === "tous" || (!!c && A.filter((y) => y.moteur).indexOf(a) < 2)); };
  const etatMoteur = (a, i) => (estMC(a) ? Object.assign(etatGoogle(a, i), { moteur: "central", version: "central b237", declencheurs: undefined }) : etatGoogle(a, i));
  const etatGoogle = (a, i) => a.moteur ? { publie: true, version: i === 3 ? "b169" : "b182", battement: iso(now - (i === 2 ? 400 : i * 9 + 4) * 6e4), compteurs: { mails_traites: 120 + i * 40, matchs: 30 + i }, declencheurs: ["sync", "mails", "bilan"],
    ia_mois: { mois: jour(0).slice(0, 7), convocations: 0.12 * i, reglement: 0.3 }, quota: { minutes_jour: 20 + i * 6, minutes_hier: 22 + i * 5 }, filtre_mail: { ok: true }, fonctions_ia: { reglement: true } } : {};
  const profil = (a, i) => ({ user_id: a.id, prenom: a.prenom, nom_ffbb: a.nom, statut: a.statut, niveau: a.niveau, zones: { cd: a.cd, ligue: a.ligue, cf: a.cf }, telephone: "06000000" + (10 + i),
    email_ffbb: a.prenom.toLowerCase() + "@club.example", adresse_reception: a.moteur ? a.prenom.toLowerCase() + "@recu.example" : null, api_url: a.moteur ? (estMC(a) ? MC_URL : "https://script.google.com/macros/s/BANC_" + i + "/exec") : null,
    fonctions: { ia: i !== 1, rapprochement: true, evaluations: true, elicence: false, classements: true }, communications: { offres: i % 2 === 0, whatsapp: i % 2 === 0, bilan: true, rappel: i !== 2 },
    moteur_etat: etatMoteur(a, i), onboarding_fait: a.statut === "actif", cree_le: iso(now - (40 - i * 5) * J), fournisseur_mail: "gmail", email_connexion: email(a) });
  const ARB = A.map((a, i) => { const m = mDe(a.id).filter((x) => x.format !== "Alerte");
    return { id: a.id, email: email(a), cree: iso(now - (40 - i * 5) * J), derniere_connexion: a.min ? iso(now - (i + 1) * 5 * 36e5) : null, invite: a.statut === "inscrit", banni: false, mfa: a.mfa, admin: false,
      profil: profil(a, i), cgu: ["v11"], consentement: { version: "v11", accepte_le: iso(now - 20 * J) }, matchs: m.length, matchs_otm: i === 1 ? m.length : i === 2 ? Math.min(2, m.length) : 0, derniere_maj: m.length ? m.map((x) => x.updated_at).sort().pop() : null,
      derniere_synchro: m.length ? m.map((x) => x.updated_at).sort().pop() : null, dernier_match: m.length ? m.map((x) => x.created_at).sort().pop() : null, usage: usage(a),
      convocations: { j7: m.filter((x) => x.created_at >= iso(now - 7 * J)).length, j30: m.filter((x) => x.created_at >= iso(now - 30 * J)).length },
      appareils: a.min ? 1 : 0, push: { n: a.min ? 1 : 0, echecs: i === 3 ? 4 : 0, last_ok: a.min ? iso(now - J) : null }, tickets_ouverts: i === 0 ? 1 : 0,
      inscription: { user_id: a.id, statut: a.statut === "inscrit" ? "recue" : "acceptee", erreur: null } }; });
  const SITE_TXT = { n: 1, L: [["Titre de l'onglet", "Page inventée du banc"], ["Description pour Google", "Une description inventée, assez longue pour ressembler à une vraie description de page."], ["Grand titre", "Un grand titre"], ["Grand titre", "en deux morceaux."], ["Paragraphe", "Un paragraphe d'essai, pour voir comment un texte plus long s'affiche dans la zone de saisie et passe à la ligne."], ["Lien ou bouton", "Essayer gratuitement"], ["Titre", "Un titre de partie"], ["Ligne de liste", "Première ligne de la liste"], ["Ligne de liste", "Deuxième ligne\u00a0: avec une espace insécable"], ["Question", "Une question fréquente ?"]] };
  const TICKETS = VIDE ? [] : [
    { id: 11, user_id: A[0].id, categorie: "Bug", gravite: "Bloquant", statut: "Ouvert", titre: "Le virement ne s'enregistre pas", description: "Quand je saisis 120,50 € rien ne se passe. <script>alert(1)</script>", page: "paiements", version: "b184", created_at: iso(now - 2 * J), reponse: null, prochain_match: jour(-1) },
    { id: 12, user_id: A[2].id, categorie: "Question", gravite: "Mineur", statut: "Ouvert", titre: "Heure de rendez-vous", description: "Mon rendez-vous de demain est affiché à quelle heure ?", page: "matchs", version: "b307", created_at: iso(now - 36e5), reponse: null, prochain_match: jour(-1) },
    { id: 13, user_id: A[3].id, categorie: "Question", gravite: "Mineur", statut: "Ouvert", titre: "Export du mois", description: "Où trouver l'export du mois ?", page: "paiements", version: "b307", created_at: iso(now - 20 * 36e5), reponse: null, prochain_match: jour(-21) },
    { id: 10, user_id: A[1].id, categorie: "Idée", gravite: "Mineur", statut: "Fermé", titre: "Ajouter les plateaux U11", description: "Ce serait pratique.", page: "matchs", version: "b183", created_at: iso(now - 9 * J), reponse: "Merci, c'est noté.", repondu_le: iso(now - 8 * J) },
  ];
  const INSCRIPTIONS = A.map((a, i) => ({ id: 100 + i, user_id: a.id, email: email(a), statut: a.statut === "inscrit" ? "recue" : i === 5 ? "erreur" : "acceptee", erreur: i === 5 ? "Adresse de réception déjà prise" : null,
    created_at: iso(now - (41 - i * 5) * J), traite_le: a.statut === "inscrit" ? null : iso(now - (40 - i * 5) * J), fichiers: i % 3, fichiers_ok: true, prenom: a.prenom, nom_ffbb: a.nom, zones: { cd: a.cd, ligue: a.ligue, cf: a.cf },
    niveau: a.niveau, profil_statut: a.statut, api_url: a.moteur ? "https://script.google.com/macros/s/BANC_" + i + "/exec" : null, adresse_reception: a.moteur ? a.prenom.toLowerCase() + "@recu.example" : null, fournisseur_mail: "gmail",
    payload: { prenom: a.prenom, nom_ffbb: a.nom, telephone: "0600000000", niveau: a.niveau } }));
  // b234 — état du robot RT Compta (INVENTÉ) : ?robot=muet (plus de passage depuis 3 jours + archive en échec), ?robot=absent (pas installé)
  const ROBOT = P.get("robot") === "absent" ? null : P.get("robot") === "muet" ? { passage: iso(now - 3 * J), ia: { mois: iso(now).slice(0, 7), usd: 0.0124 }, archives: ["2026-10"], erreur_archive: { periode: "2026-11", le: iso(now - 4 * J), erreur: "facture-F1.pdf : HTTP 404" } }
    : { passage: iso(now - 20 * 6e4), ia: { mois: iso(now).slice(0, 7), usd: 0.0124 }, archives: ["2026-10", "2026-11"], sans_pdf: [{ le: iso(now - J), de: "Google Payments", sujet: "Votre facture Google Workspace est disponible" }] };
  const CONFIG = [
    { cle: "pub.baremes", valeur: { cd67: { Loisir: 18, "U11-U13": 20 }, cd68: { Loisir: 17 } }, maj_le: iso(now - 10 * J) },
    { cle: "pub.periodes_paiement", valeur: { ligue: { jour: 25 }, comite: { jour: 10 } }, maj_le: iso(now - 30 * J) },
    { cle: "pub.carburant", valeur: { prix: 1.79, maj: jour(2) }, maj_le: iso(now - 2 * J) },
    { cle: "pub.fonctions_defaut", valeur: { ia: true, rapprochement: true, evaluations: true, elicence: false, classements: true }, maj_le: iso(now - 50 * J) },
    { cle: "pub.ia", valeur: { plafond_mois: 3, parts: { convocations: 20, evaluations: 20, reglement: 40, rapports: 10, autre: 10 } }, maj_le: iso(now - 4 * J) },
    { cle: "pub.textes", valeur: { bandeau: "", bandeau_style: "info" }, maj_le: iso(now - 6 * J) },
    { cle: "pub.beta", valeur: { ouvert: false, places: 50 }, maj_le: iso(now - 12 * J) },
    { cle: "pub.mails", valeur: { expediteur: "no-reply@example.com" }, maj_le: iso(now - 40 * J) },
    { cle: "pub.app", valeur: { version: "2026-11-29-b184" }, maj_le: iso(now - 6 * J) },
    { cle: "admin.dmarc", valeur: { le: iso(now - 7 * 36e5), du: jour(30), au: jour(0), jours: 30, rapports: 3, total: 16, ok: 15, echoues: 1, refuses: 0, echecs_autres: 0,
      par: [{ org: "google.com", total: 16 }], echecs: [{ ip: "192.0.2.10", de: "example.net", n: 1, disp: "none", vu_par: "google.com", org: "Exemple SAS" }] }, maj_le: iso(now - 7 * 36e5) },
    { cle: "admin.audit_boite", valeur: { le: iso(now - J), inbox_total: 42, inbox_sans_libelle: 3, traite_ranges: 120, traite_sans_dossier: 0, verifier_avant: 2, verifier_bascules: 1,
      libelles: { "Referee Tracker/À vérifier": 2, "Referee Tracker/Anomalie": 1, "Referee Tracker/À trier": 4, "Referee Tracker/Support/À traiter": 1, "Convocations 5x5/Alex": 30, "Paiements/Alex": 12 }, problemes: [] }, maj_le: iso(now - J) },
  ];
  if (ROBOT) CONFIG.push({ cle: "admin.compta_robot", valeur: ROBOT, maj_le: ROBOT.passage });   // b234
  /* ---------- Paramètres (b205) : les réglages s'enregistrent vraiment dans le banc (valeur, historique), comme sur le serveur mis à jour.
     ?cfg=ancien = le serveur d'aujourd'hui : il refuse « pub.app » et « admin.seuils », et ne connaît pas l'état des clés.
     ?seuils=court = des seuils déjà enregistrés (moteur en retard dès 40 min). Les noms de clés du banc sont INVENTÉS. ---------- */
  const CFG_MODE = P.get("cfg") || "", IA = P.get("ia") || "";   // ia= : b213
  const CLES_CFG = ["admin.communication", "pub.refclips_codes", "pub.tarifs", "pub.baremes", "pub.periodes_paiement", "pub.carburant", "pub.fonctions_defaut", "pub.ia", "pub.textes", "pub.beta", "pub.mails", "pub.institutions"].concat(CFG_MODE === "ancien" ? [] : ["pub.app", "admin.seuils", "admin.interface", "admin.assistant", "admin.suivi", "admin.modeles", "admin.atelier", "admin.compta", "admin.services", "admin.budget", "admin.entreprise", "admin.alertes", "pub.rappel_convoc", "admin.validations", "pub.site"]);   // b213, b226
  const ART = (id, nom, type, seuil) => ({ id, nom, type, seuil, a_la_commande: type === "textile", fournisseurs: { nom: type === "textile" ? "TopTex" : "Totalsport" } });
  const aPolo = ART("polo", "Polo piqué", "textile", null), aHood = ART("hoodie-arch", "Sweat capuche", "textile", null), aFox = ART("fox40-classic", "Fox 40 Classic", "accessoire", 5), aDol = Object.assign(ART("dolfin-b", "Dolfin B", "accessoire", 2), { fournisseur_id: 2, fournisseurs: { nom: "Wordans" }, cout: 1200, ref_fournisseur: "WHI-01" }), aCor = Object.assign(ART("cordon-breakaway", "Cordon de sécurité", "accessoire", null), { fournisseur_id: null, fournisseurs: null, cout: 260 });
  const VARS = VIDE ? [] : [{ id: 42, code: "ART-00042", article_id: "polo", couleur: "navy", couleur_fournisseur: "Navy", taille: "L", qte: 0, cmp: 1290, erp_articles: aPolo },
    { id: 43, code: "ART-00043", article_id: "polo", couleur: "navy", couleur_fournisseur: "Navy", taille: "M", qte: 0, cmp: 1310, erp_articles: aPolo },
    { id: 107, code: "ART-00107", article_id: "hoodie-arch", couleur: "noir", taille: "XL", qte: 0, cmp: 2420, erp_articles: aHood },
    { id: 200, code: "ART-00200", article_id: "fox40-classic", couleur: "noir", taille: "", qte: 2, seuil: null, cmp: 450, erp_articles: aFox }, { id: 201, code: "ART-00201", article_id: "fox40-classic", couleur: "rose", taille: "", qte: 9, cmp: 450, seuil: 3, erp_articles: aFox },
    { id: 210, code: "ART-00210", article_id: "dolfin-b", couleur: "noir", taille: "", qte: 11, cmp: 1200, erp_articles: aDol }, { id: 220, code: "ART-00220", article_id: "cordon-breakaway", couleur: "noir", taille: "", qte: 4, cmp: 260, erp_articles: aCor }];   // b242 : sifflets sous le seuil
  const MVTS = VIDE ? [] : [{ id: 1, le: "2026-12-01T10:00:00Z", qte: 6, type: "reprise", doc: "boutique_stock", note: "Reprise du stock avant D38", erp_variantes: VARS[3] }, { id: 2, le: "2026-12-10T10:00:00Z", qte: -4, type: "expedition", doc: "TT-A1B2C3", erp_variantes: VARS[3] }]
    .concat([70, 62, 55, 41, 33, 26, 18, 9, 4].map((j, i) => ({ id: 3 + i, le: new Date(now - j * J).toISOString(), qte: i ? -(1 + (i % 3)) : 30, type: i ? "expedition" : "reception", doc: "banc", erp_variantes: VARS[5] })));   // 30/12 : assez d'historique pour calculer le point de commande
  const OFS = [];   // b243
  const COLIS = [];   // b244
  const BONS = VIDE ? [] : [   // b241
    { id: 7, numero: "ACH-2026-0007", fournisseur_id: 1, statut: "a_commander", date_limite: "2026-12-22", factures: [], erp_bon_lignes: [
      { id: 1, qte: 2, prix_unitaire: 1290, items: [{ session: "cs_live_A1B2C3", i: 0 }], variante_id: 42, erp_variantes: { code: "ART-00042", couleur: "navy", couleur_fournisseur: "Navy", taille: "L", article_id: "polo", erp_articles: { nom: "Polo piqué", ref_fournisseur: "K239" } } },
      { id: 2, qte: 2, prix_unitaire: 2420, items: [{ session: "cs_live_D4E5F6", i: 1 }], variante_id: 107, erp_variantes: { code: "ART-00107", couleur: "noir", taille: "XL", article_id: "hoodie-arch", erp_articles: { nom: "Sweat capuche", ref_fournisseur: "K476" } } }] },
    { id: 6, numero: "ACH-2026-0006", fournisseur_id: 1, statut: "commande", commande_le: iso(now - 2 * J), cree_le: iso(now - 3 * J), total: 9680, ref_fournisseur: "TX-480", factures: [], erp_bon_lignes: [
      { id: 61, qte: 3, recu: 0, prix_unitaire: 1290, items: [{ session: "cs_live_A1B2C3", i: 0 }], variante_id: 42, erp_variantes: { code: "ART-00042", couleur: "navy", couleur_fournisseur: "Navy", taille: "L", article_id: "polo", erp_articles: { nom: "Polo piqué", ref_fournisseur: "K239" } } },
      { id: 62, qte: 2, recu: 0, prix_unitaire: 2420, items: [], variante_id: 107, erp_variantes: { code: "ART-00107", couleur: "noir", taille: "XL", article_id: "hoodie-arch", erp_articles: { nom: "Sweat capuche", ref_fournisseur: "K476" } } }] },
    { id: 5, numero: "ACH-2026-0005", fournisseur_id: 4, statut: "recu", total: 7150, commande_le: jour(40) + "T09:00:00Z", recu_le: jour(37) + "T09:00:00Z", factures: [], erp_bon_lignes: [{ id: 51, qte: 12, recu: 12, prix_unitaire: 450, items: [], variante_id: 200, erp_variantes: { code: "ART-00200", couleur: "noir", taille: "", article_id: "fox40-classic", erp_articles: { nom: "Fox 40 Classic", ref_fournisseur: "FX-40" } } }] },
    { id: 3, numero: "ACH-2026-0003", fournisseur_id: 4, statut: "facture", total: null, commande_le: jour(60) + "T09:00:00Z", recu_le: jour(54) + "T09:00:00Z", factures: [], erp_bon_lignes: [] },
    { id: 4, numero: "ACH-2026-0004", fournisseur_id: 1, statut: "recu", commande_le: iso(now - 20 * J), cree_le: iso(now - 21 * J), total: 5240, ancien_achat_id: 1, ref_fournisseur: "T-991", factures: [{ id: 9, montant: 8040, quoi: "Facture TopTex T-991" }], erp_bon_lignes: [
      { id: 3, qte: 4, prix_unitaire: 1310, items: [], variante_id: 43, erp_variantes: { code: "ART-00043", couleur: "navy", taille: "M", article_id: "polo", erp_articles: { nom: "Polo piqué", ref_fournisseur: "K239" } } }] }];
  const FOURN = VIDE ? [] : [{ id: 1, nom: "TopTex", site: "https://www.toptex.fr", compte_client: "C-12345", contact: "Service client", mail_commande: "commandes@example.com", franco: 15000, delai_j: 3, mode_commande: "site", actif: true },
    { id: 2, nom: "Wordans", site: "https://www.wordans.fr", franco: 9900, delai_j: 4, mode_commande: "site", actif: true, note: "Décision A2 : TopTex ou Wordans" }, { id: 3, nom: "VK Gravure", mode_commande: "mail", actif: true },
    { id: 4, nom: "Totalsport", site: "https://totalsport.example.com", mode_commande: "mail", mail_commande: "bons@example.com", contact: "Camille Inventée", telephone: "03 00 00 00 00", franco: 6000, port: 590, minimum: 0, jour_commande: "lundi avant midi", delai_j: 4, actif: true }];   // b237
  const DEPENSES = VIDE ? [] : [{ id: 2, le: jour(6), quoi: "Adresse du site", cat: "Hébergement et outils", montant: 1299 }, { id: 1, le: jour(20), quoi: "Étiquettes autocollantes", cat: "Matériel", montant: 890 },
    // b234 — arrivées par le robot RT Compta (INVENTÉES) : validée, à vérifier (illisible), justificatif D35 hors totaux
    { id: 3, le: jour(2), quoi: "Supabase Inc · Abonnement Pro", cat: "Hébergement", montant: 2532, fournisseur: "Supabase Inc", piece: "INV-42", pdf_url: "https://drive.google.com/file/d/banc1/view", sha256: "3".padStart(64, "0"), statut: "ok", source: "mail", justificatif: false },
    { id: 4, le: jour(1), quoi: "Fournisseur inconnu (expéditeur du mail)", cat: "Autre", montant: null, fournisseur: null, piece: null, pdf_url: "https://drive.google.com/file/d/banc2/view", statut: "a_verifier", source: "mail", justificatif: false, note: "montant illisible ; fournisseur illisible" },
    { id: 5, le: jour(3), quoi: "TopTex · Polos brodés", cat: "Achats boutique (justificatif)", montant: 8040, fournisseur: "TopTex", piece: "T-991", pdf_url: "https://drive.google.com/file/d/banc3/view", statut: "ok", source: "mail", justificatif: true }]
    // 27/12/2026 — quelques dépenses INVENTÉES de plus, pour remplir les comptes et l'aperçu des factures
    .concat([["Cloudflare", "Hébergement", 540, 34, "CF-88"], ["Resend", "Hébergement", 2160, 41, "RS-7"], ["Assureur inventé", "Assurance", 18900, 63, "RC-2026"], ["Imprimeur inventé", "Publicité", 4500, 70, "IMP-12"], ["GitHub", "Outils et logiciels", 864, 95, "GH-31"], ["Banque inventée", "Banque et Stripe", 900, 96, ""], ["Opérateur inventé", "Téléphone et internet", 499, 120, "OP-9"], ["Cabinet inventé", "Comptable et juridique", 14400, 150, "CAB-3"]]
      .map(([f, cat, montant, j, piece], i) => ({ id: 10 + i, le: jour(j), quoi: f, cat, montant, mode: "Carte bancaire", fournisseur: f, piece, sha256: String(10 + i).padStart(64, "0"), statut: "ok", source: "main", justificatif: false })));
  // Un vrai petit PDF, INVENTÉ, rendu à l'adresse signée des pièces (jamais demandé en vrai sur le banc).
  const PDF_BANC = (nom) => { const t = "BT /F1 22 Tf 60 760 Td (FACTURE INVENTEE DU BANC) Tj /F1 13 Tf 0 -40 Td (" + String(nom).replace(/[^\w .-]/g, "") + ") Tj 0 -24 Td (Montant TTC : voir la fiche) Tj ET 60 600 475 1 re f 60 560 300 1 re f", O = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>", "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>", "<</Length " + t.length + ">>stream\n" + t + "\nendstream", "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>"];
    let d = "%PDF-1.4\n"; const pos = O.map((o, i) => { const p = d.length; d += i + 1 + " 0 obj" + o + "endobj\n"; return p; }), x = d.length; return d + "xref\n0 6\n0000000000 65535 f \n" + pos.map((p) => String(p).padStart(10, "0") + " 00000 n \n").join("") + "trailer<</Size 6/Root 1 0 R>>\nstartxref\n" + x + "\n%%EOF"; };
  const FIGES = [], CLES_API = [{ id: 1, nom: "Logiciel de l'entreprise", cree_le: iso(now - 9 * J), revoquee_le: null, derniere_le: iso(now - J), appels: 14 }];   // 26/12/2026 (lot 3), INVENTÉS
  const CFG_HIST = { "pub.baremes": [{ id: 1, cle: "pub.baremes", valeur: { cd67: { Loisir: 17 } }, maj_le: iso(now - 40 * J), maj_par: "00000000-0000-4000-8000-0000000000ad" }] };
  // ?entreprise=oui : LUMIVEL saisi, solde noté et compteurs de la boutique (tout est INVENTÉ). Sans ce paramètre : rien de saisi, comme au premier jour.
  if (P.get("entreprise") === "oui") CONFIG.push({ cle: "admin.compta", valeur: { creation: "2026-07-06", objectif: 6000 }, maj_le: iso(now - 9 * J) }, { cle: "admin.entreprise", valeur: { lumivel: { nature: "s", mois: Object.fromEntries([0, 1, 2, 3, 4].map((k) => { const d = new Date(now); d.setDate(1); d.setMonth(d.getMonth() - k); return [d.toLocaleDateString("sv-SE").slice(0, 7), [15000, 42000, 0, 38000, 27500][k]]; })) }, banque: { solde: 124050, le: iso(now - 3 * J).slice(0, 10) } }, maj_le: iso(now - 3 * J) });
  if (P.get("seuils") === "court") CONFIG.push({ cle: "admin.seuils", valeur: { moteur_retard_min: 40, moteur_arrete_min: 120, moteur_marche_min: 60, moteur_critique_min: 240, sans_convoc_jours: 14 }, maj_le: iso(now - 2 * J) });
  function configSet(b) {
    if (!CLES_CFG.includes(b.cle)) return { ok: false, error: "Clé de configuration inconnue", _status: 400 };
    if (!b.valeur || typeof b.valeur !== "object" || Array.isArray(b.valeur)) return { ok: false, error: "Valeur JSON (objet) attendue", _status: 400 };
    if (b.cle === "admin.seuils") { const B = { moteur_marche_min: [30, 720], moteur_critique_min: [60, 2880], moteur_retard_min: [30, 720], moteur_arrete_min: [60, 2880], sans_convoc_jours: [7, 90] };
      for (const k of Object.keys(b.valeur)) { if (!B[k]) return { ok: false, error: "Seuil inconnu : " + k, _status: 400 }; const n = b.valeur[k]; if (!Number.isInteger(n) || n < B[k][0] || n > B[k][1]) return { ok: false, error: "Seuil hors limites : " + k, _status: 400 }; } }
    const ex = CONFIG.find((c) => c.cle === b.cle);
    if (ex) { (CFG_HIST[b.cle] = CFG_HIST[b.cle] || []).unshift({ id: Date.now(), cle: b.cle, valeur: ex.valeur, maj_le: ex.maj_le }); CFG_HIST[b.cle].length = Math.min(10, CFG_HIST[b.cle].length); ex.valeur = b.valeur; ex.maj_le = iso(Date.now()); }
    else CONFIG.push({ cle: b.cle, valeur: b.valeur, maj_le: iso(Date.now()) });
    return { ok: true };
  }
  function secretsEtat() {
    if (CFG_MODE === "ancien") return { ok: false, error: "Action inconnue", _status: 400 };
    // Noms INVENTÉS : les vrais noms ne sont écrits que sur le serveur (jamais dans ce dépôt).
    return { ok: true, cles: [["CLE_EXEMPLE_IA", "l'IA : assistant, rapport du soir", true], ["CLE_EXEMPLE_MAILS", "l'envoi des e-mails", true], ["CLE_EXEMPLE_NOTIFS", "les notifications sur téléphone", true],
      ["CLE_EXEMPLE_PAIEMENTS", "les paiements", true], ["CLE_EXEMPLE_GOOGLE", "les chiffres Google du référencement", false], ["CLE_EXEMPLE_COLIS", "le suivi des colis de la boutique", false], ["GITHUB_SITE_JETON", "modifier les pages du site", new URLSearchParams(location.search).get("jeton") !== "non"], ["CLE_EXEMPLE_<b>BALISE</b>", "un rôle avec <i>balises</i> (contrôle de l'échappement)", true]]
      .map(([nom, role, present]) => ({ nom, role, present })) };
  }
  let JOURNAL = []; for (let i = 0; i < 230; i++) JOURNAL.push({ id: 5000 - i, at: iso(now - i * 37 * 6e4), action: ["arbitres.liste", "arbitre.fiche", "config.set", "message.envoyer", "inscription.accepter", "kpi.complet"][i % 6], admin_id: ADMIN, cible_user: i % 2 && A.length ? A[i % A.length].id : null, details: i % 6 === 3 ? { destinataires: 3, envoyes: 3, cible: "actifs", canal: ["les2", "mail", "push"][i % 9 / 3], mails: 3, pushs: 2, sujet: "Message inventé " + (i + 1), extrait: "La nouvelle version arrive lundi. Rien à faire de ton côté." } : { n: i } });
  if (VIDE) JOURNAL = [];
  const NOTES = VIDE ? [] : [{ id: 1, user_id: A[0].id, texte: "Appelé le 02/12 : moteur relancé.", cree_le: iso(now - 3 * J), auteur: ADMIN }];
  const ANNONCES = VIDE ? [] : [{ id: 7, user_id: A[2].id, texte: "Lou, pense à compléter ton profil.", action: "profil", lib_action: "Compléter mon profil", style: "info", cree_le: iso(now - 5 * J), expire_le: iso(now + 9 * J), masque_le: null }];
  const SYNTH = [{ jour: jour(1), chiffres: { arbitres_actifs_7j: 3, comptes: A.length, matchs_saison: 40, a_venir: 6, reste_a_recevoir: 410, paiements_en_retard: 4, moteurs_en_ligne: 4, demandes_inscription: 1, tickets_ouverts: 1, minutes_utilisation_30j: 480 },
    synthese: { meteo: { niveau: "attention", titre: "Un moteur à regarder", resume: "Le reste est calme." }, points: [{ titre: "Un moteur ne répond plus", chiffre: "1 moteur sur 5, depuis 6 h", cause: "sa boîte n'est peut-être plus reliée", action: "lancer un diagnostic", page: "moteurs" }, { titre: "Moins de visites dans l'app", chiffre: "3 arbitres actifs, contre 4", cause: "la trêve des fêtes", action: "relancer ceux qui ne viennent plus", page: "suivi" }] }, cree_le: iso(now - J) }];

  /* ---------- Calculs dérivés ---------- */
  const avecAlerte = MATCHS.filter((m) => m.warning_general || m.warning_finance || m.statut_paiement === "À vérifier");
  const prenomDe = (id) => (A.find((a) => a.id === id) || {}).prenom || "";
  const nomDe = (id) => (A.find((a) => a.id === id) || {}).nom || "";
  const section = (m) => m.warning_finance || m.statut_paiement === "À vérifier" ? "regler" : m.date_match >= jour(0) ? "avant" : "infos";
  const alertesGlobal = () => { const par = {}; const items = [];
    for (const m of avecAlerte) { const s = section(m); par[m.user_id] = par[m.user_id] || { user_id: m.user_id, prenom: prenomDe(m.user_id), nom: nomDe(m.user_id), regler: 0, avant: 0, infos: 0, traitees: 0 }; par[m.user_id][s]++;
      items.push({ user_id: m.user_id, prenom: prenomDe(m.user_id), uid: m.uid, date: m.date_match, libelle: m.libelle_competition, rencontre: m.recevant + " – " + m.visiteur_evenement, section: s, titre: s === "regler" ? "À régler" : s === "avant" ? "Avant le match" : "Pour info",
        alertes: [m.warning_general, m.warning_finance, m.statut_paiement === "À vérifier" ? "Paiement à vérifier" : null].filter(Boolean), paiement: m.statut_paiement }); }
    return { ok: true, par_arbitre: Object.values(par), items }; };
  const paiementsGlobal = () => { const par = {}; const retards = []; const auj = jour(0);
    for (const m of MATCHS) { if (/annul/i.test(m.statut)) continue; const k = m.user_id, sp = m.statut_paiement, mt = m.indemnite_totale;
      const Pa = (par[k] = par[k] || { user_id: k, prenom: prenomDe(k), nom: nomDe(k), recu: 0, n_recu: 0, attendu: 0, n_attendu: 0, retard: 0, n_retard: 0, benevole: 0, saisons: {} }); const S = (Pa.saisons[m.saison] = Pa.saisons[m.saison] || { recu: 0, attendu: 0, retard: 0 });
      if (sp === "Reçu") { Pa.recu += mt; Pa.n_recu++; S.recu += mt; } else if (sp === "Bénévole") Pa.benevole++;
      else if (m.date_match <= auj) { if (sp === "En retard" || m.date_attendue < auj) { Pa.retard += mt; Pa.n_retard++; S.retard += mt; retards.push({ user_id: k, prenom: prenomDe(k), saison: m.saison, date: m.date_match, attendue: m.date_attendue, libelle: m.libelle_competition, rencontre: m.recevant + " – " + m.visiteur_evenement, montant: mt, payeur: m.indemnise_par, statut_paiement: sp }); } else { Pa.attendu += mt; Pa.n_attendu++; S.attendu += mt; } } }
    const L = Object.values(par), s = (k) => Math.round(L.reduce((t, x) => t + x[k], 0) * 100) / 100;
    return { ok: true, par_arbitre: L, retards, delais: VIDE ? { n: 0, moyen: null, mediane: null, par_payeur: [] } : { n: 23, moyen: 34, mediane: 28, par_payeur: [{ payeur: "Ligue", n: 12, moyen: 41 }, { payeur: "Comité", n: 7, moyen: 29 }, { payeur: "Clubs", n: 4, moyen: 18 }] }, total: { recu: s("recu"), attendu: s("attendu"), retard: s("retard") } }; };
  const serie = (n, f) => { const o = []; for (let i = n - 1; i >= 0; i--) o.push(f(jour(i), i)); return o; };
  const cockpit = () => ({ genere: iso(now), saison: SAISON,
    series: serie(30, (d, i) => ({ jour: d, actifs: A.length ? (i % 4) + 1 : 0, minutes: A.length ? 20 + (i % 5) * 9 : 0, matchs: i % 3, alertes: i % 7 === 0 ? 1 : 0, mails: 10 + i, battements: A.length * 96, erreurs: i % 9 === 0 ? 2 : 0, chargement_ms: 900 + i * 10, api_ms: 300 + i * 4, inscriptions: i === 4 ? 1 : 0, tickets: i === 2 ? 1 : 0 })),
    moteurs: A.filter((a) => a.moteur).map((a, i) => { const e = etatMoteur(a, A.indexOf(a)); return { prenom: a.prenom, statut: a.statut, version: e.version, battement: e.battement, minutes: Math.round((now - Date.parse(e.battement)) / 6e4), mails_total: e.compteurs.mails_traites, matchs_total: e.compteurs.matchs, mails_24h: 4 + i, heures_masque: 16777215, heures_24h: i === 2 ? 10 : 24, dispo_7j: i === 2 ? 61 : 99, declencheurs: 3, ia_mois: 0.4, filtre_mail: { ok: true }, fonctions_ia: { reglement: true } }; }),
    erreurs: A.length ? [{ message: "TypeError: Cannot read properties of undefined (reading 'km')", source: "app.js", version: "b184", n: 7, jours: 2, utilisateurs: 1, dernier: iso(now - 5 * 36e5) }] : [],
    perf: [{ metrique: "chargement", n: 120, moyenne_ms: 980, max_ms: 4100, lents: 3 }, { metrique: "api", n: 800, moyenne_ms: 320, max_ms: 2900, lents: 6 }],
    env: { versions: { "2026-11-29-b184": 3, "2026-11-25-b172": 1 }, systemes: { iOS: 3, Windows: 1 }, navigateurs: { Safari: 3, Chrome: 1 }, installee: 2, notifications: { granted: 2, default: 2 }, mesures: 4 },
    base: { taille_mo: 41.2, tables: [{ table: "matchs", lignes: 5400, taille_ko: 8200 }, { table: "ffbb_rencontres", lignes: 61000, taille_ko: 21000 }], comptes_auth: A.length + 1, connexions_auth_24h: 2, stockage_mo: 120.5, fichiers: 310 },
    file: { inscriptions_attente: A.filter((a) => a.statut === "inscrit").length, inscriptions_erreur: 1, tickets_ouverts: 1, tickets_bloquants: 1, commandes_attente: 0, commandes_erreur_7j: 1, push_echecs: 1, paiements_retard_30j: 2, paiements_retard: 4, a_verifier: 3, sans_km: 0, warnings: 2 },
    finances: { du: 2410.5, recu: 1650, km: 4200, matchs: MATCHS.length } });
  const statsApp = () => ({ genere: iso(now), saison: SAISON,
    kpi: { comptes: A.length, jamais_connectes: A.filter((a) => !a.min).length, accueil_termine: 4, actifs_1j: 1, actifs_7j: 3, actifs_30j: 4, minutes_30j: 523, jours_actifs_moyens_30j: 9.5, minutes_par_jour_actif: 13.7, retention_7j: 75, push_abonnes: 3, matchs_saison: MATCHS.length, matchs_importes_7j: 4, alertes_7j: 1 },
    jours: serie(60, (d, i) => ({ jour: d, actifs: A.length ? i % 4 : 0, minutes: A.length ? (i % 6) * 7 : 0, nouveaux: i === 20 ? 1 : 0, matchs: i % 3, alertes: i % 11 === 0 ? 1 : 0 })),
    semaines: (() => { const o = []; for (let i = 11; i >= 0; i--) o.push({ semaine: jour(i * 7), actifs: A.length ? (i % 4) + 1 : 0, minutes: A.length ? 50 + i * 12 : 0 }); return o; })(),
    appareils: { telephone: 310, ordinateur: 190, tablette: 23 },
    onglets: A.length ? [{ onglet: "matchs", visites: 210, minutes: 160, utilisateurs: 4 }, { onglet: "paiements", visites: 90, minutes: 120, utilisateurs: 3 }, { onglet: "accueil", visites: 74, minutes: 60, utilisateurs: 4 }, { onglet: "qcm", visites: 33, minutes: 150, utilisateurs: 2 }, { onglet: "stats", visites: 18, minutes: 20, utilisateurs: 3 }, { onglet: "progression", visites: 16, minutes: 9, utilisateurs: 2 }, { onglet: "hotel", visites: 8, minutes: 2, utilisateurs: 1 }, { onglet: "alertes", visites: 3, minutes: 1, utilisateurs: 1 }, { onglet: "inconnu_x", visites: 2, minutes: 1, utilisateurs: 1 }] : [],
    heures: Array.from({ length: 24 }, (_, h) => ({ heure: h, minutes: h >= 7 && h <= 23 ? (h * 7) % 40 : 0 })),
    actions: A.length ? [{ action: "virement", nombre: 12, utilisateurs: 3 }, { action: "export_csv", nombre: 3, utilisateurs: 1 }] : [],
    niveaux: A.length ? [{ niveau: "Régional", matchs: 20 }, { niveau: "Départemental", matchs: 14 }, { niveau: "3x3", matchs: 5 }] : [] });
  const statsUsers = () => ({ genere: iso(now), saison: SAISON, arbitres: A.map((a, i) => { const m = mDe(a.id).filter((x) => x.statut !== "Annulé"); const ind = m.reduce((t, x) => t + (x.statut_paiement !== "Bénévole" ? x.indemnite_totale : 0), 0), rec = m.reduce((t, x) => t + x.montant_recu, 0);
    return { prenom: a.prenom, nom: a.nom, statut: a.statut, niveau: a.niveau, comite: a.cd, ligue: a.ligue, cf: a.cf, inscrit_le: iso(now - (40 - i * 5) * J), accueil_termine: a.statut === "actif", derniere_activite: a.min ? iso(now - (i === 3 ? 12 * J : (i + 1) * 4 * 36e5)) : null,
      jours_actifs_30j: a.min ? 6 + i : 0, minutes_30j: a.min, appareil_principal: a.min ? (i % 2 ? "ordinateur" : "téléphone") : null, onglet_prefere: a.min ? "matchs" : null, matchs_saison: m.length, f5x5: m.filter((x) => x.format === "5x5").length, f3x3: m.filter((x) => x.format === "3x3").length,
      a_venir: m.filter((x) => x.date_match >= jour(0)).length, km_saison: m.reduce((t, x) => t + x.km_a_r_stats, 0), indemnites_saison: ind, recu_saison: rec, reste_a_recevoir: Math.round((ind - rec) * 100) / 100, en_retard: m.filter((x) => x.statut_paiement === "En retard").length,
      delai_paiement_moyen_j: m.length ? 34 : null, matchs_historique: m.length + 20, saisons: m.length ? 2 : 0, dernier_match_importe: m.length ? m[0].created_at : null }; }) });
  const statsTech = () => ({ genere: iso(now),
    moteurs: A.map((a, i) => { const e = etatMoteur(a, i); return { prenom: a.prenom, statut: a.statut, version: e.version || null, battement: e.battement || null, minutes_depuis_battement: e.battement ? Math.round((now - Date.parse(e.battement)) / 6e4) : null, moteur_relie: a.moteur, ia_mois: e.ia_mois ? e.ia_mois.mois : null, ia_cout_mois: 0.42, carburant_prix: "1.79", adresse_localisee: "true", push_appareils: a.min ? 1 : 0, push_echecs: i === 3 ? 4 : 0, onboarding_fait: a.statut === "actif" }; }),
    matchs: A.map((a) => { const m = mDe(a.id); return { prenom: a.prenom, total: m.length, f5x5: m.filter((x) => x.format === "5x5").length, f3x3: m.filter((x) => x.format === "3x3").length, alertes: 0, annules: m.filter((x) => x.statut === "Annulé").length, warning_general: 1, warning_finance: 1, a_trancher: 0, sans_km: 0, maj_7j: 2, crees_30j: 4, derniere_maj: m.length ? m[0].updated_at : null }; }),
    paiements: A.filter((a) => mDe(a.id).length).map((a) => ({ prenom: a.prenom, du: 600, recu: 420, en_retard: 2, a_verifier: 1, recus: 7 })),
    usage: A.map((a) => ({ prenom: a.prenom, minutes_30j: a.min, jours_actifs_30j: a.min ? 7 : 0, minutes_tel: Math.round(a.min * 0.6), minutes_pc: Math.round(a.min * 0.4), minutes_tablette: 0, derniere: a.min ? iso(now - 5 * 36e5) : null })),
    commandes: [{ action: "synchro", statut: "ok", nombre: 14, delai_moyen_s: 95, derniere: iso(now - 2 * 36e5) }, { action: "diagnostic", statut: "erreur", nombre: 1, delai_moyen_s: null, derniere: iso(now - 30 * 36e5) }],
    tickets: [{ statut: "Ouvert", gravite: "Bloquant", nombre: 1 }, { statut: "Fermé", gravite: "Mineur", nombre: 1 }],
    journal: [{ action: "arbitres.liste", nombre_30j: 140, derniere: iso(now - 36e5) }, { action: "message.envoyer", nombre_30j: 3, derniere: iso(now - 3 * J) }] });
  const analyses = () => ({ genere: iso(now), debut_saison: "2026-07-30",
    payeurs: [{ payeur: "Comité départemental", missions: 18, du: 140, retard_n: 2, retard_eur: 90, delai_moyen: 41, delai_saison: 38, plus_ancien: jour(70), payes: 9 }, { payeur: "Ligue régionale", missions: 15, du: 310.5, retard_n: 2, retard_eur: 120, delai_moyen: 55, delai_saison: null, plus_ancien: jour(64), payes: 6 }, { payeur: "Clubs", missions: 6, du: 0, retard_n: 0, retard_eur: 0, delai_moyen: null, delai_saison: null, plus_ancien: null, payes: 6 }],
    arbitres: A.map((a, i) => ({ user_id: a.id, prenom: a.prenom, statut: a.statut, cree_le: iso(now - (40 - i * 5) * J), inscription: iso(now - (41 - i * 5) * J), premier_match: mDe(a.id).length ? jour(60) : null, premier_ajout: mDe(a.id).length ? iso(now - 39 * J) : null, dernier_ajout: mDe(a.id).length ? iso(now - 2 * J) : null,
      derniere_convoc_match: mDe(a.id).length ? jour(3) : null, prochain_match: mDe(a.id).length ? jour(-4) : null, matchs_saison: mDe(a.id).length, derniere_connexion: a.min ? jour(1) : null, minutes_30j: a.min, dernier_mail: a.moteur ? jour(1) : null, dernier_battement: a.moteur ? iso(now - 6e5) : null,
      mails_traites: a.moteur ? 120 : null, version_moteur: a.moteur ? "b182" : null, ia_mois: a.moteur ? { mois: jour(0).slice(0, 7), reglement: 0.3 } : null, ia_30j: a.moteur ? 0.31 : 0, virements: i, dernier_virement: i ? iso(now - i * 5 * J) : null, tickets: i === 0 ? 1 : 0 })),
    stock: { libre: 12, attribue: A.length, erreur: 1 }, inscriptions_sem: [{ sem: jour(21), n: 1 }, { sem: jour(7), n: 2 }] });
  const services = () => ({ genere: iso(now), db_mo: P.get("services") === "plein" ? 432 : 41.2, storage_mo: 120.5, storage_fichiers: 310, storage_par_bucket: [{ bucket: "import", mo: 80.1, n: 200 }, { bucket: "boutique", mo: 40.4, n: 110 }], comptes: A.length + 1, mau_30j: 4, adresses_reception: 5,
    moteurs_actifs: 4, battements_hier: 1500, ia_cout_mois: 1.92, ia_cout_mois_prec: 3.4, ia_jours: serie(30, (d, i) => ({ jour: d, cout: Math.round((i % 5) * 0.07 * 1000) / 1000 })), plus_grosses_tables: [{ table: "ffbb_rencontres", mo: 21 }, { table: "matchs", mo: 8.2 }] });
  const stock = () => (VIDE ? [] : [...A.filter((a) => a.moteur).map((a, i) => ({ nom: "RT-moteur-" + (10 + i), statut: "attribue", arbitre: a.prenom, attribue_le: iso(now - 30 * J), pret_le: iso(now - 31 * J), erreur: null, cree_le: iso(now - 32 * J) })),
    { nom: "RT-moteur-40", statut: "libre", arbitre: null, attribue_le: null, pret_le: iso(now - 9 * J), erreur: null, cree_le: iso(now - 10 * J) }, { nom: "RT-moteur-41", statut: "erreur", arbitre: null, attribue_le: null, pret_le: null, erreur: "Quota Google dépassé", cree_le: iso(now - 10 * J) }]);
  // REF CLIPS : mêmes familles de compteurs que le logiciel (stats.js), anciens codes compris. ?clips=vide : personne n'a partagé ses mesures.
  const refclips = () => (P.get("clips") === "vide" ? { depuis: jour(30), totaux: { arbitres: 0, arbitres_total: 0 }, jours: [], arbitres: [], compteurs: {}, perf: {}, environnements: {}, erreurs: [] } : { depuis: jour(30), totaux: { arbitres: 3, jours_actifs: 9, minutes: 340, ouvertures: 21, matchs: 6, clips: 88, best: 12, exports: 5, clips_exportes: 40, echecs_export: 1, nouveaux: 1, arbitres_total: 3 },
    jours: serie(10, (d, i) => ({ jour: d, arbitres: 1 + (i % 2), minutes: 20 + i * 3, clips: 5 + i, matchs: i % 2, exports: i % 3 === 0 ? 1 : 0 })),
    arbitres: A.slice(0, 3).map((a, i) => ({ nom: a.prenom + " " + a.nom, niveau: a.niveau, premier: jour(25), dernier: jour(i * 9), jours: 5 - i, minutes: 200 - i * 60, ouvertures: 12, matchs: 4 - i * 2, clips: i === 2 ? 0 : 60 - i * 32, best: 8, exports: i ? 0 : 5, echecs_export: i, version: i ? "2.3.0" : "2.4.0", os: i ? "windows" : "mac", env: { ecran: "1920x1080" } })),
    compteurs: { "cat:FAUTES": 46, "cat:VIOLATIONS": 24, "cat:GESTION": 14, "cat:MECANIQUE": 4, "code:F-AOS": 14, "code:F-DEF-AOS": 9, "code:F-OBS": 12, "code:F-PF": 11, "code:V-MAR": 15, "code:FUM": 9, "code:G-TIR_BUZZ": 8, "code:G-JOU": 6, "code:M-DW": 2, "code:M-AT-BON": 2, "methode:tuile": 52, "methode:recherche": 24, "methode:favori_clavier": 12, "qt:QT1": 14, "qt:QT2": 19, "qt:QT3": 21, "qt:QT4": 34, "prefixe:aucun": 48, "prefixe:CC": 22, "prefixe:INC": 12, "prefixe:IC": 6, "concerne:collegue": 9,
      "match:referee_tracker": 4, "match:libre": 2, "niveau:SENIOR": 5, "niveau:JEUNE": 1, "action:relire_clip": 31, "action:image_par_image": 60, "action:annuler": 7, "action:qt_repere": 16, "modif:duree": 24, "modif:code": 6, "modif:note": 11, "modif:suppression": 5, "reglage:after_8": 2, "reglage:durees_par_theme_true": 1, "qualite:origine": 4, "qualite:leger": 1, "export:echec": 1, "temps:video": 260, "temps:2ecrans": 45, "deux_ecrans:deux": 3, "video:ajout": 7, "video:minutes": 640, "resolution:1080p": 5, "resolution:720p": 2, "rt:connexion": 3, "heure:9": 40, "heure:18": 60, "heure:21": 150, "heure:22": 90 },
    perf: { demarrage: { n: 21, moyenne_ms: 1900, max_ms: 6100 }, chargement_video: { n: 7, moyenne_ms: 2400, max_ms: 9000 }, export: { n: 5, moyenne_ms: 28200, max_ms: 95000 }, export_par_clip: { n: 5, moyenne_ms: 3500, max_ms: 11000 } }, environnements: { version: { "2.4.0": 1, "2.3.0": 2 }, os: { mac: 1, windows: 2 } },
    erreurs: [{ message: "ffmpeg: code 1", lieu: "export", n: 1, arbitres: 1, dernier: jour(3), version: "2.3.0", os: "windows" }] });
  const refclipsDl = () => ({ versions: [{ version: "2.4.0", le: jour(1), fichiers: [{ nom: "REF-CLIPS-2.4.0-mac.dmg", n: 5 }, { nom: "REF-CLIPS-2.4.0-linux.AppImage", n: 4 }] }, { version: "2.0.1", le: jour(36), fichiers: [{ nom: "REF-CLIPS-2.0.1-mac.dmg", n: 21 }, { nom: "REF-CLIPS-2.0.1-windows.exe", n: 19 }] }] });
  const refclipsCo = () => A.slice(0, 5).map((a, i) => ({ nom: a.nom + " " + a.prenom, jours30: 12 - i * 2, version: i % 2 ? null : "2.5.0", systeme: i % 2 ? null : "darwin", partage: i < 2, premiere: iso(now - (30 - i) * J), derniere: iso(now - i * J) }));
  const SIGNAL = VIDE ? [] : [{ id: 3, cree_le: iso(now - 2 * J), type: "bug", message: "L'export plante sur une vidéo de 2 h.", contexte: { version: "2.0.1" }, statut: "nouveau", email: email(A[1]), nom: A[1].prenom + " " + A[1].nom }];
  const kpi = () => ({ ok: true, genere: iso(now), saison: SAISON, franchise: { pass: 47100, plafond: 6280, annee: 2026 },
    app: { comptes: A.length, comptes_30j: 2, suspendus: 0, confirmes: A.length - 1, jamais_connectes: 2, dau: 1, wau: 3, mau: 4, actifs_90j: 4, stickiness: 25, wau_mau: 75, minutes_7j: 120, minutes_30j: 523, minutes_moy_actif_30j: 130, sessions_30j: 210, jours_actifs_moy: 9.5,
      appareils_30j: { tel: 310, pc: 190, tab: 23 }, jours_semaine: [40, 60, 55, 70, 90, 120, 88], heures_derniere_activite: Array.from({ length: 24 }, (_, h) => h % 5), serie_60j: serie(60, (d, i) => ({ jour: d, actifs: i % 4, minutes: (i % 6) * 7 })), decrocheurs: 1 },
    arbitres: { liste: [] }, qualite: { doublons_uid: 0, matchs_alerte_format: 3, indicateurs: [{ lib: "Matchs sans km", n: 0, pct: 0, aide: "frais de route faux" }, { lib: "Indemnité à 0 €", n: 2, pct: 3.1, aide: "argent attendu faux" }, { lib: "Alertes à traiter", n: 5, pct: 12.5, pct_recent: 6, pct_avant: 15, exemples: [{ user_id: "00000000-0000-4000-9000-000000000001", prenom: "Zoé", date: "2026-12-12", rencontre: "CLUB A – CLUB B" }], aide: "visibles dans l'onglet Alertes des arbitres" }], moteurs_maj_anciennes: 1 } });

  /* ---------- Réponses de la fonction « admin » ---------- */
  const ok = (o) => Object.assign({ ok: true }, o || {});
  const envois = [];
  /* b304 : offres, parrainage et bascule (?offres=oui). Données inventées ; mêmes réponses que retours/serveur/arbitres.ts. */
  const OFFRES = [["MERCI-7K2Q", "pourcent", 20, 3, "pro", "mois", [0, 3], "2026-11-01", "2027-06-30", null, true, [0], 297], ["RENTREE", "montant", 500, 1, null, "saison", [], null, "2026-10-31", 50, true, [1, 2, 4], 1500], ["MOIS-OFFERT", "mois", 1, 1, null, "mois", [], "2027-01-10", null, 100, true, [], 0]]
    .map(([code, type, valeur, duree_mois, formule, periode, pour, debut, fin, max_usages, actif, u, cout]) => ({ code, type, valeur, duree_mois, formule, periode, pour: pour.map((i) => ARB[i].id), debut, fin, max_usages, actif, utilises: u.map((i) => ARB[i].id), cout, cree_le: iso(now - 20 * J) }));
  let bascule = null; const geles = [];
  const PARR = ["valide", "paye", "inscrit", "refuse"].map((etat, i) => ({ id: i + 1, parrain: ARB[i > 2 ? 1 : 0].id, filleul: ARB[i + 1].id, saison: SAISON, etat, motif: etat === "refuse" ? "meme_carte" : null, recompense: etat === "valide" ? "mois" : null, recompense_appliquee: etat === "valide", cree_le: iso(now - (40 - i * 5) * J), eligible_le: etat === "paye" ? iso(now + 6 * J) : null }));
  function offresFausses(b) {
    const o = OFFRES.find((x) => x.code === b.code);
    switch (b.action) {
      case "offres.liste": return ok({ installe: true, data: OFFRES });
      case "offres.bilan": return ok({ remises_boutique: 1240, remises_abonnements: 1799, mois_offerts: 4194, parrainage: 499, vente_ouverte_le: null });
      case "offres.enregistrer": { if (b.nouveau && o) return { ok: false, error: "Ce code existe déjà", _status: 409 }; const { action, nouveau, ...n } = b; if (o) Object.assign(o, n); else OFFRES.unshift(Object.assign({ utilises: [], cout: 0, cree_le: iso(now) }, n)); return ok({ code: b.code }); }
      case "codes.envoyer": { const ids = b.a || [], n = Math.max(0, ids.length - 1); return ok(b.compter ? { total: n, noms: ids.slice(1).map((i) => (ARB.find((a) => a.id === i) || {}).email || "?").map((m) => m.split(".")[0]), ecartes: { refus: ids.length ? 1 : 0, deja: 0, plein: 0, suspendu: 0 } } : b.test ? { test: true } : { envoyes: n, echecs: [], reste: 0 }); }
      case "offres.activer": o.actif = b.actif; return ok();
      case "parrainage.liste": return ok({ installe: true, actif: P.get("parrainage") === "actif", mails: false, points: false, data: PARR, soldes: { [ARB[0].id]: { gagnes: 520, solde: 420 }, [ARB[1].id]: { gagnes: 60, solde: 60 } }, recompenses: [], geles });
      case "parrainage.geler": { const i = geles.findIndex((g) => g.user_id === b.user_id); if (i >= 0) geles.splice(i, 1); if (b.gele) geles.push({ user_id: b.user_id, motif: b.motif, le: iso(now) }); return ok({ arretes: 0 }); }
      case "bascule.lire": return ok({ valeur: bascule });
      case "bascule.enregistrer": bascule = { date: b.date, choix: b.choix }; return ok();
    }
  }
  let qontoEtat = P.get("qonto") || "";
  function actionAdmin(b) {
    const a = b.action, uid = b.user_id;
    if (P.get("offres") === "oui") { const x = offresFausses(b); if (x) return x; }   // sans ce paramètre : serveur pas encore à jour, « Action inconnue »
    switch (a) {
      case "arbitres.liste": case "overview": return ok({ data: ARB });
      // b304 — question du trimestre : ?satisfaction=ancien = serveur sans le module (« Action inconnue »)
      case "satisfaction.lire": if (P.get("satisfaction") === "ancien") return { ok: false, error: "Action inconnue", _status: 400 };
        return ok(VIDE ? { installe: true, trimestres: [], commentaires: [] } : { installe: true, trimestres: [{ t: "2026-T2", n: 6, moyenne: 7.2, notes: [0, 0, 0, 0, 0, 1, 1, 1, 2, 1, 0] }, { t: "2026-T3", n: 9, moyenne: 7.9, notes: [0, 0, 0, 0, 0, 1, 1, 1, 2, 3, 1] }, { t: "2026-T4", n: 12, moyenne: 8.3, notes: [0, 0, 0, 1, 0, 0, 1, 1, 3, 3, 3] }],
          commentaires: [{ t: "2026-T4", note: 10, texte: "Les indemnités en retard se voient tout de suite.", le: "2026-12-01" }, { t: "2026-T4", note: 3, texte: "Le <b>calendrier</b> met trop de temps à s'ouvrir sur mon vieux téléphone, surtout le samedi matin quand je pars.", le: "2026-11-22" }] });
      case "arbitre.fiche": { const x = ARB.find((y) => y.id === uid); if (!x) return { ok: false, error: "Utilisateur introuvable", _status: 404 };
        const m = mDe(uid).filter((y) => !b.saison || y.saison === b.saison);
        return ok({ user: { id: x.id, email: x.email, cree: x.cree, derniere_connexion: x.derniere_connexion, banni: false, invite: x.invite, mfa: x.mfa }, profil: x.profil, matchs: m,
          alertes: { total: 2, non_traitees: 1, par_type: { "Collègue absent de la convocation": 1, "Indemnité différente du barème": 1 }, infos: 1, regler: 1, avant: 0 },
          tickets: TICKETS.filter((t) => t.user_id === uid), push: x.appareils ? [{ id: 1, appareil: "iPhone", last_ok: iso(now - J), echecs: 0, created_at: iso(now - 20 * J) }] : [],
          consentements: [{ version: "v11", accepte_le: iso(now - 20 * J) }], inscription: INSCRIPTIONS.find((i) => i.user_id === uid) || null, evaluations: 3, saisons: m.length ? [SAISON, "2025/2026"] : [] }); }
      case "user.matchs": return ok({ data: mDe(uid) });
      case "alertes.liste": return ok({ data: avecAlerte.filter((m) => m.user_id === uid).map((m) => ({ uid: m.uid, date: m.date_match, heure: m.heure_rdv, format: m.format, libelle: m.libelle_competition, rencontre: m.recevant + " – " + m.visiteur_evenement, paiement: m.statut_paiement, section: section(m), titre: "Alerte", alertes: [m.warning_general, m.warning_finance].filter(Boolean), traitee: false })) });
      case "alertes.traiter": return ok({ n: (b.uids || []).length || 1, moteur: true });
      case "alertes.global": return alertesGlobal();
      case "paiements.global": return paiementsGlobal();
      case "paiements.solder": return b.compter ? ok({ n: 3, total: 152.5 }) : ok({ n: 3 });
      case "matchs.avenir": return ok({ data: MATCHS.filter((m) => m.date_match >= jour(0) && m.date_match <= jour(-(b.jours || 14)) && !/annul/i.test(m.statut)).map((m) => Object.assign({ prenom: prenomDe(m.user_id) }, m)).sort((x, y) => x.date_match.localeCompare(y.date_match)) });
      // b285 — ?central=oui : les deux premiers arbitres sont servis par le moteur central ; ?central=tous : tout le monde ; ?central=panne : un mail bloqué
      case "moteur.central": { const c = P.get("central"), nb = c === "tous" ? A.filter((x) => x.moteur).length : c ? 2 : 0;
        return ok({ modes: { reel: nb, ombre: c ? 0 : 1 }, manque: c ? [] : ["mc_taches_bilan", "mc_agenda_etat"], bilan: { recus: c ? 14 : 3, traites: c ? 13 : 3, en_attente: c ? 1 : 0, bloques: c === "panne" ? 1 : 0, abandonnes: 0, mis_de_cote: c ? 2 : 0 },
          taches: c ? { en_file: 0, abandonnees: 0 } : null, agenda: c ? { en_attente: c === "panne" ? 3 : 0 } : null }); }
      case "moteurs.liste": return ok({ data: A.filter((x) => x.moteur).map((x) => { const i = A.indexOf(x), mc = estMC(x), e = etatMoteur(x, i), bat = Math.round((now - Date.parse(e.battement)) / 6e4);
        return { central: !!mc, user_id: x.id, prenom: x.prenom, nom: x.nom, statut: x.statut, reception: x.prenom.toLowerCase() + "@recu.example", etat: e, battement_min: bat, sante: bat <= 30 ? "ok" : bat <= 180 ? "lent" : "arrete", commandes: { attente: 0, erreur: i === 2 ? 1 : 0, ok: 5 }, convocations_30j: mDe(x.id).length }; }) });
      case "usage.detail": { const jours = {}, par = {}, sem = [0, 0, 0, 0, 0, 0, 0];
        ARB.forEach((x) => x.usage.par_jour.forEach((p) => { const Jr = (jours[p.jour] = jours[p.jour] || { jour: p.jour, minutes: 0, tel: 0, pc: 0, tab: 0, utilisateurs: 0 }); Jr.minutes += p.minutes; Jr.tel += p.tel; Jr.pc += p.pc; Jr.utilisateurs++;
          const U = (par[x.id] = par[x.id] || { user_id: x.id, prenom: x.profil.prenom, minutes: 0, tel: 0, pc: 0, tab: 0, jours: 0, derniere: null }); U.minutes += p.minutes; U.tel += p.tel; U.pc += p.pc; U.jours++; U.derniere = iso(now - 5 * 36e5);
          sem[(new Date(p.jour + "T12:00:00Z").getUTCDay() + 6) % 7] += p.minutes; }));
        return ok({ jours: Object.values(jours).sort((x, y) => x.jour.localeCompare(y.jour)), par_arbitre: Object.values(par).sort((x, y) => y.minutes - x.minutes), semaine: sem }); }
      case "commandes.liste": return ok({ data: [{ id: 91, action: "synchro", params: {}, statut: "ok", resultat: { matchs: 2 }, cree: iso(now - 36e5), traite: iso(now - 35e5) }] });
      case "commande.creer": return ok({ id: 92 });
      case "commande.annuler": case "communications.reinscrire": case "user.suspendre": case "user.reactiver": case "user.lien": case "inscription.moteur": case "inscription.rejeter": case "inscription.route_ok":
      case "note.supprimer": case "bareme_propose.statut": case "code.regenerer": return ok({ communications: { offres: true, whatsapp: true, bilan: true, rappel: true } });
      case "communications.retirer": return ok({ communications: { offres: false, whatsapp: false, bilan: true, rappel: true } });
      case "profil.set": case "fonctions.set": return ok({ moteur: true });
      case "user.creer": case "user.inviter": return ok({ user_id: "00000000-0000-4000-8000-0000000000ff" });
      case "user.supprimer": return ok({ supprime: { matchs: 10 } });
      case "inscriptions.liste": return ok({ data: INSCRIPTIONS });
      case "inscription.accepter": return ok();
      case "config.get": return ok({ data: CONFIG, historique: CFG_HIST, cles: CLES_CFG });   // b205 : toutes les lignes, comme le vrai serveur
      case "config.set": return configSet(b);
      // Qonto SIMULÉ : ?qonto=oui (relié), ?qonto=cles (clés posées, accord à donner), ?qonto=panne (illisible) ; sinon pas de clé. « Relier » et « Couper » changent l'état en mémoire.
      case "compta.qonto.lien": return ok({ url: "https://oauth.qonto.com/oauth2/auth?state=qonto-banc" });
      case "compta.qonto.relier": if (b.code !== "bon") return { ok: false, error: "QONTO_A_RELIER", _status: 502 }; qontoEtat = "oui"; return ok();
      case "compta.qonto.couper": qontoEtat = "cles"; return ok({ revoque: true });
      case "compta.qonto": { if (qontoEtat === "panne") return { ok: false, error: "QONTO_INJOIGNABLE", _status: 502 }; if (qontoEtat !== "oui") return ok({ actif: false, cles: qontoEtat === "cles" });
        const M = [["VIR STRIPE PAYMENTS EUROPE", 6430, 8, "income"], ["Papeterie du Centre, commande de matériel de bureau et d'étiquettes", -1290, 3, "card"], ["Abonnement Qonto", -1080, 12, "qonto_fee"]].concat(DEPENSES.filter((d) => d.montant && d.le).slice(0, 4).map((d) => ["PRLV " + d.quoi, -Math.round(d.montant), Math.max(0, Math.round((now - Date.parse(d.le)) / J) - 1), "direct_debit"]));
        return ok({ actif: true, relie_le: iso(now - 9 * J), comptes: [{ nom: "Compte principal", solde: 124050 }], solde: 124050, le: iso(now), mouvements: M.map(([lib, v, j, genre]) => ({ lib, v, genre, le: iso(now - j * J).slice(0, 10) })).filter((x) => x.le >= b.du && x.le <= b.au).sort((x, y) => y.le.localeCompare(x.le)) }); }
      case "compta.pennylane.envoyer": {   // b249 — envoi SIMULÉ : ?pennylane=oui = clé posée ; rien ne part nulle part
        const cle = P.get("pennylane") === "oui", apple = P.get("apple") === "non" ? [] : [{ mois: String(b.du).slice(0, 7), n: 4, total: 79.96 }], dep = DEPENSES.filter((d) => d.montant && d.pdf_url && d.statut !== "a_verifier").map((d) => ({ id: d.id, le: d.le, quoi: d.quoi, montant: d.montant, fournisseur: d.fournisseur }));
        const res = { essai: b.essai !== false, apple, depenses: dep, apple_vue: P.get("apple") !== "non", depenses_sans_pdf: DEPENSES.filter((d) => d.montant && !d.pdf_url).length, cle };
        if (b.essai !== false) return ok(res);
        if (!cle) return { ok: false, error: "Pennylane n'est pas branché : pose la clé PENNYLANE_API_KEY dans Supabase", _status: 400 };
        return ok(Object.assign(res, { faits: apple.map((a) => ({ quoi: "Ventes App Store " + a.mois, etat: "cree", id: 501 })).concat(dep.map((d) => ({ quoi: d.quoi, etat: "cree", id: 900 + d.id }))) })); }
      case "compta.pennylane": {   // b231 (D32) — Pennylane SIMULÉ : ?pennylane=oui (actif), ?pennylane=panne (erreur), sinon pas de clé
        const PL = P.get("pennylane"); if (PL === "panne") return { ok: false, error: "PENNYLANE_429", _status: 502 }; if (PL !== "oui") return ok({ actif: false });
        const L = livreBanc(b.du, b.au).csv.split("\r\n").slice(1).filter((l) => /^\d/.test(l)).map((l) => { const c = l.split(";"); return { date: c[0], reference: c[1].replace(/^F-/, "PL-F-").replace(/^AV-/, "PL-AV-"), client: c[2], nature: c[3], montant: Number(c[4].replace(",", ".")), pdf: "https://app.pennylane.com/banc.pdf" }; });
        return ok({ actif: true, lignes: L }); }
      // b283 : comme le serveur, le banc refuse d'ouvrir une vente tant que « Prêt à vendre » dit non (?pret=oui, ou ?pret=boutique pour la boutique seule)
      case "paiement.vente.set": { if (typeof b.actif !== "boolean") return { ok: false, error: "Indique actif : true ou false", _status: 400 };
        if (b.actif && !VENTE_ABO.actif && P.get("pret") !== "oui") return { ok: false, error: "Ouverture refusée : « Prêt à vendre » ne donne pas encore son accord pour les abonnements", _status: 409 };
        VENTE_ABO.actif = b.actif; return ok({ actif: b.actif }); }
      case "boutique.config.set": { if (b.actif === true && ((CONFIG.find((r) => r.cle === "pub.boutique") || {}).valeur || {}).actif !== true && !["oui", "boutique"].includes(P.get("pret"))) return { ok: false, error: "Ouverture refusée : « Prêt à vendre » ne donne pas encore son accord pour la boutique", _status: 409 };
        let c = CONFIG.find((r) => r.cle === "pub.boutique"); if (!c) CONFIG.push(c = { cle: "pub.boutique", valeur: {}, maj_le: iso(now) }); if (typeof b.actif === "boolean") c.valeur = { ...c.valeur, actif: b.actif }; window.__banqueBoutique.admin(a, b); return ok({ ok: true }); }
      case "compta.depenses.liste": return CFG_MODE === "ancien" ? { ok: false, error: "Action inconnue", _status: 400 } : ok({ data: DEPENSES.slice().sort((x, y) => y.le.localeCompare(x.le)) });   // b213
      // 26/12/2026 (lot 3) — facture d'abord : lecture SIMULÉE (?lecture=non = illisible), rien n'est gardé.
      case "compta.piece.lire": { if (P.get("compta") === "ancien") return { ok: false, error: "Action inconnue", _status: 400 }; if (!/^JVBER/.test(b.pdf || "")) return { ok: false, error: "Ce fichier n'est pas un PDF.", _status: 400 }; const sha256 = String(b.pdf.length).padStart(64, "0"), deja = DEPENSES.find((d) => d.sha256 === sha256 && d.statut !== "annule");
        return ok({ sha256, deja: deja ? { id: deja.id, le: deja.le, quoi: deja.quoi } : null, lue: P.get("lecture") !== "non", lu: P.get("lecture") === "non" ? { note: "Lecture impossible." } : { montant: 1290, le: jour(1), fournisseur: "Boutique Exemple", quoi: "Fournitures de bureau", cat: "Matériel", piece: "F-2026-88" } }); }
      case "compta.depenses.ajouter": { if (!/^[0-9a-f]{64}$/.test(b.sha256 || "")) return { ok: false, error: "Une dépense s'enregistre avec sa facture.", _status: 400 }; if (!/^\d{4}-\d{2}-\d{2}$/.test(b.le) || !b.quoi || !Number.isInteger(b.montant) || !b.montant) return { ok: false, error: "Montant invalide", _status: 400 };
        const d = { id: Date.now(), le: b.le, quoi: b.quoi, cat: b.cat, montant: b.montant, mode: b.mode || "Carte bancaire", fournisseur: b.fournisseur, piece: b.piece, sha256: b.sha256, justificatif: b.justificatif === true, statut: "ok", source: "main" }; DEPENSES.push(d); return ok({ id: d.id }); }
      case "compta.depenses.joindre": { const d = DEPENSES.find((x) => x.id === Number(b.id)); if (!d) return { ok: false, error: "Dépense introuvable", _status: 404 }; d.sha256 = String(b.pdf.length).padStart(64, "0"); return ok(); }
      case "compta.piece.lien": return ok({ url: "https://banc.supabase.co/storage/v1/object/sign/piece-" + b.id + ".pdf" });
      case "compta.cloture.liste": return ok({ data: FIGES.filter((x) => x.an === b.an) });
      case "compta.cloture.figer": { if (b.an >= new Date().getFullYear()) return { ok: false, error: "Cette année n'est pas finie.", _status: 400 }; if (FIGES.some((x) => x.an === b.an && x.doc === b.doc)) return { ok: false, error: "Ce document est déjà figé.", _status: 409 }; FIGES.push({ an: b.an, doc: b.doc, chemin: "clotures/" + b.an + "/" + b.doc + ".pdf", le: iso(Date.now()) }); return ok(); }
      case "compta.api.liste": return ok({ cles: CLES_API });
      case "compta.api.creer": CLES_API.unshift({ id: CLES_API.length + 1, nom: b.nom, cree_le: iso(Date.now()), revoquee_le: null, derniere_le: null, appels: 0 }); return ok({ cle: "rtc_CLE-INVENTEE-DU-BANC" });
      case "compta.api.revoquer": CLES_API.find((c) => c.id === b.id).revoquee_le = iso(Date.now()); return ok();
      case "compta.depenses.corriger": { const d = DEPENSES.find((x) => x.id === Number(b.id)); if (!d) return { ok: false, error: "Dépense introuvable", _status: 404 }; if (!Number.isInteger(b.montant) || !b.montant) return { ok: false, error: "Montant invalide", _status: 400 }; Object.assign(d, { le: b.le, quoi: b.quoi, cat: b.cat, montant: b.montant, mode: b.mode || "Carte bancaire", fournisseur: b.fournisseur || null, piece: b.piece || null, justificatif: b.justificatif === true, statut: "ok", note: null }); return ok(); }   // b234
      case "compta.depenses.supprimer": { const i = DEPENSES.findIndex((d) => d.id === Number(b.id)); if (i < 0 || DEPENSES[i].statut === "annule") return { ok: false, error: "Dépense introuvable ou déjà annulée", _status: 404 }; DEPENSES[i].statut = "annule"; return ok(); }   // b277 : annulée, plus effacée
      case "secrets.etat": return secretsEtat();
      case "baremes_proposes.liste": return ok({ data: VIDE ? [] : [{ id: 4, user_id: A[2].id, cd: "cd57", ligue: "lrgeb", parts: { Loisir: 19, "U13": 21 }, delai_cd: 30, delai_ligue: 45, commentaire: "Barème voté en juin", statut: "a_valider", maj: iso(now - 3 * J), profil: { user_id: A[2].id, prenom: A[2].prenom, nom_ffbb: A[2].nom } }] });
      case "tickets.liste": return ok({ data: TICKETS.filter((t) => !uid || t.user_id === uid) });
      case "ticket.repondre": return ok({ prevenu: true });
      // b236 — lot A : adresse de connexion, export RGPD, renvoi de facture (rien ne part vraiment)
      // b237 — fournisseurs, facture ↔ achat, pilotage OTM (INVENTÉS)
      // b241 — bons fournisseurs (INVENTÉS) : un bon à commander, un bon reçu avec facture d'un autre montant.
      case "erp.bons.liste": return ok({ data: BONS.map((x) => Object.assign({}, x, { fournisseurs: FOURN.find((f) => f.id === x.fournisseur_id) || null })) });
      case "erp.bon.preparer": { const f = FOURN.find((x) => x.nom.toLowerCase() === String(b.fournisseur || "").replace(/\s*\(.*\)\s*$/, "").toLowerCase());
        if (!f) return { ok: false, error: "Fournisseur « " + b.fournisseur + " » absent de la liste : crée-le dans Achats > Fournisseurs.", _status: 400 };
        const id = BONS.length + 10, numero = "ACH-2026-" + String(id).padStart(4, "0");
        BONS.unshift({ id, numero, fournisseur_id: f.id, statut: "a_commander", date_limite: b.date_limite, factures: [], erp_bon_lignes: (b.lignes || []).map((l, i) => ({ id: id * 100 + i, variante_id: (VARS.find((v) => v.article_id === l.article && v.couleur === l.couleur && v.taille === l.taille) || {}).id, qte: l.qte, prix_unitaire: l.prix, items: l.items,
          erp_variantes: { code: "ART-" + String(i + 1).padStart(5, "0"), couleur: l.couleur, taille: l.taille, article_id: l.article, erp_articles: { nom: l.article, ref_fournisseur: "K239" } } })) });
        return ok({ id, numero }); }
      case "erp.bon.maj": { const x = BONS.find((y) => y.id === b.id); if (!x) return { ok: false, error: "Bon introuvable", _status: 404 };
        Object.assign(x, { statut: b.statut }, b.statut === "commande" ? { commande_le: new Date().toISOString(), ref_fournisseur: b.ref_fournisseur, total: b.total, ancien_achat_id: b.ancien_achat_id } : {});
        let pc = 0; if (b.statut === "recu") for (const l of x.erp_bon_lignes) for (const it of l.items || []) if (window.__banqueBoutique.admin("boutique.ligne", { session: it.session, i: it.i, op: "recu" }).ok) pc++;   // comme le vrai serveur
        return ok(pc ? { pieces_clients: pc } : {}); }
      // b242 — stock (INVENTÉ) : variantes, mouvements, réception
      case "erp.stock.liste": return ok({ data: VARS });
      case "erp.mouvements.liste": return ok({ data: MVTS.slice().reverse() });
      case "erp.mouvement.ajouter": { const v = VARS.find((x) => x.id === b.variante_id); if (!v) return { ok: false, error: "Variante introuvable", _status: 404 }; if (!b.note) return { ok: false, error: "Dis pourquoi en une phrase", _status: 400 };
        v.qte += b.qte; MVTS.push({ id: MVTS.length + 1, le: new Date().toISOString(), qte: b.qte, type: b.type, note: b.note, erp_variantes: v }); return ok({ id: MVTS.length }); }
      case "erp.article.maj": { VARS.filter((v) => v.article_id === b.id).forEach((v) => Object.assign(v.erp_articles, { type: b.type, seuil: b.seuil, a_la_commande: b.a_la_commande })); return ok(); }
      case "erp.reception.enregistrer": { const x = BONS.find((y) => y.id === b.bon_id); if (!x || !["commande", "recu_partiel"].includes(x.statut)) return { ok: false, error: "Ce bon n'attend pas de livraison", _status: 400 };
        let ec = 0; (b.lignes || []).forEach((r) => { const l = x.erp_bon_lignes.find((y) => y.id === r.ligne_id); l.recu = (l.recu || 0) + r.ok; ec += r.manquant + r.abime + r.erreur;
          const v = VARS.find((y) => y.code === l.erp_variantes.code); if (v && r.ok) { v.qte += r.ok; MVTS.push({ id: MVTS.length + 1, le: new Date().toISOString(), qte: r.ok, type: "reception", doc: x.numero, erp_variantes: v }); } });
        const complet = x.erp_bon_lignes.every((l) => (l.recu || 0) >= l.qte); x.statut = complet ? "recu" : "recu_partiel"; return ok({ numero: "REC-2026-0001", complet, ecarts: ec }); }
      // b243 — ordres de fabrication (INVENTÉS, créés au banc depuis les pièces reçues)
      case "erp.of.liste": return ok({ data: OFS });
      case "erp.of.creer": { const crees = []; (b.pieces || []).forEach((x) => { if (OFS.some((o) => o.session === x.session && o.piece === x.piece && o.statut !== "rebut")) return;
          const o = { id: OFS.length + 1, numero: "OF-2026-" + String(OFS.length + 1).padStart(4, "0"), session: x.session, piece: x.piece, design: x.design, statut: "a_floquer", erp_variantes: { code: "ART-00042", couleur: x.couleur, taille: x.taille, qte: 0, article_id: x.article, erp_articles: { nom: x.article } } };
          OFS.push(o); crees.push(o); }); return ok({ crees }); }
      case "erp.of.etape": { const o = OFS.find((x) => x.id === b.id); if (!o) return { ok: false, error: "Ordre introuvable", _status: 404 }; if (["fini", "rebut"].includes(o.statut)) return { ok: false, error: "Ordre déjà terminé", _status: 400 };
        o.statut = b.statut; o.note = b.note; let nouveau = null;
        if (b.statut === "rebut") { nouveau = Object.assign({}, o, { id: OFS.length + 1, numero: "OF-2026-" + String(OFS.length + 1).padStart(4, "0"), statut: "a_floquer", remplace_of: o.id, note: null }); OFS.push(nouveau); }
        return ok({ nouveau }); }
      // b244 — colis (INVENTÉS au banc)
      case "erp.colis.liste": return ok({ data: COLIS.slice().reverse() });
      case "erp.colis.creer": { const d = COLIS.find((k) => k.session === b.session && k.statut !== "retour"); if (d) return ok({ id: d.id, numero: d.numero, existait: true });
        const k = { id: COLIS.length + 1, numero: "COL-2026-" + String(COLIS.length + 1).padStart(4, "0"), session: b.session, statut: "a_preparer", erp_colis_pieces: [] }; COLIS.push(k); return ok({ id: k.id, numero: k.numero }); }
      case "erp.colis.maj": { const k = COLIS.find((x) => x.id === b.id); if (!k) return { ok: false, error: "Colis introuvable", _status: 404 };
        const S2 = { a_preparer: ["prepare"], prepare: ["etiquete", "a_preparer"], etiquete: ["remis"] }; if (!(S2[k.statut] || []).includes(b.statut)) return { ok: false, error: "Étape impossible : " + k.statut + " → " + b.statut, _status: 400 };
        Object.assign(k, { statut: b.statut }, b.poids_g != null ? { poids_g: b.poids_g } : {}, b.transporteur ? { transporteur: b.transporteur, suivi: b.suivi } : {}); return ok(); }
      case "erp.bon.montant": { const x = BONS.find((y) => y.id === b.id); if (!x) return { ok: false, error: "Bon introuvable", _status: 404 }; x.total = b.total; return ok(); }
      case "erp.variante.maj": { const v = VARS.find((x) => x.id === b.id); if (!v) return { ok: false, error: "Variante introuvable", _status: 404 }; v.seuil = b.seuil; return ok(); }   // 30/12 (boutique.ts)
      case "fournisseurs.qualite": return ok({ data: VIDE ? [] : [{ fournisseur_id: 4, ok: 23, manquant: 1, abime: 1, erreur: 0 }] });
      case "fournisseurs.liste": return ok({ data: FOURN.slice().sort((x, y) => x.nom.localeCompare(y.nom)) });
      case "fournisseurs.set": { if (!String(b.nom || "").trim()) return { ok: false, error: "Nom obligatoire", _status: 400 }; if (FOURN.some((f) => f.nom === b.nom && f.id !== b.id)) return { ok: false, error: "Ce fournisseur existe déjà", _status: 400 };
        if (b.id) Object.assign(FOURN.find((f) => f.id === b.id), b); else FOURN.push(Object.assign({}, b, { id: FOURN.length + 100 })); return ok({ id: b.id || FOURN.length + 99, conditions: true }); }
      case "fournisseurs.supprimer": FOURN.splice(FOURN.findIndex((f) => f.id === b.id), 1); return ok();
      case "compta.depenses.lier": { const d = DEPENSES.find((x) => x.id === b.id); if (!d) return { ok: false, error: "Dépense introuvable", _status: 404 }; d.achat_id = b.achat_id; return ok(); }
      case "otm.analyse": return P.get("logiciels") === "ancien" ? { ok: false, error: "Action inconnue", _status: 400 } : ok({ n: 5, comites: [{ l: "CD67", v: 3 }, { l: "CD68", v: 2 }], regularite: [{ l: "8 jours ou plus", v: 2 }, { l: "3 à 7 jours", v: 1 }, { l: "1 ou 2 jours", v: 1 }, { l: "Jamais ce mois", v: 1 }], profil: { n: 5, role: 2, niveau: 1, telephone: 4, zone: 5 },
        saison: { matchs: 21, roles: [{ l: "Chronométreur", v: 14 }, { l: "Marqueur", v: 5 }, { l: "Aide-marqueur", v: 2 }], niveaux: [{ l: "Départemental", v: 17 }, { l: "Régional", v: 4 }], categories: [{ l: "Séniors", v: 15 }, { l: "U15", v: 4 }, { l: "U13", v: 2 }], clubs: [{ l: "CLUB A", v: 6 }, { l: "CLUB C", v: 3 }], jours: [0, 0, 1, 0, 2, 11, 7], indemnites: 420, sans_indemnite: 6 },
        ecrans: [{ onglet: "matchs", visites: 41, minutes: 60, utilisateurs: 4 }, { onglet: "paiements", visites: 22, minutes: 35, utilisateurs: 3 }, { onglet: "accueil", visites: 19, minutes: 12, utilisateurs: 4 }, { onglet: "contacts", visites: 2, minutes: 1, utilisateurs: 1 }] });
      case "refclips.telechargements": return P.get("logiciels") === "ancien" ? { ok: false, error: "Action inconnue", _status: 400 } : ok(refclipsDl());
      case "otm.stats": return ok({ officiels: { arbitre: 3, otm: 1, "les-deux": 1, sans_role: 1 }, niveaux_otm: { "Départemental": 1, "Régional": 1 }, matchs_otm: 21, matchs_otm_30j: 4, avant: { matchs_otm_30j: 3 }, par_mois: Array.from({ length: 12 }, (_, i) => ({ mois: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + i - 11, 1)).toISOString().slice(0, 7), matchs: [2, 3, 1, 0, 0, 1, 4, 5, 3, 4, 3, 4][i] })), argent_otm: { attendu: 60, retard: 25 }, a_venir: ["OTM - Chronométreur", "OTM - Marqueur", "OTM - Chronométreur"].map((mon_role, i) => ({ uid: "otm" + i, user_id: A[i].id, prenom: (A[i].profil || {}).prenom, nom: (A[i].profil || {}).nom_ffbb, date_match: new Date(Date.now() + (i + 2) * 864e5).toISOString().slice(0, 10), heure_rdv: "19:30", recevant: i ? "CLUB A" : "CLUB C", visiteur_evenement: "CLUB B", ville: "Strasbourg", mon_role })), comptes: A.length });
      case "comptes.fusionner": { const d = A.find((x) => x.id === b.doublon), g = A.find((x) => x.id === b.garder); if (!d || !g || d === g) return { ok: false, error: "Comptes invalides", _status: 400 };   // b236
        const attendu = "FUSIONNER " + d.prenom, rap = { essai: b.essai !== false, tables: { matchs: { deplaces: 12, conflits: 1 }, commandes_moteur: { deplaces: 3, conflits: 0 }, consentements: { deplaces: 0, conflits: 1 } } };
        if (b.essai !== false) return ok({ essai: true, rapport: rap, attendu, fichiers: 2, moteur_doublon: true, garder: g.email, doublon: d.email });
        if (b.confirmation !== attendu) return { ok: false, error: "Confirmation incorrecte : saisir exactement « " + attendu + " »", _status: 400 };
        A.splice(A.indexOf(d), 1); envois.push({ action: "fusion", doublon: d.email }); return ok({ essai: false, rapport: rap, fichiers_deplaces: 2, garder: g.email, doublon: d.email }); }
      case "site.verifier_prix": return ok({ pages: [{ page: "/tarifs.html", absents: (b.prix || []).filter((x) => !["2,49", "19,99", "4,99", "39,99", "6,99", "55,99", "3,99", "31,99"].includes(x)) }, { page: "/cgv.html", absents: (b.prix || []).filter((x) => !["2,49", "19,99", "4,99", "39,99", "6,99", "55,99", "3,99", "31,99", "34,99"].includes(x)) }] });   // b236 : site inventé
      case "compta.archives": return ok(VIDE ? { livres: [], pieces: {} } : { livres: [{ chemin: "livres/" + b.an + "/livre-des-recettes-" + b.an + "-11.csv", taille: 2300 }, { chemin: "livres/" + b.an + "/livre-des-recettes-" + b.an + "-T3.csv", taille: 5100 }], pieces: { "11": [{ chemin: "pieces/" + b.an + "/11/facture-RT-1.pdf", taille: 40000 }, { chemin: "pieces/" + b.an + "/11/facture-F-1003.pdf", taille: 41000 }, { chemin: "pieces/" + b.an + "/11/avoir-AV-1.pdf", taille: 38000 }] } });   // b236
      case "compta.archive.lien": envois.push({ action: "archive", chemin: b.chemin }); return ok({ url: "https://banc.supabase.co/storage/v1/object/sign/" + b.chemin });
      case "compta.urssaf.noter": { let r = CONFIG.find((x) => x.cle === "admin.urssaf"); if (!r) CONFIG.push(r = { cle: "admin.urssaf", valeur: { declarations: [] }, maj_le: iso(now) }); r.valeur.declarations = r.valeur.declarations.filter((d) => d.periode !== b.periode).concat([{ periode: b.periode, le: b.le, ca_m: b.ca_m, ca_s: b.ca_s, ca_l: b.ca_l || 0, cotisations: b.cotisations }]); return ok({ ca_l: b.ca_l || 0 }); }   // b236
      case "commandes.erreurs": return ok({ data: VIDE ? [] : [{ id: 77, user_id: A[0].id, action: "synchro", params: {}, resultat: { erreur: "Gmail : accès refusé (autorisation expirée)" }, cree: iso(now - 5 * 36e5) }, { id: 76, user_id: A[1].id, action: "profil", params: {}, resultat: "niveau inconnu", cree: iso(now - 30 * 36e5) }] });   // b236
      case "user.email": { if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(b.email || "")) return { ok: false, error: "E-mail invalide", _status: 400 }; const x = A.find((y) => y.id === b.user_id); if (!x) return { ok: false, error: "Utilisateur introuvable", _status: 404 }; envois.push({ action: "user.email", a: b.email }); x.email = b.email; return ok({ prevenus: { ancien: true, nouveau: true } }); }
      case "arbitre.exporter": return ok({ export: { ok: true, format: "rt-export-1", date: iso(now), compte: { email: "inventé" }, donnees: { profils: [{ user_id: b.user_id, prenom: "banc" }] } } });
      case "facture.renvoyer": if (!/^https:\/\/(pay|invoice)\.stripe\.com\//.test(b.lien || "")) return { ok: false, error: "Lien de facture refusé (Stripe seulement)", _status: 400 }; envois.push({ action: "facture.renvoyer", a: b.email }); return ok();
      case "message.envoyer": { let cibles = (b.cible === "tous" ? A : b.cible === "actifs" ? A.filter((x) => x.statut === "actif") : A.filter((x) => x.id === b.cible)).filter((x) => x.statut !== "suspendu");
        if (b.type === "promo") cibles = cibles.filter((x) => (profil(x, A.indexOf(x)).communications || {}).offres === true);
        if (!cibles.length) return { ok: false, error: "Aucun destinataire", _status: 404 };
        const total = P.get("envoi") === "gros" ? 260 : cibles.length;   // b236 : ?envoi=gros = au-delà de la limite de 200
        if (b.compter) return ok({ destinataires: Math.min(total, 200), total, limite: 200, noms: cibles.map((x) => x.prenom) });
        if (total > 200) return { ok: false, error: "Envoi à " + total + " arbitres : 200 au plus par envoi.", _status: 400 };
        if (b.test) return ok({ test: true, a: "admin@example.com", destinataires_reels: cibles.length });
        envois.push(b); return ok({ destinataires: cibles.length, mails: cibles.length, pushs: 1 }); }
      case "notes.liste": return ok({ data: NOTES.filter((n) => n.user_id === uid) });
      case "note.ajouter": return ok();
      case "seo.google": return seoGoogle(b);
      case "site.page.lire": return ok({ configure: true, chemin: b.chemin, sha: "sha-banc-" + SITE_TXT.n, morceaux: SITE_TXT.L.map((x, k) => ({ i: 10 + k * 3, genre: x[0], texte: x[1] })) });   // b282 : textes inventés
      case "site.page.publier": { if (b.sha !== "sha-banc-" + SITE_TXT.n) return { ok: false, error: "La page a changé depuis que tu l'as ouverte : recharge-la avant de publier", _status: 409 };
        (b.modifs || []).forEach((m) => { const x = SITE_TXT.L[(m.i - 10) / 3]; if (x && x[1] === m.avant) x[1] = m.apres; }); SITE_TXT.n++; return ok({ configure: true, n: (b.modifs || []).length, commit: "abc123def456" }); }
      case "seo.bing": return ok({ configure: true, donnees: { site: "https://exemple.test/", genere: new Date().toISOString(),   // b281 : chiffres Bing inventés
        jours: Array.from({ length: 56 }, (_, i) => ({ jour: new Date(Date.now() - (55 - i) * 864e5).toISOString().slice(0, 10), clics: i % 5 === 0 ? 2 : i > 28 ? 1 : 0, impressions: 8 + (i % 7) * 3 + (i > 28 ? 6 : 0) })),
        requetes: [{ k: "arbitre basket application", clics: 9, impressions: 140, position: 4.2 }, { k: "feuille de match arbitre", clics: 4, impressions: 96, position: 7.8 }, { k: "sifflet arbitre", clics: 1, impressions: 60, position: 12.1 }] } });
      case "auto.regler":   // b203 — interrupteur d'un automatisme (liste fermée côté serveur)
        if (AUTO === "sansserveur") return { ok: false, error: "Action inconnue", _status: 400 };
        if (!["rappel_convoc", "rappel_brief"].includes(b.id) || typeof b.actif !== "boolean") return { ok: false, error: "Automatisme inconnu", _status: 400 };
        autoReg["pub." + b.id] = { actif: b.actif, maj: iso(Date.now()) }; return ok({ actif: b.actif });
      case "sante.ping": return ok({ ping: true, latence_ms: 840, http: 200, detail: { version: "b182" } });
      case "journal": case "journal.liste": { const L = JOURNAL.filter((j) => (!b.filtre_action || j.action.includes(b.filtre_action)) && (!uid || j.cible_user === uid)), page = Number(b.page) || 0;
        return ok({ data: L.slice(page * 100, page * 100 + 100), total: L.length, page, taille: 100 }); }
      case "stats": return ok({ tuiles: { arbitres_actifs: 4, inscrits_attente: 1, moteurs_prets: 1, suspendus: 0, comptes: A.length, matchs_total: MATCHS.length, matchs_30j: 12, convocations_7j: 3, connexions_7j: 3, actifs_7j: 3, minutes_7j: 120, minutes_tel_7j: 80, minutes_pc_7j: 40, minutes_30j: 523, minutes_tel_30j: 310, minutes_pc_30j: 190, tickets_ouverts: 1, push_actifs: 3, alertes_non_traitees: 3, alertes_infos: 1 }, semaines: [], evenements: [], sante: [] });
      case "stats.detail": return ok({ mois: [], global: { matchs: 0, indemnites: 0, f5: 0, f3: 0, autres: 0, payes: 0, payables: 0, evaluations: 0, par_mois: {} }, arbitres: [] });
      case "kpi.complet": return kpi();
      default: if (/^boutique\./.test(a)) return window.__banqueBoutique.admin(a, b);   // faux-boutique.js
        return { ok: false, error: "Action inconnue du banc : " + a, _status: 400 };
    }
  }
  function rpc(nom, corps) {
    switch (nom) {
      case "rt_cockpit": return cockpit();
      case "rt_stock_etat": return stock();
      case "rt_stats_app": return statsApp();
      case "rt_stats_users": return statsUsers();
      case "rt_stats_tech": return statsTech();
      case "rt_analyses": return analyses();
      case "rt_services_etat": return P.get("services") === "panne" ? { _status: 500, message: "panne simulée" } : services();   // b205
      case "rt_automatismes": return automatismes(corps);   // b203
      case "rt_mail_resultats": return VIDE ? { types: [], inactifs_180j: 0, accords: { oui: 0, non: 0 } } : { types: [{ type: "commande", envoyes: 12, ouvertures: 10, clics: 4 }, { type: "bilan_mensuel", envoyes: 6, ouvertures: 4, clics: 2 }, { type: "nouveautes", envoyes: 5, ouvertures: 2, clics: 1 }], inactifs_180j: 1, accords: { oui: 2, non: 1 } };   // b272 : suivi simulé
      case "rt_stats_mails": return { envois: [{ type: "message.envoyer", envois_30j: 2, mails_30j: 9, echecs_30j: 0, mails_total: 40, dernier: iso(now - 3 * J) }, { type: "bilan.envoye", envois_30j: 1, mails_30j: 4, echecs_30j: 1, mails_total: 4, dernier: iso(now - 4 * J) }], arbitres: A.length, refus: { nouveautes_offres: 2, bilan: 0, rappel: 1 }, calcule: iso(now) };
      case "rt_retours_beta": return VIDE ? [] : [{ prenom: "Alex", reponses: { note: 9, aime: "Les paiements", manque: "Le 3x3" }, temoignage_ok: true, maj_le: iso(now - 6 * J) }];
      case "rt_import_demandes_admin": return VIDE ? [] : [{ prenom: "Lou", nom: "PETIT LOU", le: iso(now - J), fichiers: 3, en_attente: 1 }];
      case "rt_admin_abonnements": return P.get("abos") === "oui" ? abonnements() : { _status: 404, message: "Could not find the function public.rt_admin_abonnements in the schema cache" };   // b176 — pas encore en base, comme en vrai
      case "rt_admin_boutique_stats": return P.get("entreprise") === "oui" ? { jours: corps.p_jours, depuis_le: iso(now - 70 * J).slice(0, 10), maintenant: { visite: 640, vue: 1210, ajout: 96, panier: 61, retrait: 14, paiement: 24, paiement_abandonne: 9 }, avant: { visite: 500, vue: 900, ajout: 80, panier: 50, paiement: 20 }, par_article: { "fox40-classic": { vue: 34 } }, paires: [["hoodie-arch+tee-session", 2]], commandes: 7, retours: { echange: 1 } }
        : { _status: 404, message: "Could not find the function public.rt_admin_boutique_stats in the schema cache" };   // chiffres INVENTÉS
      case "rt_admin_offrir": offerts[corps.p_user] = corps; return { pack: corps.p_action === "offrir" ? corps.p_formule : corps.p_action === "essai" ? "elite" : "complet" };
      case "rt_campagne": return 77;
      case "rt_admin_fiche_enregistrer": { const f = Object.assign({}, corps.p_fiche), v = FICHES.find((x) => x.id === f.id); if (f.telephone && !/^0\d{9}$/.test(f.telephone)) return { _status: 400, message: 'violates check constraint "fiches_zone_telephone_check"' };
        if (f.verifiee) f.verifie_le = iso(now).slice(0, 10); if (v) Object.assign(v, f); else FICHES.push(Object.assign({ verifie_le: null }, f, { id: f.id = FICHES.length + 1 }));
        const p = FICHES_P.find((x) => x.id === corps.p_proposition); if (p) p.statut = "acceptee"; return { ok: true, id: f.id }; }
      case "rt_admin_fiche_refuser": FICHES_P.find((x) => x.id === corps.p_proposition).statut = "refusee"; return { ok: true };
      case "rt_admin_fiches_verifier": FICHES.forEach((f) => { if (corps.p_ids.includes(f.id)) f.verifie_le = iso(now).slice(0, 10); }); return { ok: true };
      case "rt_campagne_etat": return { id: 77, statut: "ok", resultat: { envoyes: 2 }, traite: iso(now), params: {} };
      case "refclips_stats_admin": return refclips();
      case "refclips_signalements_admin": return SIGNAL;
      case "refclips_connexions_admin": return P.get("logiciels") === "ancien" ? { _status: 404, message: "Could not find the function public.refclips_connexions_admin in the schema cache" } : refclipsCo();   // ?logiciels=ancien : serveur pas encore à jour
      case "refclips_signalement_statut": return null;
      default: return { _status: 404, message: "RPC inconnue du banc : " + nom };
    }
  }
  /* ---------- Référencement (b201) : chiffres INVENTÉS. ?seo=non (pas relié à Google), ?seo=erreur (Google refuse, derniers chiffres
     affichés), ?seo=inconnue (fonction serveur pas encore déployée), ?seo=absent (fiche du site pas publiée), ?seo=pb (fiche avec problèmes) ---------- */
  const SEO = P.get("seo") || "";
  function seoGoogle(b) {
    if (SEO === "inconnue") return { ok: false, error: "Action inconnue", _status: 400 };
    if (VIDE || SEO === "non") return ok({ configure: false, donnees: null });
    const jours = Array.from({ length: 90 }, (_, i) => { const imp = Math.max(0, Math.round(8 + i * 0.7 + 6 * Math.sin(i / 3))), cl = Math.max(0, Math.round(imp * (0.04 + 0.02 * Math.sin(i))));
      return { d: jour(92 - i), clics: cl, impressions: imp, ctr: imp ? Math.round(cl / imp * 10000) / 10000 : 0, position: imp ? Math.round((14 - i * 0.06 + Math.sin(i / 2)) * 10) / 10 : 0 }; });
    const som = (L) => { const c = L.reduce((t, x) => t + x.clics, 0), m = L.reduce((t, x) => t + x.impressions, 0), p = L.reduce((t, x) => t + x.position * x.impressions, 0);
      return { clics: c, impressions: m, ctr: m ? Math.round(c / m * 10000) / 10000 : 0, position: m ? Math.round(p / m * 10) / 10 : 0 }; };
    const q = (k, c, m, p) => ({ k, clics: c, impressions: m, ctr: m ? Math.round(c / m * 10000) / 10000 : 0, position: p });
    const d = { format: 1, genere: iso(now - 2 * 36e5), site: "sc-domain:exemple.test", fenetre: { debut: jour(30), fin: jour(3) }, precedente: { debut: jour(58), fin: jour(31) },
      total: som(jours.slice(-28)), total_prec: som(jours.slice(-56, -28)), jours,
      requetes: [q("nom de l'app", 41, 120, 1.4), q("application arbitre", 9, 310, 8.2), q("indemnités arbitre", 6, 420, 11.5), q("frais kilométriques arbitre", 3, 260, 14.1), q("<b>test échappement</b>", 0, 15, 30)],
      pages: [q("https://www.referee-tracker.fr/", 38, 520, 6.1), q("https://www.referee-tracker.fr/page-inventee/", 12, 300, 9.4), q("https://www.referee-tracker.fr/en/", 2, 80, 12)],
      appareils: [q("MOBILE", 40, 900, 9), q("DESKTOP", 18, 380, 8), q("TABLET", 1, 20, 12)] };
    if (SEO === "erreur") return ok({ configure: true, donnees: d, erreur: "Le compte de service n'a pas accès à la propriété Search Console (à ajouter dans Utilisateurs et autorisations)" });
    if (b.forcer) d.genere = iso(Date.now());
    return ok({ configure: true, donnees: d });
  }
  function seoFiche() {
    const page = (url, langue, titre, description, problemes) => ({ url, langue, titre, description, canonique: url, dans_plan: true, indexable: true, problemes: problemes || [] });
    const pages = [page("https://www.referee-tracker.fr/", "fr", "Titre inventé de l'accueil", "Description inventée de la page d'accueil, assez longue pour le test.", []),
      page("https://www.referee-tracker.fr/page-inventee/", "fr", "Page inventée", "Trop courte", SEO === "pb" ? ["Description trop courte (11 caractères)", "Lien cassé : /ancienne-page"] : []),
      page("https://www.referee-tracker.fr/en/", "en", "Invented title", "Invented description for the English home page.", []),
      page("https://www.referee-tracker.fr/autre/", "fr", "Autre page", "Description avec <script>x</script> à échapper", [])];
    pages[3].dans_plan = false;
    const site = SEO === "pb" ? ["Plan du site : 1 adresse en double", "Redirection <i>manquante</i> du domaine nu"] : [];
    return { format: 1, controle: iso(now - 5 * 36e5), site: "https://www.referee-tracker.fr", resume: { pages: pages.length, problemes: pages.reduce((t, p) => t + p.problemes.length, site.length) }, pages, problemes_site: site, a_venir: [{ lot: "Lot A", pages: 14 }, { lot: "Lot B", pages: 10 }] };
  }
  /* ---------- Rapport automatique de l'assistant (b202) : fonction serveur « rapport-ia » simulée. ?rapport=absent (pas installée),
     ?rapport=panne (elle répond une erreur), ?rapport=incomplet (installée mais il manque la base, la clé de l'IA, le mail, le minuteur),
     ?rapport=sansia (l'IA ne répond pas : chiffres seuls), ?rapport=echec (le mail ne part pas). Rien n'est jamais envoyé. ---------- */
  const RAPPORT = P.get("rapport") || "";
  const raEtat = { reglages: { actif: false, heure: 23, destinataire: "contact@example.com", mail: false },
    derniers: VIDE ? [] : [
      { at: iso(now - 14 * 36e5), action: "rapport_ia.envoye", details: { jour: jour(1), declencheur: "minuteur", niveau: "attention", titre: "Un moteur lent, <b>deux</b> retards", envoye_a: "contact@example.com", mail: true } },
      { at: iso(now - 38 * 36e5), action: "rapport_ia.sans_ia", details: { jour: jour(2), declencheur: "minuteur", envoye_a: "contact@example.com", mail: true, erreur_ia: "l'IA n'a pas répondu à temps" } },
      { at: iso(now - 62 * 36e5), action: "rapport_ia.echec", details: { jour: jour(3), declencheur: "admin", erreur_mail: "envoi refusé (Resend 403)" } }] };
  function rapportIa(b) {
    if (RAPPORT === "absent") return { code: "NOT_FOUND", message: "Requested function was not found", _status: 404 };
    if (RAPPORT === "panne") return { ok: false, error: "Erreur du banc : base injoignable", _status: 400 };
    const incomplet = RAPPORT === "incomplet";
    if (b.action === "etat") return ok({ reglages: raEtat.reglages, derniers: raEtat.derniers, pret: { ia: !incomplet, mail: !incomplet, base: !incomplet, minuteur: !incomplet }, minuteur: incomplet ? null : { nom: "rt-rapport-ia", horaire: "59 * * * *", actif: true } });
    if (b.action === "regler") {
      const n = Object.assign({}, raEtat.reglages);
      if ("actif" in b) n.actif = b.actif === true;
      if ("heure" in b) { if (!Number.isInteger(b.heure) || b.heure < 0 || b.heure > 23) return { ok: false, error: "Heure invalide (0 à 23)", _status: 400 }; n.heure = b.heure; }
      if ("mail" in b) n.mail = b.mail === true;
      if ("destinataire" in b) { if (!/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z]{2,}$/i.test(b.destinataire)) return { ok: false, error: "Adresse e-mail invalide", _status: 400 }; n.destinataire = b.destinataire.toLowerCase(); }
      raEtat.reglages = n; return ok({ reglages: n });
    }
    if (b.action === "lancer") {
      const d = { jour: jour(0), declencheur: "admin", mail: true, duree_s: 1 };
      let action = "rapport_ia.envoye";
      if (RAPPORT === "echec") { action = "rapport_ia.echec"; d.erreur_mail = "envoi refusé (Resend 403)"; }
      else if (RAPPORT === "sansia") { action = "rapport_ia.sans_ia"; d.erreur_ia = "l'IA n'a pas répondu à temps"; d.envoye_a = raEtat.reglages.destinataire; }
      else { d.niveau = "ok"; d.titre = "Journée calme (banc)"; d.envoye_a = raEtat.reglages.destinataire;
        // comme le vrai serveur : le rapport du jour est gardé dans l'historique (prénoms déjà remis)
        const s = { meteo: { niveau: "ok", titre: "Journée calme (banc)", resume: "Rapport inventé par le banc." }, a_faire: [{ titre: "Regarder le moteur de Lou", pourquoi: "en retard de 2 h", page: "moteurs", urgence: 2 }], arbitres: [], blocs: [{ titre: "Usage", points: ["3 arbitres actifs cette semaine"] }], idees: ["<i>idée à échapper</i>"], bonne_nouvelle: "Aucun paiement en retard de plus." };
        const deja = SYNTH.find((x) => x.jour === jour(0)), ligne = { jour: jour(0), chiffres: Object.assign({}, (SYNTH[0] || {}).chiffres), synthese: s, cree_le: iso(Date.now()) };
        if (deja) Object.assign(deja, ligne); else SYNTH.unshift(ligne); }
      raEtat.derniers.unshift({ at: iso(Date.now()), action, details: d });
      return Object.assign({ ok: action !== "rapport_ia.echec", action }, d);
    }
    return { ok: false, error: "ACTION", _status: 400 };
  }
  /* ---------- Automatismes (b203) : état des tâches planifiées, INVENTÉ. ?auto=ancien (base pas à jour : fonction rt_automatismes absente),
     ?auto=echec (dernier rapport automatique raté), ?auto=sansrapport (minuteur du rapport pas installé),
     ?auto=sansserveur (l'action serveur « auto.regler » n'est pas encore déployée). ---------- */
  const AUTO = P.get("auto") || "";
  const autoReg = { "pub.bilan_mensuel": { actif: true, maj: iso(now - 20 * J) }, "pub.rappel_convoc": { actif: false, maj: iso(now - 20 * J) }, "pub.rappel_brief": { actif: true, maj: iso(now - 2 * J) } };
  function automatismes(b) {
    if (AUTO === "ancien") return { _status: 404, message: "Could not find the function public.rt_automatismes in the schema cache" };
    const t = (nom, horaire, minutes) => ({ nom, horaire, actif: true, dernier: iso(now - minutes * 6e4), statut: "succeeded", message: "1 row" });
    const taches = [t("rt-bilan-mensuel", "0 6,7 1-3 * *", 5 * 1440), t("rt-envois-programmes", "*/10 * * * *", 4), t("rt-rappel-convocs", "0 6,7 * * 1", 6 * 1440), t("rt-rappel-brief", "0 16,17 * * *", 900)];
    if (AUTO !== "sansrapport") taches.push(t("rt-rapport-ia", "59 * * * *", 31));
    const journal = VIDE ? {} : { "bilan.envoye": { at: iso(now - 5 * J), details: { mois: "2026-11", envoyes: 4, echecs: ["Sam"] } },
      "nouveautes.envoyer": { at: iso(now - 9 * J), details: { sujet: "Nouveautés <b>de décembre</b>", envoyes: 5, echecs: [], mode: "programme" } },
      "rappel_convoc.envoye": { at: iso(now - 27 * J), details: { envoyes: 1, echecs: [] } },
      "rappel_brief.envoye": { at: iso(now - 15 * 36e5), details: { matchs: 3, arbitres: 2, envoyes: 2, sans_appareil: 1, echecs: 0 } } };
    raEtat.derniers.slice().reverse().forEach((x) => { journal[x.action] = { at: x.at, details: x.details }; });   // le plus récent de chaque sorte
    if (AUTO === "echec") journal["rapport_ia.echec"] = { at: iso(now - 36e5), details: { declencheur: "minuteur", erreur: "la base refuse la lecture au serveur" } };
    const reglages = Object.assign({ "admin.rapport_ia": raEtat.reglages }, autoReg), garde = (o, L) => Object.fromEntries(Object.entries(o).filter(([k]) => (L || []).includes(k)));
    return { taches, journal: garde(journal, b.actions), reglages: garde(reglages, b.cles) };
  }
  // Abonnements (b176), INVENTÉS : ?abos=oui = la base de la vente est créée, vente fermée.
  const offerts = {};
  const VENTE_ABO = { actif: false };   // b283 : vente des abonnements, ouverte ou fermée par « paiement.vente.set »
  function abonnements() {
    const fiche = (x, i) => ({ user_id: x.id, prenom: x.prenom, pack: ["complet", "elite", "pro", "essentiel", "lecture_seule", "elite"][i], etat: ["a_decider", "essai", "actif", "actif", "essai", "actif"][i], essai_fin: iso(now + (i === 4 ? -3 : 12) * J), formule: i === 2 ? "pro" : i === 3 ? "essentiel" : i === 5 ? "fondateur" : null, periode: i === 2 ? "saison" : i === 5 ? null : "mois", payee_jusqu_au: i === 5 ? "2028-08-31T21:59:59Z" : i === 2 || i === 3 ? iso(now + 90 * J) : null, au_mois: i === 3 });
    return { paiement: { actif: VENTE_ABO.actif }, testeurs: [], public: { fondateur_ouvert: false }, liste: A.map(fiche).map((x) => { const o = offerts[x.user_id]; return o ? Object.assign(x, { formule: o.p_formule, pack: o.p_formule || "complet", etat: o.p_action === "offrir" ? "actif" : "a_decider", payee_jusqu_au: o.p_jusqu_au }) : x; }) };
  }
  /* Fiches par zone INVENTÉES (?fiches=absent : tables pas encore posées). */
  const FICHES = [["contact", "comite", ["cd67"], "repartition", "Répartition du comité", "0300000001", "comite@example.com", true, "2026-09-10"], ["contact", "ligue", ["lrgeb"], "discipline", "Commission de discipline", "", "discipline@example.com", true, "2026-03-02"],
    ["procedure", "france", [], "medical", "Protocole commotion", "", "medical@example.com", false, null]].map((x, i) => ({ id: i + 1, genre: x[0], niveau: x[1], zones: x[2], fonction: x[3], titre: x[4], telephone: x[5], email: x[6], publiee: x[7], verifie_le: x[8], pour: "tous", contenu: "Texte de démonstration.", lien: "", importance: "Utile", source: "" }));
  const FICHES_P = [{ id: 1, user_id: "x", fiche_id: 1, message: "Le numéro a changé", propose: { telephone: "0300000009" }, statut: "nouvelle", cree_le: iso(now - J) },
    { id: 2, user_id: "x", fiche_id: null, message: "", propose: { genre: "contact", niveau: "comite", zone: "cd68", fonction: "repartition", titre: "Répartition du 68", email: "cd68@example.com" }, statut: "nouvelle", cree_le: iso(now - 2 * J) }];
  function rest(chemin, methode) {
    const [table, qs] = chemin.split("?"); const q = new URLSearchParams(qs || "");
    if (methode !== "GET") return methode === "PATCH" || methode === "DELETE" ? { _status: 204 } : { _status: 201 };
    if (table === "config_globale") { const f = q.get("cle") || "", cle = f.replace(/^eq\./, ""), dans = /^in\.\((.*)\)$/.exec(f);
      if (dans) { const L = dans[1].split(","), tout = Object.assign({ "admin.rapport_ia": raEtat.reglages }, VIDE || P.get("logiciels") === "ancien" ? {} : { "admin.objectifs": { comptes: 60, actifs: 0, matchs: 100, commandes: 40 } }, P.get("entreprise") === "oui" ? { "admin.compta": CONFIG.find((c) => c.cle === "admin.compta").valeur } : {}, autoReg); return L.filter((k) => tout[k]).map((k) => ({ cle: k, valeur: tout[k] })); }   // b203
      return CONFIG.filter((c) => !cle || c.cle === cle).map((c) => ({ valeur: c.valeur })); }
    if (table === "annonces") return ANNONCES;
    if (table === "fiches_zone") return P.get("fiches") === "absent" ? { _status: 404 } : VIDE ? [] : FICHES;
    if (table === "fiches_zone_propositions") return VIDE ? [] : FICHES_P.filter((p) => p.statut === "nouvelle");
    if (table === "admin_syntheses") return SYNTH;
    return [];
  }

  // b231 — livre des recettes INVENTÉ, avec les natures écrites par la fonction « paiement » (formules, Fondateur, Soutien, boutique, avoir), sur les 12 derniers mois.
  function livreBanc(du, au) {
    const N = [["Referee Tracker Essentiel", 3.99], ["Referee Tracker Pro", 39.99], ["Referee Tracker Élite (REF CLIPS inclus)", 7.99], ["Offre Fondateur Referee Tracker (Élite jusqu'au 31/08/2028)", 34.99], ["Referee Tracker Pro + Soutien Referee Tracker", 42.99], ["REF CLIPS", 2.99], ["Vente de marchandises : Polo arbitre", 61.49], ["Remboursement", -10]];
    const L = []; for (let k = 0; k < 40; k++) { const d = new Date(now - k * 9 * J), x = N[k % N.length], jr = d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
      if (jr >= du && jr <= au) L.push([jr.split("-").reverse().join("/"), (x[1] < 0 ? "AV-" : "F-") + (1000 + k), A[k % A.length].prenom + " Banc", x[0], x[1].toFixed(2).replace(".", ","), "Carte bancaire (Stripe)"].join(";")); }
    const total = L.reduce((t, l) => t + Number(l.split(";")[4].replace(",", ".")), 0);
    return { ok: true, lignes: L.length, total, csv: "\uFEFFDate d'encaissement;Référence de la pièce;Client;Nature de la prestation;Montant (€);Mode de règlement\r\n" + L.join("\r\n") + "\r\n;;;Total;" + total.toFixed(2).replace(".", ",") + ";\r\n" };
  }
  /* ---------- Interception de fetch ---------- */
  const vrai = window.fetch.bind(window);
  const repondre = (o, st) => new Promise((res) => setTimeout(() => res(new Response(o === null && (st === 204) ? null : JSON.stringify(o), { status: st || 200, headers: { "Content-Type": "application/json" } })), LENT));
  window.__banc = { appels: [], envois };
  window.fetch = async function (url, init) {
    const u = String(url && url.url ? url.url : url), m = ((init && init.method) || "GET").toUpperCase();
    let corps = {}; try { corps = init && init.body ? JSON.parse(init.body) : {}; } catch (e) {}
    if (/^https:\/\/www\.referee-tracker\.fr\/seo-etat\.json/.test(u)) {   // b201 — fiche du site (jamais lue en vrai sur le banc)
      window.__banc.appels.push({ t: Date.now(), m, u: "seo-etat.json", action: null });
      return VIDE || SEO === "absent" ? repondre({ erreur: "absente" }, 404) : repondre(seoFiche());   // même réponse que le Worker du site
    }
    if (!/supabase\.co|script\.google|nominatim/.test(u)) return vrai(url, init);
    window.__banc.appels.push({ t: Date.now(), m, u: u.replace(/^https:\/\/[^/]+/, ""), action: corps.action || corps.mode || null });
    if (/\/storage\/v1\/object\/sign\//.test(u)) return new Response(PDF_BANC(u.split("/").pop()), { status: 200, headers: { "Content-Type": "application/pdf" } });
    if (/nominatim/.test(u)) return repondre([{ lat: "48.58", lon: "7.75" }]);
    if (/\/auth\/v1\/user/.test(u)) return repondre({ id: ADMIN, email: "admin@example.com", factors: [{ id: "f1", factor_type: "totp", status: "verified" }] });
    if (/\/auth\/v1\/token/.test(u)) return repondre({ access_token: JETON, refresh_token: "banc", expires_at: exp });
    if (/\/auth\/v1\/logout/.test(u)) return repondre(null, 204);
    if (/\/auth\/v1\/factors/.test(u)) return repondre({ id: "c1" });
    if (/\/functions\/v1\/admin$/.test(u)) { const r = actionAdmin(corps); const st = r._status; delete r._status; return repondre(r, st); }
    if (/\/functions\/v1\/admin-ia/.test(u) && corps.mode === "conversation") {   // b213 — fausse IA : elle appelle l'outil cité dans la question ({"outil":…,"entree":…}) ou choisit d'après un mot, puis répond
      if (IA === "ancien") return repondre({ success: false, error: "Aucune donnée transmise" }, 400);
      if (IA === "panne") return repondre({ success: false, error: "IA indisponible (529)" }, 502);
      window.__banc.ia = corps; const d = corps.messages[corps.messages.length - 1], usage = { input_tokens: 1200, output_tokens: 300 }, rendre = (content, stop_reason) => repondre({ success: true, result: { content: [{ type: "thinking", thinking: "", signature: "banc" }].concat(content), stop_reason, usage, modele: "claude-sonnet-5-5" } });
      if (Array.isArray(d.content)) return rendre([{ type: "text", text: "### Réponse du banc\n\n" + d.content.map((x) => "- " + (x.is_error ? "échec : " : "") + String(x.content).slice(0, 260)).join("\n") }], "end_turn");
      const q = String(d.content), j = /\{"outil".*\}/s.exec(q); let L; try { L = j ? [].concat(JSON.parse(j[0])) : null; } catch (e) { L = null; }
      if (!L) L = [{ outil: (/(retard|paiement)/i.test(q) && "paiements") || (/ticket/i.test(q) && "tickets") || (/moteur/i.test(q) && "moteurs") || (/(commande|stock|boutique)/i.test(q) && "boutique") || (/arbitre|ouvert/i.test(q) && "lister_arbitres") || "a_faire", entree: {} }];
      return rendre(L.map((x, i) => ({ type: "tool_use", id: "t" + Date.now() + i, name: x.outil, input: x.entree || {} })), "tool_use");
    }
    if (/\/functions\/v1\/admin-ia/.test(u)) return repondre({ success: true, result: { texte: corps.mode === "redaction" ? "Texte proposé par le banc." : corps.question ? "**Réponse du banc** : 3 arbitres actifs cette semaine.\n\n- point 1\n- point <img src=x onerror=alert(1)>" : JSON.stringify({ meteo: { niveau: "attention", titre: "Un ticket attend", resume: "Le reste n'a pas bougé." }, points: [{ titre: "Un moteur ne répond plus", chiffre: "1 moteur sur 5, depuis 6 h", cause: "", action: "", page: "moteurs" }, { titre: "Un ticket bloquant attend", chiffre: "1 ticket, ouvert depuis 2 jours", cause: "pas encore lu", action: "y répondre", page: "tickets" }] }), objet: "Objet du banc", corps: "Texte du banc" } });
    if (/\/functions\/v1\/rapport-ia/.test(u)) { const r = rapportIa(corps); const st = r._status; delete r._status; return repondre(r, st); }   // b202
    if (/\/functions\/v1\/admin-nouveautes/.test(u)) return repondre({ ok: true, envoyes: 0, liste: [], envois_ce_mois: 0, max: 2, programmes: VIDE ? [] : [{ id: "prog1", quand: iso(now + 5 * J), sujet: "Nouveautés du mois (programmé)" }] });   // b284 : un envoi programmé, vu aussi dans le planning
    if (/\/functions\/v1\/bilan-mensuel/.test(u) && corps.action === "controle") return repondre({ ok: true, controle: true, mois: "2026-12", allume: true, a_ecrire: 5, deja_recu: 0, ont_coupe: 1 });   // b282
    if (/\/functions\/v1\/bilan-mensuel/.test(u)) { if (corps.action === "activer") autoReg["pub.bilan_mensuel"] = { actif: corps.actif === true, maj: iso(Date.now()) };   // b203
      return repondre({ ok: true, apercu: "<p>Bilan du banc</p>", envoyes: 0, actif: autoReg["pub.bilan_mensuel"].actif }); }
    if (/\/functions\/v1\/boutique/.test(u)) { const r = window.__banqueBoutique.fonction(corps), st = r._status; delete r._status; return repondre(r, st); }   // b212
    // b283 — « Prêt à vendre » : réponses inventées, sur le contrat de PACKS { ok, pret, ventes: { abonnements, boutique }, controles: [{ cle, etat, bloquant, texte, aide, ventes }] }.
    // ?pret=oui → tout vert ; ?pret=boutique → la boutique seule est prête ; ?pret=panne → le serveur ne connaît pas l'action.
    if (/\/functions\/v1\/paiement/.test(u) && corps.action === "pret") { const m = P.get("pret"); if (m === "panne") return repondre({ ok: false, error: "Action inconnue" }, 400);
      const AB = ["abonnements"], BQ = ["boutique"], LES2 = ["abonnements", "boutique"];
      const C = [["stripe_cle", "rouge", true, P.get("abos") === "essai" ? "La clé de Stripe est une clé de test." : "Pas de clé réelle de Stripe.", "Colle la clé réelle dans Supabase une fois le compte Stripe activé.", LES2], ["stripe_compte", "rouge", true, "Stripe : le compte ne peut pas encore encaisser ni verser", "Termine l'activation du compte dans Stripe.", LES2],
        ["webhook_abonnements", "rouge", true, "Messages de Stripe (abonnements) : aucun webhook réel", "À créer dans Stripe le jour J, avec son secret.", AB], ["webhook_boutique", "rouge", true, "Messages de Stripe (boutique) : aucun webhook réel", "À créer dans Stripe le jour J, avec son secret.", BQ],
        ["vendeur", "vert", true, "Vendeur : nom, EI et adresse présents en bas des factures", "", LES2], ["entreprise", "rouge", true, "Entreprise : la date de création n'est pas réglée", "Paramètres › Entreprise et cotisations.", LES2], ["textes", "vert", true, "Textes : plus aucun [CROCHET] dans les 5 pages légales", "", LES2],
        ["base_abonnements", "vert", true, "Base propre : aucun compte de test", "", AB], ["base_boutique", "vert", true, "Base propre : aucune commande de test", "", BQ], ["factures", "inconnu", true, "Factures : contrôle <b>illisible</b>", "Vérifié sur la facture de l'essai réel.", LES2],
        ["essai_abonnements", "rouge", true, "Essai réel (abonnements) : pas encore de vrai paiement remboursé", "Un vrai paiement puis son remboursement, avant l'ouverture.", AB], ["essai_boutique", "rouge", true, "Essai réel (boutique) : pas encore de vraie commande remboursée", "Une vraie commande puis son remboursement, avant l'ouverture.", BQ],
        ["banque", "orange", false, "Banque : premier versement Stripe pas encore vu sur le compte", "Il peut arriver 7 à 14 jours après la première vente : ça n'empêche pas de vendre.", LES2]];
      const vert = (v) => m === "oui" || (m === "boutique" && v.length === 1 && v[0] === "boutique") || (m === "boutique" && v.length === 2);
      return repondre({ ok: true, pret: m === "oui", ventes: { abonnements: m === "oui", boutique: m === "oui" || m === "boutique" }, controles: C.map(([cle, etat, bloquant, texte, aide, ventes]) => ({ cle, etat: cle === "banque" ? etat : vert(ventes) ? "vert" : etat, bloquant, texte, aide: cle !== "banque" && vert(ventes) ? "" : aide, ventes })) }); }
    if (/\/functions\/v1\/paiement/.test(u)) return !["oui", "essai"].includes(P.get("abos")) ? repondre({ ok: false, error: "PAIEMENT_FERME" }, 503) : corps.action === "admin_versements" ? repondre({ ok: true, versements: [{ id: "po_1", montant: 6430, arrivee: iso(now - 9 * J).slice(0, 10), statut: "paid", brut: 6998, remboursements: -400, frais: 168, net: 6430, paiements: 2 }, { id: "po_2", montant: 3871, arrivee: iso(now - 2 * J).slice(0, 10), statut: "in_transit", brut: 3999, remboursements: 0, frais: 128, net: 3871, paiements: 1 }] })   // b236
      : /^admin_/.test(corps.action || "") ? (envois.push({ action: "paiement." + corps.action, user_id: corps.user_id, montant: corps.montant }), repondre(corps.action === "admin_rembourser" && !(corps.motif || "").trim() ? { ok: false, error: "VALIDATION" } : { ok: true, avoir: "AV-BANC-1", jusqu_au: iso(now + 20 * J) }))   // b236
      : repondre(livreBanc(corps.du, corps.au));   // b231 : natures réelles de la fonction
    const mr = u.match(/\/rest\/v1\/rpc\/([a-z_]+)/); if (mr) { const r = rpc(mr[1], corps); const st = r && r._status; if (st) { delete r._status; return repondre(r, st); } return repondre(r); }
    const mt = u.match(/\/rest\/v1\/(.+)$/); if (mt) { const r = rest(mt[1], m); if (r && r._status) return repondre(null, r._status); return repondre(r); }
    return repondre({ message: "Adresse inconnue du banc : " + u }, 404);
  };
})();

/* ---------- Automatismes refaits (24/12/2026), EN AJOUT : le banc répond comme la vraie base pour la page #auto et #mails.
   Déclencheurs réels des moteurs, minuteurs de la surveillance, du paiement et du moteur central, interrupteurs de la boutique.
   ?auto=moteur = un déclencheur manque sur deux moteurs (ligne en panne) ; ?auto=matin = la tâche du matin de la boutique est posée. ---------- */
(function () {
  "use strict";
  const P = new URLSearchParams(location.search), AUTO = P.get("auto") || "", now = Date.now(), iso = (min) => new Date(now - min * 6e4).toISOString();
  const DECL = ["testMailInstant", "SB_SYNC_TOUT", "majPrixCarburant", "majClassementsFFBB", "relanceContactCollegue", "RECALCULER_PAIEMENTS", "NOTIF_PAYE_SUR_PLACE", "NOTIF_ECHEANCE_DEPASSEE",
    "NOTIF_RAPPEL_MATCH", "NOTIF_RAPPEL_MATCH", "PURGER_ALERTES_OBSOLETES", "SAUVEGARDE_DONNEES", "AUDIT_HEBDO", "envoiRecapMensuelRT_", "PURGE_RGPD"];
  const bqAuto = {}, suivant = window.fetch;
  window.fetch = async function (url, init) {
    const u = String(url && url.url ? url.url : url); let corps = {}; try { corps = init && init.body ? JSON.parse(init.body) : {}; } catch (e) {}
    const r = await suivant(url, init), rendre = (o) => new Response(JSON.stringify(o), { status: 200, headers: { "Content-Type": "application/json" } });
    if (!r.ok) return r;
    if (/\/functions\/v1\/admin$/.test(u) && corps.action === "boutique.auto.set") { Object.assign(bqAuto, corps.auto || {}); return r; }
    if (/\/functions\/v1\/admin$/.test(u) && corps.action === "moteurs.liste") { const j = await r.json();
      (j.data || []).forEach((m, i) => { if (m.etat && m.etat.publie) m.etat.declencheurs = DECL.filter((d) => !(AUTO === "moteur" && i < 2 && d === "NOTIF_RAPPEL_MATCH")); });
      return rendre(j); }
    if (/\/rest\/v1\/rpc\/rt_automatismes$/.test(u)) { const j = await r.json(), veut = (L, x) => (L || []).includes(x);
      const t = (nom, horaire, min) => ({ nom, horaire, actif: true, dernier: iso(min), statut: "succeeded", message: "1 row" });
      j.taches = (j.taches || []).concat([t("rt-surveillance", "*/5 * * * *", 3), t("rt-paiement-quotidien", "0 6,7 * * *", 300), t("rt-essais-licences-menage", "0 4 * * 1", 4000), t("mc-commandes", "*/5 * * * *", 2), t("mc-taches", "2 * * * *", 40)],
        AUTO === "matin" ? [t("boutique-matin", "0 6 * * *", 400)] : []);
      const journal = { "surveillance.soir": { at: iso(200), details: { n: 0 } }, "surveillance.alerte": { at: iso(900), details: { texte: "Moteur muet : Lou, dernier passage <b>hier</b>", niveau: "immediat" } }, "paiement.alerte": { at: iso(2000), details: { objet: "Remboursement complet de 7,48 €" } } };
      Object.keys(journal).forEach((a) => { if (veut(corps.actions, a)) j.journal[a] = journal[a]; });
      if (veut(corps.cles, "pub.boutique")) j.reglages["pub.boutique"] = { actif: false, auto: Object.assign({}, bqAuto) };
      if (veut(corps.cles, "pub.paiement")) j.reglages["pub.paiement"] = { actif: P.get("abos") === "oui" };
      return rendre(j); }
    return r;
  };
})();

/* ---------- Publications à valider (24/12/2026), EN AJOUT : tables com_* INVENTÉES pour la page #compub.
   ?com=absent = tables pas encore posées ; ?com=vide = aucune publication ; ?com=stop = tout est suspendu ; ?com=ancien = dépôt par Claude pas en service. Rien n'est publié nulle part. ---------- */
(function () {
  "use strict";
  const COM = new URLSearchParams(location.search).get("com") || "", J = 864e5, now = Date.now(), coul = ["#12305F", "#2458B8", "#0F766E", "#6D44BF"],
    img = (n, k) => ({ url: "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350"><rect width="1080" height="1350" fill="' + coul[k % 4] + '"/><circle cx="860" cy="260" r="210" fill="#F5B400"/><text x="90" y="1010" font-family="sans-serif" font-weight="700" font-size="104" fill="#fff">Visuel</text><text x="90" y="1130" font-family="sans-serif" font-weight="700" font-size="104" fill="#fff">inventé ' + (k + 1) + "</text></svg>") + "#.jpg", alt: "Visuel inventé " + n });
  const pub = (id, outil, format, n, legende, jours, etat, plus) => Object.assign({ id: "00000000-0000-4000-8000-0000000c0m" + id, lot: "2027-01", outil, format, medias: Array.from({ length: n }, (_, i) => img(id + "-" + i, i)), legende,
    hashtags: "#arbitre #basketball", reseaux: ["instagram", "facebook"], prevue_le: new Date(now + jours * J).toISOString(), contenu_ia: false, controles: ["exactitude", "droits"], etat, motif_refus: null, erreur: null }, plus);
  let pubs = COM === "vide" ? [] : [pub(1, "referee-tracker", "image", 1, "Ta convocation arrive. Ton match est déjà dans l'app. <b>à échapper</b>", 2, "a_valider"),
    pub(2, "otm-tracker", "carrousel", 4, "Feuille de marque : les 5 erreurs à éviter.", 4, "a_valider", { reseaux: ["instagram", "facebook", "linkedin"] }), pub(3, "ref-clips", "image", 1, "Découpe tes actions en deux clics.", 6, "validee", { contenu_ia: true, reseaux: ["instagram", "linkedin", "tiktok"], a_la_main: { tiktok: { etat: "erreur", motif: "Le studio a refusé le fichier" } } }),
    pub(4, "marque", "image", 1, "Trois outils, un seul compte.", -3, "publiee", { reseaux: ["instagram", "facebook", "linkedin"], a_la_main: { linkedin: { etat: "programmee" } }, chiffres: { instagram: { vues: 1240, jaime: 85, partages: 12, enregistrements: 30 } } }), pub(5, "referee-tracker", "image", 1, "Règlement 2026.", -1, "erreur", { erreur: "Instagram : The image aspect ratio is not supported (36003)" }), pub(7, "ref-clips", "image", 1, "Ton match en vidéo, tes actions une par une.", 8, "a_valider", { reseaux: ["instagram", "facebook", "tiktok"], medias: [{ url: location.origin + "/img/logo-icon.png?png.png", alt: "" }] }), pub(6, "otm-tracker", "image", 1, "Brouillon refusé.", 9, "refusee", { motif_refus: "Le visuel est trop chargé" })];
  let suspendu = COM === "stop", depot = false; const journal = [], suivant = window.fetch;
  window.fetch = async function (url, init) {
    const u = String(url && url.url ? url.url : url), m = /\/rest\/v1\/(com_[a-z]+)(\?.*)?$/.exec(u); if (!m) return suivant(url, init);
    const methode = ((init && init.method) || "GET").toUpperCase(), q = new URLSearchParams((m[2] || "").slice(1)), rendre = (o, st) => new Response(o === null ? null : JSON.stringify(o), { status: st || 200, headers: { "Content-Type": "application/json" } });
    let corps = null; try { corps = init && init.body ? JSON.parse(init.body) : null; } catch (e) {}
    if (COM === "absent") return rendre({ message: "Could not find the table 'public." + m[1] + "' in the schema cache" }, 404);
    if (m[1] === "com_reglages") { if (methode === "PATCH") { if (q.get("cle") === "eq.depot_valide") depot = corps.valeur; else suspendu = corps.valeur === true; return rendre(null, 204); } return rendre([{ cle: "suspendu", valeur: suspendu }, ...(COM === "ancien" ? [] : [{ cle: "depot_valide", valeur: depot }]), { cle: "cle_meta", valeur: COM === "cle" ? { ok: false, erreur: "clé expirée" } : { ok: true, expire_le: new Date(now + 41 * J).toISOString() } }, { cle: "cle_linkedin", valeur: { ok: true, expire_le: new Date(now + 9 * J).toISOString() } }, { cle: "cle_tiktok", valeur: { ok: true, expire_le: new Date(now + 180 * J).toISOString() } }]); }
    if (m[1] === "com_journal") { journal.push(corps); (window.__banc.com = journal); return rendre(null, 201); }
    if (methode === "POST") { [].concat(corps).forEach((x, i) => pubs.push(Object.assign({ id: "00000000-0000-4000-8000-00000000i" + pubs.length + i, motif_refus: null, erreur: null }, x))); return rendre(null, 201); }
    if (methode === "PATCH") { const id = (q.get("id") || "").replace("eq.", ""), et = (q.get("etat") || "").replace("eq.", ""); pubs.filter((p) => p.id === id && (!et || p.etat === et)).forEach((p) => Object.assign(p, corps)); return rendre(null, 204); }
    return rendre(pubs.slice().sort((a, b) => a.prevue_le.localeCompare(b.prevue_le)));
  };
})();

/* Brouillon de l'IA sur les tickets (24/12/2026), EN AJOUT : le premier ticket ouvert du banc arrive avec un brouillon tout prêt. */
(function () {
  "use strict";
  const suivant = window.fetch;
  window.fetch = async function (url, init) {
    const r = await suivant(url, init); let corps = {}; try { corps = init && init.body ? JSON.parse(init.body) : {}; } catch (e) {}
    if (!r.ok || !/\/functions\/v1\/admin$/.test(String(url && url.url ? url.url : url)) || corps.action !== "tickets.liste") return r;
    const j = await r.json(); const t = (j.data || []).find((x) => x.statut === "Ouvert" && !x.reponse); if (t) t.brouillon_ia = "Merci pour ton message. Peux-tu me dire sur quel match le virement ne s'enregistre pas ? <b>à échapper</b>";
    return new Response(JSON.stringify(j), { status: 200, headers: { "Content-Type": "application/json" } });
  };
})();

/* Bon envoyé au fournisseur par mail (24/12/2026), EN AJOUT : la liste porte envoye_le, « erp.bon.envoyer » refuse comme le vrai serveur. Rien ne part. */
(function () {
  "use strict";
  const suivant = window.fetch, ENV = {}; let vus = [];
  const rendre = (o, st) => new Response(JSON.stringify(o), { status: st || 200, headers: { "Content-Type": "application/json" } });
  window.fetch = async function (url, init) {
    let corps = {}; try { corps = init && init.body ? JSON.parse(init.body) : {}; } catch (e) {}
    if (!/\/functions\/v1\/admin$/.test(String(url && url.url ? url.url : url)) || !["erp.bons.liste", "erp.bon.envoyer"].includes(corps.action)) return suivant(url, init);
    if (corps.action === "erp.bons.liste") { const r = await suivant(url, init); if (!r.ok) return r;
      const j = await r.json(); vus = j.data || []; vus.forEach((x) => (x.envoye_le = ENV[x.id] || null)); return rendre(j); }
    vus = (await (await suivant(url, Object.assign({}, init, { body: JSON.stringify({ action: "erp.bons.liste" }) }))).json()).data || [];
    const x = vus.find((y) => y.id === corps.id), to = x && (x.fournisseurs || {}).mail_commande;
    const refus = !x ? "Bon introuvable" : x.statut !== "a_commander" ? "Le bon " + x.numero + " n'est pas à commander : rien n'est parti" : ENV[x.id] && corps.encore !== true ? "Bon déjà envoyé : rien n'est reparti" : !to ? "Pas d'adresse de commande valide sur la fiche du fournisseur" : "";
    if (refus) return rendre({ ok: false, error: refus }, x ? 400 : 404);
    ENV[x.id] = new Date().toISOString(); (window.__banc.envois = window.__banc.envois || []).push({ bon: x.numero, a: to });
    return rendre({ ok: true, envoye_le: ENV[x.id], a: to });
  };
})();

/* Relance groupée (25/12/2026), EN AJOUT : avec « ?suivi=groupe », deux arbitres INVENTÉS du banc n'ont aucun téléphone enregistré,
   et le banc répond à « suivi.relances » (personne de relancé). Sans ce paramètre, rien ne change. */
(function () {
  "use strict";
  if (!/[?&]suivi=groupe/.test(location.search)) return;
  const suivant = window.fetch;
  window.fetch = async function (url, init) {
    let corps = {}; try { corps = init && init.body ? JSON.parse(init.body) : {}; } catch (e) {}
    if (!/\/functions\/v1\/admin$/.test(String(url && url.url ? url.url : url))) return suivant(url, init);
    const rep = (o) => new Response(JSON.stringify(Object.assign({ ok: true }, o)), { status: 200, headers: { "Content-Type": "application/json" } });
    if (corps.action === "suivi.relances") return rep({ data: {} });
    if (corps.action !== "arbitres.liste") return suivant(url, init);
    const j = await (await suivant(url, init)).json(); let n = 0;
    (j.data || []).forEach((a) => { if (n < 2 && (a.profil || {}).statut === "actif" && !a.admin) { a.appareils = 0; n++; } });
    return rep(j);
  };
})();
// 26/12/2026 (automatismes) : l'aide à l'inscription est en service, son minuteur, son réglage et sa trace existent sur le banc aussi.
(function () {
  const suivant = window.fetch, iso = (min) => new Date(Date.now() - min * 6e4).toISOString();
  window.fetch = async function (url, init) {
    const u = String(url && url.url ? url.url : url); if (!/\/rest\/v1\/rpc\/rt_automatismes$/.test(u)) return suivant(url, init);
    let corps = {}; try { corps = init && init.body ? JSON.parse(init.body) : {}; } catch (e) {}
    const j = await (await suivant(url, init)).json(), veut = (L, x) => (L || []).includes(x);
    j.taches = (j.taches || []).concat([{ nom: "rt-aide-inscription", horaire: "0 6,7 * * *", actif: true, dernier: iso(300), statut: "succeeded", message: "1 row" }]);
    if (veut(corps.cles, "pub.aide_inscription")) (j.reglages = j.reglages || {})["pub.aide_inscription"] = { actif: true, un_an: true };
    if (veut(corps.actions, "aide.passage")) (j.journal = j.journal || {})["aide.passage"] = { at: iso(300), details: { envoyes: 0, echecs: [] } };
    return new Response(JSON.stringify(j), { status: 200, headers: { "Content-Type": "application/json" } });
  };
})();
