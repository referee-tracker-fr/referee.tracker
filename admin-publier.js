/* Page « Réseaux sociaux › À valider » (24/12/2026, module Communication, lot 1 — dossier COMMUNICATION/MODULE-COM).
   Clément voit chaque publication telle qu'elle partira et clique Valider, Refuser ou Commenter. Pas de « tout valider ».
   Le chemin : validée → à son heure, la fonction serveur « com-publier » (toutes les 5 minutes, 3 publications au plus par passage) l'envoie →
   publiée, ou en erreur avec la raison. Une vidéo ou un contenu fait avec l'IA n'est jamais envoyé par ce programme : ils se posent à la main.
   La page le dit sur chaque carte (fonction suite). « Tout suspendre » arrête tout d'un clic. Rangement : tables com_publications, com_journal, com_reglages (admin seulement).
   27/12 (« comment le système fonctionne ? ») : les quatre étapes en haut servent aussi de filtre, chaque réseau dit s'il part tout seul,
   chaque carte montre la publication comme sur le réseau, et chaque défaut dit comment le corriger (fonction defauts).
   Ce module n'envoie rien aux arbitres : ni mail, ni notification, ni message privé. Chargé avant admin.js (RT_ADMIN_PAGES). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, erreur, confirmer } = A;
  const OUTILS = { "referee-tracker": "Referee Tracker", "otm-tracker": "OTM Tracker", "ref-clips": "REF CLIPS", marque: "La marque" };
  const RESEAUX = { instagram: "Instagram", facebook: "Facebook", linkedin: "LinkedIn", tiktok: "TikTok", youtube: "YouTube" }, AUTO = ["instagram", "facebook"];   // les autres restent à programmer à la main
  const ETATS = { a_valider: ["À valider", "orange"], validee: ["Validée", "blue"], programmee: ["En cours d'envoi", "blue"], publiee: ["Publiée", "green"], refusee: ["Refusée", "gray"], erreur: ["En erreur", "red"], brouillon: ["Brouillon", "gray"] };
  // Ce que Clément peut faire d'une publication selon son état. Publiée ou en cours d'envoi : plus rien (jamais deux fois).
  const GESTES = { a_valider: ["valider", "refuser", "commenter"], validee: ["refuser", "commenter"], refusee: ["valider", "commenter"], erreur: ["valider", "refuser", "commenter"], brouillon: ["commenter"], programmee: [], publiee: [] };

  // Un lot écrit par la session COMM (fichier JSON) → lignes prêtes pour la base, ou la liste des défauts. Rien n'est deviné.
  function lireLot(o) {
    const pb = [], L = Array.isArray(o && o.publications) ? o.publications : null;
    if (!o || typeof o.lot !== "string" || !o.lot.trim()) pb.push("nom du lot manquant");
    if (!L || !L.length) return { pb: pb.concat("aucune publication dans le fichier"), lignes: [] };
    const lignes = L.map((p, i) => { const n = "publication " + (i + 1) + " : ", m = Array.isArray(p.medias) ? p.medias : [];
      if (!OUTILS[p.outil]) pb.push(n + "outil inconnu");
      if (!["image", "carrousel", "video"].includes(p.format)) pb.push(n + "format inconnu");
      if (!m.length || m.some((x) => !x || !/^https:\/\//.test(x.url || ""))) pb.push(n + "chaque image doit avoir une adresse https");
      if (p.format !== "video" && m.some((x) => !String(x.alt || "").trim())) pb.push(n + "texte alternatif manquant");
      if (!String(p.legende || "").trim()) pb.push(n + "légende manquante");
      if (!Array.isArray(p.reseaux) || !p.reseaux.length || p.reseaux.some((r) => !RESEAUX[r])) pb.push(n + "réseau inconnu");
      if (!p.prevue_le || Number.isNaN(Date.parse(p.prevue_le))) pb.push(n + "date illisible");
      if (/ffbb/i.test((p.legende || "") + " " + (p.hashtags || ""))) pb.push(n + "le nom de la fédération ne va ni dans la légende ni dans les hashtags");
      return { lot: String(o.lot || "").trim(), outil: p.outil, format: p.format, medias: m.map((x) => ({ url: x.url, alt: String(x.alt || "") })), legende: String(p.legende || "").trim(), hashtags: String(p.hashtags || "").trim() || null,
        reseaux: p.reseaux, prevue_le: p.prevue_le, contenu_ia: p.contenu_ia === true, controles: Array.isArray(p.controles) ? p.controles.map(String).slice(0, 10) : [], etat: "a_valider" }; });
    return { pb, lignes };
  }
  // Réseaux où rien ne part seul — COMMUNICATION/MODULE-COM/5-RESEAUX-SANS-API.md : une publication validée y attend d'être posée à la main dans le
  // planificateur du réseau, puis on note ici « programmée » ou « erreur ». Une ligne par publication et par réseau. « Tout suspendre » vide cette file aussi.
  // État gardé dans com_publications.a_la_main : { linkedin: { etat, le, lien, motif } }.
  const VALIDE = ["validee", "programmee", "publiee"], PAGE_LI = /^urn:li:organization:\d+$/;
  const toutMain = (p) => (p.format === "video" ? "une vidéo ne part pas encore toute seule" : p.contenu_ia ? "le réseau demande une étiquette pour un contenu fait avec l'IA" : "");
  /** Où part quoi, dit honnêtement, d'après com_reglages (R) et les publications déjà parties : { instagram: { auto, t }, … }. */
  function reseaux(R, pubs) {
    R = R || {}; const ok = (k) => !!(R[k] && R[k].ok), meta = ok("cle_meta"), li = meta && ok("cle_linkedin") && PAGE_LI.test(R.li_auteur || ""), parti = (x) => (pubs || []).some((p) => p["id_" + x]);
    const m = (x) => ({ auto: meta, t: !meta ? "pas relié : rien ne part" : parti(x) ? "part tout seul à l'heure prévue" : "relié, mais jamais essayé pour de vrai" });
    return { instagram: m("instagram"), facebook: m("facebook"), linkedin: { auto: li, t: li ? "part tout seul sur la page" : "attend ton SIRET : à poser à la main" },
      tiktok: { auto: false, t: ok("cle_tiktok") ? "arrive en brouillon dans ton app TikTok, tu appuies sur Publier" : "attend ses clés : à poser à la main" }, youtube: { auto: false, t: "à poser à la main" } };
  }
  function aLaMain(p, x, auto) {
    if (toutMain(p)) return true;                                                        // rien n'est parti, sur aucun réseau
    if (x !== "tiktok" && p["id_" + x]) return false;                                    // déjà parti (TikTok : un brouillon, il reste à appuyer sur Publier)
    return !auto.includes(x) || (p.etat === "publiee" && String(p.erreur || "").includes(RESEAUX[x]));   // le serveur a renvoyé ce réseau à la main
  }
  function fileMain(pubs, suspendu, auto) {
    if (suspendu) return [];
    return pubs.filter((p) => VALIDE.includes(p.etat) || (p.etat === "erreur" && toutMain(p))).flatMap((p) => (p.reseaux || []).filter((x) => aLaMain(p, x, auto || AUTO)).map((x) => ({ p, reseau: x, fait: (p.a_la_main || {})[x] || null })))
      .filter((l) => !l.fait || l.fait.etat !== "programmee");
  }
  const noms = (L) => L.map((x) => RESEAUX[x] || x).join(", ").replace(/, ([^,]*)$/, " et $1");
  /** Ce qui va arriver à une publication, en une phrase : [phrase, "bien" | "mal" | ""]. E = { R, pubs, suspendu, arret }. */
  function suite(p, E, now) {
    const N = reseaux(E.R, E.pubs), auto = (p.reseaux || []).filter((x) => N[x] && N[x].auto), main = (p.reseaux || []).filter((x) => !auto.includes(x)), le = quand(p.prevue_le), passe = Date.parse(p.prevue_le) < now, seul = toutMain(p);
    const aussi = main.length ? " " + noms(main) + " : à poser à la main." : "", png = auto.includes("instagram") && (p.medias || []).some((m) => /\.png(\?|$)/i.test(m.url || "")) ? " Attention : Instagram refuse le PNG, il faut un JPG." : "";
    if (p.etat === "a_valider") return [seul ? "Attend ta validation. Elle sera à poser à la main : " + seul + "." : !auto.length ? "Attend ta validation. Elle sera à poser à la main." : "Attend ta validation. " + (E.suspendu || E.arret ? "Validée, elle attendra : l'envoi est " + (E.suspendu ? "suspendu" : "arrêté") + ". Ensuite, elle partira seule" : passe ? "Son heure est passée : validée, elle partira dans les 5 minutes" : "Validée, elle partira seule le " + le) + " sur " + noms(auto) + "." + aussi + png, png ? "mal" : ""];
    if (p.etat === "validee") return E.suspendu ? ["Bloquée : tout est suspendu.", "mal"] : seul ? ["Ne partira pas seule : " + seul + ". Elle t'attend dans « À poser à la main ».", ""]
      : !N.instagram.auto ? ["Bloquée : la clé Meta n'est pas en place, le serveur n'envoie rien.", "mal"] : E.arret ? ["Bloquée : l'envoi automatique est arrêté sur le serveur.", "mal"]
      : now - Date.parse(p.prevue_le) > 30 * 6e4 ? ["Aurait dû partir le " + le + " : elle n'est toujours pas partie.", "mal"]
      : !auto.length ? ["Rien ne part seul sur " + noms(main) + " : à poser à la main.", ""] : ["Partira seule " + (passe ? "dans les 5 minutes" : "le " + le) + " sur " + noms(auto) + "." + aussi + png, png ? "mal" : "bien"];
    if (p.etat === "programmee") return ["Envoi en cours.", ""];
    if (p.etat === "publiee") { const F = ["instagram", "facebook", "linkedin"].filter((x) => p["id_" + x]), M = Object.keys(p.a_la_main || {}).filter((x) => p.a_la_main[x].etat === "programmee"); return [[F.length ? "Partie sur " + noms(F) + "." : "", M.length ? "Posée à la main sur " + noms(M) + "." : "", p.erreur || ""].filter(Boolean).join(" ") || "Publiée.", p.erreur && !M.length ? "" : "bien"]; }
    if (p.etat === "erreur") return [seul ? "Pas partie : " + seul + ". Elle t'attend dans « À poser à la main »." : (p.erreur || "Le réseau a refusé l'envoi").replace(/\.?$/, ".") + " Rien ne repart tout seul : corrige, puis « Réessayer ».", "mal"];
    return [p.etat === "refusee" ? "Ne partira pas." + (p.motif_refus ? " Raison : " + p.motif_refus : "") : "Pas encore prête.", ""];
  }
  const EXPORT = "Sur ton Mac : ouvre l'image dans Aperçu, Fichier, Exporter, JPEG.", REPOSER = " Dépose la nouvelle au même jour du planning, puis refuse celle-ci.";
  // Les refus des réseaux, en clair : [ce que dit le réseau, la phrase, quoi faire].
  const REFUS = [[/interrompu/i, "L'envoi a été coupé en route : on ne sait pas s'il est parti.", "Regarde sur Instagram et Facebook. Elle y est : refuse celle-ci. Elle n'y est pas : clique « Réessayer »."],
    [/aspect ratio|proportion/i, "Instagram refuse les proportions de l'image.", "Il accepte de 4:5 (1080 × 1350) à 1,91:1 (1080 × 566). Exporte-la à la bonne taille." + REPOSER],
    [/oauth|access token|session|clé (absente|expirée|refusée)|permission/i, "Meta refuse la clé. Tout s'est arrêté tout seul, rien d'autre n'est parti.", "Il faut refaire la clé Meta, puis cliquer « Reprendre les publications » et « Réessayer »."],
    [/prépare encore|n'a pas pu préparer/i, "Instagram n'a pas fini de préparer l'image.", "Attends cinq minutes, puis clique « Réessayer »."],
    [/limit|too many|trop de/i, "Le réseau trouve qu'il y a trop de publications d'un coup.", "Attends demain, puis clique « Réessayer »."],
    [/media|image|photo|jpe?g|format|download/i, "Le réseau n'a pas pu lire l'image.", "Il lui faut un JPG de moins de 8 Mo. " + EXPORT + REPOSER],
    [/ne répond pas/i, "Le réseau ne répondait pas.", "Clique « Réessayer »."]];
  /** Ce qui bloquera ou a bloqué, et comment le corriger : [{ t, faire, brut }]. */
  function defauts(p) {
    const D = [], R = p.reseaux || [], M = p.medias || [], fini = ["publiee", "programmee", "refusee"].includes(p.etat); if (fini) return D;
    if (p.etat === "erreur" && !toutMain(p)) { const e = String(p.erreur || ""), x = REFUS.find((y) => y[0].test(e)); D.push(x ? { t: x[1], faire: x[2], brut: e } : { t: e || "Le réseau a refusé l'envoi.", faire: "Clique « Réessayer ». Si ça recommence, refuse-la et dépose-la de nouveau dans le planning." }); }
    if (toutMain(p)) return D;
    const png = M.some((m) => /\.png(\?|$)/i.test(m.url || "")), qui = ["instagram", "tiktok"].filter((x) => R.includes(x));
    if (png && qui.length) D.push({ t: noms(qui) + (qui.length > 1 ? " refusent" : " refuse") + " le PNG." + (R.includes("instagram") && R.length > 1 ? " Tant qu'Instagram refuse, elle ne part nulle part." : ""), faire: EXPORT + REPOSER });
    if (R.includes("instagram") && (String(p.legende || "") + "\n\n" + (p.hashtags || "")).length > 2200) D.push({ t: "Le texte est trop long pour Instagram : 2 200 signes au plus.", faire: "Raccourcis-le et dépose la publication de nouveau, puis refuse celle-ci." });
    return D;
  }
  A.publier = { defauts, lireLot, GESTES, OUTILS, fileMain, reseaux, suite, aRenouveler: (c, n) => aRenouveler(c, n), lireChiffres: (v) => lireChiffres(v), chiffresTxt: (p) => chiffresTxt(p) };   // lu par tests/publier.test.js

  const absente = (e) => /does not exist|Could not find the table|schema cache|404/.test(e.message);
  async function lire() {
    const minuteur = async () => { const T = A.autos && A.autos.CATALOGUE.find((x) => x.id === "t_publier"); return T ? ["off", "attente", "panne"].includes(A.autos.etatDe(T, await A.autos.charger(), Date.now()).k) : false; };   // illisible : on ne dit rien
    const [P, R, arret] = await Promise.all([A.sbRest("com_publications?select=*&order=prevue_le.asc&limit=500"), A.sbRest("com_reglages?select=cle,valeur"), minuteur().catch(() => false)]);
    const r = Object.fromEntries((R || []).map((x) => [x.cle, x.valeur]));
    return { R: r, arret, pubs: P || [], suspendu: r.suspendu === true, cles: { Meta: r.cle_meta || null, LinkedIn: r.cle_linkedin || null, TikTok: r.cle_tiktok || null } };
  }
  const noter = (id, action, detail) => A.sbRest("com_journal", "POST", { publication: id, action, detail: detail || null });
  const quand = (d) => new Date(d).toLocaleString("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

  if (typeof document !== "undefined" && !document.getElementById("pb-style")) {
    const st = document.createElement("style"); st.id = "pb-style";
    st.textContent = ".pb-top{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:0 0 12px}.pb-top .sp{flex:1}" +
      ".pb-stop{font:inherit;font-weight:800;font-size:14px;padding:10px 18px;border-radius:12px;border:2px solid var(--danger);background:var(--surface);color:var(--danger);cursor:pointer}.pb-stop.on{background:var(--danger);color:#fff}" +
      ".pb-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}.pb-c{display:flex;flex-direction:column;gap:8px;margin:0;min-width:0}" +
      ".pb-h{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12.5px;font-weight:700}.pb-h .sp{flex:1}" +
      ".pb-m{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}.pb-m img{height:190px;width:auto;border-radius:8px;border:1px solid var(--line);flex:none;background:var(--surface-2)}" +
      ".pb-l{margin:0;font-size:13.5px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}.pb-s{margin:0;font-size:12px;color:var(--muted);overflow-wrap:anywhere}" +
      ".pb-a{display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:4px}.pb-e{margin:0;font-size:12.5px;color:var(--danger);font-weight:700;overflow-wrap:anywhere}" +
      ".pb-m video{height:190px;width:auto;max-width:100%;border-radius:8px;flex:none}.pb-w{margin:0;font-size:13px;font-weight:700;overflow-wrap:anywhere}.pb-w.bien{color:var(--green)}.pb-w.mal{color:var(--danger)}.pb-ou{margin:10px 0 0;padding:0 0 0 18px;font-size:13.5px;line-height:1.7}" +
      "@media (max-width:700px){.pb-g{grid-template-columns:minmax(0,1fr)}.pb-m img{height:150px}}";
    document.head.appendChild(st);
  }
  // Chiffres d'une publication (lot 3) : ceux d'Instagram sont lus par le serveur une fois par jour, ceux des autres réseaux se saisissent ici.
  const LIB = { vues: "vues", comptes_touches: "comptes touchés", jaime: "j'aime", commentaires: "commentaires", partages: "partages", enregistrements: "enregistrements", reactions: "réactions", clics: "clics" };
  const chiffresTxt = (p) => Object.entries(p.chiffres || {}).map(([x, c]) => (RESEAUX[x] || x) + " : " + Object.keys(LIB).filter((k) => c[k] != null).map((k) => Number(c[k]).toLocaleString("fr-FR") + " " + LIB[k]).join(" · ")).filter((t) => !/ : $/.test(t));
  // « 1200 45 12 » → { vues, reactions, clics } ; null si ce ne sont pas trois nombres.
  function lireChiffres(v) { const n = String(v || "").trim().split(/[\s;,/]+/).map(Number); return n.length === 3 && n.every((x) => Number.isInteger(x) && x >= 0) ? { vues: n[0], reactions: n[1], clics: n[2] } : null; }
  const visuel = (m, i) => (/\.mp4(\?|$)/i.test(m.url || "") ? '<video src="' + esc(m.url) + '" controls preload="metadata" aria-label="' + esc(m.alt || "Vidéo de la publication") + '"></video>'
    : '<img src="' + esc(m.url) + '" alt="' + esc(m.alt || "Visuel de la publication") + '" loading="lazy">');
  const COUL = { instagram: "#D62976", facebook: "#0866FF", linkedin: "#0A66C2", tiktok: "#121212", youtube: "#C4302B" }, INI = { instagram: "Ig", facebook: "f", linkedin: "in", tiktok: "Tk", youtube: "Yt" };
  const vueDe = new Map();   // le réseau montré sur chaque carte
  /** La publication comme sur le réseau : texte au-dessus pour Facebook et LinkedIn, en dessous pour Instagram et TikTok. */
  function apercu(p, x) {
    const compte = OUTILS[p.outil] || "Referee Tracker", M = p.medias || [], txt = '<p class="cx-leg">' + (x === "instagram" || x === "tiktok" ? "<b>" + esc(compte) + "</b> " : "") + esc(p.legende) + (p.hashtags ? '<span class="cx-has">' + esc(p.hashtags) + "</span>" : "") + "</p>", dessous = x === "instagram" || x === "tiktok";
    return '<div class="cx-post" data-x="' + x + '"><div class="cx-qui"><img src="./apple-touch-icon.png" alt=""><span><b>' + esc(compte) + "</b><small>" + esc(quand(p.prevue_le)) + "</small></span></div>" + (dessous ? "" : txt) + '<div class="cx-med">' + M.map(visuel).join("") + (M.length > 1 ? '<span class="cx-n">1/' + M.length + "</span>" : "") + "</div>" + (dessous ? txt : "") + "</div>";
  }
  function carte(p, E) {
    const e = ETATS[p.etat] || [p.etat, "gray"], w = suite(p, E, Date.now()), main = (p.reseaux || []).filter((x) => ((p.a_la_main || {})[x] || {}).etat === "programmee"), D = defauts(p), R = p.reseaux || [], x = R.includes(vueDe.get(p.id)) ? vueDe.get(p.id) : R[0];
    const b = { valider: '<button type="button" class="btn pri" data-g="valider">Valider</button>', refuser: '<button type="button" class="btn" data-g="refuser">Refuser</button>', commenter: '<button type="button" class="btn" data-g="commenter">Commenter</button>' };
    return '<article class="card pb-c" data-id="' + esc(p.id) + '"><div class="pb-h">' + badge(e[0], e[1]) + '<span class="sp"></span><div class="cx-res" role="group" aria-label="Aperçu par réseau">' + R.map((r) => '<button type="button" data-vue="' + r + '" title="' + esc(RESEAUX[r] || r) + '" aria-label="Voir sur ' + esc(RESEAUX[r] || r) + '" aria-pressed="' + (r === x) + '" style="--c:' + (COUL[r] || "#5E6C84") + '">' + (INI[r] || "?") + "</button>").join("") + "</div></div>" + apercu(p, x) +
      '<p class="pb-w ' + (D.length ? "" : w[1]) + '">' + esc(p.etat === "erreur" && D.length ? "Pas partie. Rien ne repart sans toi." : w[0].split(" Attention : ")[0]) + "</p>" +
      D.map((d) => '<div class="cx-def"><b>' + esc(d.t) + "</b><p>" + esc(d.faire) + "</p>" + (d.brut ? "<details><summary>Le message du réseau</summary><p>" + esc(d.brut) + "</p></details>" : "") + "</div>").join("") +
      (p.contenu_ia || (p.controles || []).length ? '<p class="pb-s">' + esc([p.contenu_ia ? "Fait avec l'IA" : "", (p.controles || []).length ? "Déjà contrôlé : " + p.controles.join(", ") : ""].filter(Boolean).join(". ")) + "</p>" : "") +
      chiffresTxt(p).map((t) => '<p class="pb-s">' + esc(t) + "</p>").join("") +
      '<div class="pb-a">' + (VALIDE.includes(p.etat) ? main.map((r) => '<button type="button" class="btn sm" data-c="' + r + '">Chiffres ' + esc(RESEAUX[r]) + "</button>").join("") : "") + (GESTES[p.etat] || []).filter((g) => !(g === "valider" && p.etat === "erreur" && toutMain(p))).map((g) => (g === "valider" && p.etat === "erreur" ? b.valider.replace("Valider", "Réessayer") : b[g])).join("") + "</div></article>";
  }
  // État de la clé Meta, écrit par le serveur à chaque passage (jamais la clé elle-même). Alerte 10 jours avant sa fin.
  // Une connexion qui a une date de fin se refait à la main : rappel à partir de 14 jours avant, puis tant qu'elle est dépassée.
  const aRenouveler = (cles, now) => Object.keys(cles || {}).map((nom) => ({ nom, j: cles[nom] && cles[nom].expire_le ? Math.floor((Date.parse(cles[nom].expire_le) - now) / 864e5) : null })).filter((x) => x.j !== null && x.j <= 14);
  /** Un réseau : part-il tout seul ? Avec la fin de sa clé quand elle en a une. */
  function carteReseau(x, n, c) {
    const j = c && c.expire_le ? Math.floor((Date.parse(c.expire_le) - Date.now()) / 864e5) : null, ko = c && !c.ok, bout = j !== null && j <= 14;
    const etat = ko || (j !== null && j < 0) ? ["red", "clé à refaire"] : n.auto ? [bout ? "orange" : "green", "part tout seul"] : x === "tiktok" && c && c.ok ? [bout ? "orange" : "blue", "brouillon"] : ["gray", "à la main"];
    return A.source({ nom: RESEAUX[x], i: INI[x], c: COUL[x], ton: etat[0], etat: etat[1], corps: "<p>" + esc(ko ? c.erreur || "la clé est refusée" : n.t.charAt(0).toUpperCase() + n.t.slice(1)) + "." + (j !== null && !ko ? " " + (j < 0 ? "Clé dépassée : à reconnecter." : "Clé valable encore " + j + " jour" + (j > 1 ? "s" : "") + ".") : "") + "</p>" });
  }
  function carteMain(l) {
    const p = l.p, ko = l.fait && l.fait.etat === "erreur";
    return '<article class="card pb-c" data-id="' + esc(p.id) + '" data-r="' + esc(l.reseau) + '"><div class="pb-h">' + badge(RESEAUX[l.reseau] || l.reseau, ko ? "red" : "orange") + "<span>" + esc(OUTILS[p.outil] || p.outil) + '</span><span class="sp"></span><span class="mut">' + esc(quand(p.prevue_le)) + "</span></div>" +
      '<div class="pb-m">' + (p.medias || []).map((m, i) => '<a href="' + esc(m.url) + '" download target="_blank" rel="noopener" title="Télécharger le visuel ' + (i + 1) + '">' + (/\.mp4(\?|$)/i.test(m.url || "") ? "Télécharger la vidéo" : visuel(m)) + "</a>").join("") + "</div>" +
      '<p class="pb-l">' + esc(p.legende) + "</p>" + (p.hashtags ? '<p class="pb-s">' + esc(p.hashtags) + "</p>" : "") + (p.contenu_ia ? '<p class="pb-s">Contenu fait avec l\'IA : cocher l\'étiquette du réseau.</p>' : "") +
      (ko ? '<p class="pb-e">' + esc(l.fait.motif || "Erreur signalée") + "</p>" : "") +
      '<div class="pb-a"><button type="button" class="btn sm pri" data-m="programmee">Marquer comme programmée</button><button type="button" class="btn sm" data-m="erreur">Signaler une erreur</button></div></article>';
  }
  let filtre = "a_valider";
  function dessiner(E) {
    const el = $("sec-compub"), n = (k) => E.pubs.filter((p) => p.etat === k).length;
    const vus = E.pubs.filter((p) => !filtre || p.etat === filtre), auto = Object.entries(reseaux(E.R, E.pubs)).filter((x) => x[1].auto).map((x) => x[0]), file = fileMain(E.pubs, E.suspendu, auto);
    const nv = n("a_valider"), ne = n("erreur"), N = reseaux(E.R, E.pubs), dep = E.pubs.filter((p) => p.etat === "validee" && Date.parse(p.prevue_le) > Date.now())[0];
    const phrase = E.suspendu ? ["urg", "Tout est suspendu.", "Rien ne part tant que tu n'as pas repris."] : !N.instagram.auto ? ["urg", "Rien ne peut partir.", "La clé Meta n'est pas en place, et sans elle le serveur n'envoie rien, même ailleurs."]
      : E.arret ? ["urg", "L'envoi automatique est arrêté sur le serveur.", "Les publications validées attendent."] : ne ? ["urg", ne + (ne > 1 ? " publications ne sont pas parties." : " publication n'est pas partie."), "Ouvre « En erreur » : la raison et la correction sont sur la carte."]
      : nv ? ["info", nv + (nv > 1 ? " publications attendent" : " publication attend") + " ta validation.", "Tu valides, elle part toute seule à son heure."] : ["ok", "Rien n'attend ta validation.", dep ? "Prochain départ : " + esc(quand(dep.prevue_le)) + "." : "Aucun départ prévu."];
    const etape = (k, i, t, d, c) => '<li><button type="button" data-f="' + k + '" aria-pressed="' + (filtre === k) + '" class="' + (filtre === k ? "on" : "") + (c && k === "a_valider" ? " cx-att" : "") + '"><i>' + i + "</i><b>" + t + "</b><em>" + c + "</em><small>" + d + "</small></button></li>";
    const autres = [["main", "À poser à la main", file.length], ["erreur", "En erreur", ne], ["refusee", "Refusées", n("refusee")], ["", "Toutes", E.pubs.length]], CLE = { instagram: "Meta", facebook: "Meta", linkedin: "LinkedIn", tiktok: "TikTok" };
    el.innerHTML = A.encadre(phrase[0], phrase[1], phrase[2], '<button type="button" class="btn pb-stop' + (E.suspendu ? " on" : "") + '" data-stop>' + (E.suspendu ? "Reprendre les publications" : "Tout suspendre") + "</button>") +
      '<ol class="cx-flux">' + etape("a_valider", 1, "À valider", "Tu relis, tu cliques Valider", nv) + etape("validee", 2, "Validée", "Elle attend son heure", n("validee")) + etape("programmee", 3, "Envoi", "Le serveur regarde toutes les 5 minutes", n("programmee")) + etape("publiee", 4, "Publiée", "Partie une seule fois, chiffres lus chaque jour", n("publiee")) + "</ol>" +
      '<div class="toolbar"><div class="filtres">' + autres.map(([k, l, c]) => '<button type="button" data-f="' + k + '" class="' + (filtre === k ? "on" : "") + '">' + l + " (" + c + ")</button>").join("") + '</div><span class="cx-fin"><a class="btn sm" href="#comm">Ajouter au planning</a><label class="btn sm">Importer un lot<input type="file" accept="application/json,.json" hidden aria-label="Importer un lot de publications"></label></span></div>' +
      (filtre === "main" ? (file.length ? '<div class="pb-top"><span class="mut">Télécharge le visuel, pose-le dans le planificateur du réseau, puis marque-le ici.</span><span class="sp"></span><button type="button" class="btn sm" data-export>Exporter la file</button></div><div class="pb-g">' + file.map(carteMain).join("") + "</div>"
        : '<p class="mut">' + (E.suspendu ? "Tout est suspendu : la file est vide tant que tu n'as pas repris." : "Rien à poser à la main.") + "</p>")
      : vus.length ? '<div class="pb-g">' + vus.map((p) => carte(p, E)).join("") + "</div>" : '<p class="mut">' + (E.pubs.length ? "Aucune publication dans cet état." : "Aucune publication pour l'instant. Dépose un visuel sur un jour du planning : il arrive ici.") + "</p>") +
      '<h2 class="cx-sous">Où ça part</h2><div class="srcs">' + ["instagram", "facebook", "linkedin", "tiktok"].map((x) => carteReseau(x, N[x], E.cles[CLE[x]])).join("") + "</div>" +
      A.replier({ cle: "pb-aide", titre: "Dans le détail", resume: "ce que fait le serveur, et ce qu'il ne fait jamais", corps: '<ul class="cx-regles"><li>Toutes les 5 minutes, il prend les publications validées dont l\'heure est passée, trois au plus à chaque passage.</li><li>« Tout suspendre » est relu avant chaque envoi.</li><li>Une publication part une seule fois. En cas de refus, elle passe « En erreur » et attend ton clic.</li><li>Instagram passe en premier : s\'il refuse, rien ne part sur les autres réseaux.</li><li>Une vidéo ou une image faite avec l\'IA se pose toujours à la main.</li><li>Si Meta refuse la clé, tout s\'arrête tout seul.</li></ul>' });
    el.querySelector("input[type=file]").onchange = (ev) => importer(ev.target.files[0]).catch(erreur);
    el.onclick = (ev) => { const t = ev.target.closest("[data-f], [data-g], [data-stop], [data-m], [data-export], [data-c], [data-vue]"); if (!t) return;
      if (t.dataset.vue) { const c = t.closest(".pb-c"), p = E.pubs.find((y) => String(y.id) === c.dataset.id); vueDe.set(p.id, t.dataset.vue); c.outerHTML = carte(p, E); const v = el.querySelector('.pb-c[data-id="' + CSS.escape(String(p.id)) + '"] [data-vue="' + t.dataset.vue + '"]'); if (v) v.focus(); return; }
      if (t.dataset.c) return chiffrer(E.pubs.find((p) => String(p.id) === t.closest(".pb-c").dataset.id), t.dataset.c).catch(erreur);
      if (t.dataset.export !== undefined) return exporter(file);
      if (t.dataset.m) { const c = t.closest(".pb-c"); return marquer(E.pubs.find((p) => String(p.id) === c.dataset.id), c.dataset.r, t.dataset.m).catch(erreur); }
      if (t.dataset.f !== undefined) { filtre = t.dataset.f; dessiner(E); }
      else if (t.dataset.stop !== undefined) suspendre(E).catch(erreur);
      else geste(E.pubs.find((p) => String(p.id) === t.closest(".pb-c").dataset.id), t.dataset.g, E).catch(erreur); };
  }
  async function geste(p, g, E) {
    if (!p || !(GESTES[p.etat] || []).includes(g)) return;
    if (g === "valider") {
      const w = suite(Object.assign({}, p, { etat: "validee" }), E, Date.now());
      if (!(await confirmer("Valider cette publication", "<strong>" + esc(w[0]) + "</strong> Aucune autre validation ne te sera demandée. Valider ?", "Valider"))) return;
      await A.sbRest("com_publications?id=eq." + encodeURIComponent(p.id) + "&etat=eq." + p.etat, "PATCH", { etat: "validee", erreur: null, motif_refus: null, maj_le: new Date().toISOString() });
    } else if (g === "refuser") {
      const motif = await A.saisir("Refuser cette publication", "Dis en une phrase ce qui ne va pas : la session qui a écrit le lot la relira.", "Ce qui ne va pas", (v) => (v.length < 5 ? "Une phrase d'explication" : null), "Refuser");
      if (motif === null) return;
      await A.sbRest("com_publications?id=eq." + encodeURIComponent(p.id) + "&etat=eq." + p.etat, "PATCH", { etat: "refusee", motif_refus: motif, maj_le: new Date().toISOString() });
      await noter(p.id, "refuser", motif); toast("Publication refusée", "ok"); return A.rendus.compub(true);
    } else {
      const txt = await A.saisir("Commenter", "Ton commentaire est gardé avec la publication.", "Ton commentaire", (v) => (v ? null : "Écris quelque chose"), "Enregistrer");
      if (txt === null) return;
      await noter(p.id, "commenter", txt); toast("Commentaire enregistré", "ok"); return;
    }
    await noter(p.id, g); toast("Publication validée", "ok"); await A.rendus.compub(true);
  }
  // Le geste fait dans le planificateur du réseau est noté ici : programmée (avec le lien si le réseau en donne un) ou erreur (avec le motif).
  async function marquer(p, reseau, etat) {
    if (!p) return;
    const txt = etat === "programmee" ? await A.saisir("Programmée sur " + RESEAUX[reseau], "Colle le lien de la publication si le réseau en donne un. Sinon laisse vide.", "Lien (facultatif)", (v) => (v && !/^https:\/\//.test(v) ? "Un lien qui commence par https://" : null), "Marquer")
      : await A.saisir("Erreur sur " + RESEAUX[reseau], "Dis en une phrase ce qui a bloqué.", "Ce qui a bloqué", (v) => (v.length < 5 ? "Une phrase d'explication" : null), "Signaler");
    if (txt === null) return;
    const fait = Object.assign({ etat, le: new Date().toISOString() }, etat === "programmee" ? { lien: txt || null } : { motif: txt });
    const M = Object.assign({}, p.a_la_main, { [reseau]: fait }), fini = toutMain(p) && p.reseaux.every((x) => (M[x] || {}).etat === "programmee");   // tout est posé à la main : le serveur n'a plus à la prendre (elle finirait « en erreur »)
    await A.sbRest("com_publications?id=eq." + encodeURIComponent(p.id), "PATCH", Object.assign({ a_la_main: M, maj_le: new Date().toISOString() }, fini ? { etat: "publiee", erreur: null } : {}));
    await noter(p.id, etat === "programmee" ? "programmer" : "erreur", RESEAUX[reseau] + (txt ? " : " + txt : "")); toast(RESEAUX[reseau] + " : " + (etat === "programmee" ? "noté comme programmé" : "erreur notée"), "ok"); await A.rendus.compub(true);
  }
  async function chiffrer(p, reseau) {
    if (!p) return;
    const v = await A.saisir("Chiffres " + RESEAUX[reseau], "Trois nombres lus dans les statistiques du réseau : vues, réactions, clics.", "1200 45 12", (x) => (lireChiffres(x) ? null : "Trois nombres entiers, séparés par un espace"), "Enregistrer");
    if (v === null) return;
    await A.sbRest("com_publications?id=eq." + encodeURIComponent(p.id), "PATCH", { chiffres: Object.assign({}, p.chiffres, { [reseau]: Object.assign({ le: new Date().toISOString() }, lireChiffres(v)) }) });
    toast("Chiffres " + RESEAUX[reseau] + " enregistrés", "ok"); await A.rendus.compub(true);
  }
  // La file au format du lot, une entrée par publication et par réseau, pour la session qui fait le geste.
  function exporter(file) {
    const o = { lot: "a-programmer", publications: file.map((l) => ({ id: l.p.id, reseau: l.reseau, outil: l.p.outil, format: l.p.format, medias: l.p.medias, legende: l.p.legende, hashtags: l.p.hashtags, prevue_le: l.p.prevue_le, contenu_ia: l.p.contenu_ia })) };
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(o, null, 2)], { type: "application/json" })); a.download = "a-programmer.json"; a.click(); URL.revokeObjectURL(a.href);
  }
  async function suspendre(E) {
    const v = !E.suspendu;
    if (!(await confirmer(v ? "Tout suspendre" : "Reprendre les publications", v ? "Plus aucune publication ne partira tant que tu n'auras pas repris. Suspendre ?" : "Les publications validées dont l'heure est passée partiront au prochain passage. Reprendre ?", v ? "Tout suspendre" : "Reprendre", v))) return;
    await A.sbRest("com_reglages?cle=eq.suspendu", "PATCH", { valeur: v }); await noter(null, v ? "suspendre" : "reprendre");
    toast(v ? "Tout est suspendu" : "Publications reprises", "ok"); await A.rendus.compub(true);
  }
  async function importer(f) {
    if (!f) return;
    let o; try { o = JSON.parse(await f.text()); } catch (e) { return toast("Ce fichier n'est pas un lot lisible", "err"); }
    const { pb, lignes } = lireLot(o);
    if (pb.length) return A.dialogue("Lot refusé", "<p>Rien n'a été importé. À corriger dans le fichier :</p><ul>" + pb.slice(0, 12).map((x) => "<li>" + esc(x) + "</li>").join("") + "</ul>");
    if (!(await confirmer("Importer le lot " + lignes[0].lot, lignes.length + " publication(s) seront ajoutées, toutes « à valider ». Rien ne part sans ta validation, une par une. Importer ?", "Importer"))) return;
    await A.sbRest("com_publications", "POST", lignes); toast(lignes.length + " publication(s) importée(s)", "ok"); filtre = "a_valider"; await A.rendus.compub(true);
  }
  A.SECTIONS.compub = "Publications à valider";
  A.rendus.compub = async function (force) {
    const el = $("sec-compub");
    if (force || !A.cache.compub) { if (!el.innerHTML) el.innerHTML = '<p class="mut">Lecture des publications…</p>';
      try { A.cache.compub = await lire(); } catch (e) { if (!absente(e)) throw e; A.cache.compub = null;
        el.innerHTML = '<div class="card"><h3>La publication automatique est prête, pas encore installée</h3><p class="mut">Les tables du module Communication se posent avec ton accord. Rien ne peut être publié avant.</p></div>'; return; } }
    if (A.courant() === "compub") dessiner(A.cache.compub);
  };
  // Dans la liste « À faire » : ce qui attend ta validation, et ce qui est en erreur.
  if (A.aFaire) A.aFaire.ajouter({ id: "compub", nom: "Publications", lire: async (force) => { let E; try { E = force || !A.cache.compub ? (A.cache.compub = await lire()) : A.cache.compub; } catch (e) { if (absente(e)) return []; throw e; }
    const n = E.pubs.filter((p) => p.etat === "a_valider").length, k = E.pubs.filter((p) => p.etat === "erreur").length;
    return [n ? { cle: "a_valider|" + n, s: 3, t: n + " publication" + (n > 1 ? "s" : "") + " à valider", d: "rien ne part sans ta validation", l: "#compub" } : null, k ? { cle: "erreur|" + k, s: 2, t: k + " publication" + (k > 1 ? "s" : "") + " en erreur", d: "le réseau a refusé l'envoi", l: "#compub" } : null]
      .concat(aRenouveler(E.cles, Date.now()).map((x) => ({ cle: "renouveler|" + x.nom + "|" + (x.j < 0 ? "fin" : x.j <= 3 ? "3" : "14"), s: x.j <= 3 ? 3 : 2, t: "Connexion " + x.nom + " à refaire", d: x.j < 0 ? "dépassée : les publications " + x.nom + " sont à faire à la main" : "dans " + x.j + " jour" + (x.j > 1 ? "s" : "") + ", sinon les publications repassent à la main", l: "#compub" }))).filter(Boolean); } });
});
