/* Page « Communication › Planning » (b259, retour de Clément : « une rubrique communication pour planifier la comm, gérer les réseaux »).
   Modèle : calendrier de publications des outils comme Buffer ou Hootsuite. Un clic sur un jour (ou un visuel lâché dessus) ouvre sa petite fenêtre.
   Avec un visuel : une publication « à valider » (table com_publications, page #compub). Sans visuel : une ligne du plan de travail, qui ne part nulle part.
   Rangement : réglage « admin.communication » du serveur (config.set) ; si le serveur ne le connaît pas encore, gardé sur cet appareil. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, confirmer } = A;
  // b281 (retour de Clément du 26/12 : « pourquoi deux plannings ? », « à quoi sert la page réseaux sociaux ? ») — UN seul planning. Les pages
  // « Réseaux sociaux », « E-mails prévus » et « WhatsApp et SMS » n'étaient que ce planning filtré : elles sont retirées. Le planning montre tout,
  // avec une couleur par type, que l'on coche ou décoche comme les agendas de Google Agenda. La page Ads devient une page de résultats (plus bas).
  A.SECTIONS.comm = "Planning de communication"; A.SECTIONS.compubs = "Ads (publicités payantes)"; A.SECTIONS.comclubs = "Clubs";
  // Les « agendas » du planning : [clé, nom, couleur, canaux]. Une couleur par type, toujours la même ; le nom du canal reste écrit sur chaque ligne.
  const FAMILLES = [["reseaux", "Réseaux sociaux", "#D6336C", ["instagram", "facebook", "linkedin", "tiktok"]], ["ads", "Ads (publicités)", "#E8590C", ["pub_meta", "pub_tiktok", "pub_google"]],
    ["mails", "E-mails", "#1C7ED6", ["mail_arbitres", "mail_clients"]], ["app", "Dans l'app", "#7048E8", ["app"]], ["tel", "WhatsApp et SMS", "#2F9E44", ["whatsapp", "sms"]],
    ["clubs", "Clubs", "#F59F00", ["clubs"]], ["site", "Site web", "#1098AD", ["site"]]];
  const fam = (k) => FAMILLES.find((f) => f[3].includes(k)) || ["autre", "Autre", "#868E96", []];
  let masq = []; try { masq = JSON.parse(localStorage.getItem("rt_admin_comm_agendas") || "[]"); } catch (e) { masq = []; }
  // L'entonnoir : chaque canal sert une étape. Faire connaître → faire essayer ou acheter → fidéliser.
  const ETAPES = [["Faire connaître", ["instagram", "facebook", "linkedin", "tiktok", "pub_meta", "pub_tiktok", "pub_google"], "navy"], ["Faire essayer ou acheter", ["site", "mail_clients", "clubs"], "gold"], ["Fidéliser", ["mail_arbitres", "app", "whatsapp", "sms"], "green"]];
  const CLE = "admin.communication", LOCAL = "rt_admin_comm";
  const CANAUX = [["instagram", "Instagram", "#E1306C"], ["facebook", "Facebook", "#1877F2"], ["linkedin", "LinkedIn", "#0A66C2"], ["tiktok", "TikTok", "#111111"], ["site", "Site web", "#0F766E"], ["mail_arbitres", "Mail aux arbitres", "#257de0"], ["mail_clients", "Mail aux clients", "#B45309"], ["app", "Bandeau dans l'app", "#7C3AED"],
    // b266 — la communication en entonnoir : réseaux, publicités, e-mails, clubs, WhatsApp dans le même planning, avec un budget par ligne
    ["pub_meta", "Publicité Instagram / Facebook", "#C13584"], ["pub_tiktok", "Publicité TikTok", "#333333"], ["pub_google", "Publicité Google ou Bing", "#1A73E8"], ["clubs", "Courrier ou mail aux clubs", "#0B1F3B"], ["whatsapp", "WhatsApp", "#128C7E"], ["sms", "SMS", "#0EA5E9"]];
  // Repères tirés des études Sprout Social et Hootsuite (monde, pas France) : à ajuster avec nos propres statistiques.
  const HEURES = { instagram: ["12:00", "lundi à jeudi, entre 10 h et 15 h"], facebook: ["09:00", "mardi et mercredi, le matin"], linkedin: ["10:00", "mardi et mercredi, vers 10 h"], tiktok: ["18:00", "mercredi et jeudi, de midi au début de soirée"], mail_arbitres: ["18:30", "en semaine, en fin de journée"], mail_clients: ["10:00", "en semaine, le matin"] };
  const STATUTS = [["idee", "Idée", "gray"], ["pret", "Prêt", "blue"], ["programme", "Programmé", "orange"], ["publie", "Publié", "green"]];
  const canal = (k) => CANAUX.find((c) => c[0] === k) || [k, k, "#64748B"], ETATS_PUB = [["valider", "À valider", "orange"], ["erreur", "En erreur", "red"]], statut = (k) => STATUTS.concat(ETATS_PUB).find((s) => s[0] === k) || STATUTS[0];   // les deux derniers : publications seulement
  let L = null, C = [], PUB = [], ENV = [], REG = {}, LOCAL_SEUL = false, F = { statut: "", mois: "" };
  let vue = localStorage.getItem("rt_admin_comm_vue") === "liste" ? "liste" : "cal", moisCal = "";   // b269 : le planning s'ouvre en calendrier
  async function lire(force) {
    if (L && !force) return L;
    let serveur = null; try { const c = A.cache.config || (A.cache.config = await A.admin("config.get")); LOCAL_SEUL = Array.isArray(c.cles) && !c.cles.includes(CLE); serveur = ((c.data || []).find((r) => r.cle === CLE) || {}).valeur; } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; }
    let local = null; try { local = JSON.parse(localStorage.getItem(LOCAL) || "null"); } catch (e) { local = null; }
    const src = (serveur && serveur.liste ? serveur : local) || {};
    L = (src.liste || []).filter((x) => x && x.id); C = (src.clubs || []).filter((x) => x && x.id);
    PUB = []; REG = {}; const ETATS_P = { a_valider: "valider", erreur: "erreur", validee: "pret", programmee: "programme", publiee: "publie" };
    try { PUB = ((await A.sbRest("com_publications?select=*&order=prevue_le.asc&limit=500")) || []).filter((x) => x && x.prevue_le && ETATS_P[x.etat]).map((x) => { const d = new Date(x.prevue_le);
      return { id: "pub:" + x.id, lu: true, date: d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), heure: d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }), ou: ["#compub", "Ouvrir"], brut: x, reseaux: x.reseaux || [], img: (x.medias || [])[0] ? { url: x.medias[0].url, video: x.format === "video" } : null, canal: (x.reseaux || [])[0] || "instagram", statut: ETATS_P[x.etat], titre: String(x.legende || "Publication").split("\n")[0].slice(0, 80), texte: "", budget: 0 }; });
      REG = Object.fromEntries(((await A.sbRest("com_reglages?select=cle,valeur")) || []).map((x) => [x.cle, x.valeur])); }
    catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; }   // table des publications pas installée : le planning marche sans elle
    // b284 — les mails aux arbitres programmés dans Envois apparaissent aussi (lecture seule : ils se gèrent dans Envois, avec leurs garde-fous)
    try { const j = A.nvMail ? await A.nvMail("etat") : null; ENV = ((j && j.programmes) || []).filter((x) => x && x.quand && !Number.isNaN(Date.parse(x.quand))).map((x) => { const d = new Date(x.quand);
      return { id: "env:" + x.id, lu: true, ou: ["#envois", "Ouvrir"], date: d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), heure: d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }), canal: "mail_arbitres", statut: "programme", titre: String(x.sujet || "Mail programmé").slice(0, 80), texte: "", budget: 0 }; }); }
    catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; ENV = []; }
    return L;
  }
  async function ecrire() {
    const v = { liste: L, clubs: C }; localStorage.setItem(LOCAL, JSON.stringify(v));
    try { await A.admin("config.set", { cle: CLE, valeur: v }); A.cache.config = null; }
    catch (e) { if (!/Clé de configuration inconnue/.test(e.message)) throw e; LOCAL_SEUL = true; }   // shortcut: clé pas encore créée côté serveur → gardé sur cet appareil ; ajouter la clé à config.set pour partager entre appareils
  }
  const jourIso = (d) => new Date(d).toISOString().slice(0, 10), lundi = (d) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return jourIso(x); };
  const fmtJ = (d) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
  const semaineTxt = (lu) => { const a = new Date(lu + "T12:00:00"), b = new Date(a); b.setDate(a.getDate() + 6); const auj = lundi(jourIso(Date.now()));
    return (lu === auj ? "Cette semaine" : lu === lundi(jourIso(Date.now() + 7 * 864e5)) ? "Semaine prochaine" : "Semaine du " + a.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })) + " · " + a.toLocaleDateString("fr-FR", { day: "numeric" }) + " au " + b.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); };
  // ---------- Le format d'un visuel, réseau par réseau (lu dans le navigateur ; le fichier part tel quel, jamais recompressé) ----------
  // Limites relues le 26/12/2026 : developers.facebook.com (Instagram content publishing, Page photos), learn.microsoft.com/linkedin (images-api),
  // developers.tiktok.com (content-posting-api-media-requirements). f = { type, l, h, poids, duree } ; l et h valent 0 quand le navigateur n'a pas su lire.
  const MO = 1024 * 1024, TYPES_V = { "image/jpeg": "JPG", "image/png": "PNG", "video/mp4": "MP4" };
  const RESEAUX4 = ["instagram", "facebook", "linkedin", "tiktok"], enMo = (n) => (n / MO < 0.1 ? "moins de 0,1" : (n / MO).toFixed(1).replace(".", ",")) + " Mo";
  function forme(f) { if (!f.l || !f.h) return "dimensions illisibles"; const r = f.l / f.h;
    return Math.abs(r - 9 / 16) < 0.02 ? "format story ou Reel" : r < 9 / 16 ? "très étroit" : (r < 0.95 ? "portrait" : r <= 1.05 ? "carré" : "paysage") + ", trop large pour une story"; }
  /** Un fichier sur un réseau : ["ok" | "attention" | "mal", phrase]. « mal » = le réseau le refuserait. */
  function controler(f, x) {
    const r = f.l && f.h ? f.l / f.h : 0;
    if (!TYPES_V[f.type]) return ["mal", "ce type de fichier ne passe pas : JPG, PNG ou MP4"];
    if (f.poids > 50 * MO) return ["mal", "trop lourd : 50 Mo au plus"];
    if (f.type === "video/mp4") {
      if (x === "instagram" && f.duree && (f.duree < 3 || f.duree > 900)) return ["mal", "un Reel dure entre 3 secondes et 15 minutes"];
      if (x === "tiktok" && f.duree > 600) return ["mal", "trop longue : 10 minutes au plus"];
      return ["attention", (r && Math.abs(r - 9 / 16) > 0.02 && (x === "instagram" || x === "tiktok") ? "pas en 9:16, il y aura des bandes ; " : "") + "une vidéo se pose à la main"];
    }
    if (x === "instagram") {
      if (f.type !== "image/jpeg") return ["mal", "il lui faut un JPG. Sur ton Mac : ouvre l'image dans Aperçu, Fichier, Exporter, JPEG, qualité maximale"];
      if (f.poids > 8 * MO) return ["mal", "trop lourd : 8 Mo au plus"];
      if (r && r < 0.795) return ["mal", Math.abs(r - 9 / 16) < 0.02 ? "c'est un format story : trop haut pour une publication, et une story se pose à la main" : "trop haut : 4:5 au plus (1080 × 1350)"];
      if (r > 1.915) return ["mal", "trop large : 1,91:1 au plus (1080 × 566)"];
      if (f.l && f.l < 320) return ["mal", "trop petit : 320 pixels de large au moins"];
      if (f.l > 1440) return ["attention", "Instagram le réduira à 1440 pixels de large"];
    }
    if (x === "facebook" && f.poids > 4 * MO) return ["mal", "trop lourd : 4 Mo au plus"];
    if (x === "facebook" && f.type === "image/png" && f.poids > MO) return ["attention", "PNG de plus de 1 Mo : Facebook peut l'abîmer, un JPG passe mieux"];
    if (x === "linkedin" && f.l * f.h >= 36152320) return ["mal", "trop grand : 36 millions de pixels au plus"];
    if (x === "tiktok") {
      if (f.type !== "image/jpeg") return ["mal", "il lui faut un JPG, pas un PNG"];
      if (f.poids > 20 * MO) return ["mal", "trop lourd : 20 Mo au plus"];
      if (Math.min(f.l, f.h) > 1080) return ["attention", "plus grand que 1080 pixels : TikTok peut le refuser"];
    }
    return r ? ["ok", "bon format"] : ["attention", "dimensions illisibles, à vérifier à l'œil"];
  }
  /** Tous les fichiers d'une publication sur un réseau : le pire l'emporte. */
  function verdict(V, x) {
    if (V.length > 1 && V.some((f) => f.type === "video/mp4")) return ["mal", "une vidéo se dépose seule"];
    if (V.length > (x === "tiktok" ? 35 : x === "linkedin" ? 20 : 10)) return ["mal", "trop d'images pour une seule publication"];
    const R = V.map((f) => controler(f, x)); return R.find((c) => c[0] === "mal") || R.find((c) => c[0] === "attention") || R[0];
  }
  /** Un jour et une heure de Paris → l'instant exact (l'ordinateur peut être réglé sur un autre fuseau). */
  function instantParis(date, heure) { const u = Date.parse(date + "T" + heure + ":00Z"), p = Date.parse(new Date(u).toLocaleString("sv-SE", { timeZone: "Europe/Paris" }).replace(" ", "T") + "Z"); return new Date(u - (p - u)).toISOString(); }
  /** Dimensions et durée, lues dans le navigateur. Fichier illisible : zéro, et la page le dit. */
  const mesurer = (fichier) => new Promise((res) => {
    const v = fichier.type === "video/mp4", e = document.createElement(v ? "video" : "img"), o = { fichier, nom: fichier.name, type: fichier.type, poids: fichier.size, url: URL.createObjectURL(fichier), l: 0, h: 0, duree: 0, alt: "" }, fin = () => res(o);
    e.onerror = fin; setTimeout(fin, 8000);
    if (v) { e.preload = "metadata"; e.onloadedmetadata = () => { o.l = e.videoWidth; o.h = e.videoHeight; o.duree = e.duration || 0; fin(); }; } else e.onload = () => { o.l = e.naturalWidth; o.h = e.naturalHeight; fin(); };
    e.src = o.url; });
  /** L'original, octet pour octet, dans le dossier public « com ». Rend son adresse. */
  async function deposer(f) {
    let j; try { j = await A.admin("com.depot", { type: f.type, taille: f.poids }); } catch (e) { throw /Action inconnue/.test(e.message) ? new Error("Le dépôt des visuels n'est pas encore en service sur le serveur. Rien n'est perdu : retire le visuel pour garder le texte dans le planning.") : e; }
    const r = await fetch(j.envoi, { method: "PUT", headers: { "Content-Type": f.type }, body: f.fichier }); if (!r.ok) throw new Error("Le visuel n'est pas arrivé (erreur " + r.status + "). Réessaie.");
    return j.adresse;
  }

  // ---------- Le planning ----------
  const TEL_QUEL = "Dans Claude Design : exporte en JPG ou PNG (MP4 pour une vidéo), puis lâche le fichier sur le jour voulu. Il part tel quel, sans perte. Instagram et TikTok ne prennent pas le PNG.";
  const vignette = (x) => (!x.img ? "" : x.img.video ? '<video class="cal-v" src="' + esc(x.img.url) + '#t=0.1" preload="metadata" muted width="20" height="20" aria-hidden="true"></video>' : '<img class="cal-v" src="' + esc(x.img.url) + '" alt="" width="20" height="20" loading="lazy">');
  const boutons = (x) => (x.lu ? '<a class="btn sm" data-ferme href="' + x.ou[0] + '">' + x.ou[1] + "</a>" : '<button type="button" class="btn sm" data-mod="' + esc(x.id) + '">Modifier</button>' + (x.statut !== "publie" ? '<button type="button" class="btn sm" data-pub="' + esc(x.id) + '">Publié ✓</button>' : "") + '<button type="button" class="btn sm danger" data-sup="' + esc(x.id) + '">Retirer</button>');
  const bref = (x) => '<div class="cm-v">' + vignette(x) + '<div><b>' + esc(x.titre) + '</b><p class="mut tiny">' + esc([x.heure, (x.reseaux || [x.canal]).map((r) => canal(r)[1]).join(", "), statut(x.statut)[1]].filter(Boolean).join(" · ")) + "</p></div>" + boutons(x) + "</div>";   // dans la fenêtre du jour
  const ligne = (x) => { const c = canal(x.canal), s = statut(x.statut), auj = jourIso(Date.now());
    return '<tr' + (x.date < auj && x.statut !== "publie" ? ' class="comm-retard"' : "") + '><td class="comm-date">' + esc(fmtJ(x.date)) + (x.heure ? " · " + esc(x.heure) : "") + '</td><td><span class="comm-canal" style="--c:' + fam(x.canal)[2] + '">' + esc(x.reseaux ? x.reseaux.map((r) => canal(r)[1]).join(", ") : c[1]) + "</span></td><td>" + vignette(x) + " <b>" + esc(x.titre) + "</b>" + (x.texte ? '<br><span class="mut tiny">' + esc(x.texte.slice(0, 140)) + (x.texte.length > 140 ? "…" : "") + "</span>" : "") + (/^https?:\/\//.test(x.lien || "") ? ' <a class="tiny" target="_blank" rel="noopener" href="' + esc(x.lien) + '">lien</a>' : "") + (Number(x.budget) ? " " + badge(Number(x.budget).toLocaleString("fr-FR") + "\u00a0€", "gray") : "") + "</td><td>" + badge(s[1], s[2]) + '</td><td class="right">' +
      boutons(x) + "</td></tr>"; };
  const tousDuJour = (d) => L.concat(PUB, ENV).filter((x) => x.date === d).sort((a, b) => (a.heure || "").localeCompare(b.heure || ""));
  async function garder(msg) { try { await ecrire(); if (msg) toast(msg, "ok"); return true; } catch (x) { toast(x.message, "err"); return false; } }
  /** Les boutons d'une ligne, dans la page comme dans la fenêtre du jour. apres() redessine l'endroit. */
  function brancherLignes(z, apres) {
    z.querySelectorAll("[data-ferme]").forEach((b) => b.addEventListener("click", () => A.fermerDlg()));
    z.querySelectorAll("[data-mod]").forEach((b) => (b.onclick = () => { const x = L.find((y) => y.id === b.dataset.mod); if (x) fenetre(x.date, { edit: x }); }));
    z.querySelectorAll("[data-pub]").forEach((b) => (b.onclick = async () => { L = L.map((x) => (x.id === b.dataset.pub ? Object.assign({}, x, { statut: "publie" }) : x)); await garder("Marquée publiée ✓"); apres(); }));
    z.querySelectorAll("[data-sup]").forEach((b) => (b.onclick = async () => { const x = L.find((y) => y.id === b.dataset.sup); if (!x || !(await confirmer("Retirer du planning", "« " + esc(x.titre) + " » disparaît du planning.", "Retirer", true))) return; L = L.filter((y) => y.id !== x.id); await garder(); apres(); }));
  }
  /** La petite fenêtre d'un jour : ce qui est prévu, puis de quoi ajouter. o = { edit : ligne à modifier, fichiers : visuels lâchés sur le jour }. */
  function fenetre(date, o) {
    o = o || {}; const e = o.edit || null, re = () => { if (A.courant() === "comm") dessiner(false); }, J = e ? [] : tousDuJour(date), autres = CANAUX.filter((c) => !RESEAUX4.includes(c[0])), P = A.publier, N = P ? P.reseaux(REG, PUB.map((x) => x.brut)) : {};
    let V = [];
    A.dialogue(e ? "Modifier" : new Date(date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }), J.map(bref).join("") +
      '<form class="dlg-f" id="cmF"><label class="cm-depot"><b>Dépose ton visuel ici</b><span class="mut tiny">ou clique pour le choisir. JPG, PNG ou MP4.</span><input type="file" id="cmFic" multiple accept="image/jpeg,image/png,video/mp4"></label><div id="cmV"></div>' +
      '<div role="group" aria-label="Réseaux" id="cmR">' + RESEAUX4.map((x) => '<p class="cm-r"><label class="chk"><input type="checkbox" value="' + x + '"' + (e && e.canal === x ? " checked" : "") + ">" + canal(x)[1] + '</label> <small data-r="' + x + '"></small></p>').join("") + "</div>" +
      '<label>Ou autre chose qu\'un réseau<select id="cmCanal"><option value="">Non, un réseau</option>' + autres.map((c) => '<option value="' + c[0] + '"' + (e && e.canal === c[0] ? " selected" : "") + ">" + esc(c[1]) + "</option>").join("") + "</select></label>" +
      '<label>Texte<textarea id="cmTexte" rows="4" maxlength="2000" placeholder="Le message tel qu\'il partira, ou juste l\'idée">' + esc(e ? [e.titre, e.texte].filter(Boolean).join("\n") : "") + "</textarea></label>" +
      '<div class="comm-form"><label class="f">Date<input type="date" id="cmDate" required value="' + esc(date) + '"></label><label class="f">Heure<input type="time" id="cmHeure" value="' + esc(e ? e.heure || "" : "12:00") + '"></label><p class="mut tiny comm-large" id="cmConseil"></p></div>' +
      '<div id="cmPub" class="dlg-f" hidden><label>De quel outil on parle<select id="cmOutil">' + (P ? Object.entries(P.OUTILS).map(([k, l]) => '<option value="' + k + '"' + (k === "marque" ? " selected" : "") + ">" + esc(l) + "</option>").join("") : "") + '</select></label><label class="chk"><input type="checkbox" id="cmIa">Image ou vidéo fabriquée par une IA (elle se pose alors à la main, avec l\'étiquette du réseau)</label></div>' +
      '<details id="cmPlus"' + (e ? " open" : "") + '><summary class="tiny">Plus de détails : statut, lien, budget</summary><div class="comm-form"><label class="f">Statut<select id="cmStatut">' + STATUTS.map(([k, l]) => '<option value="' + k + '"' + (k === (e ? e.statut : "idee") ? " selected" : "") + ">" + l + '</option>').join("") + '</select></label><label class="f">Budget (€)<input id="cmBudget" type="number" min="0" step="1" value="' + ((e && Number(e.budget)) || "") + '"></label><label class="f comm-large">Lien<input id="cmLien" maxlength="300" placeholder="https://…" value="' + esc((e && e.lien) || "") + '"></label></div></details>' +
      '<p class="err tiny" id="cmErr" role="alert"></p><div class="dlg-actions"><button class="btn pri" id="cmOk">Enregistrer</button></div></form>', (z) => {
      const q = (id) => z.querySelector("#" + id), coches = () => [...z.querySelectorAll("#cmR input:checked")].map((c) => c.value), err = (t) => { q("cmErr").textContent = t || ""; };
      brancherLignes(z, () => { re(); fenetre(date); });
      const etats = () => { const R = coches();
        RESEAUX4.forEach((x) => { const s = z.querySelector('[data-r="' + x + '"]'), v = V.length ? verdict(V, x) : null; s.className = v ? { ok: "cm-ok", attention: "cm-att", mal: "err" }[v[0]] : "mut"; s.textContent = (v ? v[1] : "") + (v && v[0] !== "mal" && N[x] ? " · " : "") + (N[x] && (!v || v[0] !== "mal") ? N[x].t : ""); });
        const h = HEURES[R[0] || q("cmCanal").value]; q("cmConseil").textContent = h ? "Bon moment pour " + canal(R[0] || q("cmCanal").value)[1] + " : " + h[1] + "." : ""; q("cmPub").hidden = !V.length; q("cmPlus").hidden = !!V.length; };
      const visuels = () => { q("cmV").innerHTML = V.map((f, i) => '<div class="cm-v">' + (f.type === "video/mp4" ? '<video src="' + f.url + '" muted preload="metadata" width="72" height="72"></video>' : '<img src="' + f.url + '" alt="" width="72" height="72">') + "<div><b>" + esc(f.nom) + '</b><p class="mut tiny">' + esc([TYPES_V[f.type] || "type inconnu", f.l ? f.l + " × " + f.h : "", enMo(f.poids), forme(f)].filter(Boolean).join(" · ")) + "</p>" + (f.type === "video/mp4" ? "" : '<input data-alt="' + i + '" maxlength="300" aria-label="Description de l\'image ' + (i + 1) + '" placeholder="Ce qu\'on voit, pour ceux qui ne voient pas l\'image" value="' + esc(f.alt) + '">') + '</div><button type="button" class="btn sm" data-ote="' + i + '" aria-label="Enlever ce visuel">Enlever</button></div>').join("");
        z.querySelectorAll("[data-alt]").forEach((c) => (c.oninput = () => { V[Number(c.dataset.alt)].alt = c.value; }));
        z.querySelectorAll("[data-ote]").forEach((b) => (b.onclick = () => { URL.revokeObjectURL(V[Number(b.dataset.ote)].url); V.splice(Number(b.dataset.ote), 1); visuels(); })); etats(); };
      const ajouter = async (F) => { const M = await Promise.all([...F].map(mesurer)); V = V.concat(M); if (V.length && q("cmCanal")) q("cmCanal").value = ""; if (q("cmV")) visuels(); };
      const zone = z.querySelector(".cm-depot"); zone.ondragover = (ev) => { ev.preventDefault(); zone.classList.add("on"); }; zone.ondragleave = () => zone.classList.remove("on");
      zone.ondrop = (ev) => { ev.preventDefault(); zone.classList.remove("on"); ajouter(ev.dataTransfer.files); };
      q("cmFic").onchange = () => { ajouter(q("cmFic").files); q("cmFic").value = ""; };
      q("cmR").onchange = () => { if (coches().length) q("cmCanal").value = ""; const h = HEURES[coches()[0]]; if (h && !e && !q("cmHeure").dataset.vu) q("cmHeure").value = h[0]; etats(); };
      q("cmHeure").oninput = () => { q("cmHeure").dataset.vu = "1"; };
      q("cmCanal").onchange = () => { if (q("cmCanal").value) z.querySelectorAll("#cmR input").forEach((c) => (c.checked = false)); etats(); };
      etats(); if (o.fichiers && o.fichiers.length) ajouter(o.fichiers);
      q("cmF").onsubmit = async (ev) => { ev.preventDefault(); err("");
        const R = coches(), C2 = R.length ? R : [q("cmCanal").value].filter(Boolean), texte = q("cmTexte").value.trim(), d = q("cmDate").value, h = q("cmHeure").value, lien = q("cmLien").value.trim(), b = q("cmOk");
        if (!C2.length) return err("Coche au moins un réseau, ou choisis autre chose dans la liste."); if (!texte) return err("Écris le texte, même en deux mots."); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return err("Choisis une date.");
        if (lien && !/^https?:\/\//.test(lien)) return err("Le lien doit commencer par https://");
        if (!V.length) {   // sans visuel : une ligne du plan de travail par canal
          const T = texte.split("\n"), t = { date: d, heure: /^\d{2}:\d{2}$/.test(h) ? h : "", statut: q("cmStatut").value, titre: T[0].slice(0, 120), texte: (T[0].slice(120) + "\n" + T.slice(1).join("\n")).trim(), lien, budget: Math.max(0, Math.round(Number(q("cmBudget").value) || 0)) };
          const id = Date.now().toString(36), lignes = C2.map((c, i) => Object.assign({}, i ? {} : e, t, { id: e && !i ? e.id : "c" + id + i, canal: c }));
          const avant = L; L = (e ? L.filter((x) => x.id !== e.id) : L).concat(lignes); b.disabled = true; if (!(await garder(e ? "Modifié ✓" : "Ajouté au planning ✓"))) { L = avant; b.disabled = false; return; } A.fermerDlg(); return re();
        }
        if (!R.length) return err("Un visuel se publie sur un réseau : coche Instagram, Facebook, LinkedIn ou TikTok."); if (!P) return err("La page des publications n'est pas chargée : recharge l'admin.");
        const non = R.map((x) => [x, verdict(V, x)]).find((c) => c[1][0] === "mal"); if (non) return err(canal(non[0])[1] + " : " + non[1][1] + ". Change le visuel ou décoche ce réseau.");
        if (!/^\d{2}:\d{2}$/.test(h)) return err("Choisis une heure."); const le = instantParis(d, h); if (Date.parse(le) < Date.now()) return err("Cette heure est déjà passée : choisis-en une autre.");
        if (V.some((f) => f.type !== "video/mp4" && !f.alt.trim())) return err("Décris chaque image en quelques mots : le réseau lit cette phrase aux personnes qui ne voient pas.");
        const lot = (urls) => P.lireLot({ lot: "planning-" + d.slice(0, 7), publications: [{ outil: q("cmOutil").value, format: V[0].type === "video/mp4" ? "video" : V.length > 1 ? "carrousel" : "image", medias: V.map((f, i) => ({ url: urls[i], alt: f.alt.trim() })), legende: texte, reseaux: R, prevue_le: le, contenu_ia: q("cmIa").checked, controles: ["format lu dans le navigateur"] }] });
        const essai = lot(V.map(() => "https://a")); if (essai.pb.length) return err(essai.pb[0].replace(/^publication 1 : /, ""));   // tout est contrôlé AVANT d'envoyer le fichier
        b.disabled = true; b.textContent = "Envoi du visuel…";
        try { const urls = []; for (const f of V) urls.push((f.adresse = f.adresse || (await deposer(f))));   // déjà déposé au premier essai : pas renvoyé
          await A.sbRest("com_publications", "POST", lot(urls).lignes);
          if (e) { L = L.filter((x) => x.id !== e.id); await ecrire(); }
          A.cache.compub = null; A.fermerDlg(); toast("Ajouté au planning : à valider dans Publications", "ok"); await dessiner(true);
        } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) return A.erreur(x); err(x.message); b.disabled = false; b.textContent = "Enregistrer"; } };
    });
  }
  A.rendus.comm = (f) => dessiner(f);
  async function dessiner(force) {
    const el = $("sec-comm"), re = () => dessiner(false); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    await lire(force); if (A.courant() !== "comm") return;
    const LP = L.concat(PUB, ENV), vu = (x) => !masq.includes(fam(x.canal)[0]) && (!F.statut || x.statut === F.statut);
    const auj = jourIso(Date.now()), sem = lundi(auj), finSem = jourIso(new Date(sem + "T12:00:00").getTime() + 6 * 864e5), n = (f) => LP.filter(f).length, k = (s) => n((x) => x.statut === s);
    const prochaine = LP.filter((x) => x.date >= auj && x.statut !== "publie").sort((a, b) => (a.date + a.heure).localeCompare(b.date + b.heure))[0], opt = STATUTS.concat(ETATS_PUB.filter((s) => k(s[0])));
    const moisC = auj.slice(0, 7), dm = new Date(auj + "T12:00:00"), moisS = jourIso(new Date(dm.getFullYear(), dm.getMonth() + 1, 15, 12)).slice(0, 7), budget = LP.filter((x) => String(x.date).slice(0, 7) === moisC).reduce((t, x) => t + (Number(x.budget) || 0), 0);
    const tuile = (cl, v, l, s) => '<div class="tile ' + cl + '"><b>' + v + "</b><span>" + l + "</span>" + (s ? "<small>" + s + "</small>" : "") + "</div>";
    if (!moisCal) moisCal = moisC;
    const mc = moisCal.split("-").map(Number), nbJ = new Date(mc[0], mc[1], 0).getDate(), decal = (new Date(mc[0], mc[1] - 1, 1, 12).getDay() + 6) % 7, cases = [];
    for (let i = 0; i < decal; i++) cases.push(""); for (let d = 1; d <= nbJ; d++) cases.push(moisCal + "-" + String(d).padStart(2, "0")); while (cases.length % 7) cases.push("");
    // Un vrai planning, comme un agenda : un clic sur un jour ouvre sa petite fenêtre ; un visuel lâché sur un jour l'ouvre avec le visuel dedans.
    const calHtml = () => '<div class="card cal"><div class="cal-nav"><button class="btn sm" data-cal="-1" aria-label="Mois précédent">‹</button><h3>' + esc(new Date(mc[0], mc[1] - 1, 1, 12).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })) + '</h3><button class="btn sm" data-cal="1" aria-label="Mois suivant">›</button><button class="btn sm" data-cal="0">Aujourd\'hui</button></div>' +
      '<div class="cal-g">' + ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map((j) => '<div class="cal-j">' + j + "</div>").join("") + cases.map((d) => { if (!d) return '<div class="cal-c vide"></div>'; const E = tousDuJour(d).filter(vu);
        return '<button type="button" class="cal-c' + (d === auj ? " auj" : "") + '" data-jour="' + d + '" aria-label="' + esc(fmtJ(d)) + " : " + E.length + ' élément(s), ouvrir"><span class="cal-n">' + Number(d.slice(8)) + "</span>" + E.slice(0, 3).map((x) => '<span class="cal-e' + (x.statut === "publie" ? " fait" : "") + '" style="--c:' + fam(x.canal)[2] + '">' + vignette(x) + (x.heure ? esc(x.heure) + " " : "") + esc(x.titre) + "</span>").join("") + (E.length > 3 ? '<span class="cal-p">+ ' + (E.length - 3) + "</span>" : "") + "</button>"; }).join("") + "</div>" +
      '<p class="mut tiny cal-aide">Clique sur un jour pour voir ou ajouter. ' + TEL_QUEL + "</p></div>";
    const listeHtml = () => { const V = LP.filter((x) => vu(x) && (!F.mois || String(x.date).slice(0, 7) === F.mois)), S = [...new Set(V.map((x) => lundi(x.date)))].sort((a, b) => b.localeCompare(a));
      return S.length ? S.map((lu) => '<div class="card sans"><div class="card-head"><h3>' + esc(semaineTxt(lu)) + '</h3></div><table class="dense comm-t"><tbody>' + V.filter((x) => lundi(x.date) === lu).sort((a, b) => a.date.localeCompare(b.date)).map(ligne).join("") + "</tbody></table></div>").join("") : '<p class="vide">' + (LP.length ? "Rien pour ce filtre." : "Rien de prévu pour l'instant.") + "</p>"; };
    const nv = k("valider"), ne = k("erreur"), phrase = ne ? ["urg", ne + (ne > 1 ? " publications ne sont pas parties." : " publication n'est pas partie."), "La raison est écrite sur la carte.", '<a class="btn pri" href="#compub">Voir pourquoi</a>']
      : nv ? ["info", nv + (nv > 1 ? " publications attendent" : " publication attend") + " ta validation.", "Rien ne part sans ton clic.", '<a class="btn pri" href="#compub">Valider</a>']
      : prochaine ? ["info", "Et maintenant : " + esc(prochaine.titre), esc(canal(prochaine.canal)[1] + " · " + fmtJ(prochaine.date) + (prochaine.heure ? " à " + prochaine.heure : "") + " · " + statut(prochaine.statut)[1]), prochaine.lu ? '<a class="btn pri" href="' + prochaine.ou[0] + '">Ouvrir</a>' : '<button class="btn pri" data-pub="' + esc(prochaine.id) + '">Marquer publié</button>']
      : ["ok", "Rien de prévu.", "Clique sur un jour du calendrier pour ajouter la première action.", ""];
    const N = A.publier ? A.publier.reseaux(REG, PUB.map((x) => x.brut)) : null;
    el.innerHTML = A.encadre(phrase[0], phrase[1], phrase[2], phrase[3]) +
      '<div class="tiles">' + tuile(n((x) => x.date >= sem && x.date <= finSem && x.statut !== "publie") ? "gold" : "", n((x) => x.date >= sem && x.date <= finSem && x.statut !== "publie"), "À faire cette semaine") + tuile("", k("idee"), "Idées") + tuile("navy", budget.toLocaleString("fr-FR") + "\u00a0€", "Budget engagé ce mois", "publicités et envois payants") + tuile("green", n((x) => x.statut === "publie" && x.date >= jourIso(Date.now() - 30 * 864e5)), "Faites sur 30 jours") + "</div>" +
      '<div class="barre-liste"><div class="filtres" role="group" aria-label="Affichage">' + [["cal", "Calendrier"], ["liste", "Liste"]].map((v) => '<button type="button" class="' + (vue === v[0] ? "on" : "") + '" data-vue="' + v[0] + '" aria-pressed="' + (vue === v[0]) + '">' + v[1] + "</button>").join("") + "</div>" +
        '<div class="agendas" role="group" aria-label="Types affichés">' + FAMILLES.map((f) => '<button type="button" class="agenda' + (masq.includes(f[0]) ? "" : " on") + '" data-fam="' + f[0] + '" aria-pressed="' + !masq.includes(f[0]) + '" style="--c:' + f[2] + '"><i aria-hidden="true"></i>' + esc(f[1]) + " <b>" + n((x) => fam(x.canal)[0] === f[0]) + "</b></button>").join("") + "</div></div>" +
      '<div class="toolbar"><div class="filtres"><button type="button" data-fs="" class="' + (F.statut ? "" : "on") + '">Tous</button>' + opt.map((s) => '<button type="button" data-fs="' + s[0] + '" class="' + (F.statut === s[0] ? "on" : "") + '">' + s[1] + " (" + k(s[0]) + ")</button>").join("") + "</div>" + (vue === "liste" ? '<div class="filtres">' + [["", "Toutes les dates"], [moisC, "Ce mois"], [moisS, "Mois prochain"]].map((m) => '<button type="button" data-fm="' + m[0] + '" class="' + (F.mois === m[0] ? "on" : "") + '">' + m[1] + "</button>").join("") + "</div>" : "") + '<span class="rz-fin"><button class="btn sm" data-jour="' + auj + '">Ajouter</button><button class="btn sm" id="cmCsv"' + (LP.length ? "" : " disabled") + ">Exporter (CSV)</button></span></div>" +
      (vue === "cal" ? calHtml() : listeHtml()) + (LOCAL_SEUL ? '<p class="mut tiny">Tes idées et tes actions sont gardées sur cet appareil seulement : le serveur ne sait pas encore ranger le planning. Les publications avec un visuel, elles, sont sur le serveur.</p>' : "") +
      (N ? A.replier({ cle: "cm-ou", titre: "Où une publication part-elle toute seule ?", resume: RESEAUX4.filter((x) => N[x].auto).map((x) => canal(x)[1]).join(", ") || "nulle part pour l'instant", corps: "<ul>" + RESEAUX4.map((x) => "<li><b>" + canal(x)[1] + "</b> : " + esc(N[x].t) + "</li>").join("") + "</ul>" }) : "") +
      A.replier({ cle: "cm-ent", titre: "L'entonnoir", resume: "actions à venir par étape", corps: '<div class="tiles comm-ent">' + ETAPES.map((e2) => tuile(e2[2], n((x) => x.statut !== "publie" && x.date >= auj && e2[1].includes(x.canal)), e2[0], e2[1].map((c) => canal(c)[1]).slice(0, 3).join(", ") + (e2[1].length > 3 ? "…" : ""))).join("") + "</div>" });
    const tous = (s, f) => el.querySelectorAll(s).forEach((b) => (b.onclick = () => f(b)));
    tous("[data-fam]", (b) => { const f = b.dataset.fam; masq = masq.includes(f) ? masq.filter((x) => x !== f) : masq.concat([f]); try { localStorage.setItem("rt_admin_comm_agendas", JSON.stringify(masq)); } catch (e) { /* gardé pour cette visite seulement */ } re(); });
    tous("[data-vue]", (b) => { vue = b.dataset.vue; try { localStorage.setItem("rt_admin_comm_vue", vue); } catch (e) { /* idem */ } re(); });
    tous("[data-cal]", (b) => { const v = Number(b.dataset.cal); moisCal = v ? jourIso(new Date(mc[0], mc[1] - 1 + v, 15, 12)).slice(0, 7) : moisC; re(); });
    tous("[data-fs]", (b) => { F.statut = b.dataset.fs; re(); }); tous("[data-fm]", (b) => { F.mois = b.dataset.fm; re(); }); tous("[data-jour]", (b) => fenetre(b.dataset.jour));
    el.querySelectorAll(".cal-c[data-jour]").forEach((b) => { b.ondragover = (ev) => { ev.preventDefault(); b.classList.add("sel"); }; b.ondragleave = () => b.classList.remove("sel"); b.ondrop = (ev) => { ev.preventDefault(); ev.stopPropagation(); b.classList.remove("sel"); if (ev.dataTransfer.files.length) fenetre(b.dataset.jour, { fichiers: ev.dataTransfer.files }); }; });
    const cal = el.querySelector(".cal"); if (cal) { cal.ondragover = (ev) => ev.preventDefault(); cal.ondrop = (ev) => { ev.preventDefault(); toast("Lâche le visuel sur un jour", "err"); }; }   // à côté d'un jour : le navigateur n'ouvre pas le fichier à la place de l'admin
    brancherLignes(el, re);
    $("cmCsv").onclick = () => A.csv([["Date", "Heure", "Canal", "Titre", "Texte", "Lien", "Budget (€)", "Statut"]].concat(LP.slice().sort((a, b) => a.date.localeCompare(b.date)).map((x) => [x.date, x.heure || "", x.reseaux ? x.reseaux.map((r) => canal(r)[1]).join(", ") : canal(x.canal)[1], x.titre, x.texte || "", x.lien || "", Number(x.budget) || 0, statut(x.statut)[1]])), "planning-comm");
  }

  // ---------- Ads : les campagnes sont lues toutes seules dans Google Ads et Meta (fonction admin, action « ads.lire », lecture seule) ----------
  // La saisie à la main reste pour TikTok, Bing, et tant qu'une régie n'est pas reliée. Une campagne lue remplace la saisie du même nom sur la même plateforme.
  const PLATEFORMES = [["pub_meta", "Instagram / Facebook"], ["pub_tiktok", "TikTok"], ["pub_google", "Google ou Bing"]], REGIES = { google: "Google Ads", meta: "Meta" };
  const PERIODES = [["30", "30 jours"], ["90", "90 jours"], ["365", "12 mois"]];
  const nb = (v) => Math.max(0, Number(v) || 0), connu = (v) => v != null && v !== "";
  /** Chiffres d'un groupe de campagnes. null = pas mesuré (jamais 0 à la place) ; un rapport dont le diviseur est à zéro vaut null aussi. */
  function chiffresAds(K) {
    const som = (k, T) => { const C = (T || K).filter((x) => connu(x[k])); return C.length ? C.reduce((t, x) => t + nb(x[k]), 0) : null; }, t = { n: K.length, budget: som("budget"), depense: som("depense"), impressions: som("impressions"), clics: som("clics"), resultats: som("resultats") };
    const div = (haut, bas) => { const C = K.filter((x) => connu(x[haut]) && connu(x[bas])), b = som(bas, C); return b ? som(haut, C) / b : null; };   // seulement les campagnes où les deux sont connus : une dépense sans inscriptions mesurées fausserait le coût
    t.ctr = div("clics", "impressions"); if (t.ctr != null) t.ctr *= 100; t.cpc = div("depense", "clics"); t.cpr = div("depense", "resultats"); return t;
  }
  const memeNom = (nom, pf) => pf + "|" + String(nom || "").toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
  /** Campagnes lues + saisies, sans doublon : la lecture gagne, et garde le budget prévu qui avait été saisi. */
  function fusionner(lues, saisies) {
    const M = new Map((saisies || []).map((x) => [memeNom(x.nom, x.plateforme), x])), pris = new Set();
    const T = (lues || []).map((x) => { const c = memeNom(x.nom, x.plateforme), s = M.get(c); if (s) pris.add(c); return Object.assign({}, x, { resultats: x.inscriptions, budget: s ? s.budget : null }); });
    return T.concat((saisies || []).filter((x) => !pris.has(memeNom(x.nom, x.plateforme))));
  }
  const SEUIL_MEILLEURE = 5;   // en dessous de 5 inscriptions, le coût d'une campagne tient au hasard : on ne la déclare pas « meilleure »
  /** La phrase de conclusion : [phrase, "bien" | "mal" | ""]. */
  function conclusionAds(K, T, avant, quoi, eur) {
    if (!K.length) return ["Aucune publicité sur cette période.", ""];
    const cmp = avant && avant.cpr != null && T.cpr != null ? " C'est " + A.evolution(T.cpr, avant.cpr, quoi, eur) + "." : "";
    const B = K.map((x) => ({ x, c: chiffresAds([x]) })).filter((o) => o.c.cpr != null && nb(o.x.resultats) >= SEUIL_MEILLEURE).sort((a, b) => a.c.cpr - b.c.cpr);
    if (T.cpr != null) return ["Une inscription te coûte " + eur(T.cpr) + "." + cmp + (B.length > 1 ? " Ta meilleure campagne : « " + B[0].x.nom + " », à " + eur(B[0].c.cpr) + " l'inscription." : B.length ? "" : " Trop peu d'inscriptions pour dire quelle campagne marche le mieux (il en faut " + SEUIL_MEILLEURE + " sur une même campagne)."), cmp ? (T.cpr <= avant.cpr ? "bien" : "mal") : ""];
    if (nb(T.depense) && T.resultats === 0) return [eur(T.depense) + " dépensés, et aucune inscription pour l'instant.", "mal"];
    return [(T.cpc != null ? "Un clic te coûte " + eur(T.cpc) + "." : nb(T.depense) ? eur(T.depense) + " dépensés." : "Aucune dépense connue.") + " Les inscriptions ne sont pas encore mesurées.", ""];
  }
  const secret = (n) => '<span class="mono">' + n + "</span>", MANQUE = { google: ["GSC_COMPTE_SERVICE", "GOOGLE_ADS_CLIENT"], meta: ["META_ADS_JETON", "META_ADS_COMPTE"] };   // les secrets lus par SUPABASE/edge/admin/ads.ts
  const GUIDES = {
    google: ["Fais d'abord <a href=\"#seo\">Référencement › Relier Google</a> : c'est le même compte de service (" + secret("GSC_COMPTE_SERVICE") + ").", "Dans Google Cloud, même projet : active « Google Ads API », puis demande l'accès « Explorer » du projet à cette API.",
      "Dans Google Ads : Admin › Accès et sécurité, ajoute l'adresse du compte de service en lecture seule.", "Dans Supabase › Edge Functions › Secrets : ajoute " + secret("GOOGLE_ADS_CLIENT") + " avec le numéro du compte Google Ads (dix chiffres, en haut à droite)."],
    meta: ["Dans Meta Business, Paramètres › Utilisateurs système : crée un utilisateur et donne-lui ton compte publicitaire, « Voir les performances » seulement.", "Génère sa clé avec le seul droit <b>ads_read</b>.",
      "Dans Supabase › Edge Functions › Secrets : ajoute " + secret("META_ADS_JETON") + " (la clé) et " + secret("META_ADS_COMPTE") + " (le numéro du compte publicitaire). Jamais dans le chat ni sur GitHub.", "Reviens ici : les campagnes s'affichent."] };
  A.comm = { chiffresAds, fusionner, conclusionAds, controler, verdict, forme, instantParis, prochaine };   // lu par tests/comm.test.js
  let adsP = "30";
  A.rendus.compubs = (f) => ads(f);
  async function ads(force) {
    const el = $("sec-compubs"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    await lire(force); if (A.courant() !== "compubs") return;
    const au = jourIso(Date.now()), du = jourIso(Date.now() - (Number(adsP) - 1) * 864e5), cle = du + "|" + au; if (force || !A.cache.ads) A.cache.ads = {};
    if (!A.cache.ads[cle]) { dessinerAds(null, du, au);
      try { A.cache.ads[cle] = await A.admin("ads.lire", { du, au }); } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; A.cache.ads[cle] = { sources: {}, campagnes: [], panne: /Action inconnue/.test(e.message) ? "La lecture est écrite, pas encore en ligne sur le serveur." : "Pas de réponse : " + e.message }; }
      if (A.courant() !== "compubs" || cle.split("|")[0] !== jourIso(Date.now() - (Number(adsP) - 1) * 864e5)) return; }   // la période a changé pendant la lecture
    dessinerAds(A.cache.ads[cle], du, au);
  }
  function dessinerAds(R, du, au) {
    const el = $("sec-compubs"), re = () => ads(false), jours = Number(adsP), avantDu = jourIso(new Date(du + "T12:00:00").getTime() - jours * 864e5), quoi = adsP === "365" ? "les 12 mois d'avant" : "les " + jours + " jours d'avant";
    const eur = (v) => v.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €", ent = (v) => Math.round(v).toLocaleString("fr-FR"), pct = (v) => v.toFixed(1).replace(".", ",") + "\u00a0%", S = (R && R.sources) || {}, m = (v, f) => A.mesure(v, f), court = (v, f) => (connu(v) ? esc(f(v)) : '<span class="mut tiny">pas mesuré</span>');
    const saisies = L.filter((x) => PLATEFORMES.some((p) => p[0] === x.canal)).map((x) => ({ id: x.id, nom: x.titre, plateforme: x.canal, debut: x.date, etat: x.statut, saisie: true, budget: x.budget, depense: x.depense, impressions: x.impressions, clics: x.clics, resultats: x.resultats }));
    const lues = (R && R.campagnes) || [], noms = new Set(lues.map((x) => memeNom(x.nom, x.plateforme))), libres = saisies.filter((x) => !noms.has(memeNom(x.nom, x.plateforme))), dans = (x, a, b) => x.debut >= a && x.debut < b, fin = jourIso(new Date(au + "T12:00:00").getTime() + 864e5);
    const K = fusionner(lues, saisies).filter((x) => (x.saisie ? dans(x, du, fin) : x.etat === "active" || nb(x.depense) || nb(x.impressions))).sort((a, b) => nb(b.depense) - nb(a.depense)), T = chiffresAds(K);
    const V = lues.map((x) => Object.assign({}, x.avant, { resultats: (x.avant || {}).inscriptions })).concat(libres.filter((x) => dans(x, avantDu, du))), TA = chiffresAds(V), evo = (k, f) => (R && V.length ? A.evolution(T[k], TA[k], quoi, f) : ""), C = conclusionAds(K, T, TA, quoi, eur);
    const sansChiffres = libres.filter((x) => dans(x, du, fin) && x.debut <= au && !connu(x.depense) && !connu(x.impressions)).length;
    const ok = Object.keys(REGIES).filter((k) => (S[k] || {}).etat === "ok"), etranger = ok.filter((k) => S[k].devise && S[k].devise !== "EUR");
    const E = Object.keys(REGIES).filter((k) => (S[k] || {}).etat === "erreur"), etat = !R ? "Lecture de Google Ads et de Meta…" : etranger.length ? "Attention : " + etranger.map((k) => REGIES[k] + " compte en " + S[k].devise).join(", ") + ", les totaux mélangent les monnaies." : "";
    // L'état de chaque régie, tel que le serveur le donne : lu tout seul, pas branché (avec les noms exacts de ce qui manque), ou en panne avec la raison.
    const nK = (k) => lues.filter((x) => (k === "google") === (x.plateforme === "pub_google")).length, regie = (k, i, coul) => { const s = S[k], n = nK(k);
      const x = !R ? ["gray", "lecture…", ""] : R.panne ? ["gray", "pas en service", "<p>" + esc(R.panne) + "</p>"] : s && s.etat === "ok" ? ["green", "lu tout seul", "<p><b>" + n + "</b> campagne" + (n > 1 ? "s" : "") + ", relues à chaque ouverture de la page.</p>"]
        : s && s.etat === "erreur" ? ["red", "en panne", "<p>" + esc(s.erreur) + ".</p>"] : ["orange", "pas branché", "<p>Il manque " + ((s && s.manque) || MANQUE[k]).map((m) => '<span class="mono">' + esc(m) + "</span>").join(" et ") + ".</p>"];
      return A.source({ nom: REGIES[k], i, c: coul, ton: x[0], etat: x[1], corps: x[2] }); };
    const sources = '<div class="srcs">' + regie("google", "G", "#1A73E8") + regie("meta", "M", "#0866FF") + A.source({ nom: "TikTok et Bing", i: "+", c: "#5E6C84", ton: "gray", etat: "à la main", corps: "<p>Aucune lecture automatique : tu saisis les chiffres.</p>" }) + "</div>", aBrancher = R ? Object.keys(REGIES).filter((k) => !S[k] || S[k].etat === "absent") : [];
    const tuile = (cl, v, l, s2) => '<div class="tile ' + cl + '"><b>' + v + "</b><span>" + l + "</span>" + (s2 ? "<small>" + esc(s2) + "</small>" : "") + "</div>", pf = (k) => (PLATEFORMES.find((p) => p[0] === k) || ["", k])[1], ETAT_A = { active: ["en cours", "green"], pause: ["en pause", "orange"], finie: ["finie", "gray"] };
    el.innerHTML = '<div class="toolbar"><div class="filtres" role="group" aria-label="Période">' + PERIODES.map((p) => '<button type="button" data-per="' + p[0] + '" class="' + (adsP === p[0] ? "on" : "") + '">' + p[1] + "</button>").join("") + '</div><span class="rz-fin"><button class="btn sm" id="adRelire">Relire</button><button class="btn sm" id="adCsv"' + (K.length ? "" : " disabled") + '>Exporter (CSV)</button><a class="btn sm" href="#comm">Voir le planning</a></span></div>' +
      A.encadre(!R ? "info" : C[1] === "mal" || E.length || etranger.length ? "urg" : C[1] === "bien" ? "ok" : "info", R ? esc(C[0]) : esc(etat), R ? (sansChiffres ? sansChiffres + (sansChiffres > 1 ? " campagnes saisies attendent leurs chiffres. " : " campagne saisie attend ses chiffres. ") : "") + esc(etat) : "") + sources +
      '<div class="tiles">' + tuile("navy", m(T.depense, eur), "Dépensé", evo("depense", eur)) + tuile("", m(T.impressions, ent), "Affichages", evo("impressions", ent)) + tuile("", m(T.clics, ent), "Clics", T.ctr != null ? "taux de clic " + pct(T.ctr) + (T.cpc != null ? ", " + eur(T.cpc) + " le clic" : "") : "") + tuile("green", m(T.resultats, ent), "Inscriptions", evo("resultats", ent)) + tuile("gold", m(T.cpr, eur), "Coût par inscription", evo("cpr", eur)) + "</div>" +
      '<div id="adK"></div><div id="adP"></div>' + aBrancher.map((k) => A.replier({ cle: "ad-g-" + k, titre: "Brancher " + REGIES[k], resume: "une seule fois, à faire toi-même", corps: '<div class="seo-guide"><ol>' + GUIDES[k].map((x) => "<li>" + x + "</li>").join("") + "</ol></div>" })).join("") +
      A.replier({ cle: "ad-main", titre: "Saisir une campagne à la main", resume: "TikTok, Bing, ou une régie pas encore branchée", corps: '<form class="comm-form" id="adF"><label class="f">Début<input type="date" name="date" required value="' + au + '"></label><label class="f">Plateforme<select name="canal">' + PLATEFORMES.map((p) => '<option value="' + p[0] + '">' + esc(p[1]) + '</option>').join("") + '</select></label><label class="f comm-large">Nom de la campagne<input name="titre" required maxlength="120" placeholder="le même nom que dans la régie, pour éviter un doublon plus tard"></label><label class="f">Budget prévu (€)<input name="budget" type="number" min="0" step="1"></label><div class="row comm-large"><button class="btn">Ajouter la campagne</button></div></form>' });
    A.tableau($("adK"), [{ t: "Campagne", k: "nom", r: (x) => "<b>" + esc(x.nom) + "</b> " + (x.saisie ? badge("saisie à la main", "gray") : badge.apply(null, ETAT_A[x.etat] || [x.etat, "gray"])) + '<br><span class="mut tiny">' + esc(pf(x.plateforme) + (x.debut ? " · depuis le " + new Date(x.debut + "T12:00:00").toLocaleDateString("fr-FR") : "") + (x.fin ? " · jusqu'au " + new Date(x.fin + "T12:00:00").toLocaleDateString("fr-FR") : "")) + "</span>" },
      { t: "Dépensé", k: (x) => nb(x.depense), cl: "num right", r: (x) => court(x.depense, eur) + (nb(x.budget) ? '<br><span class="mut tiny nw">sur ' + esc(eur(nb(x.budget))) + "</span>" : "") }, { t: "Affichages", k: (x) => nb(x.impressions), cl: "num right", r: (x) => court(x.impressions, ent) }, { t: "Clics", k: (x) => nb(x.clics), cl: "num right", r: (x) => court(x.clics, ent) },
      { t: "Inscriptions", k: (x) => (connu(x.resultats) ? nb(x.resultats) : null), cl: "num right", r: (x) => court(x.resultats, ent) }, { t: "Coût par inscription", k: (x) => chiffresAds([x]).cpr, cl: "num right", r: (x) => court(chiffresAds([x]).cpr, eur) },
      { t: "Chiffres", r: (x) => (x.saisie ? '<button class="btn sm" data-act="res">Saisir</button>' : '<span class="mut tiny">lus tout seuls</span>') }], K, { titre: "Campagnes", resume: (Z, n) => n + (n > 1 ? " campagnes" : " campagne"), ouvert: true, vide: R ? "Aucune campagne sur cette période." : "Lecture en cours…", action: (_a, x) => saisirChiffres(L.find((y) => y.id === x.id), re) });
    const parP = PLATEFORMES.map((p) => Object.assign({ nom: p[1] }, chiffresAds(K.filter((x) => x.plateforme === p[0])))).filter((p) => p.n);
    if (parP.length) A.tableau($("adP"), [{ t: "Plateforme", k: "nom", r: (x) => "<b>" + esc(x.nom) + "</b>" }, { t: "Campagnes", k: "n", cl: "num right", r: (x) => String(x.n) }, { t: "Dépensé", k: "depense", cl: "num right", r: (x) => court(x.depense, eur) }, { t: "Clics", k: "clics", cl: "num right", r: (x) => court(x.clics, ent) }, { t: "Coût par clic", k: "cpc", cl: "num right", r: (x) => court(x.cpc, eur) }, { t: "Inscriptions", k: "resultats", cl: "num right", r: (x) => court(x.resultats, ent) }, { t: "Coût par inscription", k: "cpr", cl: "num right", r: (x) => court(x.cpr, eur) }], parP,
      { titre: "Par plateforme", resume: () => parP.map((p) => p.nom + (p.depense != null ? " " + eur(p.depense) : "")).join(", ") });
    el.querySelectorAll("[data-per]").forEach((b) => (b.onclick = () => { adsP = b.dataset.per; re(); })); $("adRelire").onclick = () => ads(true).catch(A.erreur);
    $("adCsv").onclick = () => A.csv([["Début", "Campagne", "Plateforme", "Budget (€)", "Dépensé (€)", "Affichages", "Clics", "Inscriptions", "Source"]].concat(K.map((x) => [x.debut || "", x.nom, pf(x.plateforme), x.budget == null ? "" : x.budget, x.depense == null ? "" : x.depense, x.impressions == null ? "" : x.impressions, x.clics == null ? "" : x.clics, x.resultats == null ? "" : x.resultats, x.saisie ? "saisie" : "lue"])), "ads-" + du + "-" + au);
    const f = $("adF"); f.onsubmit = async (e) => { e.preventDefault(); const t = f.titre.value.trim(); if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(f.date.value)) return toast("Il manque le nom ou la date", "err");
      if (saisies.concat(lues).some((x) => memeNom(x.nom, x.plateforme) === memeNom(t, f.canal.value))) return toast("Cette campagne existe déjà sur cette plateforme", "err");
      L = L.concat([{ id: "c" + Date.now().toString(36), date: f.date.value, heure: "", canal: f.canal.value, statut: f.date.value > au ? "programme" : "publie", titre: t.slice(0, 120), texte: "", lien: "", budget: Math.round(nb(f.budget.value)) }]); await garder("Campagne ajoutée ✓"); re(); };
  }
  function saisirChiffres(x, re) {
    if (!x) return; const ch = (n2, l, v, pas) => "<label>" + l + '<input name="' + n2 + '" type="number" min="0" step="' + pas + '" inputmode="decimal" value="' + (connu(v) ? nb(v) : "") + '"></label>';
    A.dialogue("Chiffres : " + x.titre, '<form class="dlg-f" id="adR">' + ch("depense", "Dépensé (€)", x.depense, "0.01") + ch("impressions", "Affichages", x.impressions, "1") + ch("clics", "Clics", x.clics, "1") + ch("resultats", "Inscriptions", x.resultats, "1") + '<p class="mut tiny">À copier depuis le gestionnaire de publicités. Laisse vide ce que tu ne connais pas.</p><div class="dlg-actions"><button class="btn pri">Enregistrer</button></div></form>', (z) => {
      const g = z.querySelector("#adR"), lu = (c, pas) => (c.value === "" ? null : Math.round(nb(c.value) * pas) / pas);
      g.onsubmit = async (e) => { e.preventDefault(); const o = Object.assign({}, x, { depense: lu(g.depense, 100), impressions: lu(g.impressions, 1), clics: lu(g.clics, 1), resultats: lu(g.resultats, 1) });
        if (o.clics > o.impressions && o.impressions) return toast("Plus de clics que d'affichages : vérifie les deux chiffres", "err");
        const avant = L; L = L.map((y) => (y.id === x.id ? o : y)); if (!(await garder("Chiffres enregistrés ✓"))) { L = avant; return; } A.fermerDlg(); re(); }; });
  }

  // ---------- Automatiques : les mails qui partent tout seuls, moment par moment ----------
  // Écrire soi-même se fait dans Envoyer (#messages), les résultats sont dans Historique (#envois). On allume et on éteint dans Automatismes ; ici on lit et on voit chaque mail.
  const ENTONNOIR = [["Accueillir", "de la demande d'inscription au compte prêt", /futur inscrit|nouvel inscrit|nouveaux inscrits/], ["Abonner", "l'essai, puis l'abonnement", /abonn|essai/], ["Vendre en boutique", "de la commande à la livraison", /client/], ["Fidéliser", "les arbitres déjà là", /./]];
  /** Mails automatiques par étape : [{ nom, sous, L: [{ n, k (on | off | panne | creer…), a }] }]. Les mails « pour toi » ne sont pas de la communication. */
  function entonnoirMails(catalogue, etat) {
    const M = (catalogue || []).filter((a) => a.c === "mail" && a.a !== "toi"), pris = new Set();
    return ENTONNOIR.map(([nom, sous, re]) => ({ nom, sous, L: M.filter((a) => !pris.has(a.id) && re.test(a.a || "") && pris.add(a.id)).map((a) => ({ n: a.n, k: etat(a), a })) }));
  }
  A.comm.entonnoirMails = entonnoirMails;
  A.SECTIONS.commails = "Mails automatiques"; let etapeM = 0;
  const ETAT_M = { on: ["allumé", "green"], off: ["éteint", "gray"], panne: ["en panne", "red"], creer: ["à créer", "gray"], attente: ["pas en service", "gray"], verifier: ["à vérifier", "orange"], inconnu: ["état inconnu", "gray"] };
  A.rendus.commails = async function (force) {
    const el = $("sec-commails"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let E = null; try { E = A.autos && A.autos.charger ? await A.autos.charger(!!force) : null; } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; E = null; }
    await lire(force); if (A.courant() !== "commails") return;
    const now = Date.now(), auj = jourIso(now), etat = (a) => (E ? A.autos.etatDe(a, E, now) : { k: "inconnu" }), G = A.autos ? entonnoirMails(A.autos.CATALOGUE, (a) => etat(a).k) : [], T = G.flatMap((g) => g.L), c = (Z, k) => Z.filter((x) => x.k === k).length, on = c(T, "on"), pn = c(T, "panne");
    const prevus = L.concat(ENV).filter((x) => fam(x.canal)[0] === "mails" && x.statut !== "publie" && x.date >= auj).sort((a, b) => a.date.localeCompare(b.date));
    const allumes = (Z) => c(Z, "on") + " sur " + Z.length + (c(Z, "on") > 1 ? " allumés" : " allumé"), etape = () => {
      el.querySelectorAll("[data-et]").forEach((b) => { const o = Number(b.dataset.et) === etapeM; b.classList.toggle("on", o); b.setAttribute("aria-pressed", o); }); const g = G[etapeM]; if (!g) return;
      A.tableau($("emG"), [{ t: "Mail", k: "n", r: (x) => { const w = E && A.autos.pourquoi ? A.autos.pourquoi(x.a, etat(x.a), E) : null, b = ETAT_M[x.k] || ETAT_M.inconnu;
          return "<b>" + esc(x.n) + "</b> " + badge(b[0], b[1]) + '<br><span class="mut tiny">' + esc([x.a.a, x.a.q].filter(Boolean).join(" · ")) + "</span>" + (w ? '<br><span class="mut tiny">' + esc(w.t) + (w.l ? ' <a href="#' + w.l + '">' + esc(w.b) + " ›</a>" : "") + "</span>" : ""); } },
        ...(A.autos.voirMail && g.L.some((x) => x.a.apercu) ? [{ t: "Aperçu", r: (x) => (x.a.apercu ? '<button class="btn sm" data-act="voir">Voir le mail</button>' : "") }] : [])], g.L,
      { titre: g.nom, parPage: 50, ouvert: true, resume: g.sous + " · " + allumes(g.L), vide: "Aucun mail automatique à ce moment", action: (_a, x) => A.autos.voirMail(x.a).catch(A.erreur) }); };
    el.innerHTML = A.encadre(pn ? "urg" : "info", !E ? "L'état des mails automatiques est illisible pour l'instant." : pn ? pn + (pn > 1 ? " mails automatiques sont en panne." : " mail automatique est en panne.") : on + " mails partent tout seuls, " + (T.length - on) + " ne partent pas encore.", "Clique un moment pour voir ses mails.", '<a class="btn pri" href="#auto">Allumer ou éteindre</a>') +
      '<div class="rz-ent" role="group" aria-label="Moment de la vie d\'un arbitre ou d\'un client">' + G.map((g, i) => '<button type="button" data-et="' + i + '"><b>' + esc(g.nom) + "</b><small>" + esc(g.sous) + '</small><span class="rz-j"><i style="width:' + (g.L.length ? Math.round((c(g.L, "on") * 100) / g.L.length) : 0) + '%"></i></span><em>' + allumes(g.L) + (c(g.L, "panne") ? ", " + c(g.L, "panne") + " en panne" : "") + "</em></button>").join("") + '</div><div id="emG"></div>' +
      A.replier({ cle: "em-prevus", titre: "E-mails notés au planning", resume: prevus.length ? prevus.length + " à venir" : "aucun", corps: (prevus.length ? '<div class="tbl"><table class="dense comm-t"><tbody>' + prevus.slice(0, 8).map((x) => '<tr><td class="comm-date">' + esc(fmtJ(x.date)) + "</td><td>" + esc(canal(x.canal)[1]) + "</td><td><b>" + esc(x.titre) + "</b></td><td>" + badge(statut(x.statut)[1], statut(x.statut)[2]) + "</td></tr>").join("") + "</tbody></table></div>" : '<p class="vide">Aucun e-mail prévu.</p>') + '<a class="btn sm" href="#comm">Ouvrir le planning ›</a>' }) +
      A.replier({ cle: "em-textes", titre: "Textes de l'inscription et bilan du mois", resume: "lire, changer, envoyer un essai", corps: '<div id="emTextes"></div>' });
    etape(); el.querySelectorAll("[data-et]").forEach((b) => (b.onclick = () => { etapeM = Number(b.dataset.et); etape(); }));
    const tx = el.querySelector('[data-repli="em-textes"]'), monter = () => { const z = $("emTextes"); if (!tx.open || z.dataset.pret) return; z.dataset.pret = "1"; [A.mailsInscription, A.bilanCarte].forEach((f) => { if (!f) return; const d = document.createElement("div"); z.appendChild(d); f(d); }); }; tx.addEventListener("toggle", monter); monter();
  };

  // ---------- b269 — Clubs : la prospection (retour du 24/12 : « ce n'est pas ce que je t'ai dit ») ----------
  // Ce que Clément a dicté le 23/12 : écrire aux clubs (mail, flyer, courrier) pour qu'ils parlent des outils à leurs arbitres.
  // Donc un carnet de clubs avec où on en est pour chacun, et le message type. Rien ne part d'ici : on copie le message ou on ouvre son logiciel de mail.
  const ETATS_C = [["a_contacter", "À contacter", "gray"], ["contacte", "Contacté", "blue"], ["repondu", "A répondu", "orange"], ["relais", "En parle à ses arbitres", "green"]];
  const MOYENS_C = [["mail", "Mail"], ["flyer", "Flyer"], ["courrier", "Courrier"], ["place", "Sur place"]];
  const MSG_CLUB = "Bonjour,\n\nNous accompagnons les arbitres et les officiels de table de basket avec trois outils : Referee Tracker (le suivi des matchs et des indemnités), OTM Tracker (la même chose pour la table de marque) et REF CLIPS (le travail vidéo).\n\nNous aimerions mettre en avant les arbitres de votre club et travailler avec eux. Pour les aider, il suffit de leur en parler : tout est expliqué sur www.referee-tracker.fr.\n\nMerci beaucoup, et bonne saison.";
  const RELANCE_CLUB = "Bonjour,\n\nNous revenons vers vous au sujet de nos outils pour les arbitres et les officiels de table de votre club. Avez-vous pu leur en parler ?\n\nTout est expliqué sur www.referee-tracker.fr, et nous répondons volontiers à vos questions.\n\nMerci beaucoup, et bonne saison.";
  const DELAI_C = 14;   // jours sans nouvelle avant de proposer une relance
  /** Ce qu'il reste à faire pour un club : [phrase, "faire" | "retard" | ""]. auj : AAAA-MM-JJ. */
  function prochaine(x, auj) {
    const j = x.le ? Math.round((Date.parse(auj) - Date.parse(x.le)) / 864e5) : DELAI_C, plus = (n) => new Date(Date.parse(x.le + "T12:00:00") + n * 864e5).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    if (x.etat === "relais") return ["Rien à faire. Pense à les remercier.", ""];
    if (x.etat === "repondu") return j >= DELAI_C ? ["Demander s'ils en ont parlé", "retard"] : ["Leur envoyer de quoi en parler", "faire"];
    if (x.etat !== "contacte") return ["Lui écrire", "faire"];
    if (j < DELAI_C) return ["Attendre sa réponse jusqu'au " + plus(DELAI_C), ""];
    return Number(x.relances) >= 2 ? ["Deux relances sans réponse : appelle, ou retire-le", "retard"] : ["Relancer" + (x.le ? ", sans réponse depuis " + j + " jours" : ""), "retard"];
  }
  A.rendus.comclubs = (f) => clubs(f);
  let chercheC = "";
  async function clubs(force) {
    const el = $("sec-comclubs"), re = () => clubs(false); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    await lire(force); if (A.courant() !== "comclubs") return;
    const auj = jourIso(Date.now()), nomE = (k) => (ETATS_C.find((s) => s[0] === k) || ETATS_C[0])[1], etatDe = (x) => (ETATS_C.some((s) => s[0] === x.etat) ? x.etat : "a_contacter"), Z = C.map((x) => ({ x, s: prochaine(x, auj) })), retard = Z.filter((z) => z.s[1] === "retard").length, faire = Z.filter((z) => z.s[1] === "faire").length;
    const club = (n) => n + (n > 1 ? " clubs" : " club"), estMail = (x) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x.contact || ""), envoyer = async (msg) => { try { await ecrire(); if (msg) toast(msg, "ok"); } catch (x) { L = null; toast(x.message, "err"); } re(); };
    const ecrireA = (x, t) => (estMail(x) ? '<a class="btn sm" href="mailto:' + esc(x.contact) + "?subject=" + encodeURIComponent("Les arbitres de votre club") + "&body=" + encodeURIComponent(t) + '">Ouvrir le mail</a>' : '<button type="button" class="btn sm" data-copie="' + (t === MSG_CLUB ? 0 : 1) + '">Copier le message</button>');
    const pas = (id, vers, t) => '<button type="button" class="btn sm pri" data-vers="' + vers + '" data-id="' + esc(id) + '">' + t + "</button>";
    const carte = ({ x, s }) => { const k = etatDe(x), cherche = [x.nom, x.lieu, x.contact, x.note].join(" ");
      return '<article class="rz-club" data-cherche="' + esc(cherche) + '"><h4>' + esc(x.nom) + '</h4><p class="mut">' + esc([x.lieu, (MOYENS_C.find((m) => m[0] === x.moyen) || [])[1], x.le ? "le " + new Date(x.le + "T12:00:00").toLocaleDateString("fr-FR") : ""].filter(Boolean).join(" · ")) + "</p>" + (x.note ? "<p>" + esc(x.note) + "</p>" : "") + '<p class="rz-suite ' + s[1] + '">' + esc(s[0]) + "</p>" +
        '<div class="row">' + (k === "a_contacter" ? ecrireA(x, MSG_CLUB) + pas(x.id, "contacte", "C'est envoyé") : k === "contacte" ? (s[1] ? ecrireA(x, RELANCE_CLUB) + pas(x.id, "relance", "C'est relancé") : "") + '<button type="button" class="btn sm" data-vers="repondu" data-id="' + esc(x.id) + '">A répondu</button>' : k === "repondu" ? pas(x.id, "relais", "Il en parle") : "") + '<button type="button" class="af-lien" data-cmod="' + esc(x.id) + '">Modifier</button></div></article>'; };
    const ordre = { retard: 0, faire: 1, "": 2 }, aide = { a_contacter: "tu leur écris", contacte: "tu attends, tu relances", repondu: "tu leur donnes de quoi parler", relais: "tes relais sur le terrain" };
    el.innerHTML = (C.length ? A.encadre(retard ? "urg" : faire ? "info" : "ok", retard ? club(retard) + " à relancer" : faire ? club(faire) + " à faire avancer" : "Tout est à jour", retard ? "Sans nouvelle depuis " + DELAI_C + " jours ou plus." : faire ? "La prochaine action est écrite sur chaque carte." : "Rien à relancer aujourd'hui.", '<button type="button" class="btn pri" data-cmod="">Ajouter un club</button>')
      : '<div class="card rz-vide"><h2>Faire parler de tes outils par les clubs</h2><p>Un club parle à tous ses arbitres d\'un coup. Ici tu notes à qui tu as écrit, qui a répondu, et qui relancer. Rien ne part tout seul : le mail s\'ouvre dans ton logiciel, déjà écrit.</p><ol class="rz-pas"><li><b>Ajoute un club</b><span>son nom et une adresse mail</span></li><li><b>Écris-lui</b><span>le message est prêt</span></li><li><b>Note la suite</b><span>la relance t\'est rappelée après ' + DELAI_C + ' jours</span></li></ol><button type="button" class="btn pri" data-cmod="">Ajouter le premier club</button></div>') +
      (C.length ? '<div class="toolbar"><input type="search" id="clCherche" placeholder="Trouver un club" aria-label="Trouver un club" value="' + esc(chercheC) + '"><span class="sp"></span><button class="btn sm" id="clCsv">Exporter (CSV)</button></div>' : "") +
      '<div class="rz-club-g">' + ETATS_C.map((s) => { const K = Z.filter((z) => etatDe(z.x) === s[0]).sort((a, b) => ordre[a.s[1]] - ordre[b.s[1]] || a.x.nom.localeCompare(b.x.nom)); return '<section class="rz-col ' + s[2] + '"><header><h3>' + s[1] + "</h3><b>" + K.length + "</b><small>" + aide[s[0]] + "</small></header>" + K.map(carte).join("") + "</section>"; }).join("") + "</div>" +
      A.replier({ cle: "cl-msg", titre: "Les deux messages", resume: "le premier contact et la relance, à copier dans un mail ou sur un flyer", corps: '<div class="grid-2">' + [["Premier contact", MSG_CLUB], ["Relance", RELANCE_CLUB]].map((m, i) => '<div><label class="f">' + m[0] + '<textarea rows="10" data-msg="' + i + '">' + esc(m[1]) + '</textarea></label><button type="button" class="btn sm" data-copie="' + i + '">Copier</button></div>').join("") + "</div>" });
    const trier = () => el.querySelectorAll("[data-cherche]").forEach((c) => { c.hidden = !!chercheC.trim() && !A.correspond(c.dataset.cherche, chercheC); });
    if ($("clCherche")) { $("clCherche").oninput = (e) => { chercheC = e.target.value; trier(); }; trier(); }
    el.querySelectorAll("[data-copie]").forEach((b) => (b.onclick = async () => { const z = el.querySelector('[data-msg="' + b.dataset.copie + '"]'); try { await navigator.clipboard.writeText(z.value); toast("Message copié", "ok"); } catch (x) { z.closest("details").open = true; z.select(); toast("Sélectionné : fais Copier", "ok"); } }));
    el.querySelectorAll("[data-vers]").forEach((b) => (b.onclick = () => { const v = b.dataset.vers, rel = v === "relance"; C = C.map((x) => (x.id === b.dataset.id ? Object.assign({}, x, { le: auj, etat: rel ? "contacte" : v }, rel ? { relances: (Number(x.relances) || 0) + 1 } : {}) : x)); envoyer("Noté : " + (rel ? "relancé aujourd'hui" : nomE(v).toLowerCase())); }));
    el.querySelectorAll("[data-cmod]").forEach((b) => (b.onclick = () => fiche(C.find((x) => x.id === b.dataset.cmod) || null)));
    if ($("clCsv")) $("clCsv").onclick = () => A.csv([["Club", "Ville ou comité", "Contact", "Moyen", "Où on en est", "Dernière action", "Relances", "Prochaine action", "Note"]].concat(Z.map(({ x, s }) => [x.nom, x.lieu || "", x.contact || "", (MOYENS_C.find((m) => m[0] === x.moyen) || ["", ""])[1], nomE(x.etat), x.le || "", Number(x.relances) || 0, s[0], x.note || ""])), "clubs");
    function fiche(e) {
      const v = e || { moyen: "mail", etat: "a_contacter" }, opt = (liste, val) => liste.map(([k, l]) => '<option value="' + k + '"' + (k === val ? " selected" : "") + ">" + esc(l) + "</option>").join(""), ch = (n, l, max, ph) => "<label>" + l + '<input name="' + n + '" maxlength="' + max + '" value="' + esc(v[n] || "") + '" placeholder="' + ph + '"></label>';
      A.dialogue(e ? e.nom : "Ajouter un club", '<form class="dlg-f" id="clF">' + ch("nom", "Club", 80, "ex. BC Strasbourg Nord") + ch("lieu", "Ville ou comité", 60, "") + ch("contact", "Adresse mail (ou postale)", 160, "") + "<label>Moyen<select name=\"moyen\">" + opt(MOYENS_C, v.moyen) + '</select></label><label>Où on en est<select name="etat">' + opt(ETATS_C, v.etat) + "</select></label>" + ch("note", "Note", 200, "") + '<div class="dlg-actions">' + (e ? '<button type="button" class="btn danger" id="clSup">Retirer</button>' : "") + '<button class="btn pri">' + (e ? "Enregistrer" : "Ajouter") + "</button></div></form>", (z) => {
        const f = z.querySelector("#clF"), t = (n) => f[n].value.trim();
        f.onsubmit = (ev) => { ev.preventDefault(); if (!t("nom")) return toast("Donne le nom du club", "err"); const etat = t("etat");
          const o = Object.assign({}, e, { id: e ? e.id : "k" + Date.now().toString(36), nom: t("nom"), lieu: t("lieu"), contact: t("contact"), moyen: t("moyen"), etat, note: t("note"), le: e && e.etat === etat ? e.le || "" : etat === "a_contacter" ? "" : auj });
          C = e ? C.map((x) => (x.id === e.id ? o : x)) : C.concat([o]); A.fermerDlg(); envoyer(e ? "Club modifié" : "Club ajouté"); };
        if (e) z.querySelector("#clSup").onclick = async () => { A.fermerDlg(); if (!(await confirmer("Retirer le club", "« " + esc(e.nom) + " » sort de la liste.", "Retirer", true))) return; C = C.filter((y) => y.id !== e.id); envoyer("Club retiré"); }; });
    }
  }
});
