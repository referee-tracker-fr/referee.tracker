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
  A.SECTIONS.comm = "Planning de communication"; A.SECTIONS.compubs = "Ads (publicités payantes)"; A.SECTIONS.comclubs = "Clubs, comités, ligues";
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
      return { id: "pub:" + x.id, lu: true, date: d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), heure: d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }), ou: ["#compub/" + x.id, "Ouvrir"], brut: x, reseaux: x.reseaux || [], img: (x.medias || [])[0] ? { url: x.medias[0].url, video: x.format === "video" } : null, canal: (x.reseaux || [])[0] || "instagram", statut: ETATS_P[x.etat], titre: String(x.legende || "Publication").split("\n")[0].slice(0, 80), texte: "", budget: 0 }; });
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
          A.cache.compub = null; A.fermerDlg(); toast("Ajouté au planning : à valider", "ok"); await dessiner(true);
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
    el.innerHTML = A.encadre(phrase[0], phrase[1], phrase[2], phrase[3]) +
      '<div class="tiles">' + tuile(n((x) => x.date >= sem && x.date <= finSem && x.statut !== "publie") ? "gold" : "", n((x) => x.date >= sem && x.date <= finSem && x.statut !== "publie"), "À faire cette semaine") + tuile("", k("idee"), "Idées") + tuile("navy", budget.toLocaleString("fr-FR") + "\u00a0€", "Budget engagé ce mois", "publicités et envois payants") + tuile("green", n((x) => x.statut === "publie" && x.date >= jourIso(Date.now() - 30 * 864e5)), "Faites sur 30 jours") + "</div>" +
      '<div class="barre-liste"><div class="filtres" role="group" aria-label="Affichage">' + [["cal", "Calendrier"], ["liste", "Liste"]].map((v) => '<button type="button" class="' + (vue === v[0] ? "on" : "") + '" data-vue="' + v[0] + '" aria-pressed="' + (vue === v[0]) + '">' + v[1] + "</button>").join("") + "</div>" +
        '<div class="agendas" role="group" aria-label="Types affichés">' + FAMILLES.map((f) => '<button type="button" class="agenda' + (masq.includes(f[0]) ? "" : " on") + '" data-fam="' + f[0] + '" aria-pressed="' + !masq.includes(f[0]) + '" style="--c:' + f[2] + '"><i aria-hidden="true"></i>' + esc(f[1]) + " <b>" + n((x) => fam(x.canal)[0] === f[0]) + "</b></button>").join("") + "</div></div>" +
      '<div class="toolbar"><div class="filtres"><button type="button" data-fs="" class="' + (F.statut ? "" : "on") + '">Tous</button>' + opt.map((s) => '<button type="button" data-fs="' + s[0] + '" class="' + (F.statut === s[0] ? "on" : "") + '">' + s[1] + " (" + k(s[0]) + ")</button>").join("") + "</div>" + (vue === "liste" ? '<div class="filtres">' + [["", "Toutes les dates"], [moisC, "Ce mois"], [moisS, "Mois prochain"]].map((m) => '<button type="button" data-fm="' + m[0] + '" class="' + (F.mois === m[0] ? "on" : "") + '">' + m[1] + "</button>").join("") + "</div>" : "") + '<span class="rz-fin"><button class="btn sm" data-jour="' + auj + '">Ajouter</button><button class="btn sm" id="cmCsv"' + (LP.length ? "" : " disabled") + ">Exporter (CSV)</button></span></div>" +
      (vue === "cal" ? calHtml() : listeHtml()) + (LOCAL_SEUL ? '<p class="mut tiny">Tes idées et tes actions sont gardées sur cet appareil seulement : le serveur ne sait pas encore ranger le planning. Les publications avec un visuel, elles, sont sur le serveur.</p>' : "") +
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
  /** Une ligne au planning, ajoutée depuis une autre page (Envoyer). */
  const noter = async (x) => { await lire(true); const avant = L; L = L.concat([Object.assign({ id: "c" + Date.now().toString(36), heure: "", texte: "", lien: "", budget: 0 }, x, { titre: String(x.titre).slice(0, 120) })]); try { await ecrire(); } catch (e) { L = avant; throw e; } };
  A.comm = { noter, chiffresAds, fusionner, conclusionAds, controler, verdict, forme, instantParis };   // lu par tests/comm.test.js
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
    const rien = R && !ok.length && !K.length;   // ni régie branchée ni campagne saisie : aucun compteur, il ferait croire à une mesure
    el.innerHTML = '<div class="toolbar"><div class="filtres" role="group" aria-label="Période">' + PERIODES.map((p) => '<button type="button" data-per="' + p[0] + '" class="' + (adsP === p[0] ? "on" : "") + '">' + p[1] + "</button>").join("") + '</div><span class="rz-fin"><button class="btn sm" id="adRelire">Relire</button><button class="btn sm" id="adCsv"' + (K.length ? "" : " disabled") + '>Exporter (CSV)</button><a class="btn sm" href="#comm">Voir le planning</a></span></div>' +
      (rien ? A.encadre("info", "Aucune pub n'est mesurée pour l'instant", "Ni Google Ads ni Meta ne sont branchés, et tu n'as saisi aucune campagne à la main sur cette période.") : A.encadre(!R ? "info" : C[1] === "mal" || E.length || etranger.length ? "urg" : C[1] === "bien" ? "ok" : "info", R ? esc(C[0]) : esc(etat), R ? (sansChiffres ? sansChiffres + (sansChiffres > 1 ? " campagnes saisies attendent leurs chiffres. " : " campagne saisie attend ses chiffres. ") : "") + (ok.length ? "" : "Chiffres saisis à la main : aucune régie n'est branchée. ") + esc(etat) : "")) + sources +
      (rien ? "" : '<div class="tiles">' + tuile("navy", m(T.depense, eur), "Dépensé", evo("depense", eur)) + tuile("", m(T.impressions, ent), "Affichages", evo("impressions", ent)) + tuile("", m(T.clics, ent), "Clics", T.ctr != null ? "taux de clic " + pct(T.ctr) + (T.cpc != null ? ", " + eur(T.cpc) + " le clic" : "") : "") + tuile("green", m(T.resultats, ent), "Inscriptions", (evo("resultats", ent) ? evo("resultats", ent) + ". " : "") + "selon chaque régie : une personne peut compter deux fois") + tuile("gold", m(T.cpr, eur), "Coût par inscription", evo("cpr", eur)) + "</div>") +
      '<div id="adK"' + (rien ? " hidden" : "") + '></div><div id="adP"></div>' + aBrancher.map((k) => A.replier({ cle: "ad-g-" + k, titre: "Brancher " + REGIES[k], resume: GUIDES[k].length + " étapes, à faire toi-même, une seule fois", corps: A.etapes("ads-" + k, GUIDES[k]) })).join("") +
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

  // ---------- Clubs, comités, ligues : les fiches, les listes et le mail ----------
  // Rangement : la table com_contacts quand le serveur la connaît (retours/serveur/comm.ts) ; sinon cet appareil (LOC_K). Les anciennes fiches « clubs » du planning
  // sont reprises une fois et ne sont jamais effacées de leur place d'origine. Rien ne part tout seul : le mail s'ouvre dans la boîte de Clément.
  // Règles relues sur cnil.fr le 30/12/2026 (adresses dans REGLES_C) : dire qui écrit et d'où vient l'adresse, laisser refuser, ne plus réécrire après un refus.
  const net = (t) => window.RT_COMMUNS.net(t), TYPES_K = [["club", "Club", "Clubs", "votre club"], ["comite", "Comité", "Comités", "votre comité"], ["ligue", "Ligue", "Ligues", "votre ligue"]], typeK = (k) => TYPES_K.find((t) => t[0] === k) || TYPES_K[0];
  const ETATS_C = [["a_contacter", "À contacter", "gray"], ["contacte", "Contacté", "blue"], ["repondu", "A répondu", "orange"], ["relais", "En parle à ses arbitres", "green"], ["oppose", "Ne plus écrire", "red"]];
  const MODELES_K = [["Premier contact", "Les arbitres de {structure}", "Bonjour,\n\nNous accompagnons les arbitres et les officiels de table de basket avec trois outils : Referee Tracker (le suivi des matchs et des indemnités), OTM Tracker (la même chose pour la table de marque) et REF CLIPS (le travail vidéo).\n\nPourriez-vous en parler aux arbitres de {structure} ? Tout est expliqué sur www.referee-tracker.fr.\n\nMerci beaucoup, et bonne saison."],
    ["Relance", "Les arbitres de {structure} : avez-vous pu en parler ?", "Bonjour,\n\nNous revenons vers vous au sujet de nos outils pour les arbitres et les officiels de table. Avez-vous pu en parler à ceux de {structure} ?\n\nTout est expliqué sur www.referee-tracker.fr, et nous répondons volontiers à vos questions.\n\nMerci beaucoup, et bonne saison."]];
  const REGLES_C = ["<b>Permis</b> : écrire à l'adresse générale d'un club, d'un comité ou d'une ligue, sur un sujet lié à son activité (<a target=\"_blank\" rel=\"noopener\" href=\"https://www.cnil.fr/fr/la-prospection-commerciale-par-courrier-electronique-sms-mms-et-automate-dappel\">CNIL</a>).",
    "<b>Obligatoire dans chaque mail</b> : qui écrit, d'où vient l'adresse, comment ne plus recevoir. L'admin l'ajoute toute seule.",
    "<b>« Trouvée sur un site public » ne suffit pas</b> : l'adresse reste protégée. Vérifie que les conditions du site n'interdisent pas de la réutiliser (<a target=\"_blank\" rel=\"noopener\" href=\"https://www.cnil.fr/fr/la-reutilisation-des-donnees-publiquement-accessibles-en-ligne-des-fins-de-demarchage-commercial\">CNIL</a>).",
    "<b>Interdit</b> : réécrire à quelqu'un qui a refusé. « Ne plus écrire » le bloque partout, même à l'import.", "Ce résumé n'est pas l'avis d'un juriste."];
  const REGIONS = Object.fromEntries(Object.entries({ "Auvergne-Rhône-Alpes": "01 03 15 26 38 42 43 63 69 73 74 07", "Bourgogne-Franche-Comté": "21 25 39 58 70 71 89 90", Bretagne: "22 29 35 56", "Centre-Val de Loire": "18 28 36 37 41 45", Corse: "2A 2B", "Grand Est": "08 10 51 52 54 55 57 67 68 88", "Hauts-de-France": "02 59 60 62 80", "Île-de-France": "75 77 78 91 92 93 94 95",
    Normandie: "14 27 50 61 76", "Nouvelle-Aquitaine": "16 17 19 23 24 33 40 47 64 79 86 87", Occitanie: "09 11 12 30 31 32 34 46 48 65 66 81 82", "Pays de la Loire": "44 49 53 72 85", "Provence-Alpes-Côte d'Azur": "04 05 06 13 83 84", "Outre-mer": "971 972 973 974 976" }).map(([r, d]) => [r, d.split(" ")]));
  const regionDe = (dep) => (Object.entries(REGIONS).find(([, D]) => D.includes(dep)) || [""])[0];
  /** « CD 67 », « 67000 Strasbourg », « 67 » → « 67 ». Rien de reconnu : vide, jamais deviné. */
  function depDe(t) { for (const m of String(t || "").toUpperCase().matchAll(/(?<![0-9])(97[1-6]|2[AB]|\d{2})(\d{3}|\d{2})?(?![0-9A-Z])/g)) if (regionDe(m[1]) && (!m[2] || m[0].length === 5)) return m[1]; return ""; }
  const RE_MAIL = /[^\s@,;<>"'()]+@[^\s@,;<>"'()]+\.[a-z]{2,}/gi, propre = (m) => String(m || "").trim().toLowerCase().replace(/^mailto:/, "").replace(/\.$/, ""), estMail = (m) => /^[^@\s,;]+@[^@\s,;]+\.[a-z]{2,}$/i.test(m || "");
  /** Vrai si l'adresse a l'air d'appartenir à une personne : ni un mot de service (contact, club…), ni un mot du nom de la structure, ni un numéro. */
  function nominatif(mail, nom) {
    const g = net(propre(mail).split("@")[0]), mots = net(nom).split(/[^a-z0-9]+/).filter((m) => m.length > 3); if (!g) return false;
    return !/contact|info|secretariat|accueil|bureau|club|basket|bball|comite|ligue|arbitr|officiel|admin|asso|^(cd|cdo|cro|crab|bc|us|as|sig)[^a-z]?\d*$|\d{4,}/.test(g) && !mots.some((m) => g.includes(m));
  }
  /** Colonnes d'une ligne de CSV, guillemets compris. */
  function couper(l, sep) { const R = []; let c = "", g = false; for (let i = 0; i < l.length; i++) { const x = l[i]; if (x === '"') { if (g && l[i + 1] === '"') { c += x; i++; } else g = !g; } else if (x === sep && !g) { R.push(c.trim()); c = ""; } else c += x; } return R.concat([c.trim()]); }
  /** Texte collé ou fichier CSV → { L: nouvelles fiches, doubles, refus, sans }. base = { type, source, source_le } ; deja = fiches connues ; opp = adresses qui ont refusé. */
  function lireContacts(texte, base, deja, opp) {
    const lignes = String(texte || "").replace(/^\uFEFF/, "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean), une = lignes[0] || "", sep = [";", "\t", ","].map((s) => [s, une.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
    const vus = new Set((deja || []).map((x) => propre(x.mail)).filter(Boolean)), non = new Set((opp || []).map(propre)), R = { L: [], doubles: 0, refus: 0, sans: 0 };
    let col = null; if (!une.includes("@") && /mail|courriel/i.test(une)) { const T = couper(une, sep).map(net), ou = (re) => T.findIndex((t) => re.test(t)); col = { mail: ou(/mail|courriel/), nom: ou(/nom|club|structure|raison/), dep: ou(/^(dep|dpt|code|cp)|departement|postal/), type: ou(/^type/) }; lignes.shift(); }
    for (const l of lignes.slice(0, 2000)) {
      const M = [...new Set((l.match(RE_MAIL) || []).map(propre))]; if (!M.length) { R.sans++; continue; }
      const T = couper(l, sep), sansMail = T.filter((t) => t && !/@/.test(t)), brut = l.replace(RE_MAIL, " ").replace(/[<>()"]/g, " ").trim();
      const nom0 = (col && col.nom >= 0 ? T[col.nom] : "") || sansMail.find((t) => /[a-zà-ÿ]{3}/i.test(t) && !/^(clubs?|comités?|ligues?)$/i.test(t)) || (T.length < 2 ? brut.replace(/[\s:;,|-]+$/, "") : ""), n = net(nom0 + " " + (col && col.type >= 0 ? T[col.type] : sansMail.join(" ")));
      const dep = depDe(col && col.dep >= 0 ? T[col.dep] : sansMail.join(" ")), type = /\bligue/.test(n) ? "ligue" : /\bcomite|\bcd ?\d/.test(n) ? "comite" : base.type || "club";
      for (const mail of M) { if (non.has(mail)) { R.refus++; continue; } if (vus.has(mail)) { R.doubles++; continue; } vus.add(mail);
        const lig = regionDe(dep) || Object.keys(REGIONS).find((r) => n.includes(net(r))) || "";
        R.L.push({ id: "k" + Date.now().toString(36) + R.L.length.toString(36), type, nom: (nom0 || mail).slice(0, 120), dep, ligue: lig, mail, source: base.source || "", source_le: base.source_le || "", etat: "a_contacter", note: "", le: "", relances: 0 }); }
    }
    return R;
  }
  /** Une ancienne fiche club devient un contact : rien n'est perdu, ce qui manque reste vide et se voit. */
  function reprendre(x) {
    if (x.type) return x; const mail = estMail(x.contact) ? propre(x.contact) : "", dep = depDe(x.lieu), n = net(x.nom);
    return { id: x.id, type: /\bligue/.test(n) ? "ligue" : /\bcomite|\bcd ?\d/.test(n) ? "comite" : "club", nom: x.nom || "", dep, ligue: regionDe(dep), mail, source: "", source_le: "", etat: x.etat || "a_contacter", note: [x.note, !mail && x.contact, !dep && x.lieu].filter(Boolean).join(" · "), le: x.le || "", relances: Number(x.relances) || 0 };
  }
  const dansListe = (x, f) => (!f.type || x.type === f.type) && (!f.ligue || x.ligue === f.ligue) && (!f.dep || x.dep === f.dep);
  /** À qui le mail part vraiment : { ok, refus, sans, source, doubles, perso }. Un refus, une fiche sans adresse ou sans source n'est jamais destinataire. */
  function destinataires(K, opp) {
    const non = new Set((opp || []).map(propre)), vus = new Set(), R = { ok: [], refus: 0, sans: 0, source: 0, doubles: 0, perso: 0 };
    for (const x of K) { const m = propre(x.mail); if (x.etat === "oppose" || non.has(m)) R.refus++; else if (!estMail(m)) R.sans++; else if (!x.source || !x.source_le) R.source++; else if (vus.has(m)) R.doubles++; else { vus.add(m); if (nominatif(m, x.nom)) R.perso++; R.ok.push(x); } }
    return R;
  }
  const jourFr = (j) => new Date(j + "T12:00:00").toLocaleDateString("fr-FR"), STOP_URL = "https://jlstedchnmdteazuqbly.supabase.co/functions/v1/contact-stop?c=";
  /** Le mail tel qu'il part : le texte, puis qui écrit, d'où vient l'adresse et comment refuser. Le lien n'existe que quand le serveur connaît la fiche. */
  const texteK = (t, x, seul) => t.replace(/\{structure\}/g, typeK(x.type)[3]).trim() + "\n\nReferee Tracker, www.referee-tracker.fr\nVotre adresse vient de : " + x.source + " (relevée le " + jourFr(x.source_le) + ").\nPour ne plus recevoir de message, répondez STOP" + (seul && x.jeton ? " ou ouvrez ce lien : " + STOP_URL + x.jeton : "") + ".";
  const DELAI_C = 14;   // jours sans nouvelle avant de proposer une relance
  /** Ce qu'il reste à faire pour une fiche : [phrase, "faire" | "retard" | ""]. auj : AAAA-MM-JJ. */
  function prochaine(x, auj) {
    const j = x.le ? Math.round((Date.parse(auj) - Date.parse(x.le)) / 864e5) : DELAI_C, plus = (n) => new Date(Date.parse(x.le + "T12:00:00") + n * 864e5).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    if (x.etat === "oppose") return ["Rien : cette adresse a refusé", ""];
    if (x.etat === "relais") return ["Rien à faire. Pense à les remercier.", ""];
    if (x.etat === "repondu") return j >= DELAI_C ? ["Demander s'ils en ont parlé", "retard"] : ["Leur envoyer de quoi en parler", "faire"];
    if (x.etat !== "contacte") return ["Lui écrire", "faire"];
    if (j < DELAI_C) return ["Attendre sa réponse jusqu'au " + plus(DELAI_C), ""];
    return Number(x.relances) >= 2 ? ["Deux relances sans réponse : appelle, ou retire-le", "retard"] : ["Relancer" + (x.le ? ", sans réponse depuis " + j + " jours" : ""), "retard"];
  }
  Object.assign(A.comm, { lireContacts, nominatif, depDe, regionDe, reprendre, dansListe, destinataires, texteK, prochaine, ETATS_C, contacts: async (force) => { await lireK(force); return K.contacts; } });

  const LOC_K = "rt_admin_contacts"; let K = null, FK = { type: "", ligue: "", dep: "" };   // K = { contacts, listes, opp, serveur }
  async function lireK(force) {
    if (K && !force) return; await lire(force);
    let loc = null; try { loc = JSON.parse(localStorage.getItem(LOC_K) || "null"); } catch (e) { loc = null; }
    if (!loc) loc = { contacts: C.map(reprendre), listes: [], opp: [] };
    try { const r = await A.admin("contacts.lire"); K = { contacts: r.contacts || [], listes: r.listes || [], opp: r.oppositions || [], serveur: true };
      const ids = new Set(K.contacts.map((x) => x.id)), mails = new Set(K.contacts.map((x) => propre(x.mail)).filter(Boolean)), aMonter = loc.contacts.filter((x) => !ids.has(x.id) && !mails.has(propre(x.mail)) && !loc.monte);
      if (aMonter.length) { await A.admin("contacts.enregistrer", { contacts: aMonter }); localStorage.setItem(LOC_K, JSON.stringify(Object.assign(loc, { monte: true }))); toast(aMonter.length + " fiches rangées sur le serveur", "ok"); return lireK(true); } }
    catch (e) { if (!/Action inconnue/.test(e.message)) throw e; K = Object.assign({ serveur: false }, { contacts: loc.contacts, listes: loc.listes || [], opp: loc.opp || [] }); }
  }
  /** Enregistre des fiches changées ou nouvelles. Un refus rejoint la liste des oppositions, qui survit au retrait de la fiche. */
  async function garderK(changes, msg) {
    const M = new Map(changes.map((x) => [x.id, x])), opp = [...new Set(K.opp.concat(changes.filter((x) => x.etat === "oppose" && x.mail).map((x) => propre(x.mail))))];
    if (K.serveur) for (let i = 0; i < changes.length; i += 200) await A.admin("contacts.enregistrer", { contacts: changes.slice(i, i + 200) });
    K.opp = opp; K.contacts = K.contacts.map((x) => { const n = M.get(x.id); M.delete(x.id); return n || x; }).concat([...M.values()]); garderLocal(); if (msg) toast(msg, "ok");
  }
  const garderLocal = () => { if (!K.serveur) localStorage.setItem(LOC_K, JSON.stringify({ contacts: K.contacts, listes: K.listes, opp: K.opp })); };
  A.rendus.comclubs = (f) => contacts(f);
  async function contacts(force) {
    const el = $("sec-comclubs"), re = () => contacts(false).catch(A.erreur), essai = (p) => p.then(re, (x) => toast(x.message, "err")); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    await lireK(force); if (A.courant() !== "comclubs") return;
    const auj = jourIso(Date.now()), T = K.contacts, V = T.filter((x) => dansListe(x, FK)), Z = V.map((x) => Object.assign({ s: prochaine(x, auj) }, x)), retard = T.filter((x) => prochaine(x, auj)[1] === "retard").length, D = destinataires(V, K.opp), nb1 = (n, a, b) => n + " " + (n > 1 ? b || a + "s" : a);
    const etatK = (k) => ETATS_C.find((s) => s[0] === k) || ETATS_C[0], ligues = Object.keys(REGIONS).filter((r) => T.some((x) => x.ligue === r)), deps = [...new Set(T.filter((x) => !FK.ligue || x.ligue === FK.ligue).map((x) => x.dep).filter(Boolean))].sort(), memes = (a, b) => ["type", "ligue", "dep"].every((k) => (a[k] || "") === (b[k] || "")), courante = K.listes.find((l) => memes(l.f, FK)), filtre = !!(FK.type || FK.ligue || FK.dep);
    const opt = (tous, L2, v) => '<option value="">' + tous + "</option>" + L2.map((x) => '<option' + (x === v ? " selected" : "") + ">" + esc(x) + "</option>").join("");
    const manque = T.filter((x) => x.mail && x.etat !== "oppose" && (!x.source || !x.source_le)).length, boutonsAj = '<span class="row"><button type="button" class="btn pri" id="ctImp">Importer des adresses</button><button type="button" class="btn" id="ctPlus">Ajouter une fiche</button></span>';
    el.innerHTML = (T.length ? A.encadre(retard ? "urg" : "info", nb1(T.length, "contact") + (retard ? ", " + retard + " à relancer" : ""), manque ? nb1(manque, "fiche") + " sans source : à compléter avant de leur écrire." : "Choisis une liste, puis écris-lui. Rien ne part tout seul.", boutonsAj)
      : '<div class="card rz-vide"><h2>Faire parler de tes outils par les clubs, les comités et les ligues</h2><ol class="rz-pas"><li><b>Importe tes adresses</b><span>en les collant, ou depuis un fichier CSV</span></li><li><b>Choisis une liste</b><span>par exemple les comités du Grand Est</span></li><li><b>Écris</b><span>le message est prêt, tu l\'envoies depuis ta boîte mail</span></li></ol>' + boutonsAj + "</div>") +
      (T.length ? '<div class="toolbar ct-f"><div class="filtres" role="group" aria-label="Type">' + [["", "Tous"]].concat(TYPES_K.map((t) => [t[0], t[2]])).map((t) => '<button type="button" data-ty="' + t[0] + '" class="' + (FK.type === t[0] ? "on" : "") + '">' + t[1] + " (" + T.filter((x) => !t[0] || x.type === t[0]).length + ")</button>").join("") + "</div>" +
        '<select id="ctLig" aria-label="Ligue">' + opt("Toutes les ligues", ligues, FK.ligue) + '</select><select id="ctDep" aria-label="Département">' + opt("Tous les départements", deps, FK.dep) + "</select></div>" +
        '<div class="card ct-barre"><div class="ct-ls">' + (K.listes.length ? '<div class="filtres" role="group" aria-label="Mes listes">' + K.listes.map((l) => '<button type="button" data-li="' + esc(l.id) + '" class="' + (l === courante ? "on" : "") + '">' + esc(l.nom) + "</button>").join("") + "</div>" : "") + "<p><b>" + nb1(D.ok.length, "destinataire") + "</b> " + esc(courante ? "dans « " + courante.nom + " »" : filtre ? "dans cette sélection" : "au total") + "</p></div>" +
          '<div class="row">' + (courante ? '<button type="button" class="btn sm" id="ctLSup">Retirer cette liste</button>' : filtre ? '<button type="button" class="btn sm" id="ctLPlus">Garder cette liste</button>' : "") + '<button type="button" class="btn pri" id="ctEcrire"' + (D.ok.length ? "" : " disabled") + ">Préparer un mail</button></div></div>" : "") +
      '<div id="ctT"></div>' + A.replier({ cle: "ct-loi", titre: "Ce que la loi permet", resume: "à lire une fois", corps: '<ul class="rz-regles">' + REGLES_C.map((r) => "<li>" + r + "</li>").join("") + "</ul>" }) +
      (K.serveur || !T.length ? "" : '<p class="mut tiny">Tes fiches sont gardées sur cet appareil seulement, en attendant la mise à jour du serveur. Exporte-les pour en avoir une copie.</p>');
    if (T.length) A.tableau($("ctT"), [
      { t: "Structure", k: "nom", r: (x) => "<b>" + esc(x.nom) + "</b> " + badge(typeK(x.type)[1], "gray") + '<br><span class="mut tiny">' + esc(x.mail || "pas d'adresse mail") + (x.mail && nominatif(x.mail, x.nom) ? "</span> " + badge("adresse d'une personne", "orange") : "</span>") },
      { t: "Territoire", k: (x) => x.dep || x.ligue, r: (x) => esc([x.dep, x.ligue].filter(Boolean).join(" · ") || "à compléter") },
      { t: "Source", k: "source", r: (x) => (x.source && x.source_le ? esc(x.source.replace(/^https?:\/\/(www\.)?/, "").slice(0, 40)) + '<br><span class="mut tiny">le ' + esc(jourFr(x.source_le)) + "</span>" : badge("à compléter", "orange")) },
      { t: "État", k: (x) => ETATS_C.findIndex((s) => s[0] === x.etat), r: (x) => badge(etatK(x.etat)[1], etatK(x.etat)[2]) + '<br><span class="rz-suite tiny ' + x.s[1] + '">' + esc(x.s[0]) + "</span>" },
      { t: "", r: (x) => (x.etat === "contacte" ? '<button class="btn sm" data-act="repondu">A répondu</button>' : x.etat === "repondu" ? '<button class="btn sm" data-act="relais">Il en parle</button>' : "") + '<button class="btn sm" data-act="fiche">Modifier</button>' }], Z.sort((a, b) => ({ retard: 0, faire: 1, "": 2 })[a.s[1]] - ({ retard: 0, faire: 1, "": 2 })[b.s[1]] || a.nom.localeCompare(b.nom, "fr")),
    { chercher: "Trouver un club, un comité, une ligue", texte: (x) => [x.nom, x.mail, x.dep, x.ligue, x.note, x.source].join(" "), cases: [{ t: "État", v: (x) => etatK(x.etat)[1] }], vide: "Aucune fiche dans cette sélection", action: (a, z) => { const x = T.find((y) => y.id === z.id); if (a === "fiche") return ficheK(x); essai(garderK([Object.assign({}, x, { etat: a, le: auj })], "Noté")); } });
    const on = (id, ev, f) => { const b = $(id); if (b) b[ev] = f; };
    on("ctImp", "onclick", importer); on("ctPlus", "onclick", () => ficheK(null)); on("ctEcrire", "onclick", () => ecrireK(V, D));
    on("ctLig", "onchange", (e) => { FK = Object.assign({}, FK, { ligue: e.target.selectedIndex ? e.target.value : "", dep: "" }); re(); }); on("ctDep", "onchange", (e) => { FK = Object.assign({}, FK, { dep: e.target.selectedIndex ? e.target.value : "" }); re(); });
    el.querySelectorAll("[data-ty]").forEach((b) => (b.onclick = () => { FK = Object.assign({}, FK, { type: b.dataset.ty }); re(); })); el.querySelectorAll("[data-li]").forEach((b) => (b.onclick = () => { FK = Object.assign({ type: "", ligue: "", dep: "" }, K.listes.find((l) => l.id === b.dataset.li).f); re(); }));
    const listes = async (L2, msg) => { if (K.serveur) await A.admin("contacts.listes", { listes: L2 }); K.listes = L2; garderLocal(); toast(msg, "ok"); };
    on("ctLSup", "onclick", () => essai(listes(K.listes.filter((l) => l !== courante), "Liste retirée, les fiches restent")));
    on("ctLPlus", "onclick", () => { const nom = (FK.type ? typeK(FK.type)[2] : "Toutes les structures") + (FK.dep ? " du " + FK.dep : FK.ligue ? ", " + FK.ligue : ""); A.dialogue("Garder cette liste", '<form class="dlg-f" id="ctLF"><label>Nom<input name="nom" required maxlength="60" value="' + esc(nom) + '"></label><p class="mut tiny">La liste se met à jour toute seule quand tu ajoutes des fiches.</p><div class="dlg-actions"><button class="btn pri">Garder</button></div></form>', (z) => { const f = z.querySelector("form"); f.onsubmit = (e) => { e.preventDefault(); A.fermerDlg(); essai(listes(K.listes.concat([{ id: "l" + Date.now().toString(36), nom: f.nom.value.trim(), f: FK }]), "Liste gardée")); }; }); });

    const champs = (v) => '<label>D\'où vient l\'adresse ?<input name="source" required maxlength="200" list="ctSrc" value="' + esc(v.source || "") + '" placeholder="ex. site du comité, carte de visite"></label><datalist id="ctSrc">' + [...new Set(T.map((x) => x.source).filter(Boolean))].slice(0, 20).map((s) => '<option value="' + esc(s) + '">').join("") + '</datalist><label>Relevée le<input type="date" name="source_le" required max="' + auj + '" value="' + esc(v.source_le || auj) + '"></label>', types = (v) => "<label>Type<select name=\"type\">" + TYPES_K.map((t) => '<option value="' + t[0] + '"' + (t[0] === v ? " selected" : "") + ">" + t[1] + "</option>").join("") + "</select></label>";
    function ficheK(e) {
      const v = e || { type: FK.type || "club", etat: "a_contacter", dep: FK.dep, ligue: FK.ligue }, ch = (n, l, max, plus) => "<label>" + l + '<input name="' + n + '" maxlength="' + max + '" value="' + esc(v[n] || "") + '"' + (plus || "") + "></label>", refuse = e && e.etat === "oppose";
      A.dialogue(e ? e.nom : "Ajouter une fiche", '<form class="dlg-f" id="ctF">' + types(v.type) + ch("nom", "Nom", 120, " required") + ch("mail", "Adresse mail", 160, ' type="email"') + ch("dep", "Département (numéro)", 3, ' placeholder="ex. 67"') + '<label>Ligue<select name="ligue">' + opt("À compléter", Object.keys(REGIONS), v.ligue) + "</select></label>" + champs(v) +
        '<label>État<select name="etat"' + (refuse ? " disabled" : "") + ">" + ETATS_C.map((s) => '<option value="' + s[0] + '"' + (s[0] === v.etat ? " selected" : "") + ">" + s[1] + "</option>").join("") + "</select></label>" + ch("note", "Note", 300) + '<p class="err tiny" id="ctErr" role="alert"></p><div class="dlg-actions">' + (e ? '<button type="button" class="btn danger" id="ctSup">Retirer</button>' : "") + '<button class="btn pri">Enregistrer</button></div></form>', (z) => {
        const f = z.querySelector("#ctF"), t = (n) => f[n].value.trim(), err = (m) => { z.querySelector("#ctErr").textContent = m; };
        f.dep.onchange = () => { const r = regionDe(t("dep").toUpperCase()); if (r) f.ligue.value = r; };
        f.onsubmit = async (ev) => { ev.preventDefault(); const mail = propre(t("mail")), dep = t("dep").toUpperCase(), etat = refuse ? "oppose" : t("etat");
          if (dep && !regionDe(dep)) return err("Ce numéro de département n'existe pas."); if (mail && T.some((x) => x !== e && propre(x.mail) === mail)) return err("Cette adresse est déjà dans une autre fiche.");
          if (mail && etat !== "oppose" && K.opp.includes(mail)) return err("Cette adresse a refusé d'être contactée : on ne lui réécrit pas.");
          if (etat === "oppose" && !refuse && !(await confirmer("Ne plus écrire", "Cette adresse sera bloquée partout, même si tu la réimportes. C'est définitif.", "Ne plus écrire", true))) return;
          const o = Object.assign({ relances: 0 }, e, { id: e ? e.id : "k" + Date.now().toString(36), type: t("type"), nom: t("nom"), mail, dep, ligue: regionDe(dep) || (f.ligue.selectedIndex ? f.ligue.value : ""), source: t("source"), source_le: t("source_le"), etat, note: t("note"), le: e && e.etat === etat ? e.le || "" : etat === "a_contacter" ? "" : auj });
          A.fermerDlg(); essai(garderK([o], "Fiche enregistrée")); };
        if (e) z.querySelector("#ctSup").onclick = async () => { A.fermerDlg(); if (!(await confirmer("Retirer la fiche", "« " + esc(e.nom) + " » sort de tes contacts." + (refuse ? " Son refus reste gardé." : ""), "Retirer", true))) return;
          essai((async () => { if (K.serveur) await A.admin("contacts.retirer", { id: e.id }); K.contacts = K.contacts.filter((y) => y.id !== e.id); garderLocal(); toast("Fiche retirée", "ok"); })()); }; });
    }
    function importer() {
      A.dialogue("Importer des adresses", '<form class="dlg-f" id="ctIF"><label>Colle tes lignes ici<textarea name="t" rows="6" placeholder="Nom ; département ; adresse mail, une structure par ligne"></textarea></label><label>Ou choisis un fichier CSV<input type="file" name="fic" accept=".csv,.txt,text/csv,text/plain"></label>' + types(FK.type || "club").replace("Type<", "Type, quand la ligne ne le dit pas<") + champs({}) + '<div id="ctIA" aria-live="polite"></div><div class="dlg-actions"><button class="btn pri" disabled>Importer</button></div></form>', (z) => {
        const f = z.querySelector("#ctIF"), b = f.querySelector(".btn.pri"); let R = { L: [] };
        const voir = () => { R = lireContacts(f.t.value, { type: f.type.value, source: f.source.value.trim(), source_le: f.source_le.value }, T, K.opp); const n = R.L.length, p = R.L.filter((x) => nominatif(x.mail, x.nom)).length;
          b.disabled = !n; b.textContent = n ? "Importer " + nb1(n, "fiche") : "Importer"; z.querySelector("#ctIA").innerHTML = !f.t.value.trim() ? "" : '<p class="mut">' + [nb1(n, "nouvelle fiche", "nouvelles fiches"), R.doubles && nb1(R.doubles, "déjà connue", "déjà connues"), R.refus && nb1(R.refus, "refus respecté", "refus respectés"), R.sans && nb1(R.sans, "ligne sans adresse", "lignes sans adresse"), p && nb1(p, "adresse de personne", "adresses de personnes") + " (signalées)"].filter(Boolean).join(", ") + ".</p>" +
            (n ? '<div class="tbl"><table class="dense reste"><thead><tr><th>Structure</th><th>Type</th><th>Dép.</th></tr></thead><tbody>' + R.L.slice(0, 5).map((x) => "<tr><td><b>" + esc(x.nom) + '</b><br><span class="mut tiny">' + esc(x.mail) + "</span></td><td>" + typeK(x.type)[1] + "</td><td>" + esc(x.dep || "?") + "</td></tr>").join("") + "</tbody></table></div>" : ""); };
        f.oninput = voir; f.fic.onchange = async () => { const x = f.fic.files[0]; if (!x) return; if (x.size > 2e6) return toast("Fichier trop lourd : 2 Mo au plus", "err"); const o = await x.arrayBuffer(); try { f.t.value = new TextDecoder("utf-8", { fatal: true }).decode(o); } catch (e) { f.t.value = new TextDecoder("windows-1252").decode(o); } voir(); };   // Excel enregistre souvent ses CSV en windows-1252
        f.onsubmit = (ev) => { ev.preventDefault(); voir(); if (!R.L.length) return; A.fermerDlg(); essai(garderK(R.L, nb1(R.L.length, "fiche importée", "fiches importées"))); }; });
    }
    /** Le mail à une liste : le texte, l'aperçu, le compte exact, puis l'envoi depuis la boîte de Clément (par lots en copie cachée, ou un par un). */
    function ecrireK(liste, D0) {
      const lots = []; for (const s of new Set(D0.ok.map((x) => x.type + "|" + x.source + "|" + x.source_le))) { const G = D0.ok.filter((x) => x.type + "|" + x.source + "|" + x.source_le === s); for (let i = 0; i < G.length; i += 40) lots.push(G.slice(i, i + 40)); }   // même source et même type : la même mention vaut pour tout le lot
      const mis = [D0.refus && nb1(D0.refus, "refus", "refus"), D0.sans && D0.sans + " sans adresse", D0.source && D0.source + " sans source", D0.doubles && nb1(D0.doubles, "double")].filter(Boolean).join(", "), ex = D0.ok[0], relance = D0.ok.every((x) => x.etat === "contacte") ? 1 : 0;
      A.dialogue("Écrire à " + nb1(D0.ok.length, "destinataire"), '<form class="dlg-f ct-m">' + (mis ? '<p class="mut">Laissés de côté : ' + esc(mis) + ".</p>" : "") + (D0.perso ? '<p class="rz-def">' + nb1(D0.perso, "adresse semble", "adresses semblent") + " appartenir à une personne. Écris-lui seulement pour son rôle dans la structure.</p>" : "") +
        '<div class="filtres" role="group" aria-label="Modèle">' + MODELES_K.map((m, i) => '<button type="button" data-m="' + i + '">' + m[0] + "</button>").join("") + '</div><label>Objet<input name="objet" maxlength="150"></label><label>Message<textarea name="texte" rows="8" maxlength="3000"></textarea></label><details class="ct-ap"><summary>Voir le mail complet</summary><p class="rz-leg" id="ctAp"></p></details><h3>Envoyer depuis ta boîte mail</h3><div id="ctLots"></div></form>', (z) => {
        const f = z.querySelector("form"), faits = new Set(), objet = (x) => f.objet.value.replace(/\{structure\}/g, typeK(x.type)[3]).trim(), voir = () => { z.querySelector("#ctAp").textContent = "Objet : " + objet(ex) + "\n\n" + texteK(f.texte.value, ex, true); };
        const modele = (i) => { f.objet.value = MODELES_K[i][1]; f.texte.value = MODELES_K[i][2]; z.querySelectorAll("[data-m]").forEach((b) => b.classList.toggle("on", Number(b.dataset.m) === i)); voir(); peindre(); }; z.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => modele(Number(b.dataset.m)))); f.oninput = voir; f.objet.onchange = () => peindre(); f.onsubmit = (e) => e.preventDefault();
        const copier = async (t, quoi) => { try { await navigator.clipboard.writeText(t); toast(quoi + " dans le presse-papiers", "ok"); } catch (e) { A.dialogue("Copie à la main", '<textarea rows="10" class="ct-large">' + esc(t) + "</textarea>"); } };
        const envoye = async (L2) => { try { await garderK(L2.map((x) => Object.assign({}, x, { etat: "contacte", le: auj, relances: x.etat === "contacte" ? (Number(x.relances) || 0) + 1 : Number(x.relances) || 0 })), "Noté : " + nb1(L2.length, "envoi")); L2.forEach((x) => faits.add(x.id)); peindre(); re(); } catch (e) { toast(e.message, "err"); } };
        const peindre = () => { const seul = D0.ok.length <= 3; z.querySelector("#ctLots").innerHTML = (seul ? "" : lots.map((G, i) => { const ok = G.every((x) => faits.has(x.id)); return '<div class="ct-lot"><b>' + (lots.length > 1 ? "Lot " + (i + 1) + " : " : "") + nb1(G.length, "adresse") + '</b><small class="mut">Objet : ' + esc(objet(G[0])) + "</small>" + (ok ? badge("envoyé", "green") : '<span class="row"><button type="button" class="btn sm" data-ad="' + i + '">1. Copier les adresses</button><button type="button" class="btn sm" data-tx="' + i + '">2. Copier le message</button><button type="button" class="btn sm" data-ok="' + i + '">3. C\'est envoyé</button></span>') + "</div>"; }).join("") + '<p class="mut tiny">Colle les adresses en copie cachée (Cci), jamais dans « À » : chacun verrait les autres.</p>') +
            '<details' + (seul ? " open" : "") + '><summary>Un par un</summary>' + D0.ok.map((x) => '<div class="ct-lot"><span><b>' + esc(x.nom) + '</b><br><small class="mut">' + esc(x.mail) + "</small></span>" + (faits.has(x.id) ? badge("envoyé", "green") : '<span class="row"><a class="btn sm" data-un="' + esc(x.id) + '" href="#">Ouvrir le mail</a><button type="button" class="btn sm" data-fait="' + esc(x.id) + '">C\'est envoyé</button></span>') + "</div>").join("") + "</details>";
          const tous = (s, g) => z.querySelectorAll("[data-" + s + "]").forEach((b) => (b.onclick = () => g(b.dataset[s], b)));
          tous("ad", (i) => copier(lots[i].map((x) => x.mail).join(", "), "Adresses")); tous("tx", (i) => copier(texteK(f.texte.value, lots[i][0], false), "Message")); tous("ok", (i) => envoye(lots[i]));
          tous("un", (id, b) => { const x = D0.ok.find((y) => y.id === id); b.href = "mailto:" + encodeURIComponent(x.mail) + "?subject=" + encodeURIComponent(objet(x)) + "&body=" + encodeURIComponent(texteK(f.texte.value, x, true)); }); tous("fait", (id) => envoye(D0.ok.filter((y) => y.id === id))); };
        modele(relance); });
    }
  }
});
