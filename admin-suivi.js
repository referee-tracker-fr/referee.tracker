/* À RELANCER, MATCHS À VENIR, PAIEMENTS, convocations mal lues (b289, revue de Clément du 26/12/2026).
   À relancer : un groupe replié par raison et une seule fenêtre pour tout préparer. Délais et textes : Paramètres › Arbitres à relancer. Rien ne part tout seul.
   « Déjà relancé » vient des notes du serveur (action suivi.relances) et, en secours, de cet appareil.
   Matchs et Paiements : listes calculées par la base (A.listeLue, admin-abonnes.js). Alertes : plus de page, seulement des points dans « À faire ». */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, dialogue, fermerDlg, regle, VZ } = A, CLE = "rt_admin_relances", J = 864e5;
  const ici = () => { try { return JSON.parse(localStorage.getItem(CLE) || "{}") || {}; } catch (e) { return {}; } };
  const lireR = () => Object.assign(ici(), A.cache.relances || {});
  const noter = (id) => { if (A.cache.relances) A.cache.relances[id] = Date.now(); try { const o = ici(); o[id] = Date.now(); localStorage.setItem(CLE, JSON.stringify(o)); } catch (e) { /* stockage refusé : le serveur garde la note */ } };
  const SANS_APP = "Salut {prenom}, tu utilises Referee Tracker mais aucun téléphone n'est enregistré pour les notifications : tu ne reçois ni les nouveaux matchs ni les rappels de la veille. Ouvre l'app sur ton téléphone et accepte les notifications, ça prend dix secondes. Dis-moi si ça coince.";
  const jours = (d, t) => (d ? Math.floor((t - new Date(d).getTime()) / J) : null);
  // Les raisons, de la plus bloquante à la moins grave ; un arbitre n'apparaît qu'une fois, avec la première.
  function raison(a, R, t) {
    const p = a.profil || {}; if (a.banni || p.statut === "suspendu" || a.admin) return null;
    const vu = [(a.usage || {}).derniere_activite, a.derniere_connexion].filter(Boolean).sort().pop(), inscrit = jours(a.cree, t), abs = jours(vu, t), conv = jours(a.dernier_match, t);
    if (!vu) return R.jamais_venu && ["actif", "moteur_pret"].includes(p.statut) && inscrit >= 3 ? { k: "jamais", t: "n'a jamais ouvert l'app", d: "compte créé il y a " + inscrit + " j", n: inscrit, c: "red" } : null;
    if (p.statut !== "actif") return null;
    if (abs >= R.sans_connexion_j) return { k: "absent", t: "ne vient plus", d: "dernière visite il y a " + abs + " j", n: abs, c: "orange" };
    const att = conv == null ? inscrit : conv; return att >= R.sans_convoc_j ? { k: "convoc", t: conv == null ? "n'a jamais reçu de convocation" : "ne reçoit plus de convocation", d: conv == null ? "inscrit il y a " + inscrit + " j" : "dernière il y a " + conv + " j", n: att, c: "gold" }
      : a.appareils === 0 ? { k: "sansapp", t: "ne reçoit aucune notification", d: "aucun téléphone enregistré", n: 0, c: "gold" } : null;
  }
  function liste(arbitres, quand) {
    const t = quand || Date.now(), R = regle("admin.suivi"), m = new Date(t).getMonth(), V = lireR(); if (R.ete && m >= 5 && m <= 7) return { pause: true, L: [], vus: [] };
    const T = (arbitres || []).map((a) => ({ a, r: raison(a, R, t) })).filter((x) => x.r), repos = (x) => V[x.a.id] && t - V[x.a.id] < R.repos_j * J;
    const ordre = { jamais: 0, absent: 1, convoc: 2, sansapp: 3 }; T.sort((x, y) => ordre[x.r.k] - ordre[y.r.k] || y.r.n - x.r.n);
    return { pause: false, L: T.filter((x) => !repos(x)), vus: T.filter(repos) };
  }
  A.suivi = { liste };
  const charger = async (force) => { if (force || !A.cache.relances) A.cache.relances = await A.admin("suivi.relances").then((r) => r.data || {}, () => ({}));   // serveur pas à jour : on garde la mémoire de cet appareil
    if (force || !A.cache.arbitres) A.cache.arbitres = (await A.admin("arbitres.liste")).data || []; return A.cache.arbitres; };
  // ---------- À relancer ----------
  const pl = (n, un, plus) => VZ.n(n) + " " + (n > 1 ? plus || un + "s" : un), nom = (a) => A.nomDe(a.profil, a.email), nomL = (x) => A.nomDe({ prenom: x.prenom, nom_ffbb: x.nom }, x.email || "Sans nom");
  const tuile = (c, v, l, s) => '<div class="tile ' + c + '"><b>' + v + "</b><span>" + l + "</span><small>" + s + "</small></div>", attendre = (el) => { if (!el.innerHTML) el.innerHTML = '<p class="mut">Chargement…</p>'; };
  const GROUPES = [["jamais", "N'ont jamais ouvert l'app"], ["absent", "Ne viennent plus"], ["convoc", "Ne reçoivent plus de convocation"], ["sansapp", "Ne reçoivent aucune notification"]], SUJET = "On prend de tes nouvelles";
  const modele = (k) => String(regle("admin.suivi")["msg_" + k] || (k === "sansapp" ? SANS_APP : "")), avecPrenom = (texte, a) => texte.replace(/\{prenom\}/g, (a.profil || {}).prenom || "");
  // Le serveur écrit déjà « Bonjour Prénom, » en tête du mail : le salut du message est retiré.
  const sansSalut = (s) => s.trim().replace(/^(salut|bonjour)\s+[^,\n]{1,30},\s*/i, "");
  const brouillon = {};   // ce que tu as modifié dans la fenêtre « Tout préparer » : gardé si tu la fermes
  /** Les envois à faire : un par arbitre gardé, avec le message de son groupe. etats : { k: { on, texte, sans: Set d'identifiants retirés } }. */
  const envois = (L, etats) => L.filter((x) => { const e = etats[x.r.k]; return e && e.on && !e.sans.has(x.a.id); }).map((x) => ({ x, texte: sansSalut(avecPrenom(etats[x.r.k].texte, x.a)) })).filter((o) => o.texte);
  /** Un fait vrai et utile à cette personne, lu dans ses données ; "" si on n'en a pas. */
  function fait(x) {
    const a = x.a, p = a.profil || {}, j30 = Number((a.convocations || {}).j30) || 0, n = Number(a.matchs) || 0, le = (d) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" }), F = { gmail: "Gmail", outlook: "Outlook", icloud: "iCloud", yahoo: "Yahoo", orange: "Orange" }[p.fournisseur_mail];
    if (x.r.k === "jamais") return n ? pl(n, "match t'attend", "matchs t'attendent") + " déjà dedans." : Date.now() - Date.parse(a.cree) > 14 * J ? "Ton code de connexion n'est plus valable, je peux t'en renvoyer un." : "";
    if (x.r.k === "absent") return j30 ? "Depuis un mois, " + pl(j30, "convocation est arrivée", "convocations sont arrivées") + " pour toi." : n ? "Tes " + n + " matchs y sont toujours, avec leurs indemnités." : "";
    if (x.r.k === "convoc") return a.dernier_match ? "La dernière date du " + le(a.dernier_match) + "." : F ? "Souvent, il manque juste le transfert automatique dans " + F + "." : "";
    return j30 ? "Rien que ce mois-ci, tu as reçu " + pl(j30, "convocation") + "." : "";
  }
  /** Le message d'une raison, avec le fait glissé après la première phrase. */
  const personnel = (x) => { const t = avecPrenom(modele(x.r.k), x.a).trim(), f = fait(x), i = t.search(/[.!?](\s|$)/); return !f ? t : i < 0 ? t + " " + f : (t.slice(0, i + 1) + " " + f + t.slice(i + 1)).trim(); };
  /** WhatsApp seulement avec un numéro ET son accord. */
  const parWa = (a) => ((((a.profil || {}).communications || {}).whatsapp === true && A.waNum((a.profil || {}).telephone)) || "");
  A.suivi.personnel = personnel; A.suivi.parWa = parWa; A.suivi.envois = envois;   // lu par tests/suivi.test.js
  const noterRelance = async (x, par) => { noter(x.a.id); await A.admin("note.ajouter", { user_id: x.a.id, categorie: "suivi", texte: "Relancé (" + par + ") : " + x.r.t + ", " + x.r.d + "." }).catch(() => {}); };
  const envoyer = (x, texte) => A.admin("message.envoyer", { cible: x.a.id, sujet: SUJET, texte, canal: "mail", type: "service" });
  A.SECTIONS.suivi = "À relancer";
  A.rendus.suivi = async function (force) {
    const el = $("sec-suivi"); attendre(el); await charger(force); if (A.courant() !== "suivi") return;
    const { pause, L, vus } = liste(A.cache.arbitres), R = regle("admin.suivi"), par = GROUPES.map(([k, t]) => ({ k, t, G: L.filter((x) => x.r.k === k) })).filter((g) => g.G.length); A.compter("suivi", L.length);
    el.innerHTML = (pause ? A.encadre("ok", "Pause d'été", "Personne n'est signalé en juin, juillet et août.") : L.length ? A.encadre("info", pl(L.length, "arbitre") + " à relancer", par.map((g) => esc(g.t.toLowerCase()) + " : " + g.G.length).join(" · "), '<button type="button" class="btn pri" id="suTous">Tout préparer</button>') : A.encadre("ok", "Personne à relancer", "Tous les arbitres actifs viennent et reçoivent leurs convocations.")) +
      par.map((g) => '<div id="su-' + g.k + '"></div>').join("") + (vus.length ? '<div id="suVus"></div>' : "") + '<p class="mut">Un arbitre relancé sort de la liste pendant ' + esc(R.repos_j) + ' jours. <a href="#config/admin.suivi">Changer les délais et les textes</a></p>';
    par.forEach((g) => A.tableau($("su-" + g.k), [{ t: "Arbitre", k: (x) => nom(x.a), r: (x) => "<strong>" + esc(nom(x.a)) + '</strong><br><span class="mut">' + esc(x.r.d) + "</span>" }, { t: "Depuis", k: (x) => x.r.n, cl: "num right col-moyen", r: (x) => (x.r.k === "sansapp" ? "—" : pl(x.r.n, "jour")) }, { t: "Niveau", k: (x) => (x.a.profil || {}).niveau || "", cl: "col-moyen", r: (x) => esc((x.a.profil || {}).niveau || "—") }, { t: "", cl: "actions", r: (x) => '<button type="button" class="btn sm' + (parWa(x.a) ? " pri" : "") + '" data-act="ecrire">' + (parWa(x.a) ? "WhatsApp" : "E-mail") + "</button>" }],
      g.G, { titre: g.t, resume: pl(g.G.length, "arbitre"), tri: "Depuis", sens: -1, texte: (x) => nom(x.a) + " " + (x.a.profil || {}).niveau, recherche: A.recherche, clic: (x) => A.ouvrirFiche(x.a.id), action: (act, x) => ecrire(x) }));
    if (vus.length) { const V = lireR(); A.tableau($("suVus"), [{ t: "Arbitre", k: (x) => nom(x.a), r: (x) => "<strong>" + esc(nom(x.a)) + "</strong>" }, { t: "Raison", k: (x) => x.r.t, r: (x) => esc(x.r.t) }, { t: "Relancé", k: (x) => V[x.a.id], r: (x) => esc(A.depuis(new Date(V[x.a.id]).toISOString())) }], vus, { titre: "Déjà relancés", resume: pl(vus.length, "arbitre") + ", de retour après " + R.repos_j + " jours si rien ne change", tri: "Relancé", sens: -1, texte: (x) => nom(x.a), recherche: A.recherche, clic: (x) => A.ouvrirFiche(x.a.id) }); }
    if ($("suTous")) $("suTous").onclick = () => preparer(par, L);
  };

  // La fenêtre « Tout préparer » : un message par raison, ses destinataires, un exemple, et UN envoi. Cette action écrit aux arbitres : rien ne part sans le dernier bouton.
  function preparer(par, L) {
    par.forEach((g) => { brouillon[g.k] = brouillon[g.k] || { on: true, texte: modele(g.k), sans: new Set() }; });
    dialogue("Tout préparer", '<p class="mut">Un message par raison. {prenom} devient le prénom de chacun. Seul le bouton du bas écrit aux arbitres cochés.</p>' + par.map((g) => { const e = brouillon[g.k]; return '<fieldset class="card" data-g="' + g.k + '"><label class="chk"><input type="checkbox" data-on' + (e.on ? " checked" : "") + "><b>" + esc(g.t) + "</b></label>" +
      '<label class="f">Message<textarea rows="4" maxlength="600">' + esc(e.texte) + '</textarea></label><p class="mut" data-ex></p><details><summary data-n></summary><div class="case-l">' + g.G.map((x) => '<label><input type="checkbox" data-id="' + esc(x.a.id) + '"' + (e.sans.has(x.a.id) ? "" : " checked") + "><span>" + esc(nom(x.a)) + ' <span class="mut">' + esc(x.r.d) + "</span></span></label>").join("") + "</div></details></fieldset>"; }).join("") +
      '<p class="err" id="suErr" role="status"></p><div class="dlg-actions"><button type="button" class="btn" id="suNon">Fermer</button><button type="button" class="btn pri" id="suOui"></button></div>', (b) => {
        const maj = () => { par.forEach((g) => { const z = b.querySelector('[data-g="' + g.k + '"]'), e = brouillon[g.k], G = g.G.filter((x) => !e.sans.has(x.a.id)); z.querySelector("[data-n]").textContent = pl(G.length, "destinataire") + " sur " + g.G.length; z.querySelector("[data-ex]").innerHTML = G.length && sansSalut(e.texte) ? "Exemple : « Bonjour " + esc((G[0].a.profil || {}).prenom || "") + ", " + esc(sansSalut(avecPrenom(e.texte, G[0].a))) + " »" : "Personne ne recevra ce message."; });
          const n = envois(L, brouillon).length, o = b.querySelector("#suOui"); o.textContent = n ? "Envoyer " + pl(n, "e-mail") : "Rien à envoyer"; o.disabled = !n; };
        b.oninput = (ev) => { const z = ev.target.closest("[data-g]"); if (!z) return; const e = brouillon[z.dataset.g], c = ev.target; if (c.dataset.id) e.sans[c.checked ? "delete" : "add"](c.dataset.id); else if (c.type === "checkbox") e.on = c.checked; else e.texte = c.value; maj(); }; maj();
        b.querySelector("#suNon").onclick = fermerDlg;
        b.querySelector("#suOui").onclick = async (ev) => { const o = ev.currentTarget, T = envois(L, brouillon); o.disabled = true;
          if (A.seuils && A.seuils.envoi(T.length) && !(await A.valider({ titre: "Relancer " + pl(T.length, "arbitre"), lignes: ["Cette action écrit aux arbitres : un e-mail chacun."] }))) return maj();
          b.oninput = null; b.querySelectorAll("input,textarea").forEach((c) => (c.disabled = true)); let ok = 0; const rates = [];
          // shortcut: un appel par arbitre (environ une seconde chacun), la page doit rester ouverte ; à remplacer par un envoi groupé côté serveur au-delà d'une centaine.
          for (const { x, texte } of T) { o.textContent = "Envoi " + (ok + rates.length + 1) + " sur " + T.length + "…";
            try { await envoyer(x, texte); ok++; await noterRelance(x, "e-mail, envoi groupé"); } catch (y) { rates.push(nom(x.a) + " (" + y.message + ")"); if (/AUTH_REQUIRED|MFA_REQUIRED/.test(y.message)) break; } }
          A.cache.journal = null; GROUPES.forEach(([k]) => delete brouillon[k]);
          if (rates.length) { b.querySelector("#suErr").textContent = pl(ok, "envoyé") + " sur " + T.length + ". Pas partis : " + rates.join(", ") + ". Ils restent dans la liste."; o.textContent = "Terminé"; } else { fermerDlg(); toast(pl(ok, "relance envoyée", "relances envoyées"), "ok"); }
          if (A.courant() === "suivi") A.rendus.suivi(false).catch(A.erreur); };
      });
  }
  /** Un seul arbitre : le message est déjà écrit, Clément le relit et appuie. WhatsApp s'ouvre s'il l'a accepté, sinon l'e-mail part. */
  function ecrire(x) {
    const a = x.a, w = parWa(a);
    dialogue("Écrire à " + nom(a), "<p>" + badge(x.r.t, x.r.c) + ' <span class="mut">' + esc(x.r.d) + '</span></p><label class="f">Message<textarea id="suT" rows="6" maxlength="600">' + esc(personnel(x)) + '</textarea></label>' + (w ? "" : '<p class="mut">' + (A.waNum((a.profil || {}).telephone) ? "Il n'a pas accepté WhatsApp : le message part par e-mail." : "Pas de numéro de téléphone : le message part par e-mail.") + "</p>") + '<p class="err" id="suE" role="status"></p><div class="row"><button type="button" class="btn sm" id="suIa">Reformuler avec l\'IA</button>' + (w ? '<button type="button" class="btn sm" id="suM">Envoyer plutôt un e-mail</button>' : "") + '</div><div class="dlg-actions"><button type="button" class="btn" id="suF">C\'est fait</button>' + (w ? '<a class="btn pri" id="suW" target="_blank" rel="noopener" href="https://wa.me/' + w + '">Ouvrir WhatsApp</a>' : '<button type="button" class="btn pri" id="suM">Envoyer l\'e-mail à ' + esc((a.profil || {}).prenom || a.email) + "</button>") + "</div>", (b) => {
      const q = (s) => b.querySelector(s), txt = q("#suT"), fini = async (par) => { fermerDlg(); await noterRelance(x, par); toast(nom(a) + " sort de la liste", "ok"); if (A.courant() === "suivi") await A.rendus.suivi(false).catch(A.erreur); };
      q("#suF").onclick = () => fini("à la main"); if (w) q("#suW").onclick = (e) => { e.currentTarget.href = "https://wa.me/" + w + "?text=" + encodeURIComponent(txt.value.trim()); fini("WhatsApp").catch(A.erreur); };   // noté tout de suite : on n'insiste pas, même si la fenêtre reste ouverte
      q("#suIa").onclick = async (e) => { const o = e.currentTarget; o.disabled = true; o.textContent = "L'IA écrit…"; try { txt.value = await A.ia.rediger("Réécris ce message pour relancer un arbitre : chaleureux, 2 ou 3 phrases, sans reproche, sans signature. Garde le prénom s'il y est.", "Situation : " + x.r.t + ", " + x.r.d + "\nMessage de départ : " + txt.value); } catch (y) { q("#suE").textContent = "IA indisponible : " + y.message; } o.disabled = false; o.textContent = "Reformuler avec l'IA"; };
      q("#suM").onclick = async (e) => { const o = e.currentTarget, texte = sansSalut(txt.value); if (!texte) return (q("#suE").textContent = "Le message est vide."); o.disabled = true; try { await envoyer(x, texte); A.cache.journal = null; await fini("e-mail"); } catch (y) { q("#suE").textContent = "L'e-mail n'est pas parti : " + y.message; o.disabled = false; } };
    });
  }

  // ---------- Matchs à venir ----------
  let horizon = 14;
  /** Un nombre par jour, jours sans match compris, du jour « de » (AAAA-MM-JJ) et sur n jours. */
  const chaqueJour = (P, de, n) => { const par = Object.fromEntries((P || []).map((x) => [String(x.jour).slice(0, 10), Number(x.n) || 0])); return Array.from({ length: n + 1 }, (_, i) => { const d = new Date(Date.parse(de + "T12:00:00Z") + i * J).toISOString().slice(0, 10); return { d, n: par[d] || 0 }; }); };
  A.suivi.chaqueJour = chaqueJour;
  const jourLong = (d) => new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }), paire = (L) => ({ valeurs: () => (L() || []).map((x) => x[0]), nom: (v) => ((L() || []).find((x) => x[0] === v) || [0, "?"])[1] || "Sans nom" }), sansNom = (v) => (v === "—" ? "Non précisé" : v);
  A.rendus.agenda = async function () {
    const el = $("sec-agenda"), n = horizon; attendre(el); let V = {}, vue = null;
    const lu = await A.listeLue("matchs", { cases: ["arbitre", "date", "division", "payeur"], jours: () => n, recu: (j) => { V = j.valeurs || V; } }); if (A.courant() !== "agenda" || n !== horizon) return;
    const C = lu.j.comptes || {}, T = chaqueJour(lu.j.par_jour, A.jourIso(), n), max = T.reduce((m, x) => (x.n > m.n ? x : m), T[0]), we = T.filter((x) => [0, 6].includes(new Date(x.d + "T12:00:00Z").getUTCDay())).reduce((s, x) => s + x.n, 0);
    el.innerHTML = '<div class="toolbar"><label class="row">Sur les <select id="agJ">' + [7, 14, 30, 60].map((k) => '<option value="' + k + '"' + (k === n ? " selected" : "") + ">" + k + " prochains jours</option>").join("") + "</select></label></div>" +
      '<div class="tiles">' + tuile("navy", VZ.n(C.tous), "Matchs à venir", "pour " + pl(C.arbitres || 0, "arbitre")) + tuile("green", esc(A.eur(C.du)), "Indemnités", "prévues sur ces matchs") + tuile(C.sans_indemnite ? "orange" : "green", VZ.n(C.sans_indemnite), "Sans indemnité", C.sans_indemnite ? "montant pas encore connu" : "tous les montants sont connus") + (C.km != null ? tuile("", VZ.n(Math.round(C.km)) + " km", "Kilomètres", "aller-retour, tous les matchs") : "") + "</div>" +
      (C.tous ? '<div class="vz-g2">' + VZ.carte("Matchs par jour", "", VZ.aire([{ nom: "Matchs", v: T.map((x) => x.n) }], T.map((x) => x.d.slice(8) + "/" + x.d.slice(5, 7)), { h: 180 }) + A.dit("Le jour le plus chargé est " + esc(jourLong(max.d)) + " avec " + pl(max.n, "match") + ".")) +
        VZ.carte("Week-end ou semaine", "", VZ.anneau([{ l: "Week-end", v: we, c: "#2563EB" }, { l: "Semaine", v: C.tous - we, c: "#F59E0B" }], Math.round(we / C.tous * 100) + "\u00a0%", "le week-end") + A.dit(pl(we, "match") + " le week-end, " + VZ.n(C.tous - we) + " en semaine.")) + "</div>" : "") +
      '<div id="agT"></div>' + A.replier({ titre: "Carte des matchs", cle: "agCarte", resume: "les 50 premiers matchs, avec les filtres choisis", corps: '<div class="card"><p class="mut" id="agEtat"></p><div id="agMap" class="ag-map"></div></div>' });
    $("agJ").onchange = (e) => { horizon = Number(e.target.value); A.rendus.agenda().catch(A.erreur); };
    // La carte suit la recherche et les filtres du tableau ; elle ne se dessine que dépliée (une salle par seconde au plus : règle d'OpenStreetMap).
    const pli = el.querySelector('[data-repli="agCarte"]'); let dessinee = "", tour = 0;
    const carte = async () => { const c = JSON.stringify([vue && vue.q, vue && vue.cases]); if (!pli.open || c === dessinee) return; dessinee = c; const t = ++tour, l = (await lu.serveur(Object.assign({ q: "", cases: [] }, vue, { page: 0, parPage: 50 }))).lignes; if (t !== tour || !pli.isConnected) return;
      $("agMap").outerHTML = '<div id="agMap" class="ag-map"></div>'; $("agEtat").textContent = l.length ? "Une épingle par salle, clique pour voir les matchs." : "Aucun match à placer."; if (l.length) await A.agCarte($("agMap"), $("agEtat"), l); };
    A.tableau($("agT"), [
      { t: "Date", r: (x) => "<strong>" + esc(A.fmtD(x.date_match)) + '</strong><br><span class="mut">' + esc(x.heure_rdv || "") + "</span>" }, { t: "Arbitre", r: (x) => esc(nomL(x)) + '<br><span class="mut">' + esc([x.mon_role, x.collegue_nom && "avec " + x.collegue_nom].filter(Boolean).join(", ")) + "</span>" },
      { t: "Match", r: (x) => esc([x.recevant, x.visiteur_evenement].filter(Boolean).map(A.casseNom).join(" – ")) + '<br><span class="mut">' + esc(A.casseNom([x.salle, x.ville].filter(Boolean).join(" · "))) + "</span>" }, { t: "Division", cl: "col-moyen", r: (x) => esc(sansNom(x.division)) + '<br><span class="mut">' + esc(x.libelle_competition || x.format || "") + "</span>" }, { t: "Payeur", cl: "col-moyen", r: (x) => esc(sansNom(x.payeur)) },
      { t: "Km", cl: "num right col-moyen", r: (x) => esc(x.km_a_r_stats || "—") }, { t: "Indemnité", cl: "num right", r: (x) => (x.indemnite_totale != null ? esc(A.eur(x.indemnite_totale)) : "—") }],
    [], { titre: "Liste des matchs", resume: (l, t) => (t === C.tous ? pl(t, "match", "matchs") : pl(t, "match trouvé", "matchs trouvés")), chercher: "Chercher un arbitre, une équipe, une ville", recherche: A.recherche, clic: (x) => A.ouvrirFiche(x.user_id), vide: "Aucun match avec ces filtres",
      cases: [Object.assign({ t: "Arbitre" }, paire(() => V.arbitre)), { t: "Date", valeurs: () => V.date || [], nom: jourLong }, { t: "Division", valeurs: () => V.division || [], nom: sansNom }, { t: "Payeur", valeurs: () => V.payeur || [], nom: sansNom }], serveur: async (r) => { const x = await lu.serveur(r); vue = r; carte().catch(A.erreur); return x; } });
    pli.addEventListener("toggle", () => carte().catch(A.erreur));
  };

  // ---------- Paiements ----------
  const nomMois = (m) => new Date(m + "-15T12:00:00Z").toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  /** La phrase sous l'évolution : le dernier mois complet comparé à celui d'avant. auj : « AAAA-MM ». */
  function direMois(P, auj) { const F = (P || []).filter((x) => x.mois < auj), a = F[F.length - 1], b = F[F.length - 2]; if (!a) return "Pas encore un mois complet à comparer."; const suit = b && Date.parse(a.mois + "-01") - Date.parse(b.mois + "-01") < 32 * J;
    return "En " + nomMois(a.mois) + ", les arbitres ont reçu " + A.eur(a.recu) + (suit ? ", " + A.evolution(Number(a.recu), Number(b.recu), "le mois d'avant", A.eur) : "") + (a.delai != null ? ". Ils ont été payés en " + pl(a.delai, "jour") + (suit && b.delai != null && b.delai !== a.delai ? " (" + b.delai + " le mois d'avant)" : "") : "") + "."; }
  A.suivi.direMois = direMois;
  A.SECTIONS.paiements = "Paiements";
  A.rendus.paiements = async function () {
    const el = $("sec-paiements"); attendre(el); let V = {};
    const lu = await A.listeLue("paiements", { cases: ["payeur", "arbitre"], recu: (j) => { V = j.valeurs || V; } }); if (A.courant() !== "paiements") return;
    const C = lu.j.comptes || {}, P = lu.j.par_payeur || [], M = lu.j.par_mois || [], pire = P.find((x) => x.retard > 0), lent = P.filter((x) => x.n_payes >= 3).sort((a, b) => b.delai_median - a.delai_median)[0], tot = (Number(C.recu) || 0) + (Number(C.attendu) || 0) + (Number(C.retard) || 0), j = (v) => A.mesure(v, (x) => pl(Math.round(x), "jour"));
    el.innerHTML = (C.n_retard ? A.encadre("info", esc(A.eur(C.retard)) + " en retard", pl(C.n_retard, "match", "matchs") + " pour " + pl(C.arbitres_retard, "arbitre") + (pire ? ". Le plus gros retard vient de " + esc(sansNom(pire.payeur)) + " : " + esc(A.eur(pire.retard)) : "") + ".") : A.encadre("ok", "Aucun paiement en retard", "Tous les matchs passés sont payés ou encore dans les délais.")) +
      '<div class="tiles">' + tuile("navy", esc(A.eur(C.attendu)), "À recevoir", "encore dans les délais") + tuile(C.n_retard ? "red" : "green", esc(A.eur(C.retard)), "En retard", "date de paiement dépassée") + tuile("gold", j(C.delai_median), "Délai habituel", C.n_payes ? "la moitié des paiements arrivent avant" : "aucun paiement daté") + tuile("green", tot ? Math.round(C.recu / tot * 100) + "\u00a0%" : A.mesure(null), "Déjà payé", esc(A.eur(C.recu)) + " reçus") + "</div>" +
      '<div class="vz-g2"><div class="card"><div class="card-head"><h3>Qui paie vite, qui paie tard</h3></div><div id="paP"></div>' + A.dit(lent ? "Le plus lent est " + esc(sansNom(lent.payeur)) + " : " + pl(Math.round(lent.delai_median), "jour") + " en général, contre " + pl(Math.round(C.delai_median), "jour") + " pour l'ensemble." : "Pas encore assez de paiements datés pour comparer les payeurs.") + '</div>' +
      (M.length ? VZ.carte("Argent reçu par les arbitres", "12 derniers mois", VZ.aire([{ nom: "Reçu", v: M.map((x) => Number(x.recu) || 0), c: "#16A34A" }], M.map((x) => x.mois.slice(5) + "/" + x.mois.slice(2, 4)), { type: "barres", u: "\u00a0€" }) + A.dit(esc(direMois(M, A.jourIso().slice(0, 7))))) : "") +
'</div><div id="paR"></div><p class="mut">Un ancien match jamais pointé compte comme un retard : dans la fiche de l\'arbitre, « Solder l\'historique » le corrige.</p><div id="paA"></div>';
    A.tableau($("paP"), [{ t: "Payeur", k: "payeur", r: (x) => "<strong>" + esc(sansNom(x.payeur)) + '</strong><br><span class="mut">' + pl(x.n, "match", "matchs") + '<span class="si-etroit">, ' + (x.delai_median == null ? "délai pas mesuré" : "payés en " + pl(Math.round(x.delai_median), "jour")) + "</span></span>" }, { t: "Délai habituel", k: "delai_median", cl: "right col-moyen", r: (x) => (x.delai_median == null ? '<span class="mut">pas mesuré</span>' : pl(Math.round(x.delai_median), "jour")) }, { t: "En retard", k: "retard", cl: "num right", r: (x) => (x.n_retard ? '<strong class="err">' + esc(A.eur(x.retard)) + '</strong><br><span class="mut">' + pl(x.n_retard, "match", "matchs") + "</span>" : '<span class="mut">aucun</span>') }, { t: "À recevoir", k: "attendu", cl: "num right col-moyen", r: (x) => esc(A.eur(x.attendu)) }], P, { tri: "En retard", sens: -1, parPage: 10, vide: "Aucun payeur pour l'instant", texte: (x) => x.payeur });
    A.tableau($("paR"), [{ t: "Arbitre", r: (x) => "<strong>" + esc(nomL(x)) + '</strong><br><span class="mut">' + esc(sansNom(x.payeur)) + "</span>" }, { t: "Match", cl: "col-moyen", r: (x) => esc(A.fmtD(x.date)) + '<br><span class="mut">' + esc([x.recevant, x.visiteur].filter(Boolean).map(A.casseNom).join(" – ") || x.competition || "") + "</span>" }, { t: "Retard", cl: "right", r: (x) => pl(x.jours, "jour") + (x.attendue ? '<br><span class="mut">prévu le ' + esc(A.fmtD(x.attendue)) + "</span>" : "") }, { t: "Montant", cl: "num right", r: (x) => esc(A.eur(x.montant)) }],
      [], { titre: "Matchs en retard", resume: (l, t) => (t ? pl(t, "match", "matchs") + ", le plus ancien d'abord" : "aucun"), chercher: "Chercher un retard", recherche: A.recherche, vide: "Aucun retard", clic: (x) => A.ouvrirFiche(x.user_id), cases: [{ t: "Payeur", valeurs: () => V.payeur || [], nom: sansNom }, Object.assign({ t: "Arbitre" }, paire(() => V.arbitre))], serveur: lu.serveur });
    A.tableau($("paA"), [{ t: "Arbitre", r: (x) => "<strong>" + esc(nomL(x)) + "</strong>" }, { t: "En retard", cl: "num right", r: (x) => (x.retard ? '<strong class="err">' + esc(A.eur(x.retard)) + '</strong><br><span class="mut">' + pl(x.n_retard, "match", "matchs") + "</span>" : '<span class="mut">aucun</span>') }, { t: "À recevoir", cl: "num right", r: (x) => esc(A.eur(x.attendu)) }, { t: "Reçu", cl: "num right", r: (x) => esc(A.eur(x.recu)) }],
      [], { titre: "Détail par arbitre", resume: (l, t) => pl(t, "arbitre") + ", le plus gros retard d'abord", tri: "En retard", sens: -1, clic: (x) => A.ouvrirFiche(x.id), serveur: A.serveur("arbitres", { tris: { "Arbitre": "prenom", "En retard": "retard", "À recevoir": "attendu", "Reçu": "recu" } }) });
  };

  // ---------- Convocations mal lues : plus de page « Alertes », un point par arbitre dans « À faire » ----------
  // Gardé : ce qu'il faut compléter dans la fiche. Laissé de côté : annulations, écarts de barème et « pas ta convocation » (rien à corriger, l'arbitre les voit dans son app).
  const CAUSES = [[/indemnit[ée] manquante/i, "indemnité"], [/kilom[ée]trage manquant/i, "kilométrage"], [/adresse salle manquante/i, "adresse de la salle"], [/bloc arbitre .* non trouv/i, "arbitre introuvable dans la convocation"], [/indemniseur non reconnu/i, "payeur"], [/part fixe inconnue/i, "part fixe"], [/date lue par l'IA/i, "date à vérifier"], [/import erron/i, "import à refaire"], [/pdf|pi[èe]ce jointe|illisible/i, "PDF illisible"]];
  /** items (alertes.global) → un point « À faire » par arbitre, un match à venir d'abord. auj : AAAA-MM-JJ. */
  function malLues(items, auj) {
    const par = new Map();
    (items || []).filter((x) => x.section !== "infos").forEach((x) => { const c = (x.alertes || []).flatMap((a) => String(a).split("|")).filter((m) => !/pas ta convocation/i.test(m)).map((m) => (CAUSES.find((k) => k[0].test(m)) || [])[1]).filter(Boolean); if (!c.length) return;
      const g = par.get(x.user_id) || par.set(x.user_id, { id: x.user_id, nom: nomL(x), uids: [], causes: new Set(), avenir: false }).get(x.user_id); g.uids.push(x.uid); c.forEach((k) => g.causes.add(k)); if (String(x.date || "") >= auj) g.avenir = true; });
    return [...par.values()].map((g) => ({ cle: g.id + "|" + g.uids.join(), s: g.avenir ? 2 : 3, t: "Convocation mal lue : " + g.nom, d: "à corriger dans sa fiche : " + [...g.causes].join(", ") + (g.uids.length > 1 ? " (" + g.uids.length + " matchs)" : ""), l: "#arbitres/" + g.id }));
  }
  A.suivi.malLues = malLues;
  A.aFaire.ajouter({ id: "convocations", nom: "Convocations mal lues", lire: async (force) => { if (force || !A.cache.alertesG) A.cache.alertesG = await A.admin("alertes.global"); return malLues(A.cache.alertesG.items, A.jourIso()); } });

  // ---------- Points « À faire » de cette page ----------
  A.aFaire.ajouter({ id: "suivi", nom: "Arbitres à relancer", lire: async (force) => { const { L } = liste(await charger(force)); A.compter("suivi", L.length); const n = L.length;
    return n ? [{ cle: L.map((x) => x.a.id + x.r.k).join(), s: 3, t: n + (n > 1 ? " arbitres à relancer" : " arbitre à relancer"), d: L.slice(0, 3).map((x) => A.nomDe(x.a.profil, x.a.email) + " " + x.r.t).join(" · "), l: "#suivi" }] : []; } });
  // Tickets qui attendent depuis trop longtemps, et coût de l'IA (mêmes chiffres que Services & coûts).
  A.aFaire.ajouter({ id: "tickets_vieux", nom: "Tickets", lire: async (force) => { if (force || !A.cache.tickets) A.cache.tickets = (await A.admin("tickets.liste")).data || []; const h = regle("admin.suivi").ticket_h, L = A.cache.tickets.filter((t) => t.statut !== "Fermé" && !t.reponse && Date.now() - new Date(t.created_at) > h * 36e5);
    return L.length ? [{ cle: L.map((t) => t.id).join(), s: 2, t: L.length + (L.length > 1 ? " tickets attendent" : " ticket attend") + " une réponse depuis plus de " + h + " h", d: "l'IA peut préparer la réponse", l: "#tickets" }] : []; } });
});
