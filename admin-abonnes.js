/* b289 — ARBITRES, NOUVEAUX COMPTES, ABONNEMENTS (revue de Clément du 26/12/2026).
   Arbitres : trouver quelqu'un d'abord, puis 4 chiffres expliqués ; la liste, repliée, est calculée par la base (25 lignes à la fois).
   Nouveaux comptes : seulement ceux qui sont bloqués, la raison en clair et le bouton qui débloque. Abonnements : seulement ce qui demande un geste. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, etiquettes, fmt, depuis, toast, confirmer, dialogue, fermerDlg, admin, cache, VZ } = A, J = 864e5;
  const pl = (n, un, plus) => VZ.n(n) + " " + (n > 1 ? plus || un + "s" : un), nomL = (x) => A.nomDe({ prenom: x.prenom, nom_ffbb: x.nom != null ? x.nom : x.nom_ffbb }, x.email);
  const zones = (z) => [z && z.cd, z && z.ligue, z && z.cf ? "CF" : ""].filter(Boolean).join(" · ") || "—", copier = (t) => navigator.clipboard.writeText(t).then(() => toast("Copié", "ok"), (e) => toast(e.message, "err"));
  const tuile = (c, v, l, s) => '<div class="tile ' + c + '"><b>' + v + "</b><span>" + l + "</span><small>" + s + "</small></div>", jour = (d) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "");
  // Une courte liste à traiter : la personne, la raison, ses boutons dessous sur téléphone. 10 lignes au plus, le bouton principal prend toujours la première.
  const aTraiter = (z, L, ligne, agir) => { z.innerHTML = '<ul class="an-l">' + L.slice(0, 10).map((x, k) => '<li data-n="' + k + '">' + ligne(x) + "</li>").join("") + "</ul>" + (L.length > 10 ? '<p class="mut">Et ' + pl(L.length - 10, "autre") + ", qui apparaîtront à mesure que tu avances.</p>" : ""); z.onclick = (e) => { const b = e.target.closest("[data-act]"); if (b) agir(b.dataset.act, L[b.closest("[data-n]").dataset.n]); }; };
  const attendre = (el) => { if (!el.innerHTML) el.innerHTML = '<p class="mut">Chargement…</p>'; };
  const quandOuvert = (el, cle, faire) => { const d = el.querySelector('[data-repli="' + cle + '"]'); let fait = false; const go = () => { if (d.open && !fait) { fait = true; faire(d.querySelector(".repli-c")).catch((e) => { fait = false; A.erreur(e); }); } }; d.addEventListener("toggle", go); go(); };

  /** Lit la première page d'une liste calculée par la base AVANT de dessiner (les chiffres du haut viennent de la même réponse), puis la rend au tableau sans la relire.
      depart : le tri du tableau, { tri, sens }. Rend { j: réponse entière, serveur: à passer au tableau }. */
  A.listeLue = async (quoi, o, depart) => {
    let j = {}, pret; const lire = A.serveur(quoi, Object.assign({}, o, { recu: (x) => { j = x; if (o.recu) o.recu(x); } }));
    pret = await lire(Object.assign({ q: "", tri: null, sens: 1, page: 0, parPage: 25, cases: [] }, depart));
    return { j, serveur: (r) => { const x = pret; pret = null; return x && !r.q ? x : lire(r); } };
  };

  // ---------- Vus récemment : les 5 dernières fiches ouvertes, gardées sur cet appareil ----------
  const CLE_VUS = "rt_admin_fiches_vues", ajouterVu = (L, id, nom) => [{ id, nom }].concat(L.filter((x) => x.id !== id)).slice(0, 5);
  const lireVus = () => { try { const L = JSON.parse(localStorage.getItem(CLE_VUS)); return Array.isArray(L) ? L : []; } catch (e) { return []; } };
  const dessinerVus = () => { const z = $("arVus"), L = lireVus(); if (z) z.innerHTML = L.length ? '<span class="mut">Vus récemment</span>' + L.map((x) => '<button type="button" class="btn sm" data-vu="' + esc(x.id) + '">' + esc(x.nom) + "</button>").join("") : ""; };
  const ouvrirAvant = A.ouvrirFiche;
  A.ouvrirFiche = async (id, saison) => { await ouvrirAvant(id, saison); const t = String($("drawerTitre").textContent || "").split(" — ");   // le titre de la fiche est « Nom — e-mail » une fois lue
    if (t.length > 1) { try { localStorage.setItem(CLE_VUS, JSON.stringify(ajouterVu(lireVus(), id, t[0]))); } catch (e) { /* stockage refusé : pas de liste */ } dessinerVus(); } };

  // ---------- Arbitres et OTM ----------
  const choisis = new Map();   // arbitres cochés pour une action groupée : identifiant → nom
  const STATUTS = { actif: "Actif", moteur_pret: "Code envoyé", inscrit: "Inscrit", suspendu: "Suspendu" }, OFF = { arbitre: ["Arbitre", "blue"], otm: ["OTM", "teal"], "les-deux": ["Arbitre et OTM", "teal"] };
  const MOTEUR = { central: ["Central", "green"], google: ["Google", "orange"], aucun: ["Aucun", "gray"] }, ETAT_ABO = { a_decider: "Accès complet", essai: "Essai", actif: "Formule en cours", resilie: "Résilié" };
  const nomFormule = (f) => (!f || f === "—" ? "Aucune" : A.PACKS[f] || f), minutes = (m) => A.minutesTxt(Number(m) || 0);
  A.SECTIONS.arbitres = "Arbitres et OTM";
  A.rendus.arbitres = async function (force, params) {
    const el = $("sec-arbitres"), p = (params && params[0]) || "", otm = p === "otm"; attendre(el);
    if (/^[0-9a-f-]{36}$/i.test(p)) { history.replaceState(null, "", "#arbitres"); A.ouvrirFiche(p); }
    let V = {};
    const lu = await A.listeLue("arbitres", { cases: ["statut", "officiel", "comite", "moteur", "formule"], filtres: () => (otm ? { officiel: ["otm", "les-deux"] } : {}), recu: (j) => { V = j.valeurs || V; },
      tris: { "Arbitre": "prenom", "Statut": "statut", "Rôle": "officiel", "Comité": "comite", "Moteur": "moteur", "Dernière visite": "derniere_activite", "Matchs": "matchs", "Convoc. 30 j": "convoc_30j", "Temps 7 j": "minutes_7j", "Relevé": "derniere_synchro", "Notifications": "push", "Formule": "formule" } }, { tri: "Arbitre" });
    if (A.courant() !== "arbitres") return;
    const C = lu.j.comptes || {}, n = C.tous || 0; A.compter("arbitres", n);
    el.innerHTML = '<div id="arT"></div>' + A.replier({ titre: "Chiffres et classements", cle: "arStats", resume: "matchs, argent, temps passé, tableau complet" });
    const cases = [["Statut", "statut", (v) => STATUTS[v] || v], ["Rôle", "officiel", (v) => (OFF[v] || [v])[0]], ["Comité", "comite", (v) => (v === "—" ? "Non précisé" : v)], ["Moteur", "moteur", (v) => (MOTEUR[v] || [v])[0]], ["Formule", "formule", nomFormule]].map(([t, k, nom]) => ({ t, valeurs: () => V[k] || [], nom }));
    A.tableau($("arT"), [
      { t: "✓", cl: "sel", r: (x) => '<input type="checkbox" data-sel="' + esc(x.id) + '" data-nom="' + esc(nomL(x)) + '"' + (choisis.has(x.id) ? " checked" : "") + ' aria-label="Choisir ' + esc(nomL(x)) + '">' },
      { t: "Arbitre", r: (x) => "<strong>" + esc(nomL(x)) + '</strong><br><span class="mut ellip" title="' + esc(x.email) + '">' + esc(x.email) + "</span>" },
      { t: "Statut", r: (x) => badge(STATUTS[x.statut] || x.statut, { actif: "green", suspendu: "red" }[x.statut] || "orange") },
      { t: "Rôle", cl: "col-moyen", r: (x) => (OFF[x.officiel] ? badge(OFF[x.officiel][0], OFF[x.officiel][1]) : "—") },
      { t: "Comité", cl: "col-moyen", r: (x) => esc([x.comite, x.ligue].filter(Boolean).join(" · ") || "—") + '<br><span class="mut">' + esc(x.niveau || "") + "</span>" },
      { t: "Moteur", cl: "col-moyen", r: (x) => badge(...(MOTEUR[x.moteur] || [x.moteur, "gray"])) },
      { t: "Dernière visite", r: (x) => esc(x.derniere_activite ? depuis(x.derniere_activite) : "jamais") },
      { t: "Matchs", cl: "num right", r: (x) => VZ.n(x.matchs) + (x.matchs_otm ? '<br><span class="mut">' + VZ.n(x.matchs_otm) + " OTM</span>" : "") },
      { t: "Formule", r: (x) => esc(x.formule ? nomFormule(x.formule) : ETAT_ABO[x.etat_abo] || "—") },
      { t: "Convoc. 30 j", cl: "num right col-large", r: (x) => VZ.n(x.convoc_30j) + '<br><span class="mut">' + VZ.n(x.convoc_7j) + " en 7 j</span>" },
      { t: "Temps 7 j", cl: "num right col-large", r: (x) => esc(minutes(x.minutes_7j)) },
      { t: "Relevé", cl: "col-large", r: (x) => (x.derniere_synchro ? esc(depuis(x.derniere_synchro)) : "—") },
      { t: "Notifications", cl: "col-large", r: (x) => etiquettes([x.push ? badge(pl(x.push, "appareil"), x.push_echecs ? "orange" : "green") : badge("aucune", "gray"), x.push_echecs && badge(pl(x.push_echecs, "échec"), "orange"), x.cgu ? "" : badge("CGU non acceptées", "red")]) },
    ], [], { titre: otm ? "Les OTM" : "Tous les comptes", resume: (L, t) => (t === n ? pl(n, "compte") + ", " + VZ.n(C.actifs_7j) + " venus cette semaine" : pl(t, "compte trouvé", "comptes trouvés")), ouvert: otm, chercher: "Trouver un arbitre : prénom, nom, e-mail, comité…", recherche: A.recherche, cases, tri: "Arbitre", serveur: lu.serveur, vide: "Personne ne correspond. Essaie avec moins de lettres.", clic: (x) => A.ouvrirFiche(x.id) });
    const bloc = document.createElement("div"), champ = $("arT").querySelector(".cherche");
    bloc.innerHTML = '<div class="toolbar"><button type="button" class="btn pri" id="arInviter">Inviter un arbitre</button><button type="button" class="btn sm" id="arCreer">Créer sans mail</button><span class="sp"></span><button type="button" class="btn sm" id="btnCsvArb">Exporter</button></div><div class="toolbar" id="arVus"></div>' + (otm ? '<div class="toolbar"><a class="btn sm" href="#arbitres">OTM seulement ×</a></div>' : "") +
      (n ? A.encadre(C.jamais ? "info" : "ok", VZ.n(C.actifs_30j) + " comptes sur " + VZ.n(n) + " ont servi ce mois-ci", C.jamais ? pl(C.jamais, "personne n'est jamais entrée", "personnes ne sont jamais entrées") + " : un message suffit souvent." : "Tout le monde est déjà entré dans l'app.", C.jamais ? '<a class="btn sm" href="#suivi">Voir qui relancer</a>' : "") : A.encadre("info", "Aucun compte pour l'instant", "Invite un premier arbitre.")) + '<div class="tiles">' +
      tuile("navy", VZ.n(n), "Comptes", pl(C.nouveaux_30j || 0, "nouveau", "nouveaux") + " en 30 jours, " + esc(A.evolution(C.nouveaux_30j, C.nouveaux_avant, "les 30 jours d'avant"))) +
      tuile("green", VZ.n(C.actifs_7j), "Venus cette semaine", "soit " + (n ? Math.round(C.actifs_7j / n * 100) : 0) + " % des comptes, " + VZ.n(C.actifs_30j) + " sur 30 jours") +
      tuile(C.jamais ? "orange" : "green", VZ.n(C.jamais), "Jamais venus", "un compte existe, mais l'app n'a jamais été ouverte") +
      tuile(C.retard ? "red" : "green", esc(A.eur(C.du)), "Argent en retard", "attendu par " + pl(C.retard || 0, "arbitre") + " : date de paiement dépassée") + "</div>";
    champ.after(bloc); champ.addEventListener("input", (e) => { bloc.hidden = !!e.target.value.trim(); });   // pendant une recherche, les réponses viennent juste sous le champ
    dessinerVus(); $("arVus").onclick = (e) => { const b = e.target.closest("[data-vu]"); if (b) A.ouvrirFiche(b.dataset.vu); };
    $("arT").querySelector("details.repli").insertAdjacentHTML("beforebegin", '<div id="arSel" class="toolbar" hidden></div>');
    const barre = () => { const b = $("arSel"), k = choisis.size; b.hidden = !k; b.innerHTML = k ? "<b>" + pl(k, "arbitre choisi", "arbitres choisis") + "</b>" + [["code", "Envoyer le code"], ["offrir", "Offrir une formule"], ["suspendre", "Suspendre"], ["reactiver", "Réactiver"], ["vider", "Tout décocher"]].map(([g, l]) => '<button type="button" class="btn sm" data-g="' + g + '">' + l + "</button>").join("") : ""; };
    $("arT").addEventListener("change", (e) => { const c = e.target.closest("[data-sel]"); if (!c) return; if (c.checked) choisis.set(c.dataset.sel, c.dataset.nom); else choisis.delete(c.dataset.sel); barre(); }); barre();
    $("arSel").onclick = (e) => { const g = e.target.closest("[data-g]"); if (!g) return; if (g.dataset.g !== "vider") return grouper(g.dataset.g).catch(A.erreur); choisis.clear(); barre(); $("arT").querySelectorAll("[data-sel]").forEach((c) => (c.checked = false)); };
    $("arInviter").onclick = () => ajouter("Inviter un arbitre", "Un mail d'invitation part tout de suite à", "Inviter", "user.inviter", "Invitation envoyée");
    $("arCreer").onclick = () => ajouter("Créer un compte sans mail", "Aucun mail ne part. Tu enverras le code depuis la fiche de", "Créer", "user.creer", "Compte créé, aucun mail envoyé");
    $("btnCsvArb").onclick = async (e) => { const b = e.currentTarget; b.disabled = true;
      try { const L = (await admin("arbitres.liste")).data || []; A.csv([["prenom", "nom_ffbb", "email", "adresse_reception", "statut", "officiel", "niveau", "zones", "moteur", "derniere_connexion", "matchs", "derniere_synchro", "push", "cgu", "offres_mail", "offres_whatsapp"]].concat(L.map((u) => { const q = u.profil || {}, m = q.communications || {};
        return [q.prenom, q.nom_ffbb, u.email, q.adresse_reception, u.banni ? "suspendu" : q.statut || (u.invite ? "inscrit" : "actif"), A.officielDe ? A.officielDe(u) : "", q.niveau, zones(q.zones), q.api_url ? (A.moteurCentral.est(u) ? "central" : "google") : "non", u.derniere_connexion, u.matchs, u.derniere_synchro, (u.push || {}).n || 0, (u.consentement || {}).version, m.offres ? "oui" : "non", m.whatsapp ? "oui" : "non"]; })), "arbitres.csv"); }
      catch (x) { toast(x.message, "err"); } b.disabled = false; };
    quandOuvert(el, "arStats", chiffres);
  };

  async function ajouter(titre, phrase, libelle, action, fait) {
    const email = await A.saisir(titre, "Son adresse e-mail :", "prenom.nom@exemple.fr", (v) => (/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(v) ? null : "Cette adresse n'a pas l'air complète"), "Continuer"); if (!email) return;
    if (!(await confirmer(titre, phrase + " <strong>" + esc(email) + "</strong>.", libelle))) return;
    try { await admin(action, { email }); toast(fait, "ok"); A.invalider(false); await A.naviguer(true); } catch (e) { toast(e.message, "err"); }
  }
  const finSaison = () => window.RT_COMMUNS.finSaison();
  async function grouper(quoi) {
    const L = [...choisis]; let faire = (id) => admin({ code: "code.regenerer", suspendre: "user.suspendre", reactiver: "user.reactiver" }[quoi], { user_id: id }), titre = { code: "Envoyer le code de première connexion", suspendre: "Suspendre", reactiver: "Réactiver" }[quoi];
    if (quoi === "offrir") {
      const c = await new Promise((res) => dialogue("Offrir une formule à " + pl(L.length, "arbitre"), '<label class="f">Formule<select id="gF"><option value="elite">Élite</option><option value="pro">Pro</option><option value="essentiel">Essentiel</option></select></label><label class="f">Jusqu\'au<input type="date" id="gJ" value="' + finSaison() + '"></label><p class="mut tiny">Aucun prélèvement. Un arbitre qui paie au mois est refusé : résilie d\'abord son abonnement.</p><div class="dlg-actions"><button class="btn" id="gN">Annuler</button><button class="btn pri" id="gO">Continuer</button></div>',
        (z) => { z.querySelector("#gN").onclick = () => { fermerDlg(); res(null); }; z.querySelector("#gO").onclick = () => { const v = { f: z.querySelector("#gF").value, j: z.querySelector("#gJ").value }; fermerDlg(); res(v.j ? v : null); }; }));
      if (!c) return; titre = "Offrir " + nomFormule(c.f) + " jusqu'au " + jour(c.j); faire = (id) => A.rpcAdmin("rt_admin_offrir", { p_user: id, p_action: "offrir", p_formule: c.f, p_jusqu_au: c.j, p_clips: false });
    }
    if (!(await confirmer(titre, "<b>" + pl(L.length, "arbitre") + "</b> : " + esc(L.map((x) => x[1]).join(", ")) + "." + (quoi === "code" ? "<br>Un mail part à chacun." : ""), "Lancer", quoi === "suspendre"))) return;
    const rates = []; for (const [id, nom] of L) try { await faire(id); } catch (x) { rates.push(nom + " : " + x.message); }
    dialogue(titre, "<p><b>" + pl(L.length - rates.length, "fait") + "</b>" + (rates.length ? ", " + pl(rates.length, "refusé") + " :</p><ul>" + rates.map((r) => "<li>" + esc(r) + "</li>").join("") + "</ul>" : ".</p>"));
    choisis.clear(); cache.abos = undefined; A.invalider(false); await A.naviguer(true);
  }

  // ---------- Chiffres et classements (saison), lus seulement quand on ouvre le repli ----------
  const COLS = { prenom: "Prénom", nom: "Nom officiel", statut: "Statut", niveau: "Niveau", comite: "Comité", ligue: "Ligue", cf: "Championnat de France", inscrit_le: "Inscrit le", accueil_termine: "Accueil terminé", derniere_activite: "Dernière activité", jours_actifs_30j: "Jours actifs 30 j", minutes_30j: "Minutes 30 j", appareil_principal: "Appareil principal", onglet_prefere: "Page préférée", matchs_saison: "Matchs saison", f5x5: "5x5", f3x3: "3x3", a_venir: "À venir", km_saison: "Km saison", indemnites_saison: "Indemnités saison (€)", recu_saison: "Reçu (€)", reste_a_recevoir: "Reste à recevoir (€)", en_retard: "Paiements en retard", delai_paiement_moyen_j: "Délai de paiement moyen (j)", matchs_historique: "Matchs (historique)", saisons: "Saisons suivies", dernier_match_importe: "Dernier match importé" };
  /** Les 10 premiers sur une valeur, et leur part du total en % (null si rien). */
  const podium = (U, k) => { const T = U.filter((u) => Number(u[k]) > 0).sort((a, b) => b[k] - a[k]), tot = T.reduce((t, u) => t + Number(u[k]), 0), D = T.slice(0, 10); return { D, tot, part: tot ? Math.round(D.reduce((t, u) => t + Number(u[k]), 0) / tot * 100) : null }; };
  async function chiffres(z) {
    z.innerHTML = '<p class="mut">Chargement…</p>'; const S = cache.userstats || (cache.userstats = await A.rpcAdmin("rt_stats_users")), U = S.arbitres || [], som = (k) => U.reduce((t, u) => t + (Number(u[k]) || 0), 0), e0 = (v) => VZ.n(Math.round(v)) + "\u00a0€";
    const M = podium(U, "matchs_saison"), T = podium(U, "minutes_30j"), R = podium(U, "reste_a_recevoir"), Z = {}, D = U.filter((u) => u.delai_paiement_moyen_j != null), ind = som("indemnites_saison"), recu = som("recu_saison"), taux = ind ? Math.round(recu / ind * 100) : 0, retard = som("en_retard");
    U.forEach((u) => { const c = (u.comite || "Non précisé") + (u.cf ? " · CF" : ""); Z[c] = (Z[c] || 0) + 1; }); const co = Object.entries(Z).map(([l, v]) => ({ l, v })).sort((a, b) => b.v - a.v);
    const barres = (P, k, f, c) => VZ.barresH(P.D.map((u) => ({ l: nomL(u), v: u[k], c })), f), carte = (t, s, corps, phrase) => VZ.carte(t, s, corps + A.dit(phrase)), part = (P, quoi) => (P.D.length < P.tot && U.length > 10 ? "Les 10 premiers font " + P.part + " % " + quoi + "." : "");
    z.innerHTML = '<div class="toolbar"><span class="mut">Saison ' + esc(S.saison) + " · " + esc(fmt(S.genere)) + '</span><span class="sp"></span><button type="button" class="btn sm" id="arXl">Exporter en Excel</button></div><div class="tiles">' +
      tuile("navy", VZ.n(som("matchs_saison")), "Matchs de la saison", VZ.n(som("a_venir")) + " à venir ; " + VZ.n(som("f5x5")) + " en 5x5, " + VZ.n(som("f3x3")) + " en 3x3") + tuile("", VZ.n(Math.round(som("km_saison"))) + " km", "Kilomètres", som("matchs_saison") ? "soit " + Math.round(som("km_saison") / som("matchs_saison")) + " km aller-retour par match" : "pas encore de match") +
      tuile("green", e0(ind), "Indemnités", "dont " + e0(recu) + " déjà reçus") + tuile(retard ? "orange" : "green", e0(som("reste_a_recevoir")), "Reste à recevoir", pl(retard, "paiement") + " en retard") +
      tuile("gold", A.mesure(D.length ? Math.round(D.reduce((t, u) => t + u.delai_paiement_moyen_j, 0) / D.length) + " j" : null), "Délai de paiement", "en moyenne, du match à l'argent reçu") + '</div><div class="vz-g2">' +
      carte("Qui a le plus de matchs", "10 premiers, saison", barres(M, "matchs_saison"), M.D.length ? esc(nomL(M.D[0])) + " est en tête avec " + pl(M.D[0].matchs_saison, "match") + ". " + part(M, "des matchs") : "Aucun match cette saison.") +
      carte("Argent reçu", "saison", VZ.anneau([{ l: "Reçu", v: recu, c: "#16A34A" }, { l: "Reste à recevoir", v: Math.max(0, som("reste_a_recevoir")), c: "#EA580C" }], taux + "\u00a0%", "encaissé"), ind ? "Sur 100 € d'indemnités, " + taux + " € sont déjà payés." : "Aucune indemnité cette saison.") + '</div><div class="vz-g2">' +
      carte("Qui utilise le plus l'app", "10 premiers, 30 jours", barres(T, "minutes_30j", A.minutesTxt), T.D.length ? pl(U.filter((u) => u.minutes_30j > 0).length, "arbitre") + " sur " + U.length + " ont ouvert l'app en 30 jours." : "Personne n'a ouvert l'app en 30 jours.") +
      carte("D'où ils viennent", "10 premiers comités", VZ.barresH(co.slice(0, 10)), co.length ? esc(co[0].l) + " compte le plus d'arbitres : " + co[0].v + " sur " + U.length + "." : "Pas encore d'arbitre.") + "</div>" +
      carte("Qui attend le plus d'argent", "10 premiers", barres(R, "reste_a_recevoir", (v) => e0(v), "#EA580C"), R.D.length ? esc(nomL(R.D[0])) + " attend " + e0(R.D[0].reste_a_recevoir) + ". " + part(R, "de la somme attendue") : "Personne n'attend d'argent.") + '<div id="arTout"></div>';
    const lib = (u, k) => (k === "onglet_prefere" && A.libO && u[k] ? A.libO(u[k]) : k === "niveau" && A.libN && u[k] ? A.libN(u[k]) : u[k]);
    const v = (x) => (x === true ? "oui" : x === false ? "non" : x == null || x === "" ? '<span class="mut">—</span>' : /^\d{4}-\d{2}-\d{2}T/.test(String(x)) ? fmt(x) : esc(x));
    A.tableau($("arTout"), Object.keys(COLS).map((k) => ({ t: COLS[k], k, r: (u) => v(lib(u, k)) })), U, { titre: "Tableau complet", resume: Object.keys(COLS).length + " colonnes, à trier", recherche: A.recherche, texte: (u) => [u.prenom, u.nom, u.comite, u.niveau].join(" ") });
    $("arXl").onclick = () => { window.rtXlsx("Referee-Tracker-arbitres-" + A.jourIso(), [{ nom: "Arbitres " + String(S.saison || "").replace("/", "-"), lignes: [Object.values(COLS)].concat(U.map((u) => Object.keys(COLS).map((k) => lib(u, k)))) }]); toast("Export Excel téléchargé", "ok"); };
  }

  // ---------- Nouveaux comptes et blocages ----------
  /** Ce qui bloque un nouveau compte, en clair, avec le geste qui débloque ; null si rien ne bloque. i : sa demande d'inscription, c : son compte (l'un des deux peut manquer), t : maintenant.
      Le code de première connexion est valable 14 jours (fonction « inscription »). On laisse un jour à la personne avant de la dire bloquée. */
  function blocage(i, c, t) {
    const e = String((i && i.erreur) || ""), age = (d) => (d ? (t - Date.parse(d)) / J : 0), entre = !!c && !!(c.derniere_activite || c.derniere_connexion);
    if (i) {
      if (e === "email_deja_inscrit" || /^(Rejetée|Acceptée)/.test(e)) return null;   // déjà un compte (un mail le lui a dit), ou affaire classée
      if (i.statut === "attente") return { t: "Attend ton accord", d: e || "n'a pas encore de compte", act: "accepter", c: "orange" };
      if (/code de première connexion non parti/i.test(e)) return { t: "N'a pas reçu son code", d: "le mail n'est pas parti", act: "code", c: "red" };
      if (e && i.statut !== "prete") return /^moteur/i.test(e) ? { t: "Ses convocations ne sont pas encore lues", d: e, act: "moteur", c: "red" } : /route|adresse/i.test(e) ? { t: "Son adresse de réception ne marche pas", d: e === "route_cloudflare_manuelle" ? "elle reste à créer chez Cloudflare" : e, act: "route", c: "red" } : { t: "Son inscription s'est arrêtée", d: e, act: "gerer", c: "red" };
      if (["recue", "moteur_attribue", "moteur_cree"].includes(i.statut) && i.profil_statut !== "actif" && !entre) return age(i.created_at) < 1 ? null : { t: "N'a pas reçu son code", d: "son compte est resté en préparation", act: i.statut === "moteur_cree" ? "code" : "gerer", c: "red" };
    }
    if (!c || entre || c.statut === "suspendu" || c.statut === "actif" && c.confirme !== false) return null;
    const j = Math.floor(age((i && i.traite_le) || c.cree)); if (j < 1) return null;
    return c.confirme === false ? { t: "N'a pas validé son e-mail", d: "invitation envoyée il y a " + j + " j", act: "code", c: "orange" } : c.statut !== "moteur_pret" ? { t: "N'a pas reçu son code", d: "compte créé, aucun code envoyé", act: "code", c: "red" }
      : j > 14 ? { t: "Son code est périmé", d: "envoyé il y a " + j + " j, valable 14 jours", act: "code", c: "orange" } : { t: "N'a pas utilisé son code", d: "envoyé il y a " + j + " j", act: "code", c: "orange" };
  }
  /** Une ligne par personne : sa demande la plus récente et son compte. I est déjà triée, la plus récente d'abord. */
  function nouveaux(I, C, t) {
    const par = new Map(C.map((c) => [c.id, c])), vus = new Set(), L = [], mettre = (i, c) => L.push({ i, c, uid: (i && i.user_id) || (c && c.id) || null, nom: nomL(i || c), email: (i || c).email, le: i ? i.created_at : c.cree, b: blocage(i, c, t) });
    I.forEach((i) => { if (i.user_id) { if (vus.has(i.user_id)) return; vus.add(i.user_id); } mettre(i, par.get(i.user_id) || null); }); C.forEach((c) => vus.has(c.id) || mettre(null, c));
    return L;
  }
  A.comptes = { blocage, nouveaux, ajouterVu, podium };   // lu par tests/abonnes.test.js
  const ETATS_I = { attente: ["Attend ton accord", "orange"], recue: ["En préparation", "blue"], moteur_attribue: ["En préparation", "blue"], moteur_cree: ["Moteur prêt", "blue"], prete: ["Code envoyé", "green"], acceptee: ["Acceptée", "green"], erreur: ["Bloquée", "red"] }, etatI = (i) => ETATS_I[i.statut] || [i.statut, "gray"];
  const GESTES = { accepter: "Accepter", code: "Renvoyer le code", route: "Adresse réparée", moteur: "Relier son moteur", gerer: "Voir quoi faire" };
  // Comptes jamais entrés : les 50 plus récents suffisent (un compte plus ancien se voit dans « À relancer »).
  const lireNouveaux = async (force) => { if (force || !cache.inscriptions) cache.inscriptions = (await admin("inscriptions.liste")).data || [];
    if (force || !cache.pasEntres) cache.pasEntres = (await A.serveur("arbitres", { filtres: () => ({ statut: ["inscrit", "moteur_pret"] }), tris: { x: "cree" } })({ q: "", tri: "x", sens: -1, page: 0, parPage: 50, cases: [] })).lignes;
    const L = nouveaux(cache.inscriptions, cache.pasEntres, Date.now()); A.compter("inscriptions", L.filter((x) => x.b).length || ""); return L; };
  A.compterBloques = lireNouveaux;
  A.SECTIONS.inscriptions = "Nouveaux comptes et blocages";
  A.rendus.inscriptions = async function (force) {
    const el = $("sec-inscriptions"); attendre(el); const sur = (p) => p.catch((e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return null; });
    const [L, cfg, imp] = await Promise.all([lireNouveaux(force), sur(cache.config && !force ? Promise.resolve(cache.config) : admin("config.get").then((c) => (cache.config = c))), sur(cache.imports && !force ? Promise.resolve(cache.imports) : A.rpcAdmin("rt_import_demandes_admin").then((r) => (cache.imports = r || [])))]);
    if (A.courant() !== "inscriptions") return;
    const B = L.filter((x) => x.b).sort((a, b) => Date.parse(a.le) - Date.parse(b.le)), I = cache.inscriptions, t = Date.now(), entre = (a, b) => I.filter((i) => { const j = (t - Date.parse(i.created_at)) / J; return j >= a && j < b; }), N = entre(0, 30), dedans = N.filter((i) => i.profil_statut === "actif").length;
    const reg = (cle) => (cfg ? ((cfg.data || []).find((r) => r.cle === cle) || {}).valeur || {} : null), beta = reg("pub.beta"), aide = reg("pub.aide_inscription"), max = beta ? Number(beta.max ?? 10) : null, prises = I.filter((i) => ["recue", "moteur_cree", "prete"].includes(i.statut)).length, main = beta && beta.ouvert === false, plein = beta && prises >= max;
    const raisons = {}; B.forEach((x) => { raisons[x.b.t] = (raisons[x.b.t] || 0) + 1; });
    el.innerHTML = (B.length ? A.encadre("urg", pl(B.length, "personne est bloquée", "personnes sont bloquées"), Object.entries(raisons).map(([r, n]) => esc(r.toLowerCase()) + " : " + n).join(" · "), '<button type="button" class="btn pri" id="inPremier">Débloquer la plus ancienne</button>') : A.encadre("ok", "Personne n'est bloqué", "Tous les nouveaux comptes avancent.")) +
      (plein && !main ? A.encadre("urg", "Plus de place libre", pl(prises, "place prise", "places prises") + " sur " + VZ.n(max) + " : les prochaines demandes attendront ton accord.", '<a class="btn" href="#config/pub.beta">Changer le nombre</a>') : "") +
      '<div class="tiles">' + tuile(B.length ? "red" : "green", VZ.n(B.length), "Bloqués", "à débloquer d'un bouton ci-dessous") + tuile("navy", VZ.n(N.length), "Demandes en 30 jours", esc(A.evolution(N.length, entre(30, 60).length, "les 30 jours d'avant"))) + tuile("green", N.length ? Math.round(dedans / N.length * 100) + "\u00a0%" : A.mesure(null), "Déjà dans l'app", N.length ? dedans + " des " + N.length + " derniers inscrits" : "aucune demande ce mois-ci") + "</div>" +
      (B.length ? '<div class="card"><div class="card-head"><h3>À débloquer</h3></div><div id="inB"></div></div>' : "") + '<div id="inT"></div>' +
      A.replier({ titre: "Ce qui part tout seul", cle: "inAuto", resume: "le code oui, la relance d'un code oublié pas encore", corps: '<ul class="an-l"><li><b>Le code de première connexion</b> part dès que le compte est prêt.</li><li><b>Trois mails d\'aide</b> partent 1, 3 et 7 jours après, à ceux qui sont déjà entrés dans l\'app : ' + (aide ? (aide.actif === true ? badge("allumés", "green") : badge("éteints", "gray")) : "état pas encore mesuré") + "</li><li><b>Un mail pour toi</b> quand quelqu'un attend ton accord depuis 48 h.</li><li><b>Aucune relance</b> ne part à quelqu'un qui n'a pas utilisé son code : c'est le bouton « Renvoyer le code » de cette page.</li></ul>" + '<p><a class="btn sm" href="#auto">Voir les automatismes</a></p>' }) +
      A.replier({ titre: "Secours : tout valider à la main", cle: "inMain", resume: !beta ? "état pas encore mesuré" : main ? "allumé, chaque demande attend ton accord" : "éteint, les comptes se créent tout seuls", corps: "<p>À allumer seulement en cas de problème (vague de fausses inscriptions, panne). Chaque nouvelle demande attend alors ton accord ici, et la personne reçoit un mail qui le lui dit.</p>" + (beta ? '<p class="mut">' + pl(prises, "place prise", "places prises") + " sur " + VZ.n(max) + ", " + VZ.n(Number(beta.par_heure) || 8) + ' comptes créés par heure au plus. <a href="#config/pub.beta">Changer ces nombres</a></p><p><button type="button" class="btn" id="inMainB">' + (main ? "Laisser les comptes se créer tout seuls" : "Passer en validation à la main") + "</button></p>" : "") }) + '<div id="inP"></div>';
    const personne = { t: "Personne", k: "nom", r: (x) => "<strong>" + esc(x.nom) + '</strong><br><span class="mut ellip" title="' + esc(x.email) + '">' + esc(x.email) + "</span>" }, agir = (act, x) => geste(act === "plus" ? "gerer" : x.b.act, x);
    if (B.length) { $("inPremier").onclick = () => agir("faire", B[0]);
      aTraiter($("inB"), B, (x) => '<span class="sp"><strong>' + esc(x.nom) + "</strong> " + badge(x.b.t, x.b.c) + '<br><span class="mut">' + esc(x.b.d) + ", demande faite " + esc(depuis(x.le)) + '</span></span><button type="button" class="btn sm" data-act="faire">' + GESTES[x.b.act] + "</button>" + (x.b.act === "gerer" ? "" : '<button type="button" class="btn sm" data-act="plus">Autre</button>'), agir); }
    A.tableau($("inT"), [personne, { t: "Demande", k: "le", r: (x) => esc(fmt(x.le)) }, { t: "Zones", k: (x) => zones(x.i && x.i.zones), cl: "col-moyen", r: (x) => esc(zones(x.i && x.i.zones)) }, { t: "Fichiers", k: (x) => (x.i || {}).fichiers || 0, cl: "col-moyen", r: (x) => (x.i && x.i.fichiers ? x.i.fichiers + " " + (x.i.fichiers_ok ? badge("reçus", "green") : badge("à vérifier", "orange")) : "—") },
      { t: "État", k: (x) => (x.i ? etatI(x.i)[0] : "Créé par toi"), r: (x) => (x.i ? badge(...etatI(x.i)) : badge("Créé par toi", "gray")) + (x.b ? '<br><span class="mut">' + esc(x.b.t) + "</span>" : "") }, { t: "", cl: "actions", r: () => '<button type="button" class="btn sm" data-act="plus">Gérer</button>' }],
    L, { titre: "Toutes les demandes", resume: pl(L.length, "personne"), chercher: "Trouver une demande", cases: [{ t: "État", v: (x) => (x.i ? etatI(x.i)[0] : "Créé par toi") }, { t: "Blocage", v: (x) => (x.b ? x.b.t : "Aucun") }], tri: "Demande", sens: -1, texte: (x) => [x.nom, x.email, zones(x.i && x.i.zones), x.i && x.i.erreur].join(" "), recherche: A.recherche, action: agir });
    $("inT").querySelector(".repli-c").insertAdjacentHTML("afterend", '<p class="repli-c"><button type="button" class="btn sm" id="inCsv">Exporter</button></p>');
    $("inCsv").onclick = () => A.csv([["date", "email", "prenom", "nom_ffbb", "zones", "niveau", "fichiers", "fichiers_ok", "statut", "erreur", "api_url", "adresse_reception"]].concat(I.map((i) => [i.created_at, i.email, i.prenom, i.nom_ffbb, zones(i.zones), i.niveau, i.fichiers, i.fichiers_ok ? "oui" : "non", i.statut, i.erreur, i.api_url, i.adresse_reception])), "inscriptions.csv");
    if (imp) A.tableau($("inP"), [{ t: "Arbitre", k: "prenom", r: (d) => esc(nomL(d)) }, { t: "Le", k: "le", r: (d) => esc(fmt(d.le)) }, { t: "Envoyés", k: "fichiers", cl: "num right", r: (d) => esc(d.fichiers) }, { t: "Pas encore lus", k: "en_attente", cl: "num right", r: (d) => badge(String(d.en_attente || 0), d.en_attente ? "orange" : "green") }], imp,
      { titre: "Anciens matchs importés", resume: imp.length ? pl(imp.length, "dépôt") + " en 60 jours, " + pl(imp.reduce((s, d) => s + (Number(d.en_attente) || 0), 0), "PDF pas encore lu", "PDF pas encore lus") : "aucun dépôt en 60 jours", tri: "Le", sens: -1, vide: "Aucun PDF déposé pour l'instant" });
    if ($("inMainB")) $("inMainB").onclick = async () => {
      if (!(await confirmer(main ? "Laisser les comptes se créer tout seuls" : "Passer en validation à la main", main ? "Les prochaines demandes recevront leur code sans passer par toi, dans la limite des places. Celles qui attendent déjà restent à accepter ici." : "Chaque nouvelle demande attendra ton accord. La personne reçoit un mail qui dit que sa demande est bien reçue.", main ? "Laisser faire" : "Valider à la main"))) return;
      try { const v = (((await admin("config.get")).data || []).find((r) => r.cle === "pub.beta") || {}).valeur || {}; await admin("config.set", { cle: "pub.beta", valeur: Object.assign({}, v, { ouvert: !!main }) }); cache.config = null; toast("C'est changé", "ok"); await A.rendus.inscriptions(true); } catch (e) { toast(e.message, "err"); } };
  };

  /** Un geste sur une demande. « gerer » montre tous les gestes possibles ; les autres demandent leur confirmation puis agissent. */
  async function geste(act, x) {
    const i = x.i || {}, qui = "<strong>" + esc(x.nom) + "</strong> (" + esc(x.email) + ")", MC = A.moteurCentral.URL;
    if (act === "gerer") { const json = JSON.stringify({ id: i.id, user_id: i.user_id, email: i.email, prenom: i.prenom, nom_ffbb: i.nom_ffbb, zones: i.zones, niveau: i.niveau, fournisseur_mail: i.fournisseur_mail, adresse_reception: i.adresse_reception, fichiers: i.fichiers });
      const G = [i.statut === "attente" && ["accepter", "Accepter"], x.uid && ["code", "Renvoyer le code"], i.erreur && ["route", "Adresse réparée"], i.id && x.uid && i.statut !== "prete" && ["moteur", "Relier son moteur"], x.uid && ["fiche", "Ouvrir sa fiche"], i.id && i.statut !== "erreur" && ["rejeter", "Refuser la demande"]].filter(Boolean);
      return dialogue(x.nom, "<p>" + etiquettes([i.id && badge(...etatI(i)), x.b && badge(x.b.t, x.b.c)]) + '</p><dl class="kv"><dt>E-mail</dt><dd>' + esc(x.email) + "</dd><dt>Demande</dt><dd>" + esc(fmt(x.le)) + "</dd><dt>Zones</dt><dd>" + esc(zones(i.zones)) + "</dd><dt>Adresse de réception</dt><dd>" + esc(i.adresse_reception || "—") + "</dd>" + (i.erreur ? "<dt>Message du serveur</dt><dd>" + esc(i.erreur) + (i.statut === "prete" ? " (ancien, corrigé)" : "") + "</dd>" : "") + '</dl><div class="row">' + G.map(([k, l]) => '<button type="button" class="btn' + (k === "rejeter" ? " danger" : "") + '" data-k="' + k + '">' + l + "</button>").join("") + "</div>" +
        (i.id ? '<details><summary class="mut tiny">Pour un moteur Google</summary><p class="tiny">Commande à lancer : <code>zsh rt-beta.sh --file-attente</code></p><div class="row"><button type="button" class="btn sm" data-cp="1">Copier la commande</button><button type="button" class="btn sm" data-cp="2">Copier la demande</button></div></details>' : ""),
        (b) => { b.querySelectorAll("[data-k]").forEach((z) => (z.onclick = () => { fermerDlg(); geste(z.dataset.k, x); })); b.querySelectorAll("[data-cp]").forEach((z) => (z.onclick = () => copier(z.dataset.cp === "1" ? "zsh rt-beta.sh --file-attente" : json))); }); }
    if (act === "fiche") return A.ouvrirFiche(x.uid);
    try {
      if (act === "accepter") { if (!(await confirmer("Accepter la demande", "Créer le compte de " + qui + " ? Un mail part pour lui dire que son compte se prépare.", "Accepter"))) return; await admin("inscription.accepter", { id: i.id }); toast("Demande acceptée, compte créé", "ok"); }
      if (act === "code") { if (!(await confirmer("Renvoyer le code", "Un nouveau code de première connexion part par mail à " + qui + ". Il est valable 14 jours et remplace l'ancien.", "Envoyer le mail"))) return; await admin("code.regenerer", { user_id: x.uid }); toast("Code envoyé", "ok"); }
      if (act === "route") { if (!(await confirmer("Adresse réparée", "Confirmes-tu que l'adresse <strong>" + esc(i.adresse_reception || x.email) + "</strong> reçoit bien les mails ? Le blocage sera effacé.", "Oui, elle marche"))) return; await admin("inscription.route_ok", { id: i.id }); toast("Blocage effacé", "ok"); }
      if (act === "moteur") { const u = await A.saisir("Relier son moteur", "Adresse du moteur de " + qui + ". Laisse celle du moteur central, sauf pour un ancien moteur Google.", MC, (v) => (v === MC || /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]{20,}\/exec$/.test(v) ? null : "Attendu : l'adresse du moteur central, ou celle d'un moteur Google finissant par /exec"), "Relier", MC); if (!u) return; await admin("inscription.moteur", { id: i.id, api_url: u }); toast("Moteur relié. Tu peux envoyer le code.", "ok"); }
      if (act === "rejeter") { const motif = await A.saisir("Refuser la demande", "Pourquoi refuser " + qui + " ? (facultatif) Le compte n'est pas supprimé.", "Doublon, demande invalide…", null, "Refuser"); if (motif === null) return; await admin("inscription.rejeter", { id: i.id, motif }); toast("Demande refusée", "ok"); }
      A.invalider(false); if (A.courant() === "inscriptions") await A.rendus.inscriptions(true);
    } catch (e) { toast(e.message, "err"); }
  }

  // ---------- Abonnements ----------
  /** Les comptes qui demandent un geste, le plus grave d'abord : [{ a, s, t, d, c }]. Vente fermée : seulement ceux que Stripe prélève. Un compte de test n'est jamais signalé. */
  function abosAFaire(D, t) {
    const ouverte = !!(D.paiement || {}).actif, testeurs = new Set(D.testeurs || []), M = (d) => (d ? Date.parse(d) : null);
    return (D.liste || []).filter((a) => !testeurs.has(a.user_id)).map((a) => { const paye = M(a.payee_jusqu_au), fin = M(a.essai_fin), r = (s, titre, d, c) => ({ a, s, t: titre, d, c }), j = fin == null ? null : Math.ceil((fin - t) / J);
      if (a.au_mois && !a.resilie_le && paye != null && paye < t) return r(1, "Paiement pas passé", "abonnement au mois payé jusqu'au " + jour(a.payee_jusqu_au) + " seulement : carte refusée ou en attente", "red");
      if (a.au_mois && !a.resilie_le && (a.etat !== "actif" || !a.formule || paye == null)) return r(1, "Stripe et la base ne sont pas d'accord", "Stripe a un abonnement au mois, la base n'a pas de formule en cours", "red");
      if (!ouverte) return null;
      if (a.etat === "actif" && paye == null) return r(1, "Formule sans date de fin", "la base dit « actif », sans période payée", "red");
      if (a.sans_ligne) return r(2, "Compte sans abonnement", "le passage de 8 h le crée tout seul ; à regarder s'il est encore là demain", "orange");
      if (a.etat === "essai" && j != null && j >= 0 && j <= 5) return r(3, "Essai qui finit", (j < 1 ? "aujourd'hui" : "dans " + pl(j, "jour")) + ", puis formule gratuite", "orange");
      return null; }).filter(Boolean).sort((x, y) => x.s - y.s || String(x.a.essai_fin || "").localeCompare(String(y.a.essai_fin || "")));
  }
  A.abosAFaire = abosAFaire;
  A.SECTIONS.abos = "Abonnements";
  A.rendus.abos = async function (force) {
    const el = $("sec-abos"); attendre(el); if (force || cache.abos === undefined) cache.abos = await A.lireAbos(); if (A.courant() !== "abos") return;
    const D = cache.abos, but = '<p class="mut">Cette page sert à une chose : repérer un abonnement qui coince (essai qui finit, paiement refusé, désaccord avec Stripe). Le reste tourne seul.</p>';
    if (!D) { el.innerHTML = but + A.encadre("info", "La vente n'est pas encore installée", "Tout le monde garde l'accès complet. Cette page se remplira toute seule."); return; }
    const L = D.liste || [], F = abosAFaire(D, Date.now()), n = (f) => L.filter(f).length, ouverte = !!(D.paiement || {}).actif, graves = F.filter((x) => x.s === 1).length, fins = F.filter((x) => x.s === 3).length, essai = (a) => a.etat === "essai" && a.pack === "elite", payants = n((a) => a.etat === "actif" && a.formule && a.payee_jusqu_au && Date.parse(a.payee_jusqu_au) > Date.now());
    A.compter("abos", graves || ""); const parId = new Map(L.map((a) => [a.user_id, a]));
    const P = [["complet", "Accès complet"], ["essai", "En essai"], ["essentiel", "Essentiel"], ["pro", "Pro"], ["elite", A.PACKS.elite], ["decouverte", "Découverte (gratuit)"], ["lecture_seule", "Découverte (gratuit)"]].reduce((m, [k, l]) => { m[l] = (m[l] || 0) + n((a) => (essai(a) ? "essai" : a.pack) === k); return m; }, {});
    el.innerHTML = but + (F.length ? A.encadre(graves ? "urg" : "info", pl(F.length, "compte demande", "comptes demandent") + " un geste", graves ? pl(graves, "problème") + " d'argent ou d'accès à régler d'abord." : "Aucun problème d'argent." + (fins ? " " + pl(fins, "essai finit", "essais finissent") + " cette semaine." : ""), '<button type="button" class="btn pri" id="abPremier">Régler le premier</button>') : A.encadre("ok", "Rien à faire", ouverte ? "Tous les abonnements sont en ordre." : "La vente est fermée : tout le monde garde l'accès complet.")) +
      '<div class="tiles">' + tuile("green", VZ.n(payants), "Formule en cours", L.length ? Math.round(payants / L.length * 100) + " % des comptes, formules offertes comprises" : "aucun compte") + tuile("gold", VZ.n(n(essai)), "En essai", "15 jours avec toutes les fonctions") + tuile("", VZ.n(P["Découverte (gratuit)"]), "Découverte", "la formule gratuite") + tuile("navy", VZ.n(n((a) => a.formule === "fondateur" && a.payee_jusqu_au)), "Fondateurs", "ont payé une seule fois") + "</div>" +
      (F.length ? '<div class="card"><div class="card-head"><h3>À régler</h3></div><div id="abF"></div></div>' : "") + '<div id="abB"></div><div id="abT"></div>' + A.replier({ titre: "Répartition des accès", resume: ouverte ? "vente ouverte" : "vente fermée, accès complet pour tous", corps: VZ.barresH(Object.entries(P).map(([l, v]) => ({ l, v }))) + A.dit(ouverte ? VZ.n(payants) + " comptes sur " + VZ.n(L.length) + " ont une formule en cours, " + VZ.n(n((a) => a.etat === "resilie")) + " ont résilié. " + VZ.n(P["Accès complet"]) + " gardent l'accès complet gratuit tant que tu n'as pas choisi leur formule." : "Tant que la vente est fermée, les formules ci-dessus ne limitent personne.") + ((D.testeurs || []).length ? '<p class="mut">' + pl(D.testeurs.length, "compte") + " de test, jamais signalé ici.</p>" : "") });
    if (F.length) { $("abPremier").onclick = () => regler(F[0].a, F[0]);
      aTraiter($("abF"), F, (x) => '<span class="sp"><strong>' + esc(nomL(x.a)) + "</strong> " + badge(x.t, x.c) + '<br><span class="mut">' + esc(x.d) + '</span></span><button type="button" class="btn sm" data-act="regler">Régler</button><button type="button" class="btn sm" data-act="fiche">Fiche</button>', (act, x) => (act === "fiche" ? A.ouvrirFiche(x.a.user_id) : regler(x.a, x))); }
    A.bascule.carte($("abB"), D).catch(A.erreur);
    let V = {};
    A.tableau($("abT"), [{ t: "Arbitre", r: (x) => "<strong>" + esc(nomL(x)) + "</strong>" + (x.email && x.email !== nomL(x) ? '<br><span class="mut tiny">' + esc(x.email) + "</span>" : "") }, { t: "Formule", r: (x) => { const a = parId.get(x.id) || {}; return esc(nomFormule(x.formule)) + (a.option_clips ? " + REF CLIPS" : "") + (a.periode ? '<br><span class="mut">' + (a.periode === "mois" ? "au mois" : "à la saison") + (a.formule_suivante ? ", puis " + esc(nomFormule(a.formule_suivante)) : "") + "</span>" : ""); } },
      { t: "État", r: (x) => { const a = parId.get(x.id) || {}; return esc(ETAT_ABO[x.etat_abo] || "—") + (a.resilie_le ? '<br><span class="mut">le ' + esc(jour(a.resilie_le)) + "</span>" : ""); } }, { t: "Jusqu'au", r: (x) => esc(jour(x.payee_jusqu_au || x.essai_fin) || "—") }, { t: "", cl: "actions", r: (x) => (parId.has(x.id) ? '<button type="button" class="btn sm" data-act="regler">Modifier</button>' : "") }],
    [], { titre: "Tous les abonnements", resume: (l, t) => pl(t, "compte"), chercher: "Trouver l'abonnement de quelqu'un", tri: "Arbitre", cases: [{ t: "Formule", valeurs: () => V.formule || [], nom: nomFormule }, { t: "État", valeurs: () => V.etat_abo || [], nom: (v) => ETAT_ABO[v] || "Aucun" }], clic: (x) => A.ouvrirFiche(x.id), action: (act, x) => regler(parId.get(x.id)),
      serveur: A.serveur("arbitres", { tris: { "Arbitre": "prenom", "Formule": "formule", "État": "etat_abo", "Jusqu'au": "payee_jusqu_au" }, cases: ["formule", "etat_abo"], recu: (j) => { V = j.valeurs || V; } }) });
  };
  /** Les gestes sur un abonnement (offrir, prolonger, accès complet, résilier, rembourser) : le formulaire commun avec la fiche de l'arbitre (A.aboCarteHtml). */
  const regler = (a, x) => dialogue("Abonnement de " + nomL(a), (a.email && a.email !== nomL(a) ? '<p class="mut">' + esc(a.email) + "</p>" : "") + (x ? "<p>" + badge(x.t, x.c) + " " + esc(x.d) + "</p>" : "") + A.aboCarteHtml(Object.assign({}, cache.abos, { liste: [a] }), true), (b) => { const f = b.querySelector(".abo-form"), m = b.querySelector("[data-abo-modif]"); if (f) f.hidden = false; if (m) m.hidden = true; });
});
