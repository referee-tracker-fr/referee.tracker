/* Banc local Referee Tracker : faux serveur (Supabase + moteur) avec une saison INVENTÉE.
   Chargé avant tous les scripts de l'app, seulement par /banc.html du serveur de test. Aucune donnée réelle, aucun appel réseau
   vers Supabase ou Google : tout est répondu ici. */
(function () {
  "use strict";
  const UID = "00000000-0000-4000-8000-0000000000b1", EMAIL = "alex.martin@example.com", MOTEUR = "https://script.google.com/macros/s/BANC_LOCAL_FAUX_MOTEUR_0123456789/exec";
  // Pas de cache hors ligne sur le banc : on veut toujours le code tout juste modifié.
  try { navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())); navigator.serviceWorker.register = () => Promise.reject(new Error("banc : pas de service worker")); } catch (e) {}
  // b204 — arbitre d'un autre comité : /banc.html?zone=CD35-BRE (comité-ligue). Sans paramètre : CD67 / LRGEB.
  const ZQ = (location.search.match(/[?&]zone=([A-Za-z0-9]{3,6})-([A-Za-z0-9]{2,8})\b/) || []), ZONES = { cd: (ZQ[1] || "CD67").toUpperCase(), ligue: (ZQ[2] || "LRGEB").toUpperCase(), cf: true };
  // b279 — inscrit depuis le site, première connexion : /banc.html?premiere=arbitre ou ?premiere=otm
  const PREMIERE = (location.search.match(/[?&]premiere=(arbitre|otm)\b/) || [])[1];
  const b64 = o => btoa(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
  const exp = Math.floor(Date.now() / 1000) + 10 * 365 * 86400;
  const JETON = b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: UID, email: EMAIL, role: "authenticated", aal: "aal1", session_id: "banc", exp }) + ".banc";
  try {
    localStorage.setItem("rt_sb_session", JSON.stringify({ access_token: JETON, refresh_token: "banc", expires_at: exp }));
    localStorage.setItem("rt_session_email", EMAIL);
    localStorage.setItem("rt_session_since", String(Date.now()));
    localStorage.setItem("rt_derniere_activite", String(Date.now()));
    if (PREMIERE) { localStorage.removeItem("rt_tour_fait"); localStorage.setItem("rt_premiere_connexion", "1"); } else localStorage.setItem("rt_tour_fait", "1");
    localStorage.setItem("rt_avis_plus_tard", String(Date.now() + 30 * 864e5));
  } catch (e) {}

  /* ---------- Saison inventée ---------- */
  const M = [];
  let n = 0;
  const match = o => M.push(Object.assign({
    uid: "BANC-" + (++n), source: "PDF / convocation banc", saison: "2026/2027", format: "5x5", statut: "Actif", heure_rdv: "18:30",
    niveau_administratif: "Régional", type_competition: "Championnat", mon_role: "Arbitre n°2", collegue_nom: "DUPONT Sam", collegue_role: "Crew Chief",
    collegue_telephone: "0600000000", statut_paiement: "À recevoir", recu_recevant: "0", derniere_maj: "2026-12-01T10:00:00Z", regime: "region"
  }, o));
  // Passés (Ligue, à recevoir au 25/11) — servent au test « J'ai reçu un virement »
  match({ date_match: "2026-10-03", code_competition: "RM2", libelle_competition: "RM2 (Poule B)", recevant: "AS SCHAEFFERSHEIM", visiteur_evenement: "REININGUE BC", recevant_court: "Schaeffersheim", visiteur_court: "Reiningue", salle: "Salle des sports", ville: "Schaeffersheim", km_a_r_stats: 64, indemnite_totale: 69, indemnise_par: "LA LIGUE REGIONALE", paiement_type: "Ligue régionale", date_attendue: "2026-11-25" });
  match({ date_match: "2026-10-10", code_competition: "RF2", libelle_competition: "RF2 (Poule C)", recevant: "FURDENHEIM BC", visiteur_evenement: "THAON BASKET", recevant_court: "Furdenheim", visiteur_court: "Thaon", salle: "Gymnase", ville: "Furdenheim", km_a_r_stats: 36, indemnite_totale: 62.6, indemnise_par: "LA LIGUE REGIONALE", paiement_type: "Ligue régionale", date_attendue: "2026-11-25", mon_role: "Crew Chief" });
  match({ date_match: "2026-11-07", code_competition: "PNF", libelle_competition: "PNF (Poule B)", recevant: "SCHWEIGHOUSE BC", visiteur_evenement: "GEISPOLSHEIM CJS 3", recevant_court: "Schweighouse", visiteur_court: "Geispolsheim", salle: "Complexe sportif", ville: "Schweighouse-sur-Moder", km_a_r_stats: 70, indemnite_totale: 53, indemnise_par: "LA LIGUE REGIONALE", paiement_type: "Ligue régionale", date_attendue: "2026-11-25" });
  // Passés reçus
  match({ date_match: "2026-09-27", code_competition: "NF3", libelle_competition: "NF3 (Poule H)", recevant: "US WITTENHEIM", visiteur_evenement: "SCHIRRHEIN CSC", recevant_court: "Wittenheim", visiteur_court: "Schirrhein", salle: "Salle Pierre", ville: "Wittenheim", km_a_r_stats: 210, indemnite_totale: 176, indemnise_par: "LA FEDERATION", paiement_type: "La Fédération (péréquation)", regime: "federation", niveau_administratif: "Championnat de France", statut_paiement: "Reçu", recu_recevant: "176", mode_recevant: "Virement", date_recu_recevant: "2026-11-05" });
  match({ date_match: "2026-10-17", code_competition: "DM3", libelle_competition: "DM3 (Poule A)", recevant: "MORSCHWILLER BC", visiteur_evenement: "BITCHE PAYS DE", recevant_court: "Morschwiller", visiteur_court: "Bitche", salle: "Salle polyvalente", ville: "Morschwiller", km_a_r_stats: 40, indemnite_totale: 40.8, indemnise_par: "LE COMITE DEPARTEMENTAL", paiement_type: "Comité départemental (CD67)", regime: "cd67", niveau_administratif: "Départemental", statut_paiement: "Reçu", recu_recevant: "40.8", mode_recevant: "Virement", date_recu_recevant: "2026-11-10" });
  match({ date_match: "2026-11-11", format: "3x3", code_competition: "3X3", libelle_competition: "JUNIOR LEAGUE 3x3", recevant: "", visiteur_evenement: "Junior League 3x3", salle: "Halle", ville: "Strasbourg", km_a_r_stats: 18, indemnite_totale: 67.8, paiement_type: "Paiement départemental / 3x3", regime: "cd67", niveau_administratif: "3x3", type_competition: "3x3", mon_role: "Arbitre 3x3", date_attendue: "2026-12-11" });
  // À venir
  match({ date_match: "2026-12-05", code_competition: "RM2", libelle_competition: "RM2 (Poule C)", recevant: "MORSCHWILLER BC", visiteur_evenement: "VANDOEUVRE BC", recevant_court: "Morschwiller", visiteur_court: "Vandoeuvre", salle: "Salle polyvalente", ville: "Morschwiller", km_a_r_stats: 40, indemnite_totale: 61.8, indemnise_par: "LA LIGUE REGIONALE", paiement_type: "Ligue régionale", date_attendue: "2027-01-11", mon_role: "Crew Chief" });
  // b211 — un match à la table de marque (OTM Tracker) : badge, filtre Rôle et ligne « dont OTM » visibles sur le banc.
  match({ date_match: "2026-11-30", code_competition: "DM4", libelle_competition: "DM4 (Poule B)", recevant: "GEISPOLSHEIM BC", visiteur_evenement: "LINGOLSHEIM BC", recevant_court: "Geispolsheim", visiteur_court: "Lingolsheim", salle: "Gymnase municipal", ville: "Geispolsheim", km_a_r_stats: 14, indemnite_totale: 18, indemnise_par: "LE CLUB RECEVANT", paiement_type: "Club recevant", regime: "cd67", niveau_administratif: "Départemental", mon_role: "OTM – Chronométreur", collegue_nom: "WEBER Léa", collegue_role: "Arbitre n°1", date_attendue: "2026-12-30" });
  // b306 — cas réel : relevé Fédération « virement à partir du 15/12/2026 »
  match({ date_match: "2026-11-29", code_competition: "NF3", libelle_competition: "NF3 (Poule H)", recevant: "HOENHEIM SPORTS", visiteur_evenement: "S.I. GRAFFENSTADEN - 1", recevant_court: "Hoenheim", visiteur_court: "S.I.G", salle: "Gymnase", ville: "Hoenheim", km_a_r_stats: 30, indemnite_totale: 106.4, indemnise_par: "LA FEDERATION", paiement_type: "La Fédération (péréquation)", regime: "federation", niveau_administratif: "Championnat de France", date_attendue: "2026-12-31", date_paiement: "2026-12-15" });
  match({ date_match: "2026-12-06", code_competition: "NF3", libelle_competition: "NF3 (Poule H)", recevant: "DUTTLENHEIM LC - 1", visiteur_evenement: "S.I. GRAFFENSTADEN - 1", recevant_court: "Duttlenheim", visiteur_court: "S.I.G", salle: "Gymnase", ville: "Duttlenheim", km_a_r_stats: 30, indemnite_totale: 106.4, indemnise_par: "LA FEDERATION", paiement_type: "La Fédération (péréquation)", regime: "federation", niveau_administratif: "Championnat de France", heure_rdv: "15:00", date_attendue: "2027-01-31" });
  match({ date_match: "2026-12-13", format: "3x3", code_competition: "3X3", libelle_competition: "BUSINESS LEAGUE 3x3 - STOP 5", recevant: "", visiteur_evenement: "Business League 3x3", salle: "Halle", ville: "Strasbourg", km_a_r_stats: 18, indemnite_totale: 47.8, paiement_type: "Paiement départemental / 3x3", regime: "cd67", niveau_administratif: "3x3", type_competition: "3x3", mon_role: "Arbitre 3x3", date_attendue: "2027-01-11", heure_rdv: "19:00" });
  match({ date_match: "2026-12-19", code_competition: "NMU15-ELITE", libelle_competition: "NMU15 ELITE", recevant: "REIMS CHAMPAGNE BASKET", visiteur_evenement: "S.I. GRAFFENSTADEN", recevant_court: "Reims", visiteur_court: "S.I.G", salle: "Complexe René Tys", ville: "Reims", km_a_r_stats: 700, indemnite_totale: 310, indemnise_par: "LES ASSOCIATIONS A PARTS EGALES", paiement_type: "Parts égales (2 clubs)", regime: "parts_egales", niveau_administratif: "Championnat de France", heure_rdv: "20:00" });
  match({ date_match: "2026-12-20", code_competition: "DM3", libelle_competition: "DM3 (Poule A)", recevant: "ILLKIRCH BC", visiteur_evenement: "MORSCHWILLER BC", recevant_court: "Illkirch", visiteur_court: "Morschwiller", salle: "Gymnase", ville: "Illkirch-Graffenstaden", km_a_r_stats: 22, indemnite_totale: 40.8, indemnise_par: "LE COMITE DEPARTEMENTAL", paiement_type: "Comité départemental (CD67)", regime: "cd67", niveau_administratif: "Départemental", date_attendue: "2027-01-11" });

  // b205 — deux matchs de coupe (le code « CPE » seul ne dit pas le niveau : l'étiquette doit afficher « CPE U15M » et « CPE SM »)
  match({ date_match: "2026-12-12", code_competition: "CPE", libelle_competition: "CPE U15M T2 1/8ème", recevant: "FURDENHEIM BC", visiteur_evenement: "ILLKIRCH BC", recevant_court: "Furdenheim", visiteur_court: "Illkirch", salle: "Gymnase", ville: "Furdenheim", km_a_r_stats: 36, indemnite_totale: 44.4, indemnise_par: "LE COMITE DEPARTEMENTAL", paiement_type: "Comité départemental (CD67)", regime: "cd67", niveau_administratif: "Départemental", type_competition: "Coupe", date_attendue: "2027-01-11", heure_rdv: "14:00" });
  match({ date_match: "2026-11-18", code_competition: "CPE", libelle_competition: "CPE CMUT. SM - 1er", recevant: "SCHWEIGHOUSE BC", visiteur_evenement: "MORSCHWILLER BC", recevant_court: "Schweighouse", visiteur_court: "Morschwiller", salle: "Complexe sportif", ville: "Schweighouse-sur-Moder", km_a_r_stats: 70, indemnite_totale: 60, indemnise_par: "LE COMITE DEPARTEMENTAL", paiement_type: "Comité départemental (CD67)", regime: "cd67", niveau_administratif: "Départemental", type_competition: "Coupe", date_attendue: "2026-12-11", heure_rdv: "20:30" });
  // b229 — un match OTM à venir (code e-Marque, correspondant du club) : dossier OTM, « Mon sac », « Je ne peux pas venir ».
  match({ date_match: "2026-12-27", heure_rdv: "20:00", niveau_administratif: "Départemental", code_competition: "DM2", libelle_competition: "DM2 (Poule A)", recevant: "ILLKIRCH BC", visiteur_evenement: "FURDENHEIM BC", recevant_court: "Illkirch", visiteur_court: "Furdenheim", salle: "Gymnase", ville: "Illkirch-Graffenstaden", km_a_r_stats: 16, indemnite_totale: 18, indemnise_par: "LE CLUB RECEVANT", paiement_type: "Club recevant", regime: "cd67", mon_role: "OTM – Marqueur", code_e_marque: "BANC7Q2X", correspondant_recevant_nom_tel: "M. EXEMPLE 03 88 00 00 00", otm_chronometreur: "LAMBERT Noé", collegue_nom: "WEBER Léa", collegue_role: "Arbitre n°1" });
  if (/[?&]sans_hotel\b/.test(location.search)) for (let i = M.length - 1; i >= 0; i--) if (M[i].km_a_r_stats >= 400) M.splice(i, 1);
  /* b239 — formule Découverte : /banc.html?formule=decouverte (&otm=1 : OTM seul ; &abonne=1 : fin d'abonnement au lieu de fin d'essai ; &neuf=1 : compte neuf, sans essai).
     Même règle que la base (rt_decouverte.sql) : un match réduit ne part pas vers l'app, seulement sa date.
     Gamme OTM Tracker : ?formule=otm_table ou otm_table_pro (&otm=1 : OTM seul, sinon arbitre et OTM). */
  const DEC = /[?&]formule=decouverte\b/.test(location.search), OTM = /[?&]otm=1\b/.test(location.search), FIN = "2026-10-15T10:00:00Z";
  const jourDans = n => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  if (DEC) {
    [[3, "5x5"], [10, "5x5"], [16, "3x3"], [17, "5x5"]].forEach(([n, format], i) => match({ date_match: jourDans(n), format, code_competition: "RM2", libelle_competition: "RM2 (Poule C)", recevant: format === "3x3" ? "" : "SECRET " + i, visiteur_evenement: format === "3x3" ? "SECRET 3x3" : "REININGUE BC", salle: "Salle polyvalente", ville: "Morschwiller", km_a_r_stats: 40, indemnite_totale: 60, statut: i === 3 ? "Annulé" : "Actif" }));
  }
  if (DEC || /[?&]formule=otm_/.test(location.search)) try { if (OTM) localStorage.setItem("rt_officiel", "otm"); else localStorage.removeItem("rt_officiel"); } catch (e) {}
  function ouverts() {
    const auj = jourDans(0), pro = M.filter(r => r.format === "5x5" && r.statut === "Actif" && r.date_match >= auj).map(r => r.date_match).sort()[0];
    return new Set(M.filter(r => r.source === "MANUEL" || r.date_match < FIN.slice(0, 10) || (r.format === "5x5" && (r.date_match === pro || (r.date_match.slice(0, 7) === auj.slice(0, 7) && r.date_match <= auj)))).map(r => r.uid));
  }
  // Classement (NF3 poule H, 4 équipes inventées autour du match du 06/12)
  const R = [["2026-09-13", "DUTTLENHEIM LC - 1", "S.I. GRAFFENSTADEN - 1", 62, 64], ["2026-09-13", "US WITTENHEIM", "SCHIRRHEIN C.S.C.SN", 56, 64],
    ["2026-09-20", "S.I. GRAFFENSTADEN - 1", "US WITTENHEIM", 66, 49], ["2026-09-20", "SCHIRRHEIN C.S.C.SN", "DUTTLENHEIM LC - 1", 62, 60],
    ["2026-09-27", "DUTTLENHEIM LC - 1", "US WITTENHEIM", 79, 51], ["2026-09-27", "SCHIRRHEIN C.S.C.SN", "S.I. GRAFFENSTADEN - 1", 70, 65]];
  const FFBB = R.map((r, i) => ({ id: "banc-" + i, date: r[0], competition: "nf3", equipe1: r[1], equipe2: r[2], score1: String(r[3]), score2: String(r[4]), joue: true, maj: "2026-12-04T05:00:00Z" }));

  const T = {
    matchs: M,
    profils: [{ user_id: UID, prenom: "Alex", nom_ffbb: "MARTIN ALEX", email_ffbb: EMAIL, email_connexion: EMAIL, telephone: "0600000000", niveau: "Région 2 (REG-2)", parcours: null,
      zones: ZONES, statut: "actif", onboarding_fait: true, fiche_maj_le: "2026-11-20T10:00:00Z", api_url: MOTEUR, fonctions: {}, communications: { offres: false },
      adresse_reception: "alex@example.com", moteur_etat: {} }],
    ffbb_rencontres: FFBB, ffbb_meta: [{ last_update: "2026-12-04T05:00:00Z" }],
    evaluations: [
      { sheet_row: 1, date_depot: "2026-10-20", date_evaluation: "2026-10-17", type: "Observation de match", observateur: "", championnat: "RM2", note_20: 14.2, calls: 15, controle: 14, mecanique: 13, communication: 15, physique: 14, saison: "2026/2027", note_brute: "71/100", note_estimee: "non", points_forts: "Placement | Communication", plan_de_travail: "Mécanique en transition" },
      { sheet_row: 2, date_depot: "2026-11-12", date_evaluation: "2026-11-07", type: "Observation de match", observateur: "", championnat: "PNF", note_20: 15.1, calls: 15, controle: 16, mecanique: 14, communication: 15, physique: 15, saison: "2026/2027", note_brute: "", note_estimee: "oui", points_forts: "Contrôle du match", plan_de_travail: "Mécanique" }],
    qcm: [{ id: 3, date: "2026-11-28", score: 16, total: 20, pourcentage: 80, duree_min: 12, mode: "exam", faiblesses: "" }, { id: 2, date: "2026-11-20", score: 13, total: 20, pourcentage: 65, duree_min: 9, mode: "entrainement", faiblesses: "Fautes" }],
    hotels: [], contacts: [], procedures: [], niveaux: [], formations: [], elicence: [], annonces: [], confirmations: [], reglement_favoris: [],
    baremes_proposes: [], config_globale: [], push_subscriptions: [], tickets: [], rapports: [], indispos: [], depenses: [], virements: [], app_env: [], connexions: []
  };
  if (PREMIERE) Object.assign(T.profils[0], { fiche_maj_le: null, officiel: PREMIERE, adresse_reception: "alex@referee-tracker.fr", fournisseur_mail: "gmail" }, PREMIERE === "otm" ? { niveau: null, niveau_otm: "Régional" } : {});
  window.__banc = { tables: T, appels: [], ecritures: [], rpc: [],
    parrainage: { actif: true, code: "RT7K3M9P", saison: "2026/2027", max: 3, comptes: 2, valides: 1, ambassadeur: false,
      filleuls: [{ prenom: "Marc", initiale: "D", etat: "paye" }, { prenom: "Julie", initiale: "L", etat: "valide" }] },
    fiches: /[?&]sans_fiches\b/.test(location.search) ? null : { cd: ZONES.cd.toLowerCase(), ligue: ZONES.ligue.toLowerCase(), cf: true, fiches: ZONES.cd !== "CD67" ? [] : [
      ["contact", "comite", "repartition", "Répartition du comité", "Pour toute question sur une désignation départementale.", "0300000001", "comite@example.com", "2026-09-10"],
      ["contact", "ligue", "repartition", "Répartition de la ligue", "Désignations régionales. Prévenir par mail et par téléphone.", "", "ligue@example.com", "2026-09-12"],
      ["contact", "ligue", "discipline", "Commission de discipline", "", "", "discipline@example.com", null],
      ["contact", "france", "repartition", "Répartition du secteur Nord-Est", "Championnat de France, jeunes et seniors.", "0300000003", "france@example.com", "2026-09-12"],
      ["procedure", "ligue", "discipline", "Rapport après une faute disqualifiante", "1. Prévenir la ligue le soir même.\n2. Envoyer le rapport sous 24 h.", "", "discipline@example.com", "2026-09-12"]
    ].map((x, i) => ({ id: i + 1, genre: x[0], niveau: x[1], pour: "tous", fonction: x[2], titre: x[3], contenu: x[4], telephone: x[5], email: x[6], lien: "", importance: "Importante", verifie_le: x[7], a_verifier: !x[7], signalee: false })) },
    points: { actif: true, saison: "2026/2027", plafond: 1000, solde: 930, usage_saison: 530, mois_saison: 0, mouvements: [], recompenses: [] } };
  let favId = 100;

  const rep = (corps, statut, entetes) => new Response(typeof corps === "string" ? corps : JSON.stringify(corps), { status: statut || 200, headers: Object.assign({ "Content-Type": "application/json" }, entetes || {}) });
  const vraiFetch = window.fetch.bind(window);

  function rest(url, opts) {
    const u = new URL(url), table = u.pathname.replace("/rest/v1/", ""), m = (opts && opts.method || "GET").toUpperCase(), q = u.searchParams;
    if (table.indexOf("rpc/") === 0) {
      { let corps = null; try { corps = JSON.parse((opts && opts.body) || "null"); } catch (e) {} window.__banc.rpc.push({ nom: table.slice(4), corps }); }   // b205 : appels de fonctions de la base, pour les tests
      const F = (/[?&]formule=(essentiel|pro|elite|lecture_seule|otm_table_pro|otm_table)\b/.exec(location.search) || [])[1];
      if (F && table === "rpc/rt_mon_acces") return rep({ pack: F, formule: F === "lecture_seule" ? null : F, gamme: /^otm_/.test(F) ? "otm" : "arbitre", etat: "actif", paiement_actif: true, decouverte_ouverte: true, payee_jusqu_au: "2027-09-01T00:00:00Z", periode: "saison" });
      if (DEC && table === "rpc/rt_mon_acces") return rep(/[?&]neuf=1/.test(location.search) ? { pack: "decouverte", paiement_actif: true, decouverte_ouverte: true } : { pack: "decouverte", etat: /[?&]abonne=1/.test(location.search) ? "resilie" : "essai", paiement_actif: true, decouverte_ouverte: true, decouverte_depuis: FIN });
      if (DEC && table === "rpc/rt_decouverte") { const o = ouverts(); return rep({ reduits: M.filter(r => !o.has(r.uid)).map(r => ({ date: r.date_match, format: r.format, annule: r.statut !== "Actif" })), essai: M.filter(r => r.date_match < FIN.slice(0, 10)).map(r => r.uid) }); }
      if (table === "rpc/rt_fiche_maj") { T.profils[0].fiche_maj_le = new Date().toISOString(); return rep({ ok: true, niveau: T.profils[0].niveau, cf: true }); }
      if (table === "rpc/rt_import_etat") return rep({ ok: true, fichiers: 0 });
      // Fiches par zone : données inventées (le vrai choix est dans la base, SUPABASE/fiches-zone)
      if (table === "rpc/rt_mes_fiches") return window.__banc.fiches ? rep(window.__banc.fiches) : rep({ message: "fonction absente" }, 404);
      // b200 — parrainage et points : données inventées (le vrai calcul est dans la base, SUPABASE/parrainage-points)
      // b304 — question du trimestre : ?satisfaction=1 la montre ; sans lui, la fonction n'existe pas (comme avant sa pose en base)
      if (table === "rpc/rt_satisfaction") return /[?&]satisfaction=1/.test(location.search) ? rep({ ok: true, afficher: true }) : rep({ message: "fonction absente" }, 404);
      if (table === "rpc/rt_mes_parrainages") return rep(window.__banc.parrainage);
      if (table === "rpc/rt_mes_points") return rep(window.__banc.points);
      if (table === "rpc/rt_points_depenser") {
        const couts = { mois: 800, collector: 300, livraison: 400, bon10: 1000 }, P = window.__banc.points; let k = ""; try { k = JSON.parse(opts.body || "{}").p_type; } catch (e) {}
        if (!couts[k]) return rep({ message: "type" }, 400);
        if (P.solde < couts[k]) return rep({ message: "solde" }, 400);
        P.solde -= couts[k]; P.recompenses.push({ type: k, etat: "a_appliquer", code: null }); if (k === "mois") P.mois_saison++;
        return rep({ ok: true, solde: P.solde });
      }
      return rep({ ok: true });
    }
    const rows = T[table] || [];
    if (m !== "GET" && m !== "HEAD") { let corps = null; try { corps = JSON.parse(opts.body || "null"); } catch (e) {} window.__banc.ecritures.push({ table, methode: m, filtre: u.search, corps }); }   // b204 : ce que l'app envoie, pour les tests
    if (m === "GET" || m === "HEAD") {
      if (Number(q.get("offset") || 0) > 0) return rep([]);
      let l = rows.slice();
      if (DEC && table === "matchs") { const o = ouverts(); l = l.filter(r => o.has(r.uid)); }
      if (table === "config_globale") return rep(rows);   // b204 : vide par défaut, remplie par un test (window.__banc.tables.config_globale)
      if (table === "consentements") { const v = (q.get("version") || "").replace(/^eq\./, ""); return rep(v ? [{ version: v }] : [{ version: "banc" }]); }
      for (const [k, v] of q.entries()) { if (/^(select|order|limit|offset)$/.test(k)) continue; if (/^eq\./.test(v)) l = l.filter(r => String(r[k]) === v.slice(3)); if (v === "is.null") l = l.filter(r => r[k] == null); if (/^like\..*\*$/.test(v)) l = l.filter(r => String(r[k]).startsWith(v.slice(5, -1))); }
      const lim = Number(q.get("limit") || 0); if (lim) l = l.slice(0, lim);
      return rep(l);
    }
    if (m === "POST") {
      const b = JSON.parse(opts.body || "{}"), lignes = Array.isArray(b) ? b : [b];
      const crees = lignes.map(x => Object.assign({ id: ++favId, user_id: UID, cree_le: new Date().toISOString() }, x));
      if (T[table]) T[table] = crees.concat(T[table]);
      return rep(crees, 201);
    }
    if (m === "DELETE") { const id = (q.get("id") || "").replace(/^eq\./, ""); if (T[table]) T[table] = T[table].filter(r => String(r.id) !== id); return rep([], 200); }
    if (m === "PATCH") {   // b204 : appliqué aux lignes visées (filtres eq.), pour relire ce qui vient d'être enregistré
      const b = JSON.parse(opts.body || "{}"); let l = rows;
      for (const [k, v] of q.entries()) if (/^eq\./.test(v)) l = l.filter(r => String(r[k]) === v.slice(3));
      l.forEach(r => Object.assign(r, b)); return rep([], 200);
    }
    return rep([]);
  }

  function moteur(opts) {
    let b = {}; try { b = JSON.parse(opts && opts.body || "{}"); } catch (e) {}
    const a = b.action || "";
    window.__banc.appels.push(a);
    if (DEC && !/^(me|ping|config|settings\.|couts\.get|onboarding\.|ticket\.|notif\.test|mails\.sync|alertes?\.|setContact|mission\.(annuler|ecarter)|elicence|emarque\.|sb\.sync|logout)/.test(a) && !(OTM && a === "match.ajouter")) return rep({ success: false, error: "Cette fonction n'est pas incluse dans ta formule.", formule: true });
    const ok = x => rep(Object.assign({ success: true }, x || {}));
    switch (a) {
      case "me":   // b204 : comme le vrai moteur, la session rend aussi les réglages (dont le comité et la ligue)
      case "settings.get": return ok({ email: EMAIL, config: { profil: { prenom: "Alex", nom_ffbb: "MARTIN ALEX", email_connexion: EMAIL, email_ffbb: EMAIL, niveau: "Région 2 (REG-2)", adresse: "1 rue du Stade", code_postal: "67000", ville: "Strasbourg", zones: ZONES },
        tarifs: { indemnite_km: 0.4, usure_km: 0 }, vehicules: [{ nom: "Clio IV", conso: 5.2, cv: 4, carburant: "e10", depuis: "01/09/2022" }, { nom: "Peugeot 208", conso: 5.6, cv: 5, carburant: "e10", depuis: "01/09/2026" }] } });
      case "couts.get": return ok({ couts: { prix: [], entretien: [] } });
      case "config": return ok({ config: { couts: {}, vehicles: [{ nom: "Peugeot 208", conso: 5.6, cv: 5, carburant: "e10", depuis: "01/09/2026" }], carburants: {} } });
      case "reglement.docs": return ok({ result: { ok: true, docs: [], cache: null, modele: "banc" } });
      // b199 — exemple selon le niveau envoyé par l'app : faute disruptive en haut niveau, faute antisportive ailleurs (FFBB 2026-2027).
      case "reglement.ask": { const hn = b.niveau === "HN", nom = hn ? "Faute disruptive" : "Faute antisportive", art = hn ? "Art. 37.1.1" : "Art. 37.1 (règles hors haut niveau)";
        return ok({ result: { ok: true, type: "reponse", verdict: nom, decision: "Contact par derrière sur un joueur en progression vers le panier, sans défenseur devant lui : " + nom.toLowerCase() + ".", reponse: nom + ".",
        regles: [{ ref: art, doc: "Règlement (exemple du banc)", texte: "Contact illégal par derrière ou latéralement sur un joueur en progression vers le panier, sans adversaire entre lui et le panier…" }, { ref: hn ? "Art. 37.2.2" : "Art. 37.2", doc: "Règlement (exemple du banc)", texte: "2 lancers francs, puis remise en jeu en zone avant…" }],
        application: ["Arrête le jeu et signale la " + nom.toLowerCase() + ".", "2 lancers francs pour le joueur victime de la faute, puis remise en jeu en zone avant, côté opposé à la table."], proche: false, sources: [], ms: { total: 1200, ia: 1100 }, passages: 12 } }); }
      case "hotels": return ok({ data: [] });
      case "ping": return ok({ pong: true });
      // b228 — « Modifier le match » : même règle que le vrai moteur (ZB228.gs) pour les valeurs d'origine gardées.
      // b235 — match de club sans convocation : contrôles essentiels du vrai moteur (ZB235.gs), ligne ajoutée à la table matchs du banc.
      case "match.ajouter": {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date || "")) return rep({ success: false, error: "Date du match manquante ou illisible" });
        if (!(b.club || "").trim()) return rep({ success: false, error: "Club à indiquer (celui qui organise ou reçoit)" });
        const POSTES = { arbitre: "Arbitre", marqueur: "OTM – Marqueur", "aide-marqueur": "OTM – Aide-marqueur", chrono: "OTM – Chronométreur", "chrono-tirs": "OTM – Chronométreur des tirs" };
        const uid = "MANUEL_" + b.date.replace(/-/g, "") + "_banc" + (T.matchs.length + 1);
        T.matchs.push({ uid, source: "MANUEL", format: "5x5", statut: "Actif", saison: "2026/2027", date_match: b.date, heure_rdv: b.heure || "",
          recevant: b.club, salle: b.salle || "", ville: b.ville || "", mon_role: POSTES[b.poste] || "Arbitre", indemnite_totale: b.montant || "",
          libelle_competition: b.competition || "Match de club", niveau_administratif: "Club", user_id: UID });
        return ok({ row: null });
      }
      case "match.modifier": {
        let lignes = []; try { lignes = state.allRows; } catch (e) {}   // « state » est une constante de app.js, pas une propriété de window
        const brut = (lignes || []).map(window.rawOf_).find(r => r && r.UID === b.uid);
        if (!brut) return rep({ success: false, error: "Match introuvable" });
        const r = Object.assign({}, brut); let corr = {}; try { corr = JSON.parse(r.Corrections || "{}"); } catch (e) {}
        if (typeof b.champs === "string") { try { b.champs = JSON.parse(b.champs); } catch (e) { b.champs = {}; } }   // comme le vrai moteur : champs arrive en texte
        if (b.annuler === "1") { Object.keys(corr).forEach(c => { r[c] = corr[c]; }); corr = {}; }
        else Object.keys(b.champs || {}).forEach(c => { if (!(c in corr)) corr[c] = r[c] == null ? "" : r[c]; r[c] = b.champs[c]; });
        r.Corrections = Object.keys(corr).length ? JSON.stringify(corr) : "";
        return ok({ result: { modifies: Object.keys(b.champs || corr).length }, row: r });
      }
      default: return ok({ data: [], result: { ok: true } });
    }
  }

  // b199 — stockage (formulaires officiels ajoutés par l'arbitre) : en mémoire, perdu au rechargement de la page.
  const STO = {};
  async function stockage(url, opts) {
    const m = (opts && opts.method || "GET").toUpperCase(), ch = decodeURIComponent(url.split("/storage/v1/object/")[1].split("?")[0].replace(/^authenticated\//, ""));
    if (m === "POST") { if (STO[ch]) return rep({ error: "Duplicate" }, 400); const b = opts.body; STO[ch] = new Uint8Array(await (b instanceof Blob ? b : new Blob([b])).arrayBuffer()); return rep({ Key: ch }); }
    if (m === "DELETE") { delete STO[ch]; return rep({}); }
    return STO[ch] ? new Response(STO[ch], { status: 200, headers: { "Content-Type": "application/pdf" } }) : rep({ error: "not_found" }, 400);
  }
  window.__banc.stockage = STO;

  window.fetch = function (entree, opts) {
    const url = String(entree && entree.url || entree);
    if (url.indexOf("supabase.co") !== -1) {
      if (url.indexOf("/rest/v1/") !== -1) return Promise.resolve(rest(url, opts));
      if (url.indexOf("/storage/v1/object/") !== -1) return stockage(url, opts);
      if (url.indexOf("/auth/v1/user") !== -1) return Promise.resolve(rep({ id: UID, email: EMAIL, factors: [] }));
      if (url.indexOf("/auth/v1/token") !== -1) return Promise.resolve(rep({ access_token: JETON, refresh_token: "banc", expires_in: 3600, expires_at: exp }));
      if (url.indexOf("/functions/v1/retours") !== -1) return Promise.resolve(rep({ ok: true, repondu: true }));
      if (url.indexOf("/functions/v1/") !== -1) return Promise.resolve(rep({ ok: true }));
      return Promise.resolve(rep({}));
    }
    if (url.indexOf("script.google.com") !== -1 || url.indexOf("googleusercontent.com") !== -1) {
      // b205 — moteur lent ou muet, pour voir ce que l'app montre pendant l'attente : /banc.html?moteur_lent=4000 (millisecondes)
      // ou ?moteur_panne=1 (aucune réponse : l'appel ne se termine que si l'app l'abandonne).
      const lent = Number((location.search.match(/[?&]moteur_lent=(\d{1,6})/) || [])[1] || 0);
      if (/[?&]moteur_panne=1/.test(location.search)) return new Promise((ok, ko) => { const s = opts && opts.signal; if (s) s.addEventListener("abort", () => ko(Object.assign(new Error("Abandon"), { name: "AbortError" }))); });
      return lent ? new Promise(ok => setTimeout(() => ok(moteur(opts)), lent)) : Promise.resolve(moteur(opts));
    }
    if (/nominatim|osrm|api-adresse|data\.gouv|geo\.api/.test(url)) return Promise.resolve(rep([]));
    return vraiFetch(entree, opts);
  };
  console.log("%cBANC LOCAL : faux serveur actif (saison inventée, aucune donnée réelle)", "color:#b45309;font-weight:bold");
})();
