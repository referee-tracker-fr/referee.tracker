/* Page « Site web › Modifier une page » (b282, retour de Clément du 26/12 : « pourquoi je ne peux pas modifier les pages du site comme WordPress ? »).
   Le site est fait de fichiers rangés sur GitHub et publiés par Cloudflare. Cette page lit les TEXTES d'une page (titres, paragraphes, boutons, titre
   de l'onglet, description pour Google), les laisse modifier un par un, puis enregistre le fichier : la page change en ligne environ une minute après.
   Seuls les textes changent : ni mise en page, ni lien, ni image (le serveur le garantit, voir site-pages.ts). Rien ne part sans le bouton « Mettre en ligne »
   et sa confirmation. Chargé avant admin.js (voir RT_ADMIN_PAGES). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast } = A, AUTH = /AUTH_REQUIRED|MFA_REQUIRED/, SITE = "https://www.referee-tracker.fr";
  /** Adresse d'une page (« / », « /tarifs.html », « /en/ ») → son fichier dans le dépôt du site. */
  const fichier = (u) => { const c = String(u || "/").replace(/^\/+/, ""); return !c ? "index.html" : c.endsWith("/") ? c + "index.html" : c; };
  /** Les modifications à envoyer : [{ i, avant, apres }] pour les textes vraiment changés (un texte vidé ne compte pas : on ne vide pas un bloc d'ici). */
  const modifsDe = (morceaux, M) => (morceaux || []).filter((m) => M[m.i] != null && M[m.i].replace(/[ \t\r\n]+/g, " ").trim() && M[m.i].replace(/[ \t\r\n]+/g, " ").trim() !== m.texte).map((m) => ({ i: m.i, avant: m.texte, apres: M[m.i].replace(/[ \t\r\n]+/g, " ").trim() }));
  A.site = { fichier, modifsDe };   // lu par tests/sitepages.test.js
  let page = "", P = null, M = {}, filtre = "", seulModifs = false;   // P = réponse du serveur { sha, morceaux } ; M = { i: texte en cours }
  A.SECTIONS.sitetxt = "Modifier une page du site";
  A.rendus.sitetxt = async function (force) {
    const el = $("sec-sitetxt");
    if (A.cache.sitePageEd) { if (A.cache.sitePageEd !== page) { page = A.cache.sitePageEd; P = null; M = {}; } A.cache.sitePageEd = null; }
    if (!page) page = ((A.cache.sitePL || [])[0] || { u: "/" }).u;
    if (force || !P) { if (force) M = {}; await lire(el); if (A.courant() !== "sitetxt") return; }
    dessiner(el);
  };
  async function lire(el) {
    el.innerHTML = '<p class="mut">Lecture de la page…</p>';
    try { P = await A.admin("site.page.lire", { chemin: fichier(page) }); } catch (e) { if (AUTH.test(e.message)) throw e; P = { erreur: e.message }; }
  }
  function dessiner(el) {
    const PL = (A.cache.sitePL && A.cache.sitePL.length ? A.cache.sitePL : [{ u: "/", t: "Accueil" }, { u: "/tarifs.html", t: "Tarifs" }]), liste = PL.some((p) => p.u === page) ? PL : PL.concat([{ u: page, t: page }]);
    const tete = '<div class="barre-liste"><label class="chk">Page <select id="stPage">' + liste.map((p) => '<option value="' + esc(p.u) + '"' + (p.u === page ? " selected" : "") + ">" + esc(p.t) + " (" + esc(p.u) + ")</option>").join("") + '</select></label><a class="btn sm" target="_blank" rel="noopener" href="' + esc(SITE + page) + '">Voir la page ↗</a><span class="sp"></span>' +
      (P && P.morceaux ? '<input id="stQ" type="search" class="filtre-txt" placeholder="Chercher un texte…" aria-label="Chercher un texte" value="' + esc(filtre) + '"><label class="chk"><input type="checkbox" id="stSeul"' + (seulModifs ? " checked" : "") + "><span>Modifiés seulement</span></label>" : "") + "</div>";
    if (!P || P.erreur) el.innerHTML = tete + '<div class="card"><p>' + (P && /Action inconnue/i.test(P.erreur) ? "<b>Pas encore installé côté serveur.</b> La fonction « admin » doit être mise à jour (avec ton accord) pour lire et publier les pages." : "Page illisible : " + esc((P && P.erreur) || "raison inconnue")) + "</p></div>";
    else if (P.configure === false) el.innerHTML = tete + '<div class="card seo-guide"><p><b>Pas encore relié au site.</b> Pour que l\'admin puisse enregistrer une page, il lui faut un accès au dépôt du site, limité à ce dépôt. À faire une seule fois, toi-même :</p><ol>' +
      "<li>Sur GitHub, avec ton compte : Settings › Developer settings › Fine-grained tokens › Generate new token. Accès : <b>le dépôt du site seulement</b>. Permission « Contents » : <b>Read and write</b>. Rien d'autre.</li>" +
      '<li>Dans Supabase › Edge Functions › Secrets : ajoute <span class="mono">GITHUB_SITE_JETON</span> et colle le jeton. Ne le colle jamais dans le chat ni sur GitHub.</li>' +
      "<li>Reviens ici : la liste des textes de la page s'affiche.</li></ol></div>";
    else {
      const q = filtre.toLowerCase(), vus = P.morceaux.filter((m) => (!q || (m.texte + " " + (M[m.i] || "")).toLowerCase().includes(q)) && (!seulModifs || (M[m.i] != null && M[m.i] !== m.texte)));
      el.innerHTML = tete + '<div class="card st-c"><div class="card-head"><h3>' + P.morceaux.length + ' textes dans cette page</h3><span class="sub">tu changes les mots ; la mise en page, les liens et les images ne bougent pas</span></div>' +
        (vus.length ? vus.map((m) => '<label class="st-l' + (M[m.i] != null && M[m.i] !== m.texte ? " modif" : "") + '" data-i="' + m.i + '"><span class="st-g">' + esc(m.genre) + '</span><textarea rows="' + Math.min(8, Math.max(1, Math.ceil(m.texte.length / 90))) + '" maxlength="2000" data-i="' + m.i + '">' + esc(M[m.i] != null ? M[m.i] : m.texte) + "</textarea></label>").join("") : '<p class="vide">Aucun texte pour ce filtre.</p>') +
        '</div><div class="st-bar"><span id="stN"></span><span class="sp"></span><button class="btn" id="stAnn">Tout annuler</button><button class="btn pri" id="stPub">Mettre en ligne</button></div>';
    }
    const sel = el.querySelector("#stPage"); if (sel) sel.onchange = async () => { if (modifsDe(P && P.morceaux, M).length && !(await A.confirmer("Changer de page", "Tes modifications sur cette page ne sont pas en ligne : elles seront perdues.", "Changer de page", true))) { sel.value = page; return; } page = sel.value; P = null; M = {}; A.rendus.sitetxt(false).catch(A.erreur); };
    if (!P || !P.morceaux) return;
    const compte = () => { const n = modifsDe(P.morceaux, M).length; el.querySelector("#stN").innerHTML = n ? "<b>" + n + " texte(s) modifié(s)</b>, pas encore en ligne" : "Aucune modification"; el.querySelector("#stPub").disabled = !n; el.querySelector("#stAnn").disabled = !n; };
    el.querySelectorAll("textarea[data-i]").forEach((t) => (t.oninput = () => { const m = P.morceaux.find((x) => String(x.i) === t.dataset.i); if (t.value === m.texte) delete M[m.i]; else M[m.i] = t.value; t.parentElement.classList.toggle("modif", M[m.i] != null); compte(); }));
    el.querySelector("#stQ").onchange = (e) => { filtre = e.target.value.trim(); dessiner(el); };
    el.querySelector("#stSeul").onchange = (e) => { seulModifs = e.target.checked; dessiner(el); };
    el.querySelector("#stAnn").onclick = () => { M = {}; dessiner(el); };
    el.querySelector("#stPub").onclick = async () => {
      const L = modifsDe(P.morceaux, M); if (!L.length) return;
      const neutre = L.find((x) => /\bffbb\b/i.test(x.apres)); if (neutre) return toast("Le site reste neutre : pas de mention directe de la fédération (« " + neutre.apres.slice(0, 40) + "… »)", "err");
      if (!(await A.confirmer("Mettre en ligne : " + fichier(page), "<p><b>" + L.length + " texte(s)</b> de la page vont changer <b>en ligne</b>, environ une minute après ton clic.</p>" +
        '<div class="tbl"><table class="dense"><thead><tr><th>Avant</th><th>Après</th></tr></thead><tbody>' + L.slice(0, 12).map((x) => "<tr><td>" + esc(x.avant) + "</td><td><b>" + esc(x.apres) + "</b></td></tr>").join("") + "</tbody></table></div>" + (L.length > 12 ? '<p class="mut tiny">… et ' + (L.length - 12) + " autre(s).</p>" : "") +
        '<p class="mut tiny">Chaque mise en ligne est gardée dans l\'historique du site : on peut revenir en arrière.</p>', "Mettre en ligne"))) return;
      const b = el.querySelector("#stPub"); b.disabled = true;
      try { const r = await A.admin("site.page.publier", { chemin: fichier(page), sha: P.sha, modifs: L }); toast(r.n ? r.n + " texte(s) en ligne dans environ une minute ✓" : "Rien à changer", "ok"); P = null; M = {}; await A.rendus.sitetxt(true); }
      catch (e) { b.disabled = false; if (AUTH.test(e.message)) A.erreur(e); else toast(e.message, "err"); }
    };
    compte();
  }
});
