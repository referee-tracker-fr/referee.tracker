/* Fiches par zone : contacts et procédures communs aux arbitres d'un comité, d'une ligue ou du championnat de France (tables fiches_zone et
   fiches_zone_propositions). Écritures par rt_admin_fiche_* : contrôlées par la base et notées au journal. L'app les lit par rt_mes_fiches. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge } = A;
  const NIV = { comite: "Comité", ligue: "Ligue", france: "Championnat de France" }, GENRE = { contact: "Contact", procedure: "Procédure" }, POUR = { tous: "Arbitres et OTM", arbitre: "Arbitres", otm: "OTM" };
  const FONC = { repartition: "Répartition", urgence: "Urgence", discipline: "Discipline", medical: "Médical", formation: "Formation", administratif: "Administratif", reglement: "Règlement", autre: "Autre" };
  const IMP = { Critique: "Critique", Importante: "Importante", Utile: "Utile", Info: "Info" };
  const jour = (d) => (d ? String(d).slice(0, 10).split("-").reverse().join("/") : "");
  // Même règle que rt_debut_saison() dans la base : une fiche vérifiée avant le 1er juillet de la saison est à revérifier.
  const debutSaison = (d = new Date()) => (d.getFullYear() - (d.getMonth() < 6 ? 1 : 0)) + "-07-01";
  const aVerifier = (f) => !f.verifie_le || f.verifie_le < debutSaison();
  const zoneTxt = (f) => NIV[f.niveau] + (f.zones.length ? " · " + f.zones.join(", ").toUpperCase() : f.niveau === "france" ? " · tout le pays" : "");
  /* Zones où il y a des arbitres, mais aucune fiche publiée pour savoir à qui signaler une absence. */
  const trous = (fiches, arbitres) => {
    const n = {}, couvert = (niv, z) => fiches.some((f) => f.publiee && f.genre === "contact" && f.niveau === niv && f.fonction === "repartition" && (f.zones.includes(z) || (niv === "france" && !f.zones.length)));
    arbitres.forEach((u) => { const z = (u.profil || {}).zones || {}, cd = String(z.cd || "").toLowerCase(), lg = String(z.ligue || "").toLowerCase();
      [["comite", cd], ["ligue", lg], ["france", z.cf ? lg : ""]].forEach(([niv, c]) => { if (c && !couvert(niv, c)) n[niv + "|" + c] = (n[niv + "|" + c] || 0) + 1; }); });
    return Object.entries(n).map(([k, nb]) => ({ niveau: k.split("|")[0], zone: k.split("|")[1], nb })).sort((a, b) => b.nb - a.nb);
  };
  // Ce qu'une zone complète contient. Modèle : le comité 67 et la ligue Grand Est, les deux premières zones remplies.
  const ATTENDU = {
    comite: [["contact", "repartition", "Répartiteur du comité"], ["contact", "administratif", "Secrétariat du comité"], ["procedure", "repartition", "Je ne peux pas venir à un match"], ["procedure", "urgence", "Un problème le jour du match"], ["procedure", "administratif", "Être payé par le comité"]],
    ligue: [["contact", "repartition", "Répartiteur de la ligue"], ["contact", "discipline", "Commission de discipline"], ["contact", "medical", "Contact médical"], ["contact", "formation", "Formation des officiels"], ["procedure", "discipline", "Faire un rapport d'incident"], ["procedure", "administratif", "Être payé par la ligue"], ["procedure", "medical", "Dossier médical"]],
    france: [["contact", "repartition", "Répartiteur du secteur"], ["procedure", "administratif", "Être payé en championnat de France"], ["procedure", "reglement", "Règles propres au championnat de France"]],
  };
  const remplie = (f) => !!(f.publiee && (f.telephone || f.email || f.lien || (f.genre === "procedure" && f.contenu)));
  const cleZones = (z) => z.slice().sort().join(",");
  /** Où en est une zone : { total, ok, manque: [attendu], aCreer: [attendu sans même un brouillon] }. Une fiche « tout le pays » vaut pour chaque secteur. */
  const couverture = (fiches, niveau, zones) => {
    const F = fiches.filter((f) => f.niveau === niveau && (zones.every((z) => f.zones.includes(z)) && (zones.length || !f.zones.length) || (niveau === "france" && !f.zones.length)));
    const X = ATTENDU[niveau], a = (test) => X.filter(([g, k]) => !F.some((f) => f.genre === g && f.fonction === k && test(f)));
    const manque = a(remplie); return { total: X.length, ok: X.length - manque.length, manque, aCreer: a(() => true) };
  };
  /** Une ligne par zone : celles qui ont des fiches et celles où il y a des arbitres. */
  const lesZones = (fiches, arbitres) => {
    const M = new Map(), mettre = (niveau, zones, n) => { const k = niveau + "|" + cleZones(zones), x = M.get(k) || { niveau, zones, arbitres: 0 }; x.arbitres += n; M.set(k, x); };
    fiches.forEach((f) => (f.niveau === "france" ? [f.zones] : f.zones.map((z) => [z])).forEach((z) => mettre(f.niveau, z, 0)));
    arbitres.forEach((u) => { const z = (u.profil || {}).zones || {}, cd = String(z.cd || "").toLowerCase(), lg = String(z.ligue || "").toLowerCase(); if (cd) mettre("comite", [cd], 1); if (lg) mettre("ligue", [lg], 1);
      if (z.cf) { const s = [...M.values()].find((x) => x.niveau === "france" && x.zones.includes(lg)) || [...M.values()].find((x) => x.niveau === "france" && !x.zones.length); mettre("france", s ? s.zones : lg ? [lg] : [], 1); } });
    return [...M.values()].map((x) => Object.assign(x, couverture(fiches, x.niveau, x.zones))).sort((a, b) => a.ok / a.total - b.ok / b.total || b.arbitres - a.arbitres);
  };
  A.fichesZone = { aVerifier, trous, debutSaison, couverture, lesZones };
  /** La faute dans une liste de zones, en clair, ou "". */
  const fauteZones = (niveau, zones) => { const cd = (z) => /^cd\d[\dab]\d?$/.test(z); if (niveau !== "france" && !zones.length) return "Indique au moins une zone.";
    const faux = zones.find((z) => (niveau === "comite" ? !cd(z) : cd(z) || !/^[a-z]{3,6}$/.test(z))); return faux ? "« " + faux + " » n'est pas " + (niveau === "comite" ? "un comité (exemple : cd67)." : "une ligue (exemple : lrgeb).") : ""; };
  const enZones = (t) => [...new Set(t.toLowerCase().split(/[\s,;]+/).filter(Boolean))];

  /** Nouvelle zone : prépare les fiches attendues en brouillon. Rien n'est visible dans l'app tant qu'une fiche n'est pas complétée puis publiée. */
  function nouvelleZone(F, x) {
    const T = { comite: ["Un comité", "Son code", "cd67"], ligue: ["Une ligue", "Son code", "lrgeb"], secteur: ["Un secteur (championnat de France)", "Les ligues du secteur", "lrgeb, lrbfc"], france: ["Tout le championnat de France", "", ""] };
    const dep = x ? (x.niveau === "france" && x.zones.length ? "secteur" : x.niveau) : "comite";
    A.dialogue(x ? "Compléter " + zoneTxt(x) : "Nouvelle zone", '<form id="nzF" class="fz-f"><label class="f">Quelle zone<select id="nzT"' + (x ? " disabled" : "") + ">" + Object.entries(T).map(([k, v]) => '<option value="' + k + '"' + (k === dep ? " selected" : "") + ">" + v[0] + '</option>').join("") + '</select></label><label class="f"><span id="nzL"></span><input id="nzZ" autocapitalize="off" value="' + esc(x ? x.zones.join(", ") : "") + '"' + (x ? " disabled" : "") + '></label>' +
      '<div><p id="nzD"></p><ul class="fz-a" id="nzU"></ul></div><p id="nzE" class="err" role="alert"></p><div class="dlg-actions"><button type="button" class="btn" id="nzN">Annuler</button><button class="btn pri" id="nzO"></button></div></form>', (b) => {
      const q = (i) => b.querySelector("#" + i), etat = () => { const t = q("nzT").value, niveau = t === "secteur" ? "france" : t, zones = t === "france" ? [] : enZones(q("nzZ").value), faute = t === "secteur" && !zones.length ? "Indique au moins une ligue." : fauteZones(niveau, zones); return { t, niveau, zones, faute, faire: faute ? ATTENDU[niveau] : couverture(F, niveau, zones).aCreer }; };
      const montrer = () => { const e = etat(); q("nzL").textContent = T[e.t][1]; q("nzZ").placeholder = T[e.t][2]; q("nzZ").closest("label").hidden = e.t === "france"; q("nzE").textContent = "";
        q("nzD").textContent = e.faire.length ? e.faire.length + (e.faire.length > 1 ? " fiches à préparer, en brouillon :" : " fiche à préparer, en brouillon :") : "Toutes les fiches existent déjà : il reste à les compléter."; q("nzU").innerHTML = e.faire.map(([g, , l]) => "<li>" + badge(GENRE[g], g === "contact" ? "blue" : "gray") + " " + esc(l) + "</li>").join(""); q("nzO").textContent = e.faire.length ? "Préparer les fiches" : "Voir les fiches"; };
      q("nzT").onchange = montrer; q("nzZ").oninput = montrer; montrer(); q("nzN").onclick = A.fermerDlg;
      q("nzF").onsubmit = async (ev) => { ev.preventDefault(); const e = etat(); if (e.faute) return void (q("nzE").textContent = e.faute); q("nzO").disabled = true; let n = 0;
        try { for (const [genre, fonction, titre] of e.faire) { await A.rpcAdmin("rt_admin_fiche_enregistrer", { p_fiche: { id: null, genre, fonction, titre, niveau: e.niveau, zones: e.zones, pour: "tous", contenu: "", telephone: "", email: "", lien: "", importance: "Utile", source: "Préparée avec « Nouvelle zone »", publiee: false, verifiee: false }, p_proposition: null }); n++; }
          A.fermerDlg(); if (n) A.toast(n + (n > 1 ? " brouillons préparés" : " brouillon préparé"), "ok"); zone = e.zones[0] || ""; etatF = ""; await A.rendus.fiches(true); $("fzListe").scrollIntoView({ block: "start" }); }
        catch (y) { q("nzO").disabled = false; if (/AUTH_REQUIRED/.test(y.message)) return A.erreur(y); q("nzE").textContent = (n ? n + " préparées, puis : " : "") + y.message; if (n) lire(true).then((R) => { F = R.F; montrer(); }).catch(A.erreur); } }; });
  }

  async function lire(force) {
    if (!force && A.cache.fichesZone) return A.cache.fichesZone;
    const [F, P] = await Promise.all([A.sbRest("fiches_zone?select=*&order=niveau.asc,titre.asc"), A.sbRest("fiches_zone_propositions?select=*&statut=eq.nouvelle&order=cree_le.asc")]);
    A.compter("fiches", P.length);
    return (A.cache.fichesZone = { F, P });
  }
  const recharger = () => A.rendus.fiches(true).catch(A.erreur);

  function formulaire(f, prop) {
    const o = (O, v) => Object.keys(O).map((k) => '<option value="' + k + '"' + (k === v ? " selected" : "") + ">" + esc(O[k]) + "</option>").join("");
    const champ = (l, id, v, attr) => '<label class="f">' + l + '<input id="' + id + '" value="' + esc(v || "") + '" ' + (attr || "") + "></label>";
    const liste = (l, id, O, v) => '<label class="f">' + l + '<select id="' + id + '">' + o(O, v) + "</select></label>";
    A.dialogue(f.id ? "Modifier la fiche" : "Nouvelle fiche", (prop && prop.message ? '<p class="note">Signalé : « ' + esc(prop.message) + " »</p>" : "") + '<form id="fzF" class="fz-f">' +
      champ("Titre", "fzTitre", f.titre, 'required minlength="2" maxlength="120"') + '<div class="fz-2">' + liste("Type", "fzGenre", GENRE, f.genre) + liste("Sujet", "fzFonc", FONC, f.fonction || "autre") +
      liste("Niveau", "fzNiv", NIV, f.niveau) + champ("Zones", "fzZones", (f.zones || []).join(", "), 'placeholder="cd67, cd68" autocapitalize="off"') + "</div>" +
      '<p class="mut tiny">Comité : cd67, cd68… Ligue : lrgeb, idf… Championnat de France : les ligues du secteur de répartition, ou vide pour tout le pays.</p><div class="fz-2">' +
      champ("Téléphone", "fzTel", f.telephone, 'type="tel"') + champ("E-mail", "fzMail", f.email, 'type="email"') + champ("Lien (https)", "fzLien", f.lien, 'type="url"') + liste("Pour qui", "fzPour", POUR, f.pour || "tous") +
      liste("Importance", "fzImp", IMP, f.importance || "Utile") + champ("Source (non affichée)", "fzSrc", f.source, 'maxlength="300"') + "</div>" +
      '<label class="f">Texte<textarea id="fzTxt" rows="6" maxlength="6000">' + esc(f.contenu || "") + "</textarea></label>" +
      '<label class="chk"><input type="checkbox" id="fzVer"><span>J\'ai vérifié ces informations aujourd\'hui</span></label><label class="chk"><input type="checkbox" id="fzPub"' + (f.publiee || prop ? " checked" : "") + "><span>Visible dans l'app</span></label>" +
      '<p class="mut tiny">Adresses et numéros de fonction seulement : pas le portable personnel de quelqu\'un sans son accord.</p><p id="fzErr" class="err tiny" role="alert"></p><div class="dlg-actions"><button type="button" class="btn" id="fzNon">Annuler</button><button class="btn pri" id="fzOk">Enregistrer</button></div></form>', (b) => {
      const v = (id) => b.querySelector("#" + id).value.trim(), ok = b.querySelector("#fzOk"), err = b.querySelector("#fzErr");
      b.querySelector("#fzNon").onclick = A.fermerDlg;
      b.querySelector("#fzF").onsubmit = async (e) => {
        e.preventDefault(); err.textContent = "";
        const niveau = v("fzNiv"), zones = enZones(v("fzZones")), faute = fauteZones(niveau, zones); if (faute) return void (err.textContent = faute);
        ok.disabled = true;
        try {
          await A.rpcAdmin("rt_admin_fiche_enregistrer", { p_fiche: { id: f.id || null, genre: v("fzGenre"), niveau, zones, pour: v("fzPour"), fonction: v("fzFonc"), titre: v("fzTitre"), contenu: v("fzTxt"), telephone: v("fzTel"), email: v("fzMail"), lien: v("fzLien"),
            importance: v("fzImp"), source: v("fzSrc"), publiee: b.querySelector("#fzPub").checked, verifiee: b.querySelector("#fzVer").checked }, p_proposition: prop ? prop.id : null });
          A.fermerDlg(); A.toast("Fiche enregistrée"); recharger();
        } catch (x) { ok.disabled = false; if (/AUTH_REQUIRED/.test(x.message)) return A.erreur(x);
          err.textContent = /telephone_check/.test(x.message) ? "Téléphone : 10 chiffres, sans autre texte." : /email_check/.test(x.message) ? "Adresse e-mail incorrecte." : /lien_check/.test(x.message) ? "Le lien doit commencer par https://" : x.message; }
      };
    });
  }
  /* Une proposition ouvre la fiche visée avec les nouvelles valeurs déjà posées ; rien n'est publié avant « Enregistrer ». */
  function valider(p, F) {
    const q = p.propose || {}, base = F.find((f) => f.id === p.fiche_id) || { genre: q.genre || "contact", niveau: q.niveau || "comite", zones: q.zone ? [q.zone] : [], source: "Proposé par un arbitre" }, f = Object.assign({}, base);
    ["titre", "contenu", "telephone", "email", "lien", "fonction"].forEach((k) => { if (q[k]) f[k] = q[k]; });
    formulaire(f, p);
  }

  let zone = "", etatF = "";
  A.rendus.fiches = async function (force) {
    const el = $("sec-fiches"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let R; try { R = await lire(force); if (!A.cache.arbitres) A.cache.arbitres = (await A.admin("arbitres.liste")).data || []; }
    catch (e) { if (/AUTH_REQUIRED/.test(e.message)) throw e; if (A.courant() === "fiches") el.innerHTML = '<p class="err">Fiches illisibles : ' + esc(e.message) + '</p><p class="mut tiny">Si les tables ne sont pas encore posées dans la base, c\'est normal.</p>'; return; }
    if (A.courant() !== "fiches") return;
    const { F, P } = R, zones = [...new Set(F.flatMap((f) => f.zones))].sort(), T = trous(F, A.cache.arbitres);
    const qui = (id) => { const u = A.cache.arbitres.find((x) => (x.user_id || x.id) === id); return u ? A.nomDe(u.profil, u.email) : "Un arbitre"; };
    const L = F.filter((f) => (!zone || f.zones.includes(zone)) && (!etatF || (etatF === "brouillon" ? !f.publiee : etatF === "verifier" ? aVerifier(f) : f.publiee)));
    el.innerHTML = (P.length ? '<div class="card"><h3>Envoyé par les arbitres (' + P.length + ')</h3><ul class="fz-p">' + P.map((p, i) => { const q = p.propose || {}, f = F.find((x) => x.id === p.fiche_id);
        return "<li><div><b>" + esc(f ? "Erreur sur « " + f.titre + " »" : "Nouvelle fiche « " + (q.titre || "") + " »") + '</b><br><span class="mut tiny">' + esc(qui(p.user_id)) + " · " + jour(p.cree_le) + (q.niveau ? " · " + esc(NIV[q.niveau] || "") + " " + esc((q.zone || "").toUpperCase()) : "") + "</span>" +
          [p.message, q.telephone, q.email, q.contenu].filter(Boolean).map((x) => "<br>" + esc(x)).join("") + '</div><div class="row"><button class="btn sm pri" data-val="' + i + '">Vérifier et publier</button><button class="btn sm" data-ref="' + i + '">Refuser</button></div></li>'; }).join("") + "</ul></div>" : "") +
      (T.length ? A.encadre("info", T.length + (T.length > 1 ? " zones n'ont" : " zone n'a") + " pas de répartiteur", "Tes arbitres de " + esc(T.map((t) => t.zone.toUpperCase()).filter((z, i, l) => l.indexOf(z) === i).slice(0, 4).join(", ")) + " ne savent pas à qui signaler une absence.") : "") +
      '<div class="row fz-tete"><button type="button" class="btn pri" id="fzZone">Nouvelle zone</button><button type="button" class="btn" id="fzNew">Nouvelle fiche</button></div><div id="fzC"></div>' +
      '<div class="toolbar" id="fzListe"><select id="fzZ" aria-label="Zone"><option value="">Toutes les zones</option>' + zones.map((z) => '<option value="' + esc(z) + '"' + (z === zone ? " selected" : "") + ">" + esc(z.toUpperCase()) + "</option>").join("") + '</select><select id="fzE" aria-label="État">' +
      [["", "Tous les états"], ["publiee", "Visibles"], ["brouillon", "Brouillons"], ["verifier", "À vérifier"]].map(([k, l]) => '<option value="' + k + '"' + (k === etatF ? " selected" : "") + ">" + l + "</option>").join("") + "</select></div>" +
      '<div class="card"><div class="tbl"><table class="fz-tab"><thead><tr><th>Fiche</th><th>Zone</th><th>Coordonnées</th><th>État</th><th></th></tr></thead><tbody>' + (L.length ? L.map((f) => "<tr><td><b>" + esc(f.titre) + '</b><br><span class="mut tiny">' + esc(GENRE[f.genre] + " · " + FONC[f.fonction] + (f.pour === "tous" ? "" : " · " + POUR[f.pour])) + "</span></td><td>" + esc(zoneTxt(f)) +
        "</td><td>" + ([f.telephone, f.email].filter(Boolean).map(esc).join("<br>") || '<span class="mut">—</span>') + "</td><td>" + badge(f.publiee ? "visible" : "brouillon", f.publiee ? "green" : "gray") + " " + (aVerifier(f) ? badge("à vérifier", "orange") : '<span class="mut tiny">vérifiée le ' + jour(f.verifie_le) + "</span>") +
        '</td><td class="fz-act"><button class="btn sm" data-mod="' + f.id + '">Modifier</button>' + (aVerifier(f) ? ' <button class="btn sm" data-ok="' + f.id + '">Toujours juste</button>' : "") + "</td></tr>").join("") : '<tr><td colspan="5" class="mut">Aucune fiche.</td></tr>') + "</tbody></table></div></div>";
    const tous = (sel, f) => el.querySelectorAll(sel).forEach((b) => (b.onclick = () => f(b)));
    $("fzZ").onchange = (e) => { zone = e.target.value; A.rendus.fiches(false).catch(A.erreur); };
    $("fzE").onchange = (e) => { etatF = e.target.value; A.rendus.fiches(false).catch(A.erreur); };
    $("fzNew").onclick = () => formulaire({ genre: "contact", niveau: "comite", zones: zone ? [zone] : [] });
    tous("[data-mod]", (b) => formulaire(F.find((f) => String(f.id) === b.dataset.mod)));
    $("fzZone").onclick = () => nouvelleZone(F);
    const Z = lesZones(F, A.cache.arbitres), pleines = Z.filter((x) => x.ok === x.total).length;
    A.tableau($("fzC"), [{ t: "Zone", k: zoneTxt, r: (x) => "<strong>" + esc(zoneTxt(x)) + "</strong>" }, { t: "Arbitres", k: "arbitres", cl: "num right", r: (x) => A.VZ.n(x.arbitres) }, { t: "Remplie", k: (x) => x.ok / x.total, r: (x) => '<span class="fz-j"><meter min="0" max="' + x.total + '" value="' + x.ok + '"></meter> ' + Math.round(x.ok / x.total * 100) + " %</span>" },
      { t: "Il manque", cl: "col-moyen", r: (x) => (x.manque.length ? '<span class="mut">' + esc(x.manque.slice(0, 2).map((m) => m[2]).join(", ")) + (x.manque.length > 2 ? " et " + (x.manque.length - 2) + (x.manque.length > 3 ? " autres" : " autre") : "") + "</span>" : badge("complète", "green")) }, { t: "", cl: "actions", r: (x) => (x.aCreer.length ? '<button type="button" class="btn sm" data-act="preparer">Préparer les fiches</button>' : '<button type="button" class="btn sm" data-act="voir">Voir les fiches</button>') }],
    Z, { titre: "Tes zones", resume: pleines + " sur " + Z.length + (pleines > 1 ? " complètes" : " complète"), ouvert: true, tri: "Remplie", sens: 1, texte: (x) => zoneTxt(x) + " " + x.zones.join(" "), action: (act, x) => { if (act === "preparer") return nouvelleZone(F, x); zone = x.zones[0] || ""; etatF = ""; A.rendus.fiches(false).then(() => $("fzListe").scrollIntoView({ block: "start" })).catch(A.erreur); } });
    tous("[data-val]", (b) => valider(P[b.dataset.val], F));
    tous("[data-ok]", async (b) => { b.disabled = true; try { await A.rpcAdmin("rt_admin_fiches_verifier", { p_ids: [Number(b.dataset.ok)] }); recharger(); } catch (e) { b.disabled = false; A.erreur(e); } });
    tous("[data-ref]", async (b) => { if (!(await A.confirmer("Refuser cette proposition ?", "Elle disparaît de la liste. L'arbitre n'est pas prévenu.", "Refuser", true))) return;
      try { await A.rpcAdmin("rt_admin_fiche_refuser", { p_proposition: P[b.dataset.ref].id }); recharger(); } catch (e) { A.erreur(e); } });
  };

  if (A.aFaire) A.aFaire.ajouter({ id: "fiches", nom: "Fiches par zone", lire: async (force) => {
    let R; try { R = await lire(force); } catch (e) { if (/AUTH_REQUIRED/.test(e.message)) throw e; return []; }   // tables pas encore posées : rien à faire
    const n = R.P.length, v = R.F.filter((f) => f.publiee && aVerifier(f)).length, o = [];
    if (n) o.push({ cle: "propositions|" + n, s: 2, t: n + (n > 1 ? " fiches envoyées par des arbitres à relire" : " fiche envoyée par un arbitre à relire"), d: "erreur signalée ou nouvelle fiche", l: "#fiches", mod: "Arbitres" });
    if (v) o.push({ cle: "verifier|" + v + "|" + debutSaison(), s: 3, t: v + (v > 1 ? " fiches de zone à revérifier" : " fiche de zone à revérifier"), d: "pas confirmée depuis le début de la saison", l: "#fiches", mod: "Arbitres" });
    return o; } });
});
