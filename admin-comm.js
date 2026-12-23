/* Page « Communication › Planning » (b259, retour de Clément : « une rubrique communication pour planifier la comm, gérer les réseaux »).
   Modèle : calendrier de publications des outils comme Buffer ou Hootsuite — une liste par semaine, un canal, un statut (idée, prêt,
   programmé, publié), des filtres par canal et par statut. Rien ne publie tout seul sur un réseau : c'est un plan de travail.
   Rangement : réglage « admin.communication » du serveur (config.set) ; si le serveur ne le connaît pas encore, gardé sur cet appareil. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, confirmer } = A;
  A.SECTIONS.comm = "Planning de communication";
  const CLE = "admin.communication", LOCAL = "rt_admin_comm";
  const CANAUX = [["instagram", "Instagram", "#E1306C"], ["facebook", "Facebook", "#1877F2"], ["linkedin", "LinkedIn", "#0A66C2"], ["tiktok", "TikTok", "#111111"], ["site", "Site web", "#0F766E"], ["mail_arbitres", "Mail aux arbitres", "#257de0"], ["mail_clients", "Mail aux clients", "#B45309"], ["app", "Bandeau dans l'app", "#7C3AED"],
    // b266 — la communication en entonnoir : réseaux, publicités, e-mails, clubs, WhatsApp dans le même planning, avec un budget par ligne
    ["pub_meta", "Publicité Instagram / Facebook", "#C13584"], ["pub_tiktok", "Publicité TikTok", "#333333"], ["pub_google", "Publicité Google ou Bing", "#1A73E8"], ["clubs", "Courrier ou mail aux clubs", "#0B1F3B"], ["whatsapp", "WhatsApp", "#128C7E"]];
  // Repères tirés des études Sprout Social et Hootsuite (monde, pas France) : à ajuster avec nos propres statistiques.
  const HEURES = { instagram: ["12:00", "lundi à jeudi, entre 10 h et 15 h"], facebook: ["09:00", "mardi et mercredi, le matin"], linkedin: ["10:00", "mardi et mercredi, vers 10 h"], tiktok: ["18:00", "mercredi et jeudi, de midi au début de soirée"], mail_arbitres: ["18:30", "en semaine, en fin de journée"], mail_clients: ["10:00", "en semaine, le matin"] };
  const STATUTS = [["idee", "Idée", "gray"], ["pret", "Prêt", "blue"], ["programme", "Programmé", "orange"], ["publie", "Publié", "green"]];
  const canal = (k) => CANAUX.find((c) => c[0] === k) || [k, k, "#64748B"], statut = (k) => STATUTS.find((s) => s[0] === k) || STATUTS[0];
  let L = null, F = { canal: "", statut: "" }, edit = null;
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
  A.rendus.comm = async function (force) {
    const el = $("sec-comm"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    await lire(force); if (A.courant() !== "comm") return;
    const auj = jourIso(Date.now()), sem = lundi(auj), finSem = jourIso(new Date(sem + "T12:00:00").getTime() + 6 * 864e5);
    const n = (f) => L.filter(f).length, cetteSem = L.filter((x) => x.date >= sem && x.date <= finSem && x.statut !== "publie"), prochaine = L.filter((x) => x.date >= auj && x.statut !== "publie").sort((a, b) => a.date.localeCompare(b.date))[0];
    const V = L.filter((x) => (!F.canal || x.canal === F.canal) && (!F.statut || x.statut === F.statut)).sort((a, b) => b.date.localeCompare(a.date));
    const semaines = [...new Set(V.map((x) => lundi(x.date)))].sort((a, b) => b.localeCompare(a));
    const opt = (liste, val) => liste.map(([k, l]) => '<option value="' + k + '"' + (k === val ? " selected" : "") + ">" + esc(l) + "</option>").join("");
    const e = edit || { date: auj, heure: HEURES.instagram[0], canal: "instagram", titre: "", texte: "", lien: "", statut: "idee", budget: 0 };
    const moisC = auj.slice(0, 7), budgetMois = L.filter((x) => String(x.date).slice(0, 7) === moisC).reduce((t, x) => t + (Number(x.budget) || 0), 0);
    el.innerHTML = (prochaine ? '<div class="ensuite"><div><b>Et maintenant : ' + esc(prochaine.titre) + "</b><span>" + esc(canal(prochaine.canal)[1]) + " · " + esc(fmtJ(prochaine.date)) + " · " + esc(statut(prochaine.statut)[1]) + '</span></div><button class="btn pri" data-pub="' + esc(prochaine.id) + '">Marquer publié</button></div>'
        : '<div class="ensuite ok"><div><b>Rien de prévu.</b><span>Ajoute une publication ci-dessous : un canal, une date, un titre.</span></div></div>') +
      '<div class="tiles"><div class="tile ' + (cetteSem.length ? "gold" : "") + '"><b>' + cetteSem.length + '</b><span>À publier cette semaine</span></div><div class="tile"><b>' + n((x) => x.statut === "idee") + '</b><span>Idées</span></div><div class="tile navy"><b>' + budgetMois.toLocaleString("fr-FR") + ' €</b><span>Budget engagé ce mois</span><small>publicités et envois payants</small></div><div class="tile"><b>' + n((x) => x.statut === "programme") + '</b><span>Programmées</span></div><div class="tile green"><b>' + n((x) => x.statut === "publie" && x.date >= jourIso(Date.now() - 30 * 864e5)) + '</b><span>Publiées sur 30 jours</span></div></div>' +
      '<div class="card"><div class="card-head"><h3>' + (edit ? "Modifier la publication" : "Nouvelle publication") + '</h3>' + (edit ? '<button class="btn sm" id="cmAnnuler">Annuler</button>' : "") + '</div><div class="comm-form">' +
        '<label class="f">Date<input type="date" id="cmDate" value="' + esc(e.date) + '"></label><label class="f">Heure<input type="time" id="cmHeure" value="' + esc(e.heure || "") + '"></label><label class="f">Canal<select id="cmCanal">' + opt(CANAUX, e.canal) + '</select></label><label class="f">Statut<select id="cmStatut">' + opt(STATUTS, e.statut) + "</select></label>" +
        '<p class="mut tiny comm-large" id="cmConseil"></p><label class="f comm-large">Titre<input id="cmTitre" maxlength="120" placeholder="ex. Nouveau sweat Third Team en vente" value="' + esc(e.titre) + '"></label>' +
        '<label class="f comm-large">Texte ou idée<textarea id="cmTexte" rows="3" maxlength="2000" placeholder="Le message, les visuels à prévoir, le ton…">' + esc(e.texte) + '</textarea></label>' +
        '<label class="f comm-3">Lien (facultatif)<input id="cmLien" maxlength="300" placeholder="https://…" value="' + esc(e.lien || "") + '"></label><label class="f">Budget (€)<input id="cmBudget" type="number" min="0" step="1" placeholder="0" value="' + (Number(e.budget) || "") + '"></label>' +
        '<div class="row comm-large"><button class="btn pri" id="cmOk">' + (edit ? "Enregistrer" : "Ajouter au planning") + "</button></div></div></div>" +
      '<div class="barre-liste"><div class="filtres" id="cmFc"><button type="button" data-fc="" class="' + (F.canal ? "" : "on") + '">Tous les canaux (' + L.length + ")</button>" + CANAUX.filter((c) => L.some((x) => x.canal === c[0])).map((c) => '<button type="button" data-fc="' + c[0] + '" class="' + (F.canal === c[0] ? "on" : "") + '">' + esc(c[1]) + " (" + n((x) => x.canal === c[0]) + ")</button>").join("") + "</div>" +
        '<div class="filtres" id="cmFs"><button type="button" data-fs="" class="' + (F.statut ? "" : "on") + '">Tous</button>' + STATUTS.map((s) => '<button type="button" data-fs="' + s[0] + '" class="' + (F.statut === s[0] ? "on" : "") + '">' + s[1] + " (" + n((x) => x.statut === s[0]) + ")</button>").join("") + '</div><span class="sp"></span><button class="btn sm" id="cmCsv"' + (L.length ? "" : " disabled") + ">Exporter (CSV)</button></div>" +
      (semaines.length ? semaines.map((lu) => '<div class="card sans"><div class="card-head"><h3>' + esc(semaineTxt(lu)) + '</h3></div><table class="dense comm-t"><tbody>' + V.filter((x) => lundi(x.date) === lu).sort((a, b) => a.date.localeCompare(b.date)).map((x) => { const c = canal(x.canal), s = statut(x.statut);
          return '<tr data-id="' + esc(x.id) + '"' + (x.date < auj && x.statut !== "publie" ? ' class="comm-retard"' : "") + '><td class="comm-date">' + esc(fmtJ(x.date)) + (x.heure ? " · " + esc(x.heure) : "") + '</td><td><span class="comm-canal" style="--c:' + c[2] + '">' + esc(c[1]) + "</span></td><td><b>" + esc(x.titre) + "</b>" + (x.texte ? '<br><span class="mut tiny">' + esc(x.texte.slice(0, 140)) + (x.texte.length > 140 ? "…" : "") + "</span>" : "") + (x.lien ? ' <a class="tiny" target="_blank" rel="noopener" href="' + esc(x.lien) + '">lien</a>' : "") + (Number(x.budget) ? " " + badge(Number(x.budget).toLocaleString("fr-FR") + " €", "gray") : "") + "</td><td>" + badge(s[1], s[2]) + '</td><td class="right"><button class="btn sm" data-mod="' + esc(x.id) + '">Modifier</button>' + (x.statut !== "publie" ? '<button class="btn sm" data-pub="' + esc(x.id) + '">Publié ✓</button>' : "") + '<button class="btn sm danger" data-sup="' + esc(x.id) + '">Retirer</button></td></tr>'; }).join("") + "</tbody></table></div>").join("")
        : '<p class="vide">' + (L.length ? "Aucune publication pour ce filtre." : "Le planning est vide : ajoute une première publication.") + "</p>");
    const q = (id) => el.querySelector("#" + id);
    q("cmOk").onclick = async () => { const t = q("cmTitre").value.trim(), d = q("cmDate").value; if (!t) return toast("Donne un titre à la publication", "err"); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return toast("Choisis une date", "err");
      const o = { id: edit ? edit.id : "c" + Date.now().toString(36), date: d, heure: /^\d{2}:\d{2}$/.test(q("cmHeure").value) ? q("cmHeure").value : "", canal: q("cmCanal").value, statut: q("cmStatut").value, titre: t.slice(0, 120), texte: q("cmTexte").value.trim().slice(0, 2000), lien: q("cmLien").value.trim().slice(0, 300), budget: Math.max(0, Math.round(Number(q("cmBudget").value) || 0)) };
      if (o.lien && !/^https?:\/\//.test(o.lien)) return toast("Le lien doit commencer par https://", "err");
      L = edit ? L.map((x) => (x.id === edit.id ? o : x)) : L.concat([o]); edit = null;
      try { await ecrire(); toast(edit ? "Publication modifiée" : "Ajoutée au planning ✓", "ok"); } catch (x) { toast(x.message, "err"); } A.rendus.comm(false); };
    const conseil = () => { const h = HEURES[q("cmCanal").value]; q("cmConseil").textContent = h ? "Repère pour ce canal : " + h[1] + "." : ""; }; conseil();
    q("cmCanal").onchange = () => { const h = HEURES[q("cmCanal").value]; if (h && !edit) q("cmHeure").value = h[0]; conseil(); };
    const ann = q("cmAnnuler"); if (ann) ann.onclick = () => { edit = null; A.rendus.comm(false); };
    el.querySelectorAll("[data-fc]").forEach((b) => (b.onclick = () => { F.canal = b.dataset.fc; A.rendus.comm(false); }));
    el.querySelectorAll("[data-fs]").forEach((b) => (b.onclick = () => { F.statut = b.dataset.fs; A.rendus.comm(false); }));
    el.querySelectorAll("[data-mod]").forEach((b) => (b.onclick = () => { edit = L.find((x) => x.id === b.dataset.mod) || null; A.rendus.comm(false); el.scrollIntoView({ block: "start" }); }));
    el.querySelectorAll("[data-pub]").forEach((b) => (b.onclick = async () => { L = L.map((x) => (x.id === b.dataset.pub ? Object.assign({}, x, { statut: "publie" }) : x)); try { await ecrire(); toast("Marquée publiée ✓", "ok"); } catch (x) { toast(x.message, "err"); } A.rendus.comm(false); }));
    el.querySelectorAll("[data-sup]").forEach((b) => (b.onclick = async () => { const x = L.find((y) => y.id === b.dataset.sup); if (!x || !(await confirmer("Retirer du planning", "« " + esc(x.titre) + " » disparaît du planning.", "Retirer", true))) return; L = L.filter((y) => y.id !== x.id); try { await ecrire(); } catch (z) { toast(z.message, "err"); } A.rendus.comm(false); }));
    q("cmCsv").onclick = () => A.csv([["Date", "Heure", "Canal", "Titre", "Texte", "Lien", "Budget (€)", "Statut"]].concat(L.slice().sort((a, b) => a.date.localeCompare(b.date)).map((x) => [x.date, x.heure || "", canal(x.canal)[1], x.titre, x.texte || "", x.lien || "", Number(x.budget) || 0, statut(x.statut)[1]])), "planning-communication");
  };
});
