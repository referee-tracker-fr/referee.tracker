/* REF CLIPS dans l'admin (30/12/2026, retours de Clément) : Vue d'ensemble, Utilisation, Utilisateurs, Codes et thèmes. La page « Versions et erreurs » est dans admin-technique.js.
   Trois niveaux à ne jamais mélanger : fichiers téléchargés (GitHub), comptes connectés, comptes qui partagent leurs mesures. Seuls les derniers ont des chiffres d'usage.
   Une famille de mesures vide ne prend pas de carte. Les calculs sans écran sont dans A.refclips (essais : tests/refclips.test.js). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, VZ, cache, fmt, fmtD, minutesTxt, dit, encadre, replier, tableau, badge } = A;
  const J = 864e5, num = (v) => Number(v) || 0, pl = (n, un, plus) => VZ.n(n) + " " + (n > 1 ? plus || un + "s" : un), part = (a, b) => (b ? Math.round((num(a) * 100) / b) : 0), pc = (a, b) => (b ? part(a, b) + " %" : "—");
  const jj = (d) => String(d || "").slice(8, 10) + "/" + String(d || "").slice(5, 7), OS = (o) => ({ mac: "Mac", windows: "PC Windows", linux: "Linux" }[o] || o || "—"), nomR = (a) => [...new Set(String(a.nom || "").trim().split(/\s+/))].join(" ");   // prénom et nom se répètent parfois dans la base

  // Anciens codes, avant la grille 2.4 : ceux déjà comptés sont ajoutés à leur remplaçant ; null = plus d'équivalent. La liste actuelle vient de Nomenclature.
  const REMPLACES = {"V-PAL":"V-DRI",FUM:"V-DRI","V-JEM5s":"V-5s","V-GOAL":"V-GT","F-DEF-POU":"F-POU","F-DEF-HOLD":"F-HOLD","F-DEF-UIM":"F-USA","F-DEF-HDC":"F-HDC","F-DEF-OBS":"F-OBS","F-DEF-TIR":"F-AOS","F-DEF-AOS":"F-AOS","F-DEF-REB":"F-REB","F-DEF-INT":"F-INT","F-OFF-CHA":"F-PF","F-OFF-ECR":"F-ECR","F-OFF-DEM":null,"F-OFF-INT":"F-INT","F-OFF-TIR":"F-TIR","F-HB":null,"F-BUZ":"F-BUZZ","F-PP":"F-INT","F-VER":null,DF:"F-DF","FAS-C1":"F-FAS-C1","FAS-C2":"F-FAS-C2","FAS-C3":"F-FAS-C3","FAS-C4":"F-FAS-C4","FAS-C5":null,"FT-JOU":"F-FT","FT-SIMU":"F-FT","FT-ENT":"F-FT","FT-BAN":"F-FT","FD-JOU":"F-FD","FD-ENT":"F-FD","FD-BAN":"F-FD",BAG:"G-BAG","M-AT-BON":null,"M-AT-BAD":null,"M-AT-CRO":"M-CRO","M-AT-AID":"M-AID","M-AT-HZ":"M-HZ","M-AK-BON":null,"M-AK-BAD":null,"M-AK-AID":"M-AID","M-AK-HZ":"M-HZ","M-AC-BON":null,"M-AC-BAD":null,"M-AC-AID":"M-AID","M-AC-HZ":"M-HZ","M-DOU":"M-DW","M-TRI":"M-TW",GEST:null,"TIR-BUZ":"G-TIR BUZZ",CC:"G-CC","G-ARB":null,"G-ERR-RECT":"G-ER","G-VID":"G-IRS","G-14s24s":"G-14-24","G-MQR":null};
  const THEMES = { VIOLATIONS: "Violations", FAUTES: "Fautes", MECANIQUE: "Mécanique", GESTION: "Gestion" }, THEME_DE = {}, LIB = {}, CLIPS = window.RT_CLIPS;
  const GRILLE = {}, ANCIENS = {}, vider = (o) => Object.keys(o).forEach((k) => delete o[k]);
  /** Pose la liste réglée dans Nomenclature (sans réglage : celle livrée avec le logiciel). Un code retiré compte pour son remplaçant ; sans remplaçant, il est montré à part. */
  function poserListe(v) {
    const n = v && v.categories && !CLIPS.refus(v) ? v : CLIPS.defaut(); [GRILLE, ANCIENS, THEME_DE, LIB].forEach(vider);
    Object.entries(n.categories).forEach(([t, L]) => { GRILLE[t] = {}; L.forEach(([l, c]) => { GRILLE[t][c] = l; THEME_DE[c] = t; LIB[c] = l; }); });
    const R = { ...REMPLACES }; Object.values(CLIPS.CODES).flat().forEach(([, c]) => { if (!THEME_DE[c]) R[c] = null; }); n.retires.forEach((t) => { R[t[1]] = t[3]; });
    const suite = (c, vus = []) => (!c || vus.includes(c) ? null : THEME_DE[c] ? c : suite(R[c], vus.concat(c)));
    Object.keys(R).forEach((c) => { if (!THEME_DE[c]) ANCIENS[c] = suite(R[c]); });
  }
  poserListe();
  // Familles de compteurs du logiciel. « tout » : la liste complète des façons de faire, pour voir celles qui ne servent jamais.
  const NOMS = {
    methode: { tuile: "Clic sur une tuile", recherche: "Recherche au clavier", favori: "Clic sur un favori", favori_clavier: "Favori au clavier (1 à 9)", panneau: "Panneau du 2e écran", panneau_recherche: "Recherche du 2e écran" },
    action: { relire_clip: "Revoir un clip", clip_grand: "Clip en grand", image_par_image: "Image par image", plein_ecran: "Plein écran", qt_repere: "Repère de quart-temps", clip_long_debut: "Clip long", annuler: "Annuler", video_lien: "Vidéo ouverte par un lien" },
    modif: { duree: "Durée du clip", debut_ici: "Début placé à la main", prolongation: "Clip prolongé", code: "Code changé", code2: "Second code", prefixe: "Valeur changée", qt: "Quart-temps changé", concerne: "Arbitre concerné", note: "Note écrite", dessin: "Dessin sur l'image", dessin_retire: "Dessin retiré", suppression: "Clip supprimé" },
    prefixe: { aucun: "Sans valeur", CC: "Sifflé, et juste (CC)", IC: "Sifflé à tort (IC)", CNC: "Pas sifflé, et juste (CNC)", INC: "Oubli (INC)", AD: "Avis demandé (AD)", NA: "Impossible à juger (NA)", OUB: "Oubli, ancienne grille (OUB)", INV: "Invention, ancienne grille (INV)", INVS: "Inversion, ancienne grille (INVS)", NOC: "No call, ancienne grille (NOC)", SIMU: "Simulation, ancienne grille (SIMU)" },
    match: { referee_tracker: "Choisi dans la liste Referee Tracker", libre: "Créé à la main" }, niveau: { SENIOR: "Matchs seniors", JEUNE: "Matchs jeunes" },
    qualite: { origine: "Qualité d'origine", leger: "Léger, pour l'envoi" }, export: { annule: "Export annulé", echec: "Export en échec" }, conversion: { rapide: "Conversion rapide", complete: "Conversion complète", echec: "Conversion en échec" },
    deux_ecrans: { un: "Fenêtre séparée, un écran", deux: "Deux écrans" }, rt: { connexion: "Connexion", double_auth: "Double authentification", liste_hors_ligne: "Liste lue hors ligne", match_hors_liste: "Match absent de la liste" }, qt: { QT1: "1er quart-temps", QT2: "2e quart-temps", QT3: "3e quart-temps", QT4: "4e quart-temps", PROL: "Prolongation" },
  };
  const REGLAGES = { before: "Secondes avant l'action", after: "Secondes après l'action", quality: "Qualité d'export", crewOn: "Arbitre concerné", refs: "Nombre d'arbitres", favs: "Favoris", langue: "Langue", durees_par_theme: "Durées par thème" };
  /** « after_8 » → « Secondes après l'action : 8 ». */
  const reglageLib = (k) => { const c = Object.keys(REGLAGES).find((x) => k === x || k.startsWith(x + "_")); if (!c) return k.replace(/_/g, " "); const v = k.slice(c.length + 1); return REGLAGES[c] + (v ? " : " + ({ true: "oui", false: "non", origine: "origine", leger: "léger", fr: "français", en: "anglais" }[v] || v) : ""); };
  const lib = (f, k) => (f === "reglage" ? reglageLib(k) : (NOMS[f] || {})[k] || k.replace(/_/g, " "));

  // ---------- calculs ----------
  const fam = (S, f) => Object.entries((S && S.compteurs) || {}).filter(([k]) => k.startsWith(f + ":")).map(([k, v]) => ({ k: k.slice(f.length + 1), v: num(v) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const tot = (L) => L.reduce((t, x) => t + x.v, 0);
  /** Codes utilisés, ramenés à la grille actuelle ; « perdus » : anciens codes sans équivalent ; « jamais » : codes de la grille jamais posés, par thème. */
  function codes(S) {
    const C = {}, perdus = [];
    fam(S, "code").forEach(({ k, v }) => { const c = k.replace(/_/g, " "), n = THEME_DE[c] ? c : ANCIENS[c]; if (n) C[n] = (C[n] || 0) + v; else perdus.push({ k: c, v }); });
    const L = Object.entries(C).map(([k, v]) => ({ k, v, l: LIB[k], t: THEME_DE[k] })).sort((a, b) => b.v - a.v);
    return { L, perdus, jamais: Object.fromEntries(Object.entries(GRILLE).map(([t, o]) => [t, Object.keys(o).filter((c) => !C[c])])), total: Object.keys(LIB).length };
  }
  /** Du match à l'export, en personnes : où on perd du monde. Seulement ceux qui partagent leurs mesures. */
  function parcours(S) {
    const R = (S && S.arbitres) || [];
    return [["Ont ouvert le logiciel", R.length], ["Ont créé un match", R.filter((a) => num(a.matchs)).length], ["Ont marqué un clip", R.filter((a) => num(a.clips)).length], ["Ont exporté", R.filter((a) => num(a.exports)).length]].map(([l, v]) => ({ l, v }));
  }
  /** Ce qui marche et ce qui coince, écrit à partir des chiffres. Sous 20 clips, on ne conclut rien sur les habitudes. */
  const MINI = 20;
  function conclusions(S) {
    const T = (S && S.totaux) || {}, c = (S && S.compteurs) || {}, P = (S && S.perf) || {}, clips = num(T.clips), bien = [], mal = [], C = codes(S), M = fam(S, "methode"), th = Object.keys(THEMES).map((k) => ({ k, v: num(c["cat:" + k]) })).sort((a, b) => b.v - a.v);
    const dire = (L, t, d, l) => L.push({ t, d, l });
    if (clips >= MINI) {
      if (th[0].v) dire(bien, THEMES[th[0].k] + " : le thème le plus marqué", pc(th[0].v, tot(th)) + " des clips. Le moins marqué : " + THEMES[th[3].k].toLowerCase() + ", " + pc(th[3].v, tot(th)) + ".", "rccodes");
      if (C.L[0]) dire(bien, C.L[0].k + ", le code le plus posé", C.L[0].l + ", " + pl(C.L[0].v, "fois", "fois") + (C.L[1] ? ". Ensuite " + C.L[1].k + ", " + VZ.n(C.L[1].v) + "." : "."), "rccodes");
      if (M[0]) dire(bien, lib("methode", M[0].k) + " : la façon de marquer préférée", pc(M[0].v, tot(M)) + " des clips.", "rcusage");
      const J0 = Object.values(C.jamais).flat().length; if (J0 > C.total / 2) dire(mal, pl(J0, "code") + " sur " + C.total + " jamais posés", "La grille est longue pour ce qui sert vraiment.", "rccodes");
      const corr = tot(fam(S, "modif").filter((x) => ["duree", "debut_ici", "prolongation"].includes(x.k))); if (part(corr, clips) >= 25) dire(mal, pc(corr, clips) + " de reprises de durée", pl(corr, "clip rallongé ou raccourci", "clips rallongés ou raccourcis") + " pour " + VZ.n(clips) + " marqués : la durée de départ convient sans doute mal.", "rcusage");
      const sansV = num(c["prefixe:aucun"]); if (part(sansV, clips) >= 50) dire(mal, pc(sansV, clips) + " des clips sans valeur", "On sait ce qui a été sifflé, pas si c'était juste.", "rccodes");
    }
    const ex = num(T.exports), ec = num(T.echecs_export);
    if (ex) dire(ec ? mal : bien, ec ? pl(ec, "export raté", "exports ratés") + " sur " + VZ.n(ex + ec) : "Aucun export raté", ec ? "Le détail est dans les erreurs." : pl(ex, "export réussi", "exports réussis") + ", " + pl(num(T.clips_exportes), "clip sorti", "clips sortis") + ".", ec ? "rctech" : "rcusage");
    else if (num(T.matchs)) dire(mal, "Aucun export", pl(num(T.matchs), "match créé", "matchs créés") + " et rien n'est sorti du logiciel.", "rcusage");
    const e = P.export_par_clip; if (e && e.moyenne_ms != null) dire(e.moyenne_ms > 8000 ? mal : bien, (e.moyenne_ms / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " s pour exporter un clip", "Au pire " + Math.round(num(e.max_ms) / 1000) + " s.", "rctech");
    const d = P.demarrage; if (d && d.moyenne_ms > 5000) dire(mal, "Démarrage lent", (d.moyenne_ms / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " s en moyenne.", "rctech");
    return { bien, mal, assez: clips >= MINI };
  }
  /** Téléchargements : total, par système, dernière version. D = [{ version, le, fichiers: [{ nom, n }] }] (GitHub). */
  function telecharges(D) {
    const par = { mac: 0, windows: 0, linux: 0 }; (D || []).forEach((v) => (v.fichiers || []).forEach((f) => { const o = /\.dmg$/i.test(f.nom) ? "mac" : /\.exe$/i.test(f.nom) ? "windows" : /\.AppImage$/i.test(f.nom) ? "linux" : null; if (o) par[o] += num(f.n); }));
    const V = (D || []).map((v) => ({ version: v.version, le: v.le, n: (v.fichiers || []).reduce((t, f) => t + (/\.(dmg|exe|AppImage)$/i.test(f.nom) ? num(f.n) : 0), 0) }));
    return { total: par.mac + par.windows + par.linux, par, versions: V };
  }
  A.refclips = { poserListe, GRILLE, ANCIENS, codes, parcours, conclusions, telecharges, reglageLib };

  // ---------- lecture ----------
  let jours = 30;
  const doux = (p) => p.then((x) => x, (e) => { if (/AUTH_REQUIRED/.test(e.message)) throw e; return null; });   // serveur pas encore à jour : « pas encore mesuré », jamais une erreur
  async function lire(force) {
    cache.rc = cache.rc || {}; if (force) cache.rc = {};
    if (!cache.rc[jours]) { const j = jours; cache.rc[j] = Object.assign(await A.rpcP("refclips_stats_admin", { p_depuis: A.jourIso(Date.now() - j * J) }), { genere: new Date().toISOString() }); }
    return cache.rc[jours];
  }
  async function lireNiveaux(force) {
    if (force || !cache.rcniv) { const [dl, co, si] = await Promise.all([doux(A.admin("refclips.telechargements", {})), doux(A.rpcP("refclips_connexions_admin", {})), doux(A.rpcP("refclips_signalements_admin", {}))]); cache.rcniv = { dl: dl && Array.isArray(dl.versions) ? dl.versions : null, co: Array.isArray(co) ? co : null }; if (si) cache.rcsignal = si; }
    return cache.rcniv;
  }
  const page = (id, corps, avant) => async function (force) {
    const el = $("sec-" + id), j = jours; if (force || !(cache.rc || {})[j]) el.innerHTML = '<p class="mut">Chargement…</p>';
    const [S, N, cfg] = await Promise.all([lire(force), avant && avant(force), !force && cache.config ? cache.config : doux(A.admin("config.get")).then((c) => { if (c) cache.config = c; return c; })]); poserListe((((cfg || {}).data || []).find((r) => r.cle === "pub.refclips_codes") || {}).valeur); if (j !== jours || A.courant() !== id) return;   // période ou page changée pendant le chargement
    el.innerHTML = '<div class="toolbar">' + [[7, "7 jours"], [30, "30 jours"], [90, "90 jours"], [365, "12 mois"]].map(([n, l]) => '<button type="button" class="af-m' + (n === j ? " on" : "") + '" data-rcj="' + n + '" aria-pressed="' + (n === j) + '">' + l + "</button>").join("") + '<span class="sp"></span><span class="mut tiny">' + fmt(S.genere) + '</span><button type="button" class="btn sm" data-rcx>Exporter en Excel</button></div>' + corps(S, S.totaux || {}, N);
    el.querySelectorAll("[data-rcj]").forEach((b) => (b.onclick = () => { jours = num(b.dataset.rcj); A.rendus[id](false).catch(A.erreur); }));
    el.querySelector("[data-rcx]").onclick = () => { excel(S, cache.rcniv); A.toast("Export Excel téléchargé", "ok"); };
    if (apres[id]) apres[id](S, N);
  }, apres = {};

  // ---------- pièces d'écran ----------
  const barres = (S, f, fmtV) => { const L = fam(S, f); return L.length ? VZ.barresH(L.slice(0, 10).map((x) => ({ l: lib(f, x.k), v: x.v })), fmtV) : ""; };
  /** Cartes deux par deux ; une carte sans donnée est laissée de côté et nommée en une ligne. L : [titre, sous-titre, corps, phrase, ton]. */
  function cartes(L) {
    const pleines = L.filter((x) => x[2]), vides = L.filter((x) => !x[2]).map((x) => x[0].toLowerCase()); let h = "";
    for (let i = 0; i < pleines.length; i += 2) h += '<div class="vz-g2 rc-g">' + pleines.slice(i, i + 2).map(([t, s, c, ph, ton]) => VZ.carte(t, s, c + (ph ? dit(ph, ton) : ""))).join("") + "</div>";
    return h + (vides.length ? '<p class="mut tiny rc-vides">Pas encore de mesure : ' + esc(vides.join(", ")) + ".</p>" : "");
  }
  /** Constats cliquables : [{ t, d, l: page }], quatre au plus. */
  const points = (L, vide) => (L.length ? '<ul class="rc-pts">' + L.slice(0, 4).map((x) => '<li><a href="#' + x.l + '"><b>' + esc(x.t) + "</b><small>" + esc(x.d) + "</small></a></li>").join("") + "</ul>" : '<p class="mut">' + vide + "</p>");
  A.cartes = cartes; A.points = points;   // servent aussi à OTM Tracker et au rapport (admin-applis.js)
  const jamaisServi = (S, f) => { const vus = new Set(fam(S, f).map((x) => x.k)); return Object.keys(NOMS[f]).filter((k) => !vus.has(k)).map((k) => NOMS[f][k].toLowerCase()); };
  const phraseJamais = (S, f) => { const L = jamaisServi(S, f); return L.length ? "Jamais servi : " + esc(L.join(", ")) + "." : "Tout a servi au moins une fois."; };
  const personne = (S) => (((S && S.arbitres) || []).length ? "" : encadre("info", "Aucune mesure sur cette période", "Personne parmi ceux qui partagent leurs statistiques n'a ouvert REF CLIPS. Essaie une période plus longue."));
  const heures = (S) => { const H = Array.from({ length: 24 }, (_, h) => num((S.compteurs || {})["heure:" + h])), top = H.indexOf(Math.max(...H)); return H.some(Boolean) ? [VZ.chaleur(H, minutesTxt), "Le plus souvent entre <b>" + top + " h et " + (top + 1) + " h</b>."] : ["", ""]; };

  // 1. Vue d'ensemble
  const niveau = (t, v, sous) => "<div><span>" + t + "</span><b>" + (v == null ? "—" : VZ.n(v)) + "</b><small>" + (v == null ? "pas encore mesuré" : sous) + "</small></div>";
  A.rendus.rcaccueil = page("rcaccueil", (S, T, N) => {
    const D = N.dl ? telecharges(N.dl) : null, nb = num(T.arbitres_total), Q = conclusions(S), P = parcours(S), si = (cache.rcsignal || []).filter((x) => x.statut === "nouveau").length, er = (S.erreurs || []).reduce((t, e) => t + num(e.n), 0);
    const perte = P.slice(1).map((x, i) => ({ de: P[i].l, l: x.l, d: P[i].v - x.v })).sort((a, b) => b.d - a.d)[0];
    return '<div class="card rc-niv"><div class="card-head"><h2>Qui utilise REF CLIPS</h2><span class="sub">depuis le début</span></div><div class="rc-3">' +
      niveau("Téléchargements", D && D.total, D && "Mac " + VZ.n(D.par.mac) + ", PC " + VZ.n(D.par.windows) + ", Linux " + VZ.n(D.par.linux)) + niveau("Comptes connectés", N.co && N.co.length, "tous ceux qui ont ouvert le logiciel") + niveau("Partagent leurs mesures", nb, "pour le détail plus bas") + "</div>" +
      dit("Un téléchargement n'est pas une personne : le même arbitre compte à chaque version. Le détail (matchs, clips, exports) ne vient que de ceux qui le partagent.", "", '<a class="btn sm" href="#communication">Inviter à partager</a>') + "</div>" +
      (N.dl && N.co ? "" : encadre("info", "Il manque " + (N.dl ? "les comptes connectés" : N.co ? "les téléchargements" : "les téléchargements et les comptes connectés"), "Le serveur ne les donne pas encore. Ils s'afficheront ici dès sa mise à jour.")) + '<div id="rcCo"></div>' + personne(S) +
      VZ.hero([{ v: minutesTxt(num(T.minutes)), l: "Temps d'utilisation", s: pl(num(T.jours_actifs), "journée") + ", " + pl(num(T.arbitres), "personne") }, { v: VZ.n(T.matchs), l: "Matchs analysés", s: VZ.n((S.compteurs || {})["match:referee_tracker"]) + " depuis la liste Referee Tracker" }, { v: VZ.n(T.clips), l: "Clips marqués", s: T.matchs ? Math.round(num(T.clips) / T.matchs) + " par match" : "" }, { v: VZ.n(T.exports), l: "Exports", s: pl(num(T.clips_exportes), "clip sorti", "clips sortis") }]) +
      (P[0].v ? '<div class="vz-g2 rc-g">' + VZ.carte("Ce qui marche", "", A.points(Q.bien, "Trop peu de clips pour conclure : il en faut " + MINI + ".")) + VZ.carte("Ce qui coince", "", A.points(Q.mal, Q.assez ? "Rien ne ressort sur cette période." : "Trop peu de clips pour conclure : il en faut " + MINI + ".")) + "</div>" : "") +
      cartes([["Du match à l'export", "en personnes", P[0].v ? VZ.barresH(P) : "", perte && perte.d ? "Le plus gros arrêt : entre « " + esc(perte.de.toLowerCase()) + " » et « " + esc(perte.l.toLowerCase()) + " », <b>" + perte.d + " de moins</b>." : "Personne ne s'arrête en route.", perte && perte.d ? "mal" : "bien"],
        ["Clips marqués", "par jour", (S.jours || []).some((d) => num(d.clips)) ? VZ.aire([{ nom: "Clips", v: S.jours.map((d) => num(d.clips)) }], S.jours.map((d) => jj(d.jour))) : "", T.arbitres ? Math.round(num(T.clips) / num(T.arbitres)) + " par personne sur la période." : ""]]) +
      (si || er ? '<div class="row rc-liens">' + (si ? '<a class="btn sm" href="#tickets/clips">' + pl(si, "signalement") + " à lire</a>" : "") + (er ? '<a class="btn sm" href="#rctech">' + pl(er, "erreur") + " à regarder</a>" : "") + "</div>" : "");
  }, lireNiveaux);
  const SYS = { darwin: "Mac", linux: "Linux", win32: "PC" };
  apres.rcaccueil = (S, N) => { if (N.co) tableau($("rcCo"), [{ t: "Personne", k: "nom", r: (x) => "<strong>" + esc(x.nom || "Sans nom") + "</strong>" }, { t: "Dernière ouverture", k: "derniere", r: (x) => fmt(x.derniere) }, { t: "Jours sur 30", k: "jours30", cl: "num right", r: (x) => VZ.n(x.jours30) }, { t: "Depuis le", k: "premiere", cl: "col-moyen", r: (x) => fmtD(x.premiere) },
    { t: "Version", k: "version", cl: "col-moyen", r: (x) => (x.version ? esc(x.version) + (SYS[x.systeme] ? " · " + SYS[x.systeme] : "") : '<span class="mut">avant 2.5.0</span>') }, { t: "Détail partagé", k: (x) => (x.partage ? 1 : 0), r: (x) => A.badge(x.partage ? "oui" : "non", x.partage ? "green" : "gray") }],
  N.co, { titre: "Tous les utilisateurs", ouvert: true, resume: pl(N.co.length, "personne"), vide: "Personne pour l'instant", tri: "Dernière ouverture", sens: -1, texte: (x) => x.nom, chercher: N.co.length > 8 ? "Trouver quelqu'un" : "" }); };

  // 2. Utilisation
  A.rendus.rcusage = page("rcusage", (S, T) => {
    const c = S.compteurs || {}, clips = num(T.clips), M = fam(S, "methode"), md = fam(S, "modif"), H = heures(S), nv = fam(S, "niveau"), ma = fam(S, "match"), q = fam(S, "qualite"), rate = num(T.echecs_export), res = fam(S, "resolution"), P = S.perf || {}, ligne = (f, L) => L.map((x) => ({ l: lib(f, x.k), v: x.v }));
    return personne(S) + VZ.hero([{ v: minutesTxt(num(T.minutes)), l: "Temps d'utilisation", s: pl(num(T.jours_actifs), "journée") }, { v: pc(c["temps:video"], T.minutes), l: "À regarder la vidéo", s: minutesTxt(num(c["temps:video"])) }, { v: T.jours_actifs ? minutesTxt(Math.round(num(T.minutes) / T.jours_actifs)) : "—", l: "Par journée d'utilisation", s: pl(num(T.ouvertures), "ouverture") }, { v: T.exports ? VZ.n(Math.round(num(T.clips_exportes) / T.exports)) : "—", l: "Clips par export", s: pl(num(T.exports), "export") }]) +
      cartes([["Comment ils marquent un clip", "du plus au moins utilisé", barres(S, "methode", (v) => VZ.n(v) + " (" + pc(v, tot(M)) + ")"), phraseJamais(S, "methode")],
        ["Ce qu'ils reprennent après", "corrections des clips", barres(S, "modif"), clips ? VZ.n(tot(md)) + " corrections pour " + VZ.n(clips) + " clips." : ""],
        ["Les outils du lecteur", "du plus au moins utilisé", barres(S, "action"), phraseJamais(S, "action")],
        ["À quelle heure", "minutes cumulées", H[0], H[1]],
        ["Les matchs", "catégorie et origine", nv.length || ma.length ? VZ.barresH([...ligne("niveau", nv), ...ligne("match", ma)]) : "", nv.length ? "Surtout des <b>" + esc(lib("niveau", nv[0].k).toLowerCase()) + "</b>, " + pc(nv[0].v, tot(nv)) + "." : ""],
        ["Les exports", "qualité et ratés", q.length || rate ? VZ.barresH([...ligne("qualite", q), ...ligne("export", fam(S, "export"))]) : "", rate ? pc(rate, num(T.exports) + rate) + " des exports n'aboutissent pas." : "Aucun export raté.", rate ? "mal" : "bien"],
        ["Les réglages changés", "", barres(S, "reglage"), "Le premier de la liste est ce qui convient le moins au départ."],
        ["Le second écran", "", barres(S, "deux_ecrans"), minutesTxt(num(c["temps:2ecrans"])) + " en tout avec la fenêtre séparée."],
        ["Les vidéos", "définition", res.length ? VZ.barresH(ligne("resolution", res).slice(0, 5)) : "", c["video:ajout"] ? pl(num(c["video:ajout"]), "vidéo ouverte", "vidéos ouvertes") + ", " + minutesTxt(num(c["video:minutes"])) + " de film." + (P.chargement_video && P.chargement_video.moyenne_ms != null ? " Chargement : " + (P.chargement_video.moyenne_ms / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " s." : "") : ""],
        ["La connexion à Referee Tracker", "", barres(S, "rt"), num(c["rt:match_hors_liste"]) ? pl(num(c["rt:match_hors_liste"]), "match absent", "matchs absents") + " de la liste." : ""]]);
  });

  // 3. Utilisateurs
  A.rendus.rcarbitres = page("rcarbitres", (S, T) => { const R = S.arbitres || [], d = R.filter((a) => Date.now() - new Date(a.dernier) > 14 * J);
    return encadre("info", pl(R.length, "personne partage", "personnes partagent") + " leurs mesures sur cette période", "Les autres comptes connectés sont dans la Vue d'ensemble : leur usage n'est pas mesuré, et c'est leur choix.", '<a class="btn sm" href="#rcaccueil">Vue d\'ensemble</a>') +
      cartes([["Clips par personne", "", R.some((a) => num(a.clips)) ? VZ.barresH(R.filter((a) => num(a.clips)).slice(0, 10).map((a) => ({ l: nomR(a) || "—", v: num(a.clips) }))) : "", d.length ? pl(d.length, "personne n'est pas revenue", "personnes ne sont pas revenues") + " depuis 14 jours." : R.length ? "Tout le monde est revenu ces 14 derniers jours." : "", d.length ? "mal" : "bien"],
        ["Temps par personne", "", R.some((a) => num(a.minutes)) ? VZ.barresH(R.slice().sort((a, b) => num(b.minutes) - num(a.minutes)).slice(0, 10).map((a) => ({ l: nomR(a) || "—", v: num(a.minutes) })), minutesTxt) : "", T.arbitres ? minutesTxt(Math.round(num(T.minutes) / T.arbitres)) + " en moyenne." : ""]]) + '<div class="card" id="rcTab"></div>'; });
  apres.rcarbitres = (S) => { const n = (t, k) => ({ t, k, cl: "num right", r: (x) => esc(x[k] ?? 0) });
    tableau($("rcTab"), [{ t: "Personne", k: "nom", r: (a) => "<b>" + esc(nomR(a) || "—") + "</b>" }, { t: "Niveau", k: "niveau", r: (a) => esc(A.libN(a.niveau || "") || "—") }, { t: "1re fois", k: "premier", cl: "col-moyen", r: (a) => fmtD(a.premier) }, { t: "Dernière", k: "dernier", r: (a) => fmtD(a.dernier) }, n("Jours", "jours"), { t: "Temps", k: "minutes", cl: "num right", r: (a) => minutesTxt(a.minutes) }, n("Matchs", "matchs"), n("Clips", "clips"), n("Exports", "exports"),
      { t: "Clips / match", k: (a) => (a.matchs ? a.clips / a.matchs : 0), cl: "num right", r: (a) => (a.matchs ? Math.round(a.clips / a.matchs) : "—") }], S.arbitres || [], { recherche: A.recherche, vide: "Personne sur cette période" }); };

  // 4. Codes et thèmes
  A.rendus.rccodes = page("rccodes", (S, T) => {
    const c = S.compteurs || {}, C = codes(S), th = Object.keys(THEMES).map((k) => ({ l: THEMES[k], v: num(c["cat:" + k]) })), px = fam(S, "prefixe"), juges = px.filter((x) => x.k !== "aucun"), QT = ["QT1", "QT2", "QT3", "QT4", "PROL"].map((k) => ({ l: NOMS.qt[k], v: num(c["qt:" + k]) })), hq = QT.slice().sort((a, b) => b.v - a.v)[0], J0 = Object.entries(C.jamais), nJ = J0.reduce((t, x) => t + x[1].length, 0);
    return personne(S) + VZ.hero([{ v: VZ.n(C.L.length) + " sur " + C.total, l: "Codes utilisés", s: pl(nJ, "jamais posé", "jamais posés") }, { v: VZ.n(T.clips), l: "Clips", s: pl(num(T.best), "marqué BEST", "marqués BEST") }, { v: pc(tot(juges), tot(px)), l: "Avec une valeur", s: "sifflé juste, à tort, oublié…" }, { v: VZ.n(c["concerne:collegue"]), l: "Sur un collègue", s: "« arbitre concerné »" }]) +
      cartes([["Les codes les plus posés", "10 premiers", C.L.length ? VZ.barresH(C.L.slice(0, 10).map((x) => ({ l: x.k + " · " + x.l, v: x.v }))) : "", C.L.length > 3 ? "Les 3 premiers font <b>" + pc(tot(C.L.slice(0, 3)), tot(C.L)) + "</b> des clips." : ""],
        ["Par thème", "part des clips", tot(th) ? VZ.anneau(th, VZ.n(tot(th)), "clips") : "", th.some((x) => !x.v) ? "Jamais marqué : " + esc(th.filter((x) => !x.v).map((x) => x.l.toLowerCase()).join(", ")) + "." : ""],
        ["La valeur donnée", "décision juste ou non", px.length ? barres(S, "prefixe") : "", num(c["prefixe:aucun"]) ? pc(c["prefixe:aucun"], tot(px)) + " des clips n'ont pas de valeur." : ""],
        ["Par quart-temps", "", tot(QT) ? VZ.barresH(QT.filter((x) => x.v)) : "", tot(QT) ? "Le plus chargé : <b>" + esc(hq.l) + "</b>, " + pc(hq.v, tot(QT)) + " des clips." : ""]]) +
      '<div>' + replier({ titre: "Codes jamais posés", resume: nJ + " sur " + C.total + ", d'après Nomenclature", corps: J0.filter((x) => x[1].length).map(([t, L]) => '<h4 class="an-s">' + THEMES[t] + "</h4>" + '<p class="rc-jamais">' + L.map((k) => "<span><b>" + esc(k) + "</b> " + esc(LIB[k]) + "</span>").join("") + "</p>").join("") || '<p class="mut">Tous les codes ont servi.</p>' }) +
      (C.perdus.length ? replier({ titre: "Anciens codes retirés de la grille", resume: pl(tot(C.perdus), "clip"), corps: VZ.barresH(C.perdus.map((x) => ({ l: x.k, v: x.v }))) + dit("Ces codes n'ont pas de remplaçant dans la grille actuelle. Les autres anciens codes sont ajoutés au nouveau.") }) : "") + '</div><div id="rcCod"></div>'; });
  apres.rccodes = (S) => { const C = codes(S), s = tot(C.L); tableau($("rcCod"), [{ t: "Code", k: "k", r: (x) => "<b>" + esc(x.k) + "</b>" }, { t: "Libellé", k: "l", r: (x) => esc(x.l) }, { t: "Thème", k: (x) => THEMES[x.t], r: (x) => badge(THEMES[x.t], "gray") }, { t: "Clips", k: "v", cl: "num right", r: (x) => VZ.n(x.v) }, { t: "Part", k: (x) => x.v, cl: "num right", r: (x) => pc(x.v, s) }], C.L, { titre: "Tous les codes posés", resume: pl(C.L.length, "code"), tri: "Clips", sens: -1, vide: "Aucun clip sur cette période" }); };

  // ---------- Excel : tout ce que la page sait ----------
  function excel(S, N) {
    const T = S.totaux || {}, C = codes(S), Q = conclusions(S), P = parcours(S), D = N && N.dl ? telecharges(N.dl) : null;
    window.rtXlsx("REF-CLIPS-" + jours + "j-" + A.jourIso(), [
      { nom: "Vue d'ensemble", lignes: [["Indicateur", "Valeur"], ["Téléchargements (fichiers)", D ? D.total : "pas encore mesuré"], ["Comptes connectés", N && N.co ? N.co.length : "pas encore mesuré"], ["Partagent leurs mesures", T.arbitres_total]].concat(Object.entries(T).filter(([k]) => k !== "arbitres_total").map(([k, v]) => [k.replace(/_/g, " "), v])) },
      { nom: "Constats", lignes: [["Sens", "Constat", "Détail"]].concat(Q.bien.map((x) => ["Marche", x.t, x.d]), Q.mal.map((x) => ["Coince", x.t, x.d])) }, { nom: "Parcours", lignes: [["Étape", "Personnes"]].concat(P.map((x) => [x.l, x.v])) },
      { nom: "Par jour", lignes: [["Jour", "Personnes", "Minutes", "Matchs", "Clips", "Exports"]].concat((S.jours || []).map((d) => [d.jour, d.arbitres, d.minutes, d.matchs, d.clips, d.exports])) },
      { nom: "Personnes", lignes: [["Personne", "Niveau", "1re fois", "Dernière", "Jours", "Minutes", "Matchs", "Clips", "Exports", "Version", "Système"]].concat((S.arbitres || []).map((a) => [nomR(a), a.niveau, a.premier, a.dernier, a.jours, a.minutes, a.matchs, a.clips, a.exports, a.version, OS(a.os)])) },
      { nom: "Codes", lignes: [["Code", "Libellé", "Thème", "Clips"]].concat(C.L.map((x) => [x.k, x.l, THEMES[x.t], x.v]), Object.entries(C.jamais).flatMap(([t, L]) => L.map((k) => [k, LIB[k], THEMES[t], 0]))) },
      { nom: "Détail", lignes: [["Famille", "Valeur", "Nombre"]].concat(Object.entries(S.compteurs || {}).sort().map(([k, v]) => { const i = k.indexOf(":"); return [k.slice(0, i), lib(k.slice(0, i), k.slice(i + 1)), v]; })) }]);
  }
});
