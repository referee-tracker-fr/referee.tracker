/* Page « Communication › Planning » (b259, retour de Clément : « une rubrique communication pour planifier la comm, gérer les réseaux »).
   Modèle : calendrier de publications des outils comme Buffer ou Hootsuite — une liste par semaine, un canal, un statut (idée, prêt,
   programmé, publié), des filtres par canal et par statut. Rien ne publie tout seul sur un réseau : c'est un plan de travail.
   Rangement : réglage « admin.communication » du serveur (config.set) ; si le serveur ne le connaît pas encore, gardé sur cet appareil. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, confirmer } = A;
  // b281 (retour de Clément du 26/12 : « pourquoi deux plannings ? », « à quoi sert la page réseaux sociaux ? ») — UN seul planning. Les pages
  // « Réseaux sociaux », « E-mails prévus » et « WhatsApp et SMS » n'étaient que ce planning filtré : elles sont retirées. Le planning montre tout,
  // avec une couleur par type, que l'on coche ou décoche comme les agendas de Google Agenda. La page Ads devient une page de résultats (plus bas).
  const PAGES = { comm: { canaux: null, mot: "action" } };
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
  const canal = (k) => CANAUX.find((c) => c[0] === k) || [k, k, "#64748B"], statut = (k) => STATUTS.find((s) => s[0] === k) || STATUTS[0];
  let L = null, C = [], PUB = [], ENV = [], F = { canal: "", statut: "", mois: "" }, edit = null;
  let vue = localStorage.getItem("rt_admin_comm_vue") === "liste" ? "liste" : "cal", moisCal = "", jourSel = "";   // b269 : le planning s'ouvre en calendrier
  async function lire(force) {
    if (L && !force) return L;
    let serveur = null; try { const c = A.cache.config || (A.cache.config = await A.admin("config.get")); serveur = ((c.data || []).find((r) => r.cle === CLE) || {}).valeur; } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; }
    let local = null; try { local = JSON.parse(localStorage.getItem(LOCAL) || "null"); } catch (e) { local = null; }
    const src = (serveur && serveur.liste ? serveur : local) || {};
    L = (src.liste || []).filter((x) => x && x.id); C = (src.clubs || []).filter((x) => x && x.id);
    const ETATS_P = { a_valider: "idee", validee: "pret", programmee: "programme", publiee: "publie" };
    try { PUB = ((await A.sbRest("com_publications?select=id,legende,prevue_le,reseaux,etat&order=prevue_le.asc&limit=500")) || []).filter((x) => x && x.prevue_le && ETATS_P[x.etat]).map((x) => { const d = new Date(x.prevue_le);
      return { id: "pub:" + x.id, lu: true, date: d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), heure: d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }), ou: ["#compub", "Ouvrir dans Publications"], canal: (x.reseaux || [])[0] || "instagram", statut: ETATS_P[x.etat], titre: String(x.legende || "Publication").split("\n")[0].slice(0, 80), texte: (x.reseaux || []).join(", "), budget: 0 }; }); }
    catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; PUB = []; }   // table des publications pas installée : le planning marche sans elle
    // b284 — les mails aux arbitres programmés dans Envois apparaissent aussi (lecture seule : ils se gèrent dans Envois, avec leurs garde-fous)
    try { const j = A.nvMail ? await A.nvMail("etat") : null; ENV = ((j && j.programmes) || []).filter((x) => x && x.quand && !Number.isNaN(Date.parse(x.quand))).map((x) => { const d = new Date(x.quand);
      return { id: "env:" + x.id, lu: true, ou: ["#messages", "Ouvrir dans Envois"], date: d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), heure: d.toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }), canal: "mail_arbitres", statut: "programme", titre: String(x.sujet || "Mail programmé").slice(0, 80), texte: "", budget: 0 }; }); }
    catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; ENV = []; }
    return L;
  }
  async function ecrire() {
    const v = { liste: L, clubs: C }; localStorage.setItem(LOCAL, JSON.stringify(v));
    try { await A.admin("config.set", { cle: CLE, valeur: v }); A.cache.config = null; }
    catch (e) { if (!/Clé de configuration inconnue/.test(e.message)) throw e; }   // shortcut: clé pas encore créée côté serveur → gardé sur cet appareil ; ajouter la clé à config.set pour partager entre appareils
  }
  const jourIso = (d) => new Date(d).toISOString().slice(0, 10), lundi = (d) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return jourIso(x); };
  const fmtJ = (d) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
  const semaineTxt = (lu) => { const a = new Date(lu + "T12:00:00"), b = new Date(a); b.setDate(a.getDate() + 6); const auj = lundi(jourIso(Date.now()));
    return (lu === auj ? "Cette semaine" : lu === lundi(jourIso(Date.now() + 7 * 864e5)) ? "Semaine prochaine" : "Semaine du " + a.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })) + " · " + a.toLocaleDateString("fr-FR", { day: "numeric" }) + " au " + b.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); };
  A.rendus.comm = (f) => dessiner("comm", f); A.rendus.compubs = (f) => ads(f); A.rendus.comclubs = (f) => clubs(f);
  async function dessiner(page, force) {
    const P = PAGES[page], el = $("sec-" + page), re = () => dessiner(page, false); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    ["compubs", "comclubs"].forEach((p) => { $("sec-" + p).innerHTML = ""; });   // les champs du formulaire portent les mêmes id
    await lire(force); if (A.courant() !== page) return;
    // L garde tout le planning (c'est lui qu'on enregistre) ; LP = les lignes que cette page montre.
    const CAN = CANAUX, LP = L.concat(PUB, ENV).filter((x) => CAN.some((c) => c[0] === x.canal)), vu = (x) => !masq.includes(fam(x.canal)[0]);
    const auj = jourIso(Date.now()), sem = lundi(auj), finSem = jourIso(new Date(sem + "T12:00:00").getTime() + 6 * 864e5);
    const n = (f) => LP.filter(f).length, cetteSem = LP.filter((x) => x.date >= sem && x.date <= finSem && x.statut !== "publie"), prochaine = LP.filter((x) => x.date >= auj && x.statut !== "publie").sort((a, b) => a.date.localeCompare(b.date))[0];
    const V = LP.filter((x) => vu(x) && (!F.statut || x.statut === F.statut) && (!F.mois || String(x.date).slice(0, 7) === F.mois)).sort((a, b) => b.date.localeCompare(a.date));
    const semaines = [...new Set(V.map((x) => lundi(x.date)))].sort((a, b) => b.localeCompare(a));
    const opt = (liste, val) => liste.map(([k, l]) => '<option value="' + k + '"' + (k === val ? " selected" : "") + ">" + esc(l) + "</option>").join("");
    const e = edit || { date: jourSel || auj, heure: (HEURES[CAN[0][0]] || [""])[0], canal: CAN[0][0], titre: "", texte: "", lien: "", statut: "idee", budget: 0 };
    const moisC = auj.slice(0, 7), dm = new Date(auj + "T12:00:00"), moisS = jourIso(new Date(dm.getFullYear(), dm.getMonth() + 1, 15, 12)).slice(0, 7), budget = (f) => LP.filter(f).reduce((t, x) => t + (Number(x.budget) || 0), 0), eur = (v) => v.toLocaleString("fr-FR") + " €";
    const budgetMois = budget((x) => String(x.date).slice(0, 7) === moisC), tuile = (cl, v, l, s) => '<div class="tile ' + cl + '"><b>' + v + "</b><span>" + l + "</span>" + (s ? "<small>" + s + "</small>" : "") + "</div>";
    const aVenir = (x) => x.statut !== "publie" && x.date >= auj;
    // b269 (retour du 24/12 : « un vrai planning, comme un Google Agenda : je clique sur un jour, je vois ce qui est programmé »)
    const ligne = (x) => { const c = canal(x.canal), s = statut(x.statut); return '<tr data-id="' + esc(x.id) + '"' + (x.date < auj && x.statut !== "publie" ? ' class="comm-retard"' : "") + '><td class="comm-date">' + esc(fmtJ(x.date)) + (x.heure ? " · " + esc(x.heure) : "") + '</td><td><span class="comm-canal" style="--c:' + fam(x.canal)[2] + '">' + esc(c[1]) + "</span></td><td><b>" + esc(x.titre) + "</b>" + (x.texte ? '<br><span class="mut tiny">' + esc(x.texte.slice(0, 140)) + (x.texte.length > 140 ? "…" : "") + "</span>" : "") + (x.lien ? ' <a class="tiny" target="_blank" rel="noopener" href="' + esc(x.lien) + '">lien</a>' : "") + (Number(x.budget) ? " " + badge(Number(x.budget).toLocaleString("fr-FR") + " €", "gray") : "") + "</td><td>" + badge(s[1], s[2]) + '</td><td class="right">' + (x.lu ? '<a class="btn sm" href="' + x.ou[0] + '">' + x.ou[1] + "</a>" : '<button class="btn sm" data-mod="' + esc(x.id) + '">Modifier</button>' + (x.statut !== "publie" ? '<button class="btn sm" data-pub="' + esc(x.id) + '">Publié ✓</button>' : "") + '<button class="btn sm danger" data-sup="' + esc(x.id) + '">Retirer</button>') + "</td></tr>"; };
    if (!moisCal) moisCal = auj.slice(0, 7);
    const mc = moisCal.split("-").map(Number), nbJ = new Date(mc[0], mc[1], 0).getDate(), decal = (new Date(mc[0], mc[1] - 1, 1, 12).getDay() + 6) % 7, cases = [];
    for (let i = 0; i < decal; i++) cases.push(""); for (let d = 1; d <= nbJ; d++) cases.push(moisCal + "-" + String(d).padStart(2, "0")); while (cases.length % 7) cases.push("");
    const duJour = (d) => LP.filter((x) => x.date === d && vu(x) && (!F.statut || x.statut === F.statut)).sort((a, b) => (a.heure || "").localeCompare(b.heure || ""));
    const calHtml = () => '<div class="card cal"><div class="cal-nav"><button class="btn sm" data-cal="-1" aria-label="Mois précédent">‹</button><h3>' + esc(new Date(mc[0], mc[1] - 1, 1, 12).toLocaleDateString("fr-FR", { month: "long", year: "numeric" })) + '</h3><button class="btn sm" data-cal="1" aria-label="Mois suivant">›</button><button class="btn sm" data-cal="0">Aujourd\'hui</button></div>' +
      '<div class="cal-g">' + ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"].map((j) => '<div class="cal-j">' + j + "</div>").join("") + cases.map((d) => { if (!d) return '<div class="cal-c vide"></div>'; const E = duJour(d);
        return '<button type="button" class="cal-c' + (d === auj ? " auj" : "") + (d === jourSel ? " sel" : "") + '" data-jour="' + d + '" aria-label="' + esc(fmtJ(d)) + " : " + E.length + ' élément(s)"><span class="cal-n">' + Number(d.slice(8)) + "</span>" + E.slice(0, 3).map((x) => '<span class="cal-e' + (x.statut === "publie" ? " fait" : "") + '" style="--c:' + fam(x.canal)[2] + '">' + (x.heure ? esc(x.heure) + " " : "") + esc(x.titre) + "</span>").join("") + (E.length > 3 ? '<span class="cal-p">+ ' + (E.length - 3) + "</span>" : "") + "</button>"; }).join("") + "</div>" +
      (jourSel ? '<div class="cal-d"><div class="card-head"><h3>' + esc(new Date(jourSel + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })) + '</h3><button class="btn sm pri" data-ajj="' + jourSel + '">Ajouter ce jour-là</button></div>' + (duJour(jourSel).length ? '<table class="dense comm-t"><tbody>' + duJour(jourSel).map(ligne).join("") + "</tbody></table>" : '<p class="vide">Rien de prévu ce jour-là.</p>') + "</div>" : '<p class="mut tiny cal-aide">Clique sur un jour pour voir ce qui est prévu ou y ajouter quelque chose.</p>') + "</div>";
    el.innerHTML = (prochaine ? '<div class="ensuite"><div><b>Et maintenant : ' + esc(prochaine.titre) + "</b><span>" + esc(canal(prochaine.canal)[1]) + " · " + esc(fmtJ(prochaine.date)) + " · " + esc(statut(prochaine.statut)[1]) + '</span></div>' + (prochaine.lu ? '<a class="btn pri" href="' + prochaine.ou[0] + '">Ouvrir</a>' : '<button class="btn pri" data-pub="' + esc(prochaine.id) + '">Marquer publié</button>') + "</div>"
        : '<div class="ensuite ok"><div><b>Rien de prévu.</b><span>Ajoute une ' + P.mot + ' ci-dessous : un canal, une date, un titre.</span></div></div>') +
      '<div class="tiles">' + tuile(cetteSem.length ? "gold" : "", cetteSem.length, "À faire cette semaine") + tuile("", n((x) => x.statut === "idee"), "Idées") + tuile("navy", eur(budgetMois), "Budget engagé ce mois", "publicités et envois payants") + tuile("", n((x) => x.statut === "programme"), "Programmées") + tuile("green", n((x) => x.statut === "publie" && x.date >= jourIso(Date.now() - 30 * 864e5)), "Faites sur 30 jours") + "</div>" +
      (page === "comm" ? '<div class="card"><div class="card-head"><h3>L\'entonnoir</h3><span class="mut tiny">actions à venir par étape</span></div><div class="tiles comm-ent">' + ETAPES.map((e2) => tuile(e2[2], n((x) => aVenir(x) && e2[1].includes(x.canal)), e2[0], e2[1].map((k) => canal(k)[1]).slice(0, 3).join(", ") + (e2[1].length > 3 ? "…" : ""))).join("") + "</div></div>" : "") +
      '<div class="barre-liste"><div class="seg" role="group" aria-label="Affichage">' + [["cal", "Calendrier"], ["liste", "Liste"]].map((v) => '<button type="button" class="btn sm' + (vue === v[0] ? " pri" : "") + '" data-vue="' + v[0] + '">' + v[1] + "</button>").join("") + "</div>" +
        '<div class="agendas" role="group" aria-label="Types affichés">' + FAMILLES.map((f) => '<button type="button" class="agenda' + (masq.includes(f[0]) ? "" : " on") + '" data-fam="' + f[0] + '" aria-pressed="' + !masq.includes(f[0]) + '" style="--c:' + f[2] + '"><i aria-hidden="true"></i>' + esc(f[1]) + " <b>" + n((x) => fam(x.canal)[0] === f[0]) + "</b></button>").join("") + "</div></div>" +
      '<div class="barre-liste">' +
        '<div class="filtres" id="cmFs"><button type="button" data-fs="" class="' + (F.statut ? "" : "on") + '">Tous</button>' + STATUTS.map((s) => '<button type="button" data-fs="' + s[0] + '" class="' + (F.statut === s[0] ? "on" : "") + '">' + s[1] + " (" + n((x) => x.statut === s[0]) + ")</button>").join("") + '</div>' + (vue === "liste" ? '<div class="filtres" id="cmFm">' + [["", "Toutes les dates"], [moisC, "Ce mois"], [moisS, "Mois prochain"]].map((m) => '<button type="button" data-fm="' + m[0] + '" class="' + (F.mois === m[0] ? "on" : "") + '">' + m[1] + "</button>").join("") + "</div>" : "") + '<span class="sp"></span><button class="btn sm" id="cmCsv"' + (LP.length ? "" : " disabled") + ">Exporter (CSV)</button></div>" +
      (vue === "cal" ? calHtml() : (semaines.length ? semaines.map((lu) => '<div class="card sans"><div class="card-head"><h3>' + esc(semaineTxt(lu)) + '</h3></div><table class="dense comm-t"><tbody>' + V.filter((x) => lundi(x.date) === lu).sort((a, b) => a.date.localeCompare(b.date)).map(ligne).join("") + "</tbody></table></div>").join("")
        : '<p class="vide">' + (LP.length ? "Rien pour ce filtre." : "Rien de prévu ici : ajoute une première " + P.mot + ".") + "</p>")) +
      '<div class="card"><div class="card-head"><h3>' + (edit ? "Modifier" : "Ajouter une " + P.mot) + '</h3>' + (edit ? '<button class="btn sm" id="cmAnnuler">Annuler</button>' : "") + '</div><div class="comm-form">' +
        '<label class="f">Date<input type="date" id="cmDate" value="' + esc(e.date) + '"></label><label class="f">Heure<input type="time" id="cmHeure" value="' + esc(e.heure || "") + '"></label><label class="f">Canal<select id="cmCanal">' + opt(CAN, e.canal) + '</select></label><label class="f">Statut<select id="cmStatut">' + opt(STATUTS, e.statut) + "</select></label>" +
        '<p class="mut tiny comm-large" id="cmConseil"></p><label class="f comm-large">Titre<input id="cmTitre" maxlength="120" placeholder="ex. Nouveau sweat Third Team en vente" value="' + esc(e.titre) + '"></label>' +
        '<label class="f comm-large">Texte ou idée<textarea id="cmTexte" rows="3" maxlength="2000" placeholder="Le message, les visuels à prévoir, le ton…">' + esc(e.texte) + '</textarea></label>' +
        '<label class="f comm-3">Lien (facultatif)<input id="cmLien" maxlength="300" placeholder="https://…" value="' + esc(e.lien || "") + '"></label><label class="f">Budget (€)<input id="cmBudget" type="number" min="0" step="1" placeholder="0" value="' + (Number(e.budget) || "") + '"></label>' +
        '<div class="row comm-large"><button class="btn pri" id="cmOk">' + (edit ? "Enregistrer" : "Ajouter au planning") + "</button></div></div></div>" + '<p class="mut tiny">Les publications validées dans « Publications à valider » et les mails programmés dans Envois apparaissent ici tout seuls, en lecture seule. Rien d\'autre ne part de cette page : c\'est un plan de travail.</p>';
    const q = (id) => el.querySelector("#" + id);
    q("cmOk").onclick = async () => { const t = q("cmTitre").value.trim(), d = q("cmDate").value; if (!t) return toast("Donne un titre à la publication", "err"); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return toast("Choisis une date", "err");
      const o = { id: edit ? edit.id : "c" + Date.now().toString(36), date: d, heure: /^\d{2}:\d{2}$/.test(q("cmHeure").value) ? q("cmHeure").value : "", canal: q("cmCanal").value, statut: q("cmStatut").value, titre: t.slice(0, 120), texte: q("cmTexte").value.trim().slice(0, 2000), lien: q("cmLien").value.trim().slice(0, 300), budget: Math.max(0, Math.round(Number(q("cmBudget").value) || 0)) };
      if (o.lien && !/^https?:\/\//.test(o.lien)) return toast("Le lien doit commencer par https://", "err");
      const modif = !!edit; L = edit ? L.map((x) => (x.id === edit.id ? Object.assign({}, x, o) : x)) : L.concat([o]); edit = null;
      try { await ecrire(); toast(modif ? "Modifié ✓" : "Ajouté au planning ✓", "ok"); } catch (x) { toast(x.message, "err"); } re(); };
    const conseil = () => { const h = HEURES[q("cmCanal").value]; q("cmConseil").textContent = h ? "Repère pour ce canal : " + h[1] + "." : ""; }; conseil();
    q("cmCanal").onchange = () => { const h = HEURES[q("cmCanal").value]; if (h && !edit) q("cmHeure").value = h[0]; conseil(); };
    const ann = q("cmAnnuler"); if (ann) ann.onclick = () => { edit = null; re(); };
    el.querySelectorAll("[data-fam]").forEach((b) => (b.onclick = () => { const k = b.dataset.fam; masq = masq.includes(k) ? masq.filter((x) => x !== k) : masq.concat([k]); try { localStorage.setItem("rt_admin_comm_agendas", JSON.stringify(masq)); } catch (e) { /* gardé pour cette visite seulement */ } re(); }));
    el.querySelectorAll("[data-vue]").forEach((b) => (b.onclick = () => { vue = b.dataset.vue; localStorage.setItem("rt_admin_comm_vue", vue); re(); }));
    el.querySelectorAll("[data-cal]").forEach((b) => (b.onclick = () => { const k = Number(b.dataset.cal); moisCal = k ? jourIso(new Date(mc[0], mc[1] - 1 + k, 15, 12)).slice(0, 7) : auj.slice(0, 7); if (!k) jourSel = auj; re(); }));
    el.querySelectorAll("[data-jour]").forEach((b) => (b.onclick = () => { jourSel = jourSel === b.dataset.jour ? "" : b.dataset.jour; re(); }));
    el.querySelectorAll("[data-ajj]").forEach((b) => (b.onclick = () => { q("cmDate").value = b.dataset.ajj; q("cmTitre").focus(); q("cmTitre").scrollIntoView({ block: "center" }); }));
    el.querySelectorAll("[data-fs]").forEach((b) => (b.onclick = () => { F.statut = b.dataset.fs; re(); }));
    el.querySelectorAll("[data-mod]").forEach((b) => (b.onclick = () => { edit = L.find((x) => x.id === b.dataset.mod) || null; re(); el.scrollIntoView({ block: "start" }); }));
    el.querySelectorAll("[data-pub]").forEach((b) => (b.onclick = async () => { L = L.map((x) => (x.id === b.dataset.pub ? Object.assign({}, x, { statut: "publie" }) : x)); try { await ecrire(); toast("Marquée publiée ✓", "ok"); } catch (x) { toast(x.message, "err"); } re(); }));
    el.querySelectorAll("[data-sup]").forEach((b) => (b.onclick = async () => { const x = L.find((y) => y.id === b.dataset.sup); if (!x || !(await confirmer("Retirer du planning", "« " + esc(x.titre) + " » disparaît du planning.", "Retirer", true))) return; L = L.filter((y) => y.id !== x.id); try { await ecrire(); } catch (z) { toast(z.message, "err"); } re(); }));
    el.querySelectorAll("[data-fm]").forEach((b) => (b.onclick = () => { F.mois = b.dataset.fm; re(); }));
    q("cmCsv").onclick = () => A.csv([["Date", "Heure", "Canal", "Titre", "Texte", "Lien", "Budget (€)", "Statut"]].concat(LP.slice().sort((a, b) => a.date.localeCompare(b.date)).map((x) => [x.date, x.heure || "", canal(x.canal)[1], x.titre, x.texte || "", x.lien || "", Number(x.budget) || 0, statut(x.statut)[1]])), "planning-" + page);
  }

  // ---------- b269 — Clubs : la prospection (retour du 24/12 : « ce n'est pas ce que je t'ai dit ») ----------
  // Ce que Clément a dicté le 23/12 : écrire aux clubs (mail, flyer, courrier) pour qu'ils parlent des outils à leurs arbitres.
  // Donc un carnet de clubs avec où on en est pour chacun, et le message type. Rien ne part d'ici : on copie le message ou on ouvre son logiciel de mail.
  const ETATS_C = [["a_contacter", "À contacter", "gray"], ["contacte", "Contacté", "blue"], ["repondu", "A répondu", "orange"], ["relais", "En parle à ses arbitres", "green"]];
  const MOYENS_C = [["mail", "Mail"], ["flyer", "Flyer"], ["courrier", "Courrier"], ["place", "Sur place"]];
  const MSG_CLUB = "Bonjour,\n\nNous accompagnons les arbitres et les officiels de table de basket avec trois outils : Referee Tracker (le suivi des matchs et des indemnités), OTM Tracker (la même chose pour la table de marque) et REF CLIPS (le travail vidéo).\n\nNous aimerions mettre en avant les arbitres de votre club et travailler avec eux. Pour les aider, il suffit de leur en parler : tout est expliqué sur www.referee-tracker.fr.\n\nMerci beaucoup, et bonne saison.";
  let editC = null, filtreC = "";
  // ---------- b281 (retour du 26/12 : « la page Ads n'est pas du tout bien, je veux des stats sur les ads prises ») ----------
  // Une campagne = une ligne du planning sur un canal « publicité », avec ce qu'elle a coûté et rapporté : dépensé, affichages, clics, résultats
  // (inscriptions ou ventes). Les chiffres clés viennent de là : taux de clic, coût par clic, coût par résultat, par campagne et par plateforme.
  // shortcut: résultats tapés à la main (copiés du gestionnaire de publicités), à remplacer par une lecture automatique quand les comptes Meta, TikTok et Google Ads seront reliés.
  const PLATEFORMES = [["pub_meta", "Instagram / Facebook"], ["pub_tiktok", "TikTok"], ["pub_google", "Google ou Bing"]];
  const nb = (v) => Math.max(0, Number(v) || 0);
  /** Chiffres d'un groupe de campagnes. Les rapports valent null quand le diviseur est à zéro (on affiche « — », pas 0). */
  function chiffresAds(K) {
    const t = { n: K.length, budget: 0, depense: 0, impressions: 0, clics: 0, resultats: 0 };
    K.forEach((x) => { t.budget += nb(x.budget); t.depense += nb(x.depense); t.impressions += nb(x.impressions); t.clics += nb(x.clics); t.resultats += nb(x.resultats); });
    t.ctr = t.impressions ? (t.clics / t.impressions) * 100 : null; t.cpc = t.clics ? t.depense / t.clics : null; t.cpr = t.resultats ? t.depense / t.resultats : null;
    return t;
  }
  A.comm = { chiffresAds };   // lu par tests/comm.test.js
  let adsAn = "";
  async function ads(force) {
    const el = $("sec-compubs"), re = () => ads(false); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    ["comm", "comclubs"].forEach((p) => { $("sec-" + p).innerHTML = ""; });
    await lire(force); if (A.courant() !== "compubs") return;
    const auj = jourIso(Date.now()), tous = L.filter((x) => PLATEFORMES.some((p) => p[0] === x.canal)), ans = [...new Set(tous.map((x) => String(x.date).slice(0, 4)).concat([auj.slice(0, 4)]))].sort().reverse();
    if (!ans.includes(adsAn)) adsAn = auj.slice(0, 4);
    const K = tous.filter((x) => String(x.date).slice(0, 4) === adsAn).sort((a, b) => b.date.localeCompare(a.date)), T = chiffresAds(K);
    const eur = (v) => (v == null ? "—" : v.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €"), ent = (v) => Math.round(v).toLocaleString("fr-FR"), pct = (v) => (v == null ? "—" : v.toFixed(1).replace(".", ",") + " %");
    const tuile = (cl, v, l, s2) => '<div class="tile ' + cl + '"><b>' + v + "</b><span>" + l + "</span>" + (s2 ? "<small>" + s2 + "</small>" : "") + "</div>";
    const num = (v) => '<td class="num right">' + v + "</td>", sans = K.filter((x) => x.date <= auj && !nb(x.depense) && !nb(x.impressions)).length;
    const ligneT = (nom, c, gras) => "<tr><td>" + (gras ? "<b>" + esc(nom) + "</b>" : esc(nom)) + "</td>" + num(c.n) + num(eur(c.budget)) + num(eur(c.depense)) + num(ent(c.impressions)) + num(ent(c.clics)) + num(pct(c.ctr)) + num(eur(c.cpc)) + num(ent(c.resultats)) + num(eur(c.cpr)) + "</tr>";
    el.innerHTML = '<div class="barre-liste"><label class="chk">Année <select id="adAn">' + ans.map((a) => "<option" + (a === adsAn ? " selected" : "") + ">" + a + "</option>").join("") + '</select></label><span class="sp"></span><button class="btn sm" id="adCsv"' + (K.length ? "" : " disabled") + '>Exporter (CSV)</button><a class="btn sm" href="#comm">Voir dans le planning</a></div>' +
      (sans ? '<div class="ensuite"><div><b>' + sans + " campagne(s) passée(s) sans résultats.</b><span>Copie les chiffres depuis le gestionnaire de publicités : bouton « Résultats » sur la ligne.</span></div></div>" : "") +
      '<div class="tiles">' + tuile("navy", eur(T.depense), "Dépensé en " + adsAn, "sur " + eur(T.budget) + " prévus") + tuile("", ent(T.impressions), "Affichages") + tuile("", ent(T.clics), "Clics", "taux de clic " + pct(T.ctr)) + tuile("gold", eur(T.cpc), "Coût par clic") + tuile("green", ent(T.resultats), "Résultats", "inscriptions ou ventes") + tuile(T.cpr != null ? "green" : "", eur(T.cpr), "Coût par résultat") + "</div>" +
      '<div class="card sans"><div class="card-head"><h3>Par plateforme</h3><span class="sub">' + adsAn + '</span></div><div class="tbl"><table class="dense"><thead><tr><th>Plateforme</th><th class="right">Campagnes</th><th class="right">Budget</th><th class="right">Dépensé</th><th class="right">Affichages</th><th class="right">Clics</th><th class="right">Taux de clic</th><th class="right">Coût par clic</th><th class="right">Résultats</th><th class="right">Coût par résultat</th></tr></thead><tbody>' +
        PLATEFORMES.map((p) => ligneT(p[1], chiffresAds(K.filter((x) => x.canal === p[0])))).join("") + ligneT("Total", T, true) + "</tbody></table></div></div>" +
      '<div class="card sans"><div class="card-head"><h3>Campagnes</h3><span class="sub">' + K.length + " en " + adsAn + '</span></div>' + (K.length ? '<div class="tbl"><table class="dense"><thead><tr><th>Date</th><th>Campagne</th><th>Plateforme</th><th class="right">Budget</th><th class="right">Dépensé</th><th class="right">Affichages</th><th class="right">Clics</th><th class="right">Coût par clic</th><th class="right">Résultats</th><th class="right">Coût par résultat</th><th></th></tr></thead><tbody>' +
        K.map((x) => { const c = chiffresAds([x]); return '<tr><td class="comm-date">' + esc(fmtJ(x.date)) + "</td><td><b>" + esc(x.titre) + "</b> " + badge(statut(x.statut)[1], statut(x.statut)[2]) + "</td><td>" + esc((PLATEFORMES.find((p) => p[0] === x.canal) || ["", x.canal])[1]) + "</td>" + num(eur(c.budget)) + num(eur(c.depense)) + num(ent(c.impressions)) + num(ent(c.clics)) + num(eur(c.cpc)) + num(ent(c.resultats)) + num(eur(c.cpr)) + '<td class="right"><button class="btn sm pri" data-res="' + esc(x.id) + '">Résultats</button></td></tr>'; }).join("") + "</tbody></table></div>"
        : '<p class="vide">Aucune campagne en ' + adsAn + ". Ajoute la première ci-dessous.</p>") + "</div>" +
      '<div class="card"><div class="card-head"><h3>Nouvelle campagne</h3></div><form class="comm-form" id="adF"><label class="f">Début<input type="date" name="date" required value="' + auj + '"></label><label class="f">Plateforme<select name="canal">' + PLATEFORMES.map((p) => '<option value="' + p[0] + '">' + esc(p[1]) + "</option>").join("") + '</select></label><label class="f comm-large">Nom de la campagne<input name="titre" required maxlength="120" placeholder="ex. Lancement boutique, arbitres du Grand Est"></label><label class="f">Budget prévu (€)<input name="budget" type="number" min="0" step="1" placeholder="0"></label><div class="row comm-large"><button class="btn pri">Ajouter la campagne</button></div></form></div>' +
      '<p class="mut tiny">Les résultats se tapent à la main pour l\'instant : les comptes Meta, TikTok et Google Ads ne sont pas reliés à l\'admin. « Résultats » = ce que tu veux obtenir de la campagne (inscriptions, ventes) ; prends toujours le même pour pouvoir comparer.</p>';
    el.querySelector("#adAn").onchange = (e) => { adsAn = e.target.value; re(); };
    el.querySelector("#adCsv").onclick = () => A.csv([["Date", "Campagne", "Plateforme", "Statut", "Budget (€)", "Dépensé (€)", "Affichages", "Clics", "Résultats"]].concat(K.map((x) => [x.date, x.titre, (PLATEFORMES.find((p) => p[0] === x.canal) || ["", x.canal])[1], statut(x.statut)[1], nb(x.budget), nb(x.depense), nb(x.impressions), nb(x.clics), nb(x.resultats)])), "ads-" + adsAn);
    const f = el.querySelector("#adF");
    f.onsubmit = async (e) => { e.preventDefault(); const t = f.titre.value.trim(); if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(f.date.value)) return toast("Il manque le nom ou la date", "err");
      L = L.concat([{ id: "c" + Date.now().toString(36), date: f.date.value, heure: "", canal: f.canal.value, statut: f.date.value > auj ? "programme" : "publie", titre: t.slice(0, 120), texte: "", lien: "", budget: Math.round(nb(f.budget.value)) }]);
      try { await ecrire(); toast("Campagne ajoutée ✓", "ok"); } catch (x) { toast(x.message, "err"); } adsAn = f.date.value.slice(0, 4); re(); };
    el.querySelectorAll("[data-res]").forEach((b) => (b.onclick = () => { const x = L.find((y) => y.id === b.dataset.res); if (!x) return;
      const ch = (n2, l, v, pas) => "<label>" + l + ' <input name="' + n2 + '" type="number" min="0" step="' + pas + '" inputmode="decimal" value="' + (nb(v) || "") + '"></label>';
      A.dialogue("Résultats : " + x.titre, '<form class="dlg-f" id="adR">' + ch("depense", "Dépensé (€)", x.depense, "0.01") + ch("impressions", "Affichages", x.impressions, "1") + ch("clics", "Clics", x.clics, "1") + ch("resultats", "Résultats (inscriptions ou ventes)", x.resultats, "1") + '<p class="mut tiny">À copier depuis le gestionnaire de publicités de la plateforme.</p><div class="row"><button class="btn pri">Enregistrer</button></div></form>', (z) => {
        const g = z.querySelector("#adR");
        g.onsubmit = async (e) => { e.preventDefault(); const o = Object.assign({}, x, { depense: Math.round(nb(g.depense.value) * 100) / 100, impressions: Math.round(nb(g.impressions.value)), clics: Math.round(nb(g.clics.value)), resultats: Math.round(nb(g.resultats.value)) });
          if (o.clics > o.impressions && o.impressions) return toast("Plus de clics que d'affichages : vérifie les deux chiffres", "err");
          L = L.map((y) => (y.id === x.id ? o : y)); try { await ecrire(); A.fermerDlg(); toast("Résultats enregistrés ✓", "ok"); } catch (er) { toast(er.message, "err"); } re(); };
      }); }));
  }
  // ---------- b282 — Communication › E-mails (demandes de Clément des 23 et 24/12 : « emailing en entonnoir », « un assistant où j'écris ce que je veux ») ----------
  // Trois choses sur une page, sans rien dupliquer : 1. écrire en une phrase ce qu'on veut envoyer (l'IA prépare, l'envoi se valide dans Envois, avec ses
  // garde-fous) ; 2. l'entonnoir : les mails automatiques rangés par étape, en simple lecture (ils se règlent dans Automatismes) ; 3. les résultats.
  const ENTONNOIR = [["Accueillir", "de la demande d'inscription au compte prêt", /futur inscrit|nouvel inscrit|nouveaux inscrits/], ["Abonner", "l'essai, puis l'abonnement", /abonn|essai/], ["Vendre en boutique", "de la commande à la livraison", /client/], ["Fidéliser", "les arbitres déjà là", /./]];
  /** Mails automatiques par étape : [{ nom, sous, L: [{ n, k (on | off | panne | creer…) }] }]. Les mails « pour toi » ne sont pas de la communication. */
  function entonnoirMails(catalogue, etat) {
    const M = (catalogue || []).filter((a) => a.c === "mail" && a.a !== "toi"), pris = new Set();
    return ENTONNOIR.map(([nom, sous, re]) => ({ nom, sous, L: M.filter((a) => !pris.has(a.id) && re.test(a.a || "") && pris.add(a.id)).map((a) => ({ n: a.n, k: etat(a) })) }));
  }
  A.comm.entonnoirMails = entonnoirMails;
  A.SECTIONS.commails = "E-mails";
  A.rendus.commails = async function (force) {
    const el = $("sec-commails"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let E = null; try { E = A.autos && A.autos.charger ? await A.autos.charger(!!force) : null; } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; E = null; }
    await lire(force); if (A.courant() !== "commails") return;
    const now = Date.now(), auj = jourIso(now), G = A.autos ? entonnoirMails(A.autos.CATALOGUE, (a) => (E ? A.autos.etatDe(a, E, now).k : "inconnu")) : [];
    const prevus = L.filter((x) => fam(x.canal)[0] === "mails" && x.statut !== "publie" && x.date >= auj).sort((a, b) => a.date.localeCompare(b.date));
    const pt = { on: "green", panne: "red" }, mot = { on: "allumé", off: "éteint", panne: "en panne", creer: "à créer", attente: "pas en service", verifier: "à vérifier", inconnu: "état inconnu" };
    const li = (x) => '<li><i class="sema ' + (pt[x.k] || "gray") + '" aria-hidden="true"></i><span>' + esc(x.n) + "</span><small>" + (mot[x.k] || "toujours actif") + "</small></li>";
    el.innerHTML = '<div class="card ms-chat"><label class="f" for="emDem"><b>✦ Dis ce que tu veux envoyer</b></label><div class="ms-chat-l"><textarea id="emDem" rows="2" maxlength="1500" placeholder="Ex. : préviens les arbitres du Grand Est que la boutique ouvre lundi, par mail"></textarea><button class="btn pri" id="emGo">Préparer le mail</button></div>' +
        '<p class="mut tiny">L\'IA choisit les destinataires et écrit le texte ; tu relis et tu envoies dans Envois. Rien ne part d\'ici.</p></div>' +
      '<div class="card"><div class="card-head"><h3>L\'entonnoir des e-mails</h3><span class="sub">les mails qui partent tout seuls, étape par étape</span><a class="btn sm" href="#auto">Les régler dans Automatismes ›</a></div><div class="em-ent">' +
        G.map((g) => { const c = (k) => g.L.filter((x) => x.k === k).length; return '<section><h4>' + esc(g.nom) + ' <small>' + esc(g.sous) + '</small></h4><p class="em-n"><b>' + c("on") + "</b> allumé(s) · " + (g.L.length - c("on")) + " à l'arrêt ou à créer</p><ul>" +
          g.L.slice(0, 7).map(li).join("") + "</ul>" + (g.L.length > 7 ? '<details><summary class="tiny">' + (g.L.length - 7) + " autres</summary><ul>" + g.L.slice(7).map(li).join("") + "</ul></details>" : "") + "</section>"; }).join("") + "</div></div>" +
      '<div class="card sans"><div class="card-head"><h3>E-mails prévus au planning</h3><span class="sub">' + prevus.length + ' à venir</span><a class="btn sm" href="#comm">Ouvrir le planning ›</a></div>' + (prevus.length ? '<table class="dense comm-t"><tbody>' +
        prevus.slice(0, 8).map((x) => '<tr><td class="comm-date">' + esc(fmtJ(x.date)) + '</td><td><span class="comm-canal" style="--c:' + fam(x.canal)[2] + '">' + esc(canal(x.canal)[1]) + "</span></td><td><b>" + esc(x.titre) + "</b></td><td>" + badge(statut(x.statut)[1], statut(x.statut)[2]) + "</td></tr>").join("") + "</tbody></table>"
        : '<p class="vide">Aucun e-mail prévu. Ajoute-le dans le planning, type « E-mails ».</p>') + "</div>" +
      '<div id="emStats"></div>';
    el.querySelector("#emGo").onclick = () => { const t = el.querySelector("#emDem").value.trim(); if (t.length < 8) return toast("Écris ce que tu veux envoyer, en une phrase", "err");
      try { sessionStorage.setItem("rt_msg_demande", t); } catch (e) { return toast("Ton navigateur refuse de garder la phrase : écris-la directement dans Envois", "err"); } location.hash = "#messages"; };
    if (A.statsMailsCarte) A.statsMailsCarte(el.querySelector("#emStats"));
  };
  async function clubs(force) {
    const el = $("sec-comclubs"), re = () => clubs(false); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    ["comm", "compubs"].forEach((p) => { $("sec-" + p).innerHTML = ""; });
    await lire(force); if (A.courant() !== "comclubs") return;
    const etat = (k) => ETATS_C.find((s) => s[0] === k) || ETATS_C[0], n = (k) => C.filter((x) => x.etat === k).length, opt = (liste, val) => liste.map(([k, l]) => '<option value="' + k + '"' + (k === val ? " selected" : "") + ">" + esc(l) + "</option>").join("");
    const e = editC || { nom: "", lieu: "", contact: "", moyen: "mail", etat: "a_contacter", note: "" }, V = C.filter((x) => !filtreC || x.etat === filtreC).sort((a, b) => a.nom.localeCompare(b.nom));
    const sauver = async (msg) => { try { await ecrire(); if (msg) toast(msg, "ok"); } catch (x) { toast(x.message, "err"); } re(); };
    el.innerHTML = '<div class="tiles"><div class="tile navy"><b>' + C.length + '</b><span>Clubs suivis</span></div><div class="tile ' + (n("a_contacter") ? "gold" : "") + '"><b>' + n("a_contacter") + '</b><span>À contacter</span></div><div class="tile"><b>' + (n("contacte") + n("repondu")) + '</b><span>Contactés</span></div><div class="tile green"><b>' + n("relais") + "</b><span>En parlent à leurs arbitres</span></div></div>" +
      '<details class="card pa-det"><summary><b>Le message aux clubs</b> <span class="mut tiny">à copier dans un mail ou sur un flyer</span></summary><textarea id="clMsg" rows="9" aria-label="Message aux clubs">' + esc(MSG_CLUB) + '</textarea><div class="row" style="margin-top:8px"><button class="btn" id="clCopier">Copier le message</button></div></details>' +
      '<div class="card"><div class="card-head"><h3>' + (editC ? "Modifier le club" : "Ajouter un club") + "</h3>" + (editC ? '<button class="btn sm" id="clAnnuler">Annuler</button>' : "") + '</div><div class="comm-form">' +
        '<label class="f comm-3">Club<input id="clNom" maxlength="80" placeholder="ex. BC Strasbourg Nord" value="' + esc(e.nom) + '"></label><label class="f">Ville ou comité<input id="clLieu" maxlength="60" value="' + esc(e.lieu || "") + '"></label>' +
        '<label class="f comm-3">Contact (mail ou adresse)<input id="clContact" maxlength="160" value="' + esc(e.contact || "") + '"></label><label class="f">Moyen<select id="clMoyen">' + opt(MOYENS_C, e.moyen) + '</select></label>' +
        '<label class="f">Où on en est<select id="clEtat">' + opt(ETATS_C, e.etat) + '</select></label><label class="f comm-3">Note<input id="clNote" maxlength="200" value="' + esc(e.note || "") + '"></label>' +
        '<div class="row comm-large"><button class="btn pri" id="clOk">' + (editC ? "Enregistrer" : "Ajouter le club") + "</button></div></div></div>" +
      '<div class="barre-liste"><div class="filtres"><button type="button" data-fe="" class="' + (filtreC ? "" : "on") + '">Tous (' + C.length + ")</button>" + ETATS_C.map((s) => '<button type="button" data-fe="' + s[0] + '" class="' + (filtreC === s[0] ? "on" : "") + '">' + s[1] + " (" + n(s[0]) + ")</button>").join("") + '</div><span class="sp"></span><button class="btn sm" id="clCsv"' + (C.length ? "" : " disabled") + ">Exporter (CSV)</button></div>" +
      (V.length ? '<div class="card sans"><div class="tbl"><table><thead><tr><th>Club</th><th>Contact</th><th>Moyen</th><th>Où on en est</th><th>Dernière action</th><th></th></tr></thead><tbody>' + V.map((x) => { const s = etat(x.etat), mail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x.contact || "");
          return "<tr><td><b>" + esc(x.nom) + "</b>" + (x.lieu ? '<br><span class="mut tiny">' + esc(x.lieu) + "</span>" : "") + (x.note ? '<br><span class="mut tiny">' + esc(x.note) + "</span>" : "") + "</td><td>" + (mail ? '<a href="mailto:' + esc(x.contact) + "?subject=" + encodeURIComponent("Les arbitres de votre club") + "&body=" + encodeURIComponent(MSG_CLUB) + '">' + esc(x.contact) + "</a>" : esc(x.contact || "—")) + "</td><td>" + esc((MOYENS_C.find((m) => m[0] === x.moyen) || ["", "—"])[1]) + "</td><td>" + badge(s[1], s[2]) + '</td><td class="nw">' + (x.le ? esc(new Date(x.le + "T12:00:00").toLocaleDateString("fr-FR")) : "—") + '</td><td class="right">' + (x.etat === "a_contacter" ? '<button class="btn sm" data-cfait="' + esc(x.id) + '">Contacté ✓</button>' : "") + '<button class="btn sm" data-cmod="' + esc(x.id) + '">Modifier</button><button class="btn sm danger" data-csup="' + esc(x.id) + '">Retirer</button></td></tr>'; }).join("") + "</tbody></table></div></div>"
        : '<p class="vide">' + (C.length ? "Aucun club à cette étape." : "Aucun club pour l'instant : ajoute le premier ci-dessus.") + "</p>");
    const q = (id) => el.querySelector("#" + id), auj = jourIso(Date.now());
    q("clCopier").onclick = async () => { try { await navigator.clipboard.writeText(q("clMsg").value); toast("Message copié", "ok"); } catch (x) { q("clMsg").select(); toast("Sélectionné : fais Copier", "ok"); } };
    q("clOk").onclick = () => { const nom = q("clNom").value.trim(); if (!nom) return toast("Donne le nom du club", "err");
      const o = { id: editC ? editC.id : "k" + Date.now().toString(36), nom: nom.slice(0, 80), lieu: q("clLieu").value.trim().slice(0, 60), contact: q("clContact").value.trim().slice(0, 160), moyen: q("clMoyen").value, etat: q("clEtat").value, note: q("clNote").value.trim().slice(0, 200), le: editC && editC.etat === q("clEtat").value ? editC.le || "" : q("clEtat").value === "a_contacter" ? "" : auj };
      const modif = !!editC; C = editC ? C.map((x) => (x.id === editC.id ? o : x)) : C.concat([o]); editC = null; sauver(modif ? "Club modifié ✓" : "Club ajouté ✓"); };
    const ann = q("clAnnuler"); if (ann) ann.onclick = () => { editC = null; re(); };
    el.querySelectorAll("[data-fe]").forEach((b) => (b.onclick = () => { filtreC = b.dataset.fe; re(); }));
    el.querySelectorAll("[data-cmod]").forEach((b) => (b.onclick = () => { editC = C.find((x) => x.id === b.dataset.cmod) || null; re(); el.scrollIntoView({ block: "start" }); }));
    el.querySelectorAll("[data-cfait]").forEach((b) => (b.onclick = () => { C = C.map((x) => (x.id === b.dataset.cfait ? Object.assign({}, x, { etat: "contacte", le: auj }) : x)); sauver("Noté : contacté aujourd'hui"); }));
    el.querySelectorAll("[data-csup]").forEach((b) => (b.onclick = async () => { const x = C.find((y) => y.id === b.dataset.csup); if (!x || !(await confirmer("Retirer le club", "« " + esc(x.nom) + " » sort de la liste.", "Retirer", true))) return; C = C.filter((y) => y.id !== x.id); sauver(); }));
    q("clCsv").onclick = () => A.csv([["Club", "Ville ou comité", "Contact", "Moyen", "Où on en est", "Dernière action", "Note"]].concat(C.map((x) => [x.nom, x.lieu || "", x.contact || "", (MOYENS_C.find((m) => m[0] === x.moyen) || ["", ""])[1], etat(x.etat)[1], x.le || "", x.note || ""])), "clubs");
  }
});
