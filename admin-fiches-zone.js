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
  A.fichesZone = { aVerifier, trous, debutSaison };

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
        const niveau = v("fzNiv"), zones = v("fzZones").toLowerCase().split(/[\s,;]+/).filter(Boolean), cd = (z) => /^cd\d[\dab]\d?$/.test(z);
        if (niveau !== "france" && !zones.length) return void (err.textContent = "Indique au moins une zone.");
        const faux = zones.find((z) => (niveau === "comite" ? !cd(z) : cd(z) || !/^[a-z]{3,6}$/.test(z)));
        if (faux) return void (err.textContent = "« " + faux + " » n'est pas " + (niveau === "comite" ? "un comité (exemple : cd67)." : "une ligue (exemple : lrgeb)."));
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

  let zone = "", etat = "";
  A.rendus.fiches = async function (force) {
    const el = $("sec-fiches"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let R; try { R = await lire(force); if (!A.cache.arbitres) A.cache.arbitres = (await A.admin("arbitres.liste")).data || []; }
    catch (e) { if (/AUTH_REQUIRED/.test(e.message)) throw e; if (A.courant() === "fiches") el.innerHTML = '<p class="err">Fiches illisibles : ' + esc(e.message) + '</p><p class="mut tiny">Si les tables ne sont pas encore posées dans la base, c\'est normal.</p>'; return; }
    if (A.courant() !== "fiches") return;
    const { F, P } = R, zones = [...new Set(F.flatMap((f) => f.zones))].sort(), T = trous(F, A.cache.arbitres);
    const qui = (id) => { const u = A.cache.arbitres.find((x) => (x.user_id || x.id) === id); return u ? A.nomDe(u.profil, u.email) : "Un arbitre"; };
    const L = F.filter((f) => (!zone || f.zones.includes(zone)) && (!etat || (etat === "brouillon" ? !f.publiee : etat === "verifier" ? aVerifier(f) : f.publiee)));
    el.innerHTML = (P.length ? '<div class="card"><h3>Envoyé par les arbitres (' + P.length + ')</h3><ul class="fz-p">' + P.map((p, i) => { const q = p.propose || {}, f = F.find((x) => x.id === p.fiche_id);
        return "<li><div><b>" + esc(f ? "Erreur sur « " + f.titre + " »" : "Nouvelle fiche « " + (q.titre || "") + " »") + '</b><br><span class="mut tiny">' + esc(qui(p.user_id)) + " · " + jour(p.cree_le) + (q.niveau ? " · " + esc(NIV[q.niveau] || "") + " " + esc((q.zone || "").toUpperCase()) : "") + "</span>" +
          [p.message, q.telephone, q.email, q.contenu].filter(Boolean).map((x) => "<br>" + esc(x)).join("") + '</div><div class="row"><button class="btn sm pri" data-val="' + i + '">Vérifier et publier</button><button class="btn sm" data-ref="' + i + '">Refuser</button></div></li>'; }).join("") + "</ul></div>" : "") +
      (T.length ? '<div class="card"><h3>Répartiteur manquant</h3><p class="mut tiny">Zones où des arbitres sont inscrits sans fiche « Répartition » publiée : « Je ne peux pas venir » s\'appuie alors sur leur profil.</p><div class="row">' +
        T.map((t, i) => '<button class="btn sm" data-trou="' + i + '">' + esc(NIV[t.niveau] + " " + t.zone.toUpperCase()) + " (" + t.nb + ")</button>").join(" ") + "</div></div>" : "") +
      '<div class="toolbar"><select id="fzZ" aria-label="Zone"><option value="">Toutes les zones</option>' + zones.map((z) => '<option value="' + esc(z) + '"' + (z === zone ? " selected" : "") + ">" + esc(z.toUpperCase()) + "</option>").join("") + '</select><select id="fzE" aria-label="État">' +
      [["", "Tous les états"], ["publiee", "Visibles"], ["brouillon", "Brouillons"], ["verifier", "À vérifier"]].map(([k, l]) => '<option value="' + k + '"' + (k === etat ? " selected" : "") + ">" + l + "</option>").join("") + '</select><span class="sp"></span><button class="btn sm pri" id="fzNew">Nouvelle fiche</button></div>' +
      '<div class="card"><div class="tbl"><table class="fz-tab"><thead><tr><th>Fiche</th><th>Zone</th><th>Coordonnées</th><th>État</th><th></th></tr></thead><tbody>' + (L.length ? L.map((f) => "<tr><td><b>" + esc(f.titre) + '</b><br><span class="mut tiny">' + esc(GENRE[f.genre] + " · " + FONC[f.fonction] + (f.pour === "tous" ? "" : " · " + POUR[f.pour])) + "</span></td><td>" + esc(zoneTxt(f)) +
        "</td><td>" + ([f.telephone, f.email].filter(Boolean).map(esc).join("<br>") || '<span class="mut">—</span>') + "</td><td>" + badge(f.publiee ? "visible" : "brouillon", f.publiee ? "green" : "gray") + " " + (aVerifier(f) ? badge("à vérifier", "orange") : '<span class="mut tiny">vérifiée le ' + jour(f.verifie_le) + "</span>") +
        '</td><td class="fz-act"><button class="btn sm" data-mod="' + f.id + '">Modifier</button>' + (aVerifier(f) ? ' <button class="btn sm" data-ok="' + f.id + '">Toujours juste</button>' : "") + "</td></tr>").join("") : '<tr><td colspan="5" class="mut">Aucune fiche.</td></tr>') + "</tbody></table></div></div>";
    const tous = (sel, f) => el.querySelectorAll(sel).forEach((b) => (b.onclick = () => f(b)));
    $("fzZ").onchange = (e) => { zone = e.target.value; A.rendus.fiches(false).catch(A.erreur); };
    $("fzE").onchange = (e) => { etat = e.target.value; A.rendus.fiches(false).catch(A.erreur); };
    $("fzNew").onclick = () => formulaire({ genre: "contact", niveau: "comite", zones: zone ? [zone] : [] });
    tous("[data-mod]", (b) => formulaire(F.find((f) => String(f.id) === b.dataset.mod)));
    tous("[data-trou]", (b) => { const t = T[b.dataset.trou]; formulaire({ genre: "contact", fonction: "repartition", niveau: t.niveau, zones: [t.zone] }); });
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
