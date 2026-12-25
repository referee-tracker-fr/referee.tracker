/* Page « Réseaux sociaux › À valider » (24/12/2026, module Communication, lot 1 — dossier COMMUNICATION/MODULE-COM).
   Clément voit chaque publication telle qu'elle partira et clique Valider, Refuser ou Commenter. Pas de « tout valider ».
   Une publication validée partira seule à son heure sur Instagram et Facebook (lot 2, fonction serveur « com-publier ») ;
   « Tout suspendre » arrête tout d'un clic. Rangement : tables com_publications, com_journal, com_reglages (admin seulement).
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
  // Réseaux sans accès officiel (LinkedIn, TikTok, YouTube) — COMMUNICATION/MODULE-COM/5-RESEAUX-SANS-API.md : une publication validée y attend
  // d'être posée à la main dans le planificateur du réseau, puis on note ici « programmée » ou « erreur ». Une ligne par publication et par réseau.
  // « Tout suspendre » vide cette file aussi. État gardé dans com_publications.a_la_main : { linkedin: { etat, le, lien, motif } }.
  const VALIDE = ["validee", "programmee", "publiee"];
  function fileMain(pubs, suspendu) {
    if (suspendu) return [];
    return pubs.filter((p) => VALIDE.includes(p.etat)).flatMap((p) => (p.reseaux || []).filter((x) => !AUTO.includes(x)).map((x) => ({ p, reseau: x, fait: (p.a_la_main || {})[x] || null })))
      .filter((l) => !l.fait || l.fait.etat !== "programmee");
  }
  A.publier = { lireLot, GESTES, fileMain, aRenouveler: (c, n) => aRenouveler(c, n), lireChiffres: (v) => lireChiffres(v), chiffresTxt: (p) => chiffresTxt(p) };   // lu par tests/publier.test.js

  const absente = (e) => /does not exist|Could not find the table|schema cache|404/.test(e.message);
  async function lire() {
    const [P, R] = await Promise.all([A.sbRest("com_publications?select=*&order=prevue_le.asc&limit=500"), A.sbRest("com_reglages?select=cle,valeur")]);
    const r = Object.fromEntries((R || []).map((x) => [x.cle, x.valeur]));
    return { pubs: P || [], suspendu: r.suspendu === true, cles: { Meta: r.cle_meta || null, LinkedIn: r.cle_linkedin || null, TikTok: r.cle_tiktok || null } };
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
      "@media (max-width:700px){.pb-g{grid-template-columns:minmax(0,1fr)}.pb-m img{height:150px}}";
    document.head.appendChild(st);
  }
  // Chiffres d'une publication (lot 3) : ceux d'Instagram sont lus par le serveur une fois par jour, ceux des autres réseaux se saisissent ici.
  const LIB = { vues: "vues", comptes_touches: "comptes touchés", jaime: "j'aime", commentaires: "commentaires", partages: "partages", enregistrements: "enregistrements", reactions: "réactions", clics: "clics" };
  const chiffresTxt = (p) => Object.entries(p.chiffres || {}).map(([x, c]) => (RESEAUX[x] || x) + " : " + Object.keys(LIB).filter((k) => c[k] != null).map((k) => Number(c[k]).toLocaleString("fr-FR") + " " + LIB[k]).join(" · ")).filter((t) => !/ : $/.test(t));
  // « 1200 45 12 » → { vues, reactions, clics } ; null si ce ne sont pas trois nombres.
  function lireChiffres(v) { const n = String(v || "").trim().split(/[\s;,/]+/).map(Number); return n.length === 3 && n.every((x) => Number.isInteger(x) && x >= 0) ? { vues: n[0], reactions: n[1], clics: n[2] } : null; }
  function carte(p) {
    const e = ETATS[p.etat] || [p.etat, "gray"], main = (p.reseaux || []).filter((r) => !AUTO.includes(r));
    const b = { valider: '<button type="button" class="btn sm pri" data-g="valider">Valider</button>', refuser: '<button type="button" class="btn sm" data-g="refuser">Refuser</button>', commenter: '<button type="button" class="btn sm" data-g="commenter">Commenter</button>' };
    return '<article class="card pb-c" data-id="' + esc(p.id) + '"><div class="pb-h">' + badge(e[0], e[1]) + "<span>" + esc(OUTILS[p.outil] || p.outil) + '</span><span class="sp"></span><span class="mut">' + esc(quand(p.prevue_le)) + "</span></div>" +
      '<div class="pb-m">' + (p.medias || []).map((m) => '<img src="' + esc(m.url) + '" alt="' + esc(m.alt || "Visuel de la publication") + '" loading="lazy">').join("") + "</div>" +
      '<p class="pb-l">' + esc(p.legende) + "</p>" + (p.hashtags ? '<p class="pb-s">' + esc(p.hashtags) + "</p>" : "") +
      '<p class="pb-s">' + esc((p.reseaux || []).map((r) => RESEAUX[r] || r).join(", ")) + (main.length ? " · à programmer à la main : " + esc(main.map((r) => RESEAUX[r]).join(", ")) : "") + (p.contenu_ia ? " · contenu fait avec l'IA" : "") + "</p>" +
      ((p.controles || []).length ? '<p class="pb-s">Contrôles faits : ' + esc(p.controles.join(", ")) + "</p>" : "") +
      chiffresTxt(p).map((t) => '<p class="pb-s">' + esc(t) + "</p>").join("") +
      (p.etat === "refusee" && p.motif_refus ? '<p class="pb-s">Refusée : ' + esc(p.motif_refus) + "</p>" : "") + (p.etat === "erreur" && p.erreur ? '<p class="pb-e">' + esc(p.erreur) + "</p>" : "") +
      '<div class="pb-a">' + (VALIDE.includes(p.etat) ? main.filter((x) => ((p.a_la_main || {})[x] || {}).etat === "programmee").map((x) => '<button type="button" class="btn sm" data-c="' + x + '">Chiffres ' + esc(RESEAUX[x]) + "</button>").join("") : "") + (GESTES[p.etat] || []).map((g) => (g === "valider" && p.etat === "erreur" ? b.valider.replace("Valider", "Réessayer") : b[g])).join("") + "</div></article>";
  }
  // État de la clé Meta, écrit par le serveur à chaque passage (jamais la clé elle-même). Alerte 10 jours avant sa fin.
  // Une connexion qui a une date de fin se refait à la main : rappel à partir de 14 jours avant, puis tant qu'elle est dépassée.
  const aRenouveler = (cles, now) => Object.keys(cles || {}).map((nom) => ({ nom, j: cles[nom] && cles[nom].expire_le ? Math.floor((Date.parse(cles[nom].expire_le) - now) / 864e5) : null })).filter((x) => x.j !== null && x.j <= 14);
  const cleTxt = (nom, c) => { if (!c) return nom === "Meta" ? badge("clé Meta : pas encore posée", "gray") : ""; if (!c.ok) return badge("clé " + nom + " : " + (c.erreur || "refusée"), "red");
    const j = c.expire_le ? Math.floor((Date.parse(c.expire_le) - Date.now()) / 864e5) : null;
    return badge(j === null ? "clé " + nom + " en place" : j < 0 ? "clé " + nom + " dépassée : à reconnecter" : "clé " + nom + " en place, " + j + " jours restants", j !== null && j < 0 ? "red" : j !== null && j <= 14 ? "orange" : "green"); };
  function carteMain(l) {
    const p = l.p, ko = l.fait && l.fait.etat === "erreur";
    return '<article class="card pb-c" data-id="' + esc(p.id) + '" data-r="' + esc(l.reseau) + '"><div class="pb-h">' + badge(RESEAUX[l.reseau] || l.reseau, ko ? "red" : "orange") + "<span>" + esc(OUTILS[p.outil] || p.outil) + '</span><span class="sp"></span><span class="mut">' + esc(quand(p.prevue_le)) + "</span></div>" +
      '<div class="pb-m">' + (p.medias || []).map((m, i) => '<a href="' + esc(m.url) + '" download target="_blank" rel="noopener" title="Télécharger l\'image ' + (i + 1) + '"><img src="' + esc(m.url) + '" alt="' + esc(m.alt || "Visuel de la publication") + '" loading="lazy"></a>').join("") + "</div>" +
      '<p class="pb-l">' + esc(p.legende) + "</p>" + (p.hashtags ? '<p class="pb-s">' + esc(p.hashtags) + "</p>" : "") + (p.contenu_ia ? '<p class="pb-s">Contenu fait avec l\'IA : cocher l\'étiquette du réseau.</p>' : "") +
      (ko ? '<p class="pb-e">' + esc(l.fait.motif || "Erreur signalée") + "</p>" : "") +
      '<div class="pb-a"><button type="button" class="btn sm pri" data-m="programmee">Marquer comme programmée</button><button type="button" class="btn sm" data-m="erreur">Signaler une erreur</button></div></article>';
  }
  let filtre = "a_valider";
  function dessiner(E) {
    const el = $("sec-compub"), n = (k) => E.pubs.filter((p) => p.etat === k).length, F = [["a_valider", "À valider"], ["validee", "Validées"], ["publiee", "Publiées"], ["erreur", "En erreur"], ["refusee", "Refusées"], ["", "Toutes"]];
    const vus = E.pubs.filter((p) => !filtre || p.etat === filtre || (filtre === "validee" && p.etat === "programmee")), file = fileMain(E.pubs, E.suspendu);
    el.innerHTML = '<div class="pb-top"><b>' + n("a_valider") + " à valider</b>" + (E.suspendu ? badge("tout est suspendu : rien ne part", "red") : "") + Object.keys(E.cles).map((k) => cleTxt(k, E.cles[k])).join("") + '<span class="sp"></span>' +
      '<label class="btn sm">Importer un lot<input type="file" accept="application/json,.json" hidden aria-label="Importer un lot de publications"></label>' +
      '<button type="button" class="pb-stop' + (E.suspendu ? " on" : "") + '" data-stop>' + (E.suspendu ? "Reprendre les publications" : "Tout suspendre") + "</button></div>" +
      '<div class="filtres">' + F.map(([k, l]) => '<button type="button" data-f="' + k + '" class="' + (filtre === k ? "on" : "") + '">' + l + (k ? " (" + n(k) + ")" : "") + "</button>").join("") + '<button type="button" data-f="main" class="' + (filtre === "main" ? "on" : "") + '">À programmer à la main (' + file.length + ")</button></div>" +
      (filtre === "main" ? (file.length ? '<div class="pb-top"><span class="mut">LinkedIn, TikTok et YouTube : à poser dans le planificateur du réseau, puis à marquer ici.</span><span class="sp"></span><button type="button" class="btn sm" data-export>Exporter la file</button></div><div class="pb-g">' + file.map(carteMain).join("") + "</div>"
        : '<p class="mut">' + (E.suspendu ? "Tout est suspendu : la file est vide tant que tu n'as pas repris." : "Rien à programmer à la main.") + "</p>")
      : vus.length ? '<div class="pb-g">' + vus.map(carte).join("") + "</div>" : '<p class="mut">' + (E.pubs.length ? "Aucune publication dans cet état." : "Aucune publication pour l'instant. Importe le lot préparé pour ce mois.") + "</p>");
    el.querySelector("input[type=file]").onchange = (ev) => importer(ev.target.files[0]).catch(erreur);
    el.onclick = (ev) => { const t = ev.target.closest("[data-f], [data-g], [data-stop], [data-m], [data-export], [data-c]"); if (!t) return;
      if (t.dataset.c) return chiffrer(E.pubs.find((p) => String(p.id) === t.closest(".pb-c").dataset.id), t.dataset.c).catch(erreur);
      if (t.dataset.export !== undefined) return exporter(file);
      if (t.dataset.m) { const c = t.closest(".pb-c"); return marquer(E.pubs.find((p) => String(p.id) === c.dataset.id), c.dataset.r, t.dataset.m).catch(erreur); }
      if (t.dataset.f !== undefined) { filtre = t.dataset.f; dessiner(E); }
      else if (t.dataset.stop !== undefined) suspendre(E).catch(erreur);
      else geste(E.pubs.find((p) => String(p.id) === t.closest(".pb-c").dataset.id), t.dataset.g).catch(erreur); };
  }
  async function geste(p, g) {
    if (!p || !(GESTES[p.etat] || []).includes(g)) return;
    if (g === "valider") {
      const auto = (p.reseaux || []).filter((r) => AUTO.includes(r)).map((r) => RESEAUX[r]);
      if (!(await confirmer("Valider cette publication", "Elle partira <strong>toute seule</strong> le " + esc(quand(p.prevue_le)) + (auto.length ? " sur " + esc(auto.join(" et ")) : "") + ", sans autre validation. Valider ?", "Valider"))) return;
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
    await A.sbRest("com_publications?id=eq." + encodeURIComponent(p.id), "PATCH", { a_la_main: Object.assign({}, p.a_la_main, { [reseau]: fait }), maj_le: new Date().toISOString() });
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
