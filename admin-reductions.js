/* Page « Produits et stock › Réductions » (02/01/2027, demande de Clément : « mettre les bandeaux de réduction partout depuis l'admin »).
   Une réduction = un pourcentage sur toute la boutique ou sur des articles choisis, entre deux dates (table boutique_reductions).
   Le site fait le reste tout seul : pastille, prix barré, bandeau de la boutique. Le serveur (fonction « admin », site.ts) refait les mêmes contrôles.
   Un code promo (à taper dans le panier) reste dans Codes promo. Chargé avant admin.js (voir RT_ADMIN_PAGES). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, toast, dialogue, fermerDlg, confirmer } = A, J = 864e5, AUTH = /AUTH_REQUIRED|MFA_REQUIRED/;
  const REDUC = { pct: [5, 70], jours: 90 }, PROMO_GROS = 2000;   // mêmes bornes que le serveur (site.ts, boutique.ts)
  const jour = (ms) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }), quand = (d) => new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
  const pl = (n, un, des) => n + " " + (n > 1 ? des : un);

  /** Où en est une réduction : [mot, couleur]. */
  const etat = (r, now) => (Date.parse(r.debut) > now ? ["À venir", "blue"] : Date.parse(r.fin) <= now ? ["Terminée", "gray"] : ["En cours", "green"]);
  /** Ce qui empêche de créer la réduction x = { nom, pct, debut (ms, ou null = maintenant), fin (ms), articles } ; "" = rien. autres : celles déjà créées. */
  function refus(x, autres, now) {
    const debut = Math.max(x.debut || now, now), nom = String(x.nom || "").trim();
    if (nom.length < 2 || nom.length > 60) return "Donne un nom à la réduction (2 à 60 caractères).";
    if (!Number.isInteger(x.pct) || x.pct < REDUC.pct[0] || x.pct > REDUC.pct[1]) return "Le pourcentage va de " + REDUC.pct[0] + " à " + REDUC.pct[1] + ".";
    if (!x.fin) return "Choisis la date de fin.";
    if (x.fin <= now) return "La fin est déjà passée.";
    if (x.fin <= debut) return "La fin doit être après le début.";
    if (x.fin - debut > REDUC.jours * J) return "Une réduction dure " + REDUC.jours + " jours au plus.";
    if (!Array.isArray(x.articles)) return "Liste d'articles invalide.";
    const gene = (autres || []).find((r) => Date.parse(r.debut) < x.fin && Date.parse(r.fin) > debut && (!x.articles.length || !(r.articles || []).length || r.articles.some((a) => x.articles.includes(a))));
    return gene ? "« " + gene.nom + " » touche déjà ces articles sur ces dates : arrête-la ou change les dates." : "";
  }
  /** Le bandeau du site pendant la réduction : mêmes jours (heure de Paris), le dernier jour est celui où elle est encore en cours. */
  function bandeau(x, now) {
    const tout = !x.articles.length;
    return { actif: true, ton: "promo", lien: "/boutique/", pages: [], debut: jour(Math.max(x.debut || now, now)), fin: jour(x.fin - 1),
      texte: "−" + x.pct + " % sur " + (tout ? "toute la boutique" : "une sélection d'articles"), texte_en: x.pct + "% off " + (tout ? "the whole shop" : "selected items") };
  }
  /** Code promo : 100 % ou plus de 20 € seulement avec un nombre d'utilisations maximum (même règle que le serveur). "" = accepté. */
  const refusPromo = (type, valeur, max) => (((type === "pourcent" && valeur >= 100) || (type === "montant" && valeur > PROMO_GROS)) && !max ? "Un code à 100 % ou de plus de 20 € doit avoir un nombre d'usages au plus (ouvre « Dates, achat minimum, plafond, note »)." : "");
  A.bqReduc = { etat, refus, bandeau, refusPromo };   // lu par tests/reductions.test.js

  const nomArticle = (p) => { const n = (p.fiche || {}).nom; return String((Array.isArray(n) ? n[0] : n) || p.id); };
  const surQuoi = (r, noms) => ((r.articles || []).length ? pl(r.articles.length, "article", "articles") + " : " + r.articles.slice(0, 3).map((a) => noms.get(a) || a).join(", ") + (r.articles.length > 3 ? "…" : "") : "Toute la boutique");
  const plusTard = (e) => /inconnue|en cours de mise|404/i.test(e.message);

  function proposer(produits, liste) {
    dialogue("Nouvelle réduction", '<div class="of-f">' +
      '<label class="f of-l">Nom (visible sur le site)<input id="rdN" maxlength="60" placeholder="Soldes d\'hiver"></label>' +
      '<label class="f">Réduction en %<input id="rdP" type="number" min="' + REDUC.pct[0] + '" max="' + REDUC.pct[1] + '" value="20"></label>' +
      '<label class="f">Sur quoi<select id="rdQ"><option value="tout">Toute la boutique</option><option value="choix">Des articles que je choisis</option></select></label>' +
      '<label class="f">À partir du (vide : maintenant)<input type="datetime-local" id="rdD"></label><label class="f">Jusqu\'au<input type="datetime-local" id="rdF"></label>' +
      '<fieldset class="of-l of-qui" id="rdA" hidden><legend>Articles en réduction</legend><div class="case-l">' + produits.map((p) => '<label><input type="checkbox" value="' + esc(p.id) + '"><span>' + esc(nomArticle(p)) + "</span></label>").join("") + "</div></fieldset>" +
      '<label class="chk of-l"><input type="checkbox" id="rdB"> <span>Afficher aussi le bandeau du site pendant la réduction</span></label>' +
      '<label class="f of-l" id="rdBz" hidden>Texte du bandeau (il remplace le bandeau actuel du site)<input id="rdT" maxlength="160"></label>' +
      '<p class="of-l of-cout" id="rdDit" role="status"></p><p class="err of-l" id="rdE" role="alert"></p></div>' +
      '<div class="dlg-actions"><button type="button" class="btn" id="rdX">Annuler</button><button type="button" class="btn pri" id="rdOk">Créer la réduction</button></div>', (b) => {
      const z = (i) => b.querySelector("#" + i), ms = (i) => (z(i).value ? new Date(z(i).value).getTime() : null); let texteLibre = false;
      const lire = () => ({ nom: z("rdN").value.trim(), pct: Number(z("rdP").value), debut: ms("rdD"), fin: ms("rdF"), articles: z("rdQ").value === "tout" ? [] : [...b.querySelectorAll("#rdA input:checked")].map((i) => i.value) });
      const defaut = (x) => (z("rdQ").value === "choix" && !x.articles.length ? "Coche au moins un article." : refus(x, liste, Date.now()));
      const montrer = () => { const x = lire(), d = defaut(x); z("rdA").hidden = z("rdQ").value !== "choix"; z("rdBz").hidden = !z("rdB").checked; z("rdE").textContent = "";
        if (!texteLibre && !d) z("rdT").value = bandeau(x, Date.now()).texte;
        z("rdDit").textContent = d || "−" + x.pct + " % sur " + (x.articles.length ? pl(x.articles.length, "article", "articles") : "toute la boutique") + ", " + (x.debut && x.debut > Date.now() ? "du " + quand(x.debut) : "dès maintenant") + " au " + quand(x.fin) + "." +
          (z("rdB").checked && !d ? " Le bandeau s'affiche par jours entiers : du " + A.fmtD(bandeau(x, Date.now()).debut) + " au " + A.fmtD(bandeau(x, Date.now()).fin) + " compris." : ""); };
      const form = b.querySelector(".of-f"); form.addEventListener("input", (e) => { if (e.target.id === "rdT") texteLibre = true; montrer(); }); form.addEventListener("change", montrer); montrer();
      z("rdX").onclick = fermerDlg;
      z("rdOk").onclick = async () => { const x = lire(), d = defaut(x), bt = z("rdOk"), avecBandeau = z("rdB").checked, texte = z("rdT").value.trim(); if (d) { z("rdE").textContent = d; return; }
        if (avecBandeau && texte.length < 5) { z("rdE").textContent = "Le texte du bandeau est trop court."; return; }
        bt.disabled = true;
        try {
          await A.admin("boutique.reductions.creer", { nom: x.nom, pct: x.pct, debut: x.debut ? new Date(x.debut).toISOString() : null, fin: new Date(x.fin).toISOString(), articles: x.articles });
          A.cache.reductions = null; let suite = "";
          // Le bandeau après la réduction : s'il ne passe pas, la réduction reste créée et on le dit.
          if (avecBandeau) try { await A.messages.changer("pub.site", Object.assign(bandeau(x, Date.now()), { texte })); suite = " Le bandeau du site est réglé sur les mêmes jours."; }
            catch (e) { if (AUTH.test(e.message)) throw e; suite = " Le bandeau du site n'a pas pu être réglé : fais-le dans Envoyer un message › Bandeau du site."; }
          fermerDlg(); toast("Réduction créée." + suite, /pas pu/.test(suite) ? "err" : "ok"); if (A.courant() === "bqreduc") A.rendus.bqreduc(true).catch(A.erreur);
        } catch (e) { if (AUTH.test(e.message)) return A.erreur(e); bt.disabled = false; z("rdE").textContent = plusTard(e) ? "Les réductions ne sont pas encore installées sur le serveur : rien n'a été créé." : e.message; } };
    });
  }

  A.SECTIONS.bqreduc = "Réductions";
  A.rendus.bqreduc = async function (force) {
    const el = $("sec-bqreduc"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const doux = (p) => p.catch((e) => { if (AUTH.test(e.message)) throw e; return null; });
    if (force || !A.cache.reductions) A.cache.reductions = await doux(A.admin("boutique.reductions.liste"));
    const [R, cat] = [A.cache.reductions, await doux(A.bq.catalogue())]; if (A.courant() !== "bqreduc") return;
    const pret = !!(R && R.installe), L = pret ? R.data : [], produits = (cat && cat.produits) || [], noms = new Map(produits.map((p) => [p.id, nomArticle(p)])), now = Date.now(), cours = L.filter((r) => etat(r, now)[0] === "En cours");
    el.innerHTML = (!pret ? A.encadre("info", "Les réductions arrivent bientôt", "Il reste à installer la partie serveur. Rien ne peut être créé pour l'instant.") : produits.length ? "" : A.encadre("urg", "Le catalogue ne se lit pas pour l'instant", "Sans la liste des articles, aucune réduction ne peut être créée. Réessaie dans un moment.")) +
      '<div class="row of-tete"><button type="button" class="btn pri" id="rdNv"' + (pret && produits.length ? "" : " disabled") + '>Nouvelle réduction</button><a class="btn" href="#bqpromos">Codes promo</a><a class="btn" href="#messages/site">Bandeau du site</a></div>' +
      A.dit(cours.length ? "En ce moment : " + cours.map((r) => "−" + r.pct + " % sur " + surQuoi(r, noms).toLowerCase() + ", jusqu'au " + quand(r.fin)).join(" ; ") + "." : "Aucune réduction en cours : le site affiche les prix normaux.") +
      '<p class="mut">Le site affiche tout seul la pastille, le prix barré et un bandeau sur la boutique. Le prix barré est le prix le plus bas des 30 derniers jours : c\'est la loi, même si l\'article a coûté plus cher avant. Un article en vente depuis moins de 30 jours baisse de prix sans prix barré.</p><div id="rdL"></div>';
    $("rdNv").onclick = () => proposer(produits, L.filter((r) => etat(r, Date.now())[0] !== "Terminée"));
    A.tableau($("rdL"), [{ t: "Réduction", k: "nom", r: (r) => "<strong>−" + r.pct + ' %</strong><br><span class="mut">' + esc(r.nom) + "</span>" }, { t: "Sur quoi", cl: "col-moyen", r: (r) => esc(surQuoi(r, noms)) },
      { t: "Dates", k: "debut", cl: "col-moyen", r: (r) => "du " + esc(quand(r.debut)) + "<br>au " + esc(quand(r.fin)) }, { t: "État", k: (r) => etat(r, now)[0], r: (r) => badge(...etat(r, now)) },
      { t: "", cl: "actions", r: (r) => { const e = etat(r, now)[0]; return e === "En cours" ? '<button type="button" class="btn sm" data-act="arreter">Arrêter maintenant</button>' : e === "À venir" ? '<button type="button" class="btn sm" data-act="supprimer">Supprimer</button>' : ""; } }],
    L, { titre: "Tes réductions", resume: pret ? pl(L.length, "réduction", "réductions") : "pas encore installé", ouvert: true, texte: (r) => r.nom, vide: pret ? "Aucune réduction pour l'instant. « Nouvelle réduction » pour créer la première." : "Les réductions s'afficheront ici.", action: async (act, r) => {
      const arret = act === "arreter";
      // Le bandeau posé avec cette réduction (promotion, même dernier jour) part avec elle : une promotion finie ne reste pas affichée.
      const si = await doux(A.messages.reglage("pub.site", true)), lie = !!si && si.actif === true && si.ton === "promo" && si.fin === jour(Date.parse(r.fin) - 1);
      if (!(await confirmer(arret ? "Arrêter la réduction" : "Supprimer la réduction", "« " + esc(r.nom) + " » : " + (arret ? "le site revient aux prix normaux tout de suite. Les commandes déjà payées ne changent pas." : "elle n'a pas commencé, elle ne s'appliquera jamais.") + (lie ? "<br>Le bandeau de promotion du site est retiré aussi." : ""), arret ? "Arrêter" : "Supprimer", true))) return;
      try { await A.admin("boutique.reductions." + act, { id: r.id }); if (lie) await A.messages.changer("pub.site", { actif: false }); A.cache.reductions = null; toast(arret ? "Réduction arrêtée" : "Réduction supprimée", "ok"); await A.rendus.bqreduc(true); }
      catch (e) { if (AUTH.test(e.message)) return A.erreur(e); toast(e.message, "err"); } } });
  };
});
