/* Page « Communication › Planning » (b259, retour de Clément : « une rubrique communication pour planifier la comm, gérer les réseaux »).
   Modèle : calendrier de publications des outils comme Buffer ou Hootsuite — une liste par semaine, un canal, un statut (idée, prêt,
   programmé, publié), des filtres par canal et par statut. Rien ne publie tout seul sur un réseau : c'est un plan de travail.
   Rangement : réglage « admin.communication » du serveur (config.set) ; si le serveur ne le connaît pas encore, gardé sur cet appareil. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, confirmer } = A;
  // b268 — cinq pages, un seul rendu : la page choisit les canaux qu'elle montre (null = tous).
  const PAGES = {
    comm: { canaux: null, mot: "publication" },
    comreseaux: { canaux: ["instagram", "facebook", "linkedin", "tiktok"], mot: "publication",
      note: "Rien ne se publie tout seul pour l'instant : la publication automatique demande un accès développeur à chaque réseau (Instagram et Facebook, LinkedIn, TikTok). En attendant, le planning te dit quoi poster et quand." },
    compubs: { canaux: ["pub_meta", "pub_tiktok", "pub_google"], mot: "campagne",
      note: "Le budget noté ici est celui que tu prévois. Les dépenses réelles restent à lire chez Meta, TikTok et Google tant que leurs comptes publicitaires ne sont pas reliés." },
    commails: { canaux: ["mail_arbitres", "mail_clients", "app"], mot: "envoi",
      note: "Ici on prévoit. Aucun mail ne part de cette page : les envois aux arbitres se font dans Referee Tracker > Envois, les mails automatiques se règlent dans le Centre de contrôle." },
    comclubs: { canaux: ["clubs", "whatsapp"], mot: "action",
      note: "Courriers, flyers et mails aux clubs, messages WhatsApp pour les grosses annonces : à garder rares pour ne pas lasser." }
  };
  A.SECTIONS.comm = "Planning de communication"; A.SECTIONS.comreseaux = "Réseaux sociaux"; A.SECTIONS.compubs = "Publicités"; A.SECTIONS.commails = "E-mails et messages dans l'app"; A.SECTIONS.comclubs = "Clubs et terrain";
  // L'entonnoir : chaque canal sert une étape. Faire connaître → faire essayer ou acheter → fidéliser.
  const ETAPES = [["Faire connaître", ["instagram", "facebook", "linkedin", "tiktok", "pub_meta", "pub_tiktok", "pub_google"], "navy"], ["Faire essayer ou acheter", ["site", "mail_clients", "clubs"], "gold"], ["Fidéliser", ["mail_arbitres", "app", "whatsapp"], "green"]];
  const CLE = "admin.communication", LOCAL = "rt_admin_comm";
  const CANAUX = [["instagram", "Instagram", "#E1306C"], ["facebook", "Facebook", "#1877F2"], ["linkedin", "LinkedIn", "#0A66C2"], ["tiktok", "TikTok", "#111111"], ["site", "Site web", "#0F766E"], ["mail_arbitres", "Mail aux arbitres", "#257de0"], ["mail_clients", "Mail aux clients", "#B45309"], ["app", "Bandeau dans l'app", "#7C3AED"],
    // b266 — la communication en entonnoir : réseaux, publicités, e-mails, clubs, WhatsApp dans le même planning, avec un budget par ligne
    ["pub_meta", "Publicité Instagram / Facebook", "#C13584"], ["pub_tiktok", "Publicité TikTok", "#333333"], ["pub_google", "Publicité Google ou Bing", "#1A73E8"], ["clubs", "Courrier ou mail aux clubs", "#0B1F3B"], ["whatsapp", "WhatsApp", "#128C7E"]];
  // Repères tirés des études Sprout Social et Hootsuite (monde, pas France) : à ajuster avec nos propres statistiques.
  const HEURES = { instagram: ["12:00", "lundi à jeudi, entre 10 h et 15 h"], facebook: ["09:00", "mardi et mercredi, le matin"], linkedin: ["10:00", "mardi et mercredi, vers 10 h"], tiktok: ["18:00", "mercredi et jeudi, de midi au début de soirée"], mail_arbitres: ["18:30", "en semaine, en fin de journée"], mail_clients: ["10:00", "en semaine, le matin"] };
  const STATUTS = [["idee", "Idée", "gray"], ["pret", "Prêt", "blue"], ["programme", "Programmé", "orange"], ["publie", "Publié", "green"]];
  const canal = (k) => CANAUX.find((c) => c[0] === k) || [k, k, "#64748B"], statut = (k) => STATUTS.find((s) => s[0] === k) || STATUTS[0];
  let L = null, F = { canal: "", statut: "", mois: "" }, edit = null;
  async function lire(force) {
    if (L && !force) return L;
    let serveur = null; try { const c = A.cache.config || (A.cache.config = await A.admin("config.get")); serveur = ((c.data || []).find((r) => r.cle === CLE) || {}).valeur; } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; }
    let local = null; try { local = JSON.parse(localStorage.getItem(LOCAL) || "null"); } catch (e) { local = null; }
    L = ((serveur && serveur.liste) || (local && local.liste) || []).filter((x) => x && x.id); return L;
  }
  async function ecrire() {
    const v = { liste: L }; localStorage.setItem(LOCAL, JSON.stringify(v));
    try { await A.admin("config.set", { cle: CLE, valeur: v }); A.cache.config = null; }
    catch (e) { if (!/Clé de configuration inconnue/.test(e.message)) throw e; }   // shortcut: clé pas encore créée côté serveur → gardé sur cet appareil ; ajouter la clé à config.set pour partager entre appareils
  }
  const jourIso = (d) => new Date(d).toISOString().slice(0, 10), lundi = (d) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return jourIso(x); };
  const fmtJ = (d) => new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
  const semaineTxt = (lu) => { const a = new Date(lu + "T12:00:00"), b = new Date(a); b.setDate(a.getDate() + 6); const auj = lundi(jourIso(Date.now()));
    return (lu === auj ? "Cette semaine" : lu === lundi(jourIso(Date.now() + 7 * 864e5)) ? "Semaine prochaine" : "Semaine du " + a.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })) + " · " + a.toLocaleDateString("fr-FR", { day: "numeric" }) + " au " + b.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); };
  A.rendus.comm = (f) => dessiner("comm", f); A.rendus.comreseaux = (f) => dessiner("comreseaux", f); A.rendus.compubs = (f) => dessiner("compubs", f); A.rendus.commails = (f) => dessiner("commails", f); A.rendus.comclubs = (f) => dessiner("comclubs", f);
  async function dessiner(page, force) {
    const P = PAGES[page], el = $("sec-" + page), re = () => dessiner(page, false); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    Object.keys(PAGES).forEach((p) => { if (p !== page) $("sec-" + p).innerHTML = ""; });   // les champs du formulaire portent les mêmes id
    await lire(force); if (A.courant() !== page) return;
    // L garde tout le planning (c'est lui qu'on enregistre) ; LP = les lignes que cette page montre.
    const CAN = P.canaux ? CANAUX.filter((c) => P.canaux.includes(c[0])) : CANAUX, LP = L.filter((x) => CAN.some((c) => c[0] === x.canal));
    if (F.canal && !CAN.some((c) => c[0] === F.canal)) F.canal = "";
    const auj = jourIso(Date.now()), sem = lundi(auj), finSem = jourIso(new Date(sem + "T12:00:00").getTime() + 6 * 864e5);
    const n = (f) => LP.filter(f).length, cetteSem = LP.filter((x) => x.date >= sem && x.date <= finSem && x.statut !== "publie"), prochaine = LP.filter((x) => x.date >= auj && x.statut !== "publie").sort((a, b) => a.date.localeCompare(b.date))[0];
    const V = LP.filter((x) => (!F.canal || x.canal === F.canal) && (!F.statut || x.statut === F.statut) && (!F.mois || String(x.date).slice(0, 7) === F.mois)).sort((a, b) => b.date.localeCompare(a.date));
    const semaines = [...new Set(V.map((x) => lundi(x.date)))].sort((a, b) => b.localeCompare(a));
    const opt = (liste, val) => liste.map(([k, l]) => '<option value="' + k + '"' + (k === val ? " selected" : "") + ">" + esc(l) + "</option>").join("");
    const e = edit || { date: auj, heure: (HEURES[CAN[0][0]] || [""])[0], canal: CAN[0][0], titre: "", texte: "", lien: "", statut: "idee", budget: 0 };
    const moisC = auj.slice(0, 7), dm = new Date(auj + "T12:00:00"), moisS = jourIso(new Date(dm.getFullYear(), dm.getMonth() + 1, 15, 12)).slice(0, 7), budget = (f) => LP.filter(f).reduce((t, x) => t + (Number(x.budget) || 0), 0), eur = (v) => v.toLocaleString("fr-FR") + " €";
    const budgetMois = budget((x) => String(x.date).slice(0, 7) === moisC), tuile = (cl, v, l, s) => '<div class="tile ' + cl + '"><b>' + v + "</b><span>" + l + "</span>" + (s ? "<small>" + s + "</small>" : "") + "</div>";
    const aVenir = (x) => x.statut !== "publie" && x.date >= auj;
    el.innerHTML = (prochaine ? '<div class="ensuite"><div><b>Et maintenant : ' + esc(prochaine.titre) + "</b><span>" + esc(canal(prochaine.canal)[1]) + " · " + esc(fmtJ(prochaine.date)) + " · " + esc(statut(prochaine.statut)[1]) + '</span></div><button class="btn pri" data-pub="' + esc(prochaine.id) + '">Marquer publié</button></div>'
        : '<div class="ensuite ok"><div><b>Rien de prévu.</b><span>Ajoute une ' + P.mot + ' ci-dessous : un canal, une date, un titre.</span></div></div>') +
      '<div class="tiles">' + (page === "compubs"
        ? tuile("navy", eur(budgetMois), "Budget prévu ce mois") + tuile("gold", eur(budget((x) => String(x.date).slice(0, 7) === moisS)), "Budget prévu le mois prochain") + tuile("", eur(budget((x) => String(x.date).slice(0, 4) === auj.slice(0, 4))), "Budget prévu sur l'année") + tuile("", n((x) => x.statut === "programme"), "Campagnes programmées") + tuile("green", n((x) => x.statut === "publie"), "Campagnes passées")
        : tuile(cetteSem.length ? "gold" : "", cetteSem.length, "À faire cette semaine") + tuile("", n((x) => x.statut === "idee"), "Idées") + (page === "comm" ? tuile("navy", eur(budgetMois), "Budget engagé ce mois", "publicités et envois payants") : "") + tuile("", n((x) => x.statut === "programme"), "Programmées") + tuile("green", n((x) => x.statut === "publie" && x.date >= jourIso(Date.now() - 30 * 864e5)), "Faites sur 30 jours")) + "</div>" +
      (page === "comm" ? '<div class="card"><div class="card-head"><h3>L\'entonnoir</h3><span class="mut tiny">actions à venir par étape</span></div><div class="tiles comm-ent">' + ETAPES.map((e2) => tuile(e2[2], n((x) => aVenir(x) && e2[1].includes(x.canal)), e2[0], e2[1].map((k) => canal(k)[1]).slice(0, 3).join(", ") + (e2[1].length > 3 ? "…" : ""))).join("") + "</div></div>" : "") +
      '<div class="card"><div class="card-head"><h3>' + (edit ? "Modifier" : "Ajouter une " + P.mot) + '</h3>' + (edit ? '<button class="btn sm" id="cmAnnuler">Annuler</button>' : "") + '</div><div class="comm-form">' +
        '<label class="f">Date<input type="date" id="cmDate" value="' + esc(e.date) + '"></label><label class="f">Heure<input type="time" id="cmHeure" value="' + esc(e.heure || "") + '"></label><label class="f">Canal<select id="cmCanal">' + opt(CAN, e.canal) + '</select></label><label class="f">Statut<select id="cmStatut">' + opt(STATUTS, e.statut) + "</select></label>" +
        '<p class="mut tiny comm-large" id="cmConseil"></p><label class="f comm-large">Titre<input id="cmTitre" maxlength="120" placeholder="ex. Nouveau sweat Third Team en vente" value="' + esc(e.titre) + '"></label>' +
        '<label class="f comm-large">Texte ou idée<textarea id="cmTexte" rows="3" maxlength="2000" placeholder="Le message, les visuels à prévoir, le ton…">' + esc(e.texte) + '</textarea></label>' +
        '<label class="f comm-3">Lien (facultatif)<input id="cmLien" maxlength="300" placeholder="https://…" value="' + esc(e.lien || "") + '"></label><label class="f">Budget (€)<input id="cmBudget" type="number" min="0" step="1" placeholder="0" value="' + (Number(e.budget) || "") + '"></label>' +
        '<div class="row comm-large"><button class="btn pri" id="cmOk">' + (edit ? "Enregistrer" : "Ajouter au planning") + "</button></div></div></div>" +
      '<div class="barre-liste"><div class="filtres" id="cmFc"><button type="button" data-fc="" class="' + (F.canal ? "" : "on") + '">Tous les canaux (' + LP.length + ")</button>" + CAN.filter((c) => LP.some((x) => x.canal === c[0])).map((c) => '<button type="button" data-fc="' + c[0] + '" class="' + (F.canal === c[0] ? "on" : "") + '">' + esc(c[1]) + " (" + n((x) => x.canal === c[0]) + ")</button>").join("") + "</div>" +
        '<div class="filtres" id="cmFs"><button type="button" data-fs="" class="' + (F.statut ? "" : "on") + '">Tous</button>' + STATUTS.map((s) => '<button type="button" data-fs="' + s[0] + '" class="' + (F.statut === s[0] ? "on" : "") + '">' + s[1] + " (" + n((x) => x.statut === s[0]) + ")</button>").join("") + '</div><div class="filtres" id="cmFm">' + [["", "Toutes les dates"], [moisC, "Ce mois"], [moisS, "Mois prochain"]].map((m) => '<button type="button" data-fm="' + m[0] + '" class="' + (F.mois === m[0] ? "on" : "") + '">' + m[1] + "</button>").join("") + '</div><span class="sp"></span><button class="btn sm" id="cmCsv"' + (LP.length ? "" : " disabled") + ">Exporter (CSV)</button></div>" +
      (semaines.length ? semaines.map((lu) => '<div class="card sans"><div class="card-head"><h3>' + esc(semaineTxt(lu)) + '</h3></div><table class="dense comm-t"><tbody>' + V.filter((x) => lundi(x.date) === lu).sort((a, b) => a.date.localeCompare(b.date)).map((x) => { const c = canal(x.canal), s = statut(x.statut);
          return '<tr data-id="' + esc(x.id) + '"' + (x.date < auj && x.statut !== "publie" ? ' class="comm-retard"' : "") + '><td class="comm-date">' + esc(fmtJ(x.date)) + (x.heure ? " · " + esc(x.heure) : "") + '</td><td><span class="comm-canal" style="--c:' + c[2] + '">' + esc(c[1]) + "</span></td><td><b>" + esc(x.titre) + "</b>" + (x.texte ? '<br><span class="mut tiny">' + esc(x.texte.slice(0, 140)) + (x.texte.length > 140 ? "…" : "") + "</span>" : "") + (x.lien ? ' <a class="tiny" target="_blank" rel="noopener" href="' + esc(x.lien) + '">lien</a>' : "") + (Number(x.budget) ? " " + badge(Number(x.budget).toLocaleString("fr-FR") + " €", "gray") : "") + "</td><td>" + badge(s[1], s[2]) + '</td><td class="right"><button class="btn sm" data-mod="' + esc(x.id) + '">Modifier</button>' + (x.statut !== "publie" ? '<button class="btn sm" data-pub="' + esc(x.id) + '">Publié ✓</button>' : "") + '<button class="btn sm danger" data-sup="' + esc(x.id) + '">Retirer</button></td></tr>'; }).join("") + "</tbody></table></div>").join("")
        : '<p class="vide">' + (LP.length ? "Rien pour ce filtre." : "Rien de prévu ici : ajoute une première " + P.mot + ".") + "</p>") + (P.note ? '<p class="mut tiny">' + esc(P.note) + "</p>" : "");
    const q = (id) => el.querySelector("#" + id);
    q("cmOk").onclick = async () => { const t = q("cmTitre").value.trim(), d = q("cmDate").value; if (!t) return toast("Donne un titre à la publication", "err"); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return toast("Choisis une date", "err");
      const o = { id: edit ? edit.id : "c" + Date.now().toString(36), date: d, heure: /^\d{2}:\d{2}$/.test(q("cmHeure").value) ? q("cmHeure").value : "", canal: q("cmCanal").value, statut: q("cmStatut").value, titre: t.slice(0, 120), texte: q("cmTexte").value.trim().slice(0, 2000), lien: q("cmLien").value.trim().slice(0, 300), budget: Math.max(0, Math.round(Number(q("cmBudget").value) || 0)) };
      if (o.lien && !/^https?:\/\//.test(o.lien)) return toast("Le lien doit commencer par https://", "err");
      const modif = !!edit; L = edit ? L.map((x) => (x.id === edit.id ? o : x)) : L.concat([o]); edit = null;
      try { await ecrire(); toast(modif ? "Modifié ✓" : "Ajouté au planning ✓", "ok"); } catch (x) { toast(x.message, "err"); } re(); };
    const conseil = () => { const h = HEURES[q("cmCanal").value]; q("cmConseil").textContent = h ? "Repère pour ce canal : " + h[1] + "." : ""; }; conseil();
    q("cmCanal").onchange = () => { const h = HEURES[q("cmCanal").value]; if (h && !edit) q("cmHeure").value = h[0]; conseil(); };
    const ann = q("cmAnnuler"); if (ann) ann.onclick = () => { edit = null; re(); };
    el.querySelectorAll("[data-fc]").forEach((b) => (b.onclick = () => { F.canal = b.dataset.fc; re(); }));
    el.querySelectorAll("[data-fs]").forEach((b) => (b.onclick = () => { F.statut = b.dataset.fs; re(); }));
    el.querySelectorAll("[data-mod]").forEach((b) => (b.onclick = () => { edit = L.find((x) => x.id === b.dataset.mod) || null; re(); el.scrollIntoView({ block: "start" }); }));
    el.querySelectorAll("[data-pub]").forEach((b) => (b.onclick = async () => { L = L.map((x) => (x.id === b.dataset.pub ? Object.assign({}, x, { statut: "publie" }) : x)); try { await ecrire(); toast("Marquée publiée ✓", "ok"); } catch (x) { toast(x.message, "err"); } re(); }));
    el.querySelectorAll("[data-sup]").forEach((b) => (b.onclick = async () => { const x = L.find((y) => y.id === b.dataset.sup); if (!x || !(await confirmer("Retirer du planning", "« " + esc(x.titre) + " » disparaît du planning.", "Retirer", true))) return; L = L.filter((y) => y.id !== x.id); try { await ecrire(); } catch (z) { toast(z.message, "err"); } re(); }));
    el.querySelectorAll("[data-fm]").forEach((b) => (b.onclick = () => { F.mois = b.dataset.fm; re(); }));
    q("cmCsv").onclick = () => A.csv([["Date", "Heure", "Canal", "Titre", "Texte", "Lien", "Budget (€)", "Statut"]].concat(LP.slice().sort((a, b) => a.date.localeCompare(b.date)).map((x) => [x.date, x.heure || "", canal(x.canal)[1], x.titre, x.texte || "", x.lien || "", Number(x.budget) || 0, statut(x.statut)[1]])), "planning-" + page);
  }
});
