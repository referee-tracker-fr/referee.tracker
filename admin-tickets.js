/* b289 — TICKETS : une seule page pour tout ce que les gens écrivent (revue de Clément du 26/12/2026).
   Trois sources réunies à l'écran, chacune gardée dans sa table : tickets de l'app, signalements REF CLIPS, demandes de la boutique.
   Un filtre par produit remplace les menus « Tickets OTM » et « Signalements REF CLIPS ». */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, etiquettes, fmt, depuis, toast, confirmer, dialogue, fermerDlg, admin, cache, regle } = A;
  const PRODUITS = [["rt", "Referee Tracker"], ["otm", "OTM Tracker"], ["clips", "REF CLIPS"], ["boutique", "Boutique"], ["abo", "Abonnement"]], nomP = (k) => (PRODUITS.find((x) => x[0] === k) || [])[1] || k;
  const ETATS = [["ouvert", "À traiter", "orange"], ["cours", "En cours", "blue"], ["ferme", "Fermés", "green"]], motsAbo = /abonnement|paiement de l'app|factur|formule|essai gratuit/i;
  const TYPE_CLIPS = { probleme: "Problème", idee: "Idée", question: "Question" };
  let produit = "", etat = "ouvert", qui = "", manque = [];
  const arb = (id) => (cache.arbitres || []).find((a) => a.id === id), nomA = (id) => { const a = arb(id); return a ? A.nomDe(a.profil, a.email) : ""; };
  const etatDe = { app: (t) => ({ "En cours": "cours", "Fermé": "ferme" }[t.statut] || "ouvert"), clips: (s) => ({ vu: "cours", regle: "ferme" }[s.statut] || "ouvert"), boutique: (s) => ({ en_cours: "cours", attente_retour: "cours", resolu: "ferme" }[s.statut] || "ouvert") };

  /** Met les trois sources au même format : { cle, src, produit, le, qui, user_id, titre, texte, grave, etat, limite, match, o }. */
  function reunir(T, S, B) {
    const L = []; const h = (n, le) => Date.parse(le) + n * 36e5;
    (T || []).forEach((t) => { const a = arb(t.user_id), bloque = /bloquant|critique|haute/i.test(t.gravite || "");
      L.push({ cle: "app" + t.id, src: "app", o: t, produit: motsAbo.test((t.categorie || "") + " " + (t.onglet || "")) ? "abo" : a && A.officielDe && A.officielDe(a) === "otm" ? "otm" : "rt", le: t.created_at, qui: nomA(t.user_id) || "compte supprimé", user_id: t.user_id,
        titre: (t.categorie || "Message") + (t.onglet ? " · " + t.onglet : ""), texte: t.description || "", reponse: t.reponse || "", grave: bloque, etat: etatDe.app(t), match: t.prochain_match || "", limite: h(bloque ? 24 : regle("admin.suivi").ticket_h, t.created_at) }); });
    (S || []).forEach((s) => L.push({ cle: "clips" + s.id, src: "clips", o: s, produit: "clips", le: s.cree_le, qui: s.nom || s.email || "sans nom", titre: TYPE_CLIPS[s.type] || s.type || "Message", texte: s.message || "", reponse: "", grave: false, etat: etatDe.clips(s), limite: h(regle("admin.suivi").ticket_h, s.cree_le) }));
    (B || []).forEach((s) => L.push({ cle: "boutique" + s.id, src: "boutique", o: s, produit: "boutique", le: s.cree_le, qui: s.nom || s.email || "sans nom", titre: "SAV-" + s.id, texte: s.message || "", reponse: ((s.reponses || []).slice(-1)[0] || {}).texte || "", grave: false, etat: etatDe.boutique(s), limite: h(regle("admin.atelier").sav_h, s.cree_le) }));
    return L;
  }
  /** Ordre de réponse : le délai promis, ou le matin du prochain match s'il tombe avant (un arbitre qui siffle demain passe avant celui de dans trois semaines). */
  const urgence = (x) => Math.min(x.limite, x.match ? Date.parse(x.match + "T08:00:00") : Infinity);
  const badgeMatch = (x) => { if (!x.match || x.etat === "ferme") return ""; const j = Math.round((Date.parse(x.match + "T12:00:00") - new Date().setHours(12, 0, 0, 0)) / 864e5); return j < 0 || j > 7 ? "" : badge(j === 0 ? "match aujourd'hui" : j === 1 ? "match demain" : "match dans " + j + " jours", j < 2 ? "orange" : "gray"); };
  A.tickets = { reunir, urgence, badgeMatch };   // lu par tests/tickets.test.js

  const lire = async (force) => { manque = []; const sur = (p, nom) => p.catch((e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; manque.push(nom); });
    await Promise.all([
      force || !cache.tickets ? sur(admin("tickets.liste").then((j) => { cache.tickets = j.data || []; }), "Referee Tracker") : 0,
      force || !cache.rcsignal ? sur(A.rpcP("refclips_signalements_admin", {}).then((L) => { cache.rcsignal = L || []; }), "REF CLIPS") : 0,
      sur(A.bq.charger(force), "la boutique"), !cache.arbitres ? sur(admin("arbitres.liste").then((j) => { cache.arbitres = j.data || []; }), "les noms des arbitres") : 0]);
    return reunir(cache.tickets, cache.rcsignal, (cache.boutique || {}).sav); };
  A.compterTickets = async (force) => { const n = (await lire(force)).filter((x) => x.etat === "ouvert").length; A.compter("tickets", n || ""); return n; };

  A.SECTIONS.tickets = "Tickets";
  A.rendus.tickets = async function (force, params) {
    const el = $("sec-tickets");
    if (params && params[0]) { if (PRODUITS.some((x) => x[0] === params[0])) { produit = params[0]; qui = ""; } else { qui = params[0]; produit = ""; etat = ""; } history.replaceState(null, "", "#tickets"); }
    if (force || !cache.tickets) el.innerHTML = '<p class="mut">Chargement…</p>';
    const L = await lire(force); if (A.courant() !== "tickets") return;
    A.compter("tickets", L.filter((x) => x.etat === "ouvert").length || "");
    const V = L.filter((x) => (!produit || x.produit === produit) && (!qui || x.user_id === qui)), O = V.filter((x) => x.etat === "ouvert"), tard = O.filter((x) => x.limite < Date.now()), graves = O.filter((x) => x.grave), n = (k) => V.filter((x) => x.etat === k).length;
    const ages = O.map((x) => Date.now() - Date.parse(x.le)), vieux = ages.length ? depuis(new Date(Date.now() - Math.max(...ages)).toISOString()).replace(/^il y a /, "") : "";
    const pil = (attr, k, on, lib, nb) => '<button type="button" class="pill' + (on ? " on" : "") + '" ' + attr + '="' + k + '" aria-pressed="' + on + '">' + esc(lib) + " (" + nb + ")</button>";
    el.innerHTML = (manque.length ? '<p class="err">Pas lu pour l\'instant : ' + esc(manque.join(", ")) + ". Recharge la page dans un moment.</p>" : "") +
      (O.length ? A.encadre(graves.length || tard.length ? "urg" : "info", O.length + (O.length > 1 ? " messages à traiter" : " message à traiter") + (graves.length ? ", dont " + graves.length + " bloquant" + (graves.length > 1 ? "s" : "") : ""), (tard.length ? tard.length + (tard.length > 1 ? " ont dépassé leur délai. " : " a dépassé son délai. ") : "Aucun n'a dépassé son délai. ") + "Le plus ancien attend depuis " + esc(vieux) + ".", '<button type="button" class="btn pri" id="tkPremier">Ouvrir le plus urgent</button>')
        : A.encadre("ok", "Aucun message à traiter" + (produit ? " pour " + esc(nomP(produit)) : ""), n("cours") ? n("cours") + " en cours." : "Tout le monde a eu sa réponse.")) +
      '<div class="toolbar" role="group" aria-label="Produit">' + pil("data-p", "", !produit, "Tous les produits", L.filter((x) => x.etat === "ouvert").length) + PRODUITS.map(([k, l]) => pil("data-p", k, produit === k, l, L.filter((x) => x.produit === k && x.etat === "ouvert").length)).join("") + "</div>" +
      '<div class="toolbar" role="group" aria-label="État">' + ETATS.map(([k, l]) => pil("data-e", k, etat === k, l, n(k))).join("") + pil("data-e", "", !etat, "Tous", V.length) + (qui ? '<button type="button" class="btn sm" id="tkQui">' + esc(nomA(qui) || "Un arbitre") + " ×</button>" : "") + '<span class="sp"></span><button type="button" class="btn sm" id="btnCsvTk">Exporter</button></div><div id="tblTk"></div>';
    el.querySelectorAll("[data-p]").forEach((b) => b.classList.contains("pill") && (b.onclick = () => { produit = b.dataset.p; A.rendus.tickets(false); }));
    el.querySelectorAll("[data-e]").forEach((b) => (b.onclick = () => { etat = b.dataset.e; A.rendus.tickets(false); }));
    if ($("tkQui")) $("tkQui").onclick = () => { qui = ""; A.rendus.tickets(false); };
    if ($("tkPremier")) $("tkPremier").onclick = () => ouvrir(O.slice().sort((a, b) => b.grave - a.grave || urgence(a) - urgence(b))[0]);
    $("btnCsvTk").onclick = () => A.csv([["date", "produit", "personne", "sujet", "message", "etat", "reponse"]].concat(V.map((x) => [x.le, nomP(x.produit), x.qui, x.titre, x.texte, x.etat, x.reponse])), "tickets.csv");
    const court = (t, m) => esc(String(t).slice(0, m)) + (String(t).length > m ? "…" : "");
    A.tableau($("tblTk"), [
      { t: "Reçu", k: "le", r: (x) => esc(fmt(x.le)) },
      { t: "Personne", k: "qui", r: (x) => "<strong>" + esc(x.qui) + "</strong>" },
      { t: "Produit", k: "produit", r: (x) => etiquettes([badge(nomP(x.produit), "gray"), x.grave && badge("bloquant", "red"), badgeMatch(x)]) },
      { t: "Message", r: (x) => "<strong>" + esc(x.titre) + '</strong><br><span class="mut">' + court(x.texte, 160) + "</span>" },
      { t: "Répondre avant", k: (x) => (x.etat === "ferme" ? Infinity : urgence(x)), r: (x) => { if (x.etat === "ferme") return '<span class="mut">—</span>'; if (x.reponse && x.etat === "cours") return badge("répondu", "green"); const r = (x.limite - Date.now()) / 36e5; return r < 0 ? badge("en retard de " + depuis(new Date(x.limite).toISOString()).replace(/^il y a /, ""), "red") : badge(fmt(new Date(x.limite).toISOString()), r < 12 ? "orange" : "gray"); } },
      { t: "État", k: "etat", r: (x) => { const e = ETATS.find((y) => y[0] === x.etat); return badge(e[1].replace(/s$/, ""), e[2]); } },
      { t: "", cl: "actions", r: (x) => '<button type="button" class="btn sm" data-act="ouvrir">Ouvrir</button>' },
    ], V.filter((x) => !etat || x.etat === etat), { chercher: "Chercher dans les messages", recherche: A.recherche, tri: "Répondre avant", texte: (x) => [x.qui, x.titre, x.texte, x.reponse, nomP(x.produit)].join(" "), vide: etat === "ouvert" ? "Rien à traiter" : "Aucun message", clic: ouvrir, action: (act, x) => ouvrir(x) });
  };

  const ouvrir = (x) => (x.src === "boutique" ? A.naviguer("bqsav") : x.src === "clips" ? ouvrirClips(x) : ouvrirApp(x));
  const refaire = () => { cache.tickets = cache.rcsignal = cache.journal = null; return A.rendus.tickets(true); };
  const modeles = () => regle("admin.modeles").liste || [], choixModele = (id) => (modeles().length ? '<select id="' + id + '" aria-label="Réponse toute prête"><option value="">Réponse toute prête…</option>' + modeles().map((m, i) => '<option value="' + i + '">' + esc(m.nom) + "</option>").join("") + "</select>" : "");

  function ouvrirApp(x) {
    const t = x.o, a = arb(t.user_id), prenom = ((a && a.profil) || {}).prenom || "";
    dialogue("Ticket n° " + t.id + " · " + x.qui, "<p>" + etiquettes([badge(nomP(x.produit), "gray"), badge(t.gravite || "gravité non dite", x.grave ? "red" : "gray"), badge(fmt(t.created_at), "gray"), badgeMatch(x)]) + '</p><p style="white-space:pre-wrap">' + esc(t.description || "") + "</p>" + (t.appareil ? '<p class="mut tiny">' + esc(A.appareilCourt(t.appareil)) + "</p>" : "") +
      (a ? '<p><a href="#arbitres/' + esc(a.id) + '" id="tkFiche">Voir la fiche de ' + esc(x.qui) + "</a></p>" : "") +
      '<div class="row tk-aide"><button class="btn sm" type="button" id="tkIa">Préparer la réponse avec l\'IA</button>' + choixModele("tkMod") + '<span class="mut tiny" id="tkIaMsg" role="status">' + (t.reponse_auto ? "Réponse déjà envoyée automatiquement par l'IA. Relis-la, puis ferme le ticket." : !t.reponse && t.brouillon_ia ? "Proposition de l'IA, à relire avant d'enregistrer." : "") + "</span></div>" +
      '<label class="f">Réponse (visible par l\'arbitre dans l\'app)<textarea id="tkRep" rows="7" maxlength="4000" style="font-family:inherit">' + esc(t.reponse || t.brouillon_ia || "") + '</textarea></label><label class="f" style="margin-top:8px">État<select id="tkSt">' + ["Ouvert", "En cours", "Fermé"].map((s) => "<option" + ((t.reponse || t.statut === "Fermé" ? t.statut : "En cours") === s ? " selected" : "") + ">" + s + "</option>").join("") + "</select></label>" +
      '<label class="chk" style="margin-top:10px"><input type="checkbox" id="tkNotif"' + (t.reponse ? "" : " checked") + '>Prévenir l\'arbitre (e-mail et notification)</label><p class="err tiny" id="tkErr"></p><div class="dlg-actions">' + (t.statut !== "Fermé" ? '<button class="btn" id="tkFermer">Fermer sans répondre</button>' : "") + '<button class="btn" id="tkNon">Annuler</button><button class="btn pri" id="tkOui">Enregistrer</button></div>', (b) => {
        const q = (s) => b.querySelector(s), poser = (v) => { const z = q("#tkRep"); z.value = v; z.dispatchEvent(new Event("input", { bubbles: true })); z.focus(); };
        q("#tkNon").onclick = fermerDlg; if (q("#tkFiche")) q("#tkFiche").onclick = fermerDlg;
        if (q("#tkMod")) q("#tkMod").onchange = (e) => { const m = modeles()[Number(e.target.value)]; if (e.target.value !== "" && m) poser(m.texte.replace(/\{prenom\}/g, prenom)); };
        // L'IA propose un texte, rien n'est envoyé : il remplit la case, tu relis et tu enregistres. Nom, e-mail et téléphone sont masqués avant l'envoi à l'IA.
        q("#tkIa").onclick = async (e) => { const bt = e.currentTarget, ms = q("#tkIaMsg"); bt.disabled = true; ms.textContent = "L'IA lit le ticket…";
          try { poser(await A.ia.reponseTicket(t, q("#tkRep").value.trim())); ms.textContent = "Proposition à relire avant d'enregistrer."; } catch (er) { ms.textContent = /AUTH_REQUIRED/.test(er.message) ? "Session expirée : reconnecte-toi." : "IA indisponible : " + er.message; } bt.disabled = false; };
        // « Prévenir » coché d'office seulement pour une première réponse ou quand le texte change.
        q("#tkRep").addEventListener("input", (e) => { q("#tkNotif").checked = e.target.value.trim() !== String(t.reponse || "").trim(); });
        const envoyer = async (bt, corps) => { if (bt.disabled) return; bt.disabled = true;
          try { const j = await admin("ticket.repondre", Object.assign({ id: t.id }, corps)), p = j.prevenu || {}; fermerDlg(); toast((corps.reponse === undefined ? "Ticket fermé" : "Réponse enregistrée") + (p.mail || p.push ? ", arbitre prévenu par " + [p.mail && "e-mail", p.push && "notification"].filter(Boolean).join(" et ") : ""), "ok"); await refaire(); }
          catch (er) { q("#tkErr").textContent = er.message; bt.disabled = false; } };
        q("#tkOui").onclick = (e) => envoyer(e.currentTarget, { reponse: q("#tkRep").value.trim(), statut: q("#tkSt").value, notifier: q("#tkNotif").checked });
        if (q("#tkFermer")) q("#tkFermer").onclick = (e) => envoyer(e.currentTarget, { statut: "Fermé" });
      });
  }
  function ouvrirClips(x) {
    const s = x.o, ctx = Object.entries(s.contexte || {}).map(([k, v]) => esc(k.replace(/_/g, " ")) + " : " + esc(v)).join("<br>");
    dialogue("REF CLIPS · " + x.titre + " · " + x.qui, '<p class="mut">' + esc(fmt(s.cree_le)) + '</p><p style="white-space:pre-wrap">' + esc(s.message || "") + "</p>" + (ctx ? '<details><summary class="mut tiny">Infos techniques</summary><p class="mut tiny">' + ctx + "</p></details>" : "") +
      '<p class="err tiny" id="rsErr"></p><div class="dlg-actions">' + (A.mailSur(s.email) ? '<a class="btn" href="mailto:' + encodeURIComponent(s.email) + "?subject=" + encodeURIComponent("REF CLIPS : ton message") + '">Répondre par e-mail</a>' : "") + (s.statut === "nouveau" ? '<button class="btn" data-st="vu">Marquer en cours</button>' : "") + (s.statut === "regle" ? '<button class="btn pri" data-st="nouveau">Rouvrir</button>' : '<button class="btn pri" data-st="regle">C\'est réglé</button>') + "</div>", (b) => {
        b.querySelectorAll("[data-st]").forEach((bt) => (bt.onclick = async () => { bt.disabled = true;
          try { await A.rpcP("refclips_signalement_statut", { p_id: s.id, p_statut: bt.dataset.st }); fermerDlg(); toast("Message mis à jour", "ok"); await refaire(); } catch (er) { b.querySelector("#rsErr").textContent = er.message; bt.disabled = false; } })); });
  }
});
