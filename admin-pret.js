/* Page « Prêt à vendre » (b283, demande de la session PAIEMENTS ET COMPTA du 26/12, principe : DOCS/OUVERTURE/BASCULE-ARGENT.md).
   Une seule question : peut-on ouvrir la vente ? La réponse vient ENTIÈREMENT du serveur (fonction « paiement », action « pret », lecture seule, admin
   et double authentification) : { ok, pret, ventes: { abonnements, boutique }, controles: [{ cle, etat: "vert" | "orange" | "rouge", bloquant, texte,
   aide, ventes: ["abonnements", "boutique"] }] }. Chaque vente s'ouvre à part : deux verdicts en tête, un par vente. La page n'invente rien : une ligne
   par contrôle, le texte et l'aide tels que le serveur les donne, aucune case à cocher à la main.
   Un seul interrupteur : « Vente des abonnements » (décision de PAIEMENTS ET COMPTA du 26/12), à côté de son verdict. Grisé avec la raison tant que
   le serveur ne dit pas prêt ; une confirmation dit ce que l'ouverture déclenche ; le serveur revérifie de toute façon avant d'ouvrir (action
   « paiement.vente.set » de la fonction admin) ; fermer n'est jamais empêché. La boutique garde ses propres boutons (Site web, Réglages de la boutique).
   L'état est écrit en toutes lettres à côté de la pastille (jamais la couleur seule). Chargé avant admin.js (voir RT_ADMIN_PAGES). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge } = A, AUTH = /AUTH_REQUIRED|MFA_REQUIRED/;
  const ACTION = "pret";   // contrat de PACKS : INBOX/_RETOURS.md, 26/12, « Prêt à vendre, serveur »
  const VENTES = [["abonnements", "Abonnements"], ["boutique", "Boutique"]];
  const ETATS = { rouge: ["À faire", "red", 0], orange: ["À surveiller", "orange", 1], vert: ["Prêt", "green", 2] }, INCONNU = ["À vérifier", "gray", 0];
  /** Ce que la page affiche à partir de la réponse du serveur. Un contrôle sans liste « ventes » vaut pour les deux.
   *  Une vente est prête si le serveur le dit ET qu'aucun de ses contrôles bloquants n'est rouge (ou d'un état inconnu) ET qu'elle a au moins un
   *  contrôle. Même règle que le serveur (pret.ts, ventePrete) : un orange, même sur un contrôle bloquant, est un avertissement, pas un refus. */
  function lecture(j) {
    const C = (Array.isArray(j && j.controles) ? j.controles : []).filter((c) => c && (c.texte || c.cle)).map((c) => ({ cle: String(c.cle || ""), etat: ETATS[c.etat] ? c.etat : "", bloquant: c.bloquant === true, texte: String(c.texte || c.cle), aide: String(c.aide || ""),
      ventes: Array.isArray(c.ventes) && c.ventes.length ? c.ventes.map(String).filter((v) => VENTES.some((x) => x[0] === v)) : VENTES.map((x) => x[0]) }));
    C.sort((x, y) => (ETATS[x.etat] || INCONNU)[2] - (ETATS[y.etat] || INCONNU)[2] || Number(y.bloquant) - Number(x.bloquant));
    const V = VENTES.map(([v, nom]) => { const L = C.filter((c) => c.ventes.includes(v)), bloquent = L.filter((c) => c.bloquant && c.etat !== "vert" && c.etat !== "orange");
      return { v, nom, reste: bloquent.length, raisons: bloquent.map((c) => c.texte), surveille: L.filter((c) => c.etat !== "vert").length - bloquent.length, pret: !!j && !!j.ventes && j.ventes[v] === true && !bloquent.length && L.length > 0 }; });
    return { C, V, pret: !!j && j.pret === true && V.every((x) => x.pret) };
  }
  /** Appel du serveur. Rend la réponse, ou { panne } si le contrôle ne répond pas. Laisse passer les erreurs de connexion (elles ouvrent l'écran de connexion). */
  async function appel() {
    try { const r = await fetch(A.SB_URL + "/functions/v1/paiement", { method: "POST", headers: { apikey: A.SB_KEY, Authorization: "Bearer " + (await A.jeton()), "Content-Type": "application/json" }, body: JSON.stringify({ action: ACTION }) });
      const j = await r.json().catch(() => null), err = String((j && j.error) || "");
      if (r.status === 401 || r.status === 403 || /^(AUTH|MFA_REQUIRED|AUTH_REQUIRED)$/.test(err)) throw new Error(err === "MFA_REQUIRED" ? "MFA_REQUIRED" : "AUTH_REQUIRED");
      if (!r.ok || !j || j.ok !== true || !Array.isArray(j.controles)) return { panne: !j || /inconnu|unknown|introuvable/i.test(err) || r.status === 404 || r.status === 400 ? "absent" : err || "erreur " + r.status };
      return j; }
    catch (e) { if (AUTH.test(e.message)) throw e; return { panne: e.message }; }
  }
  // Pour les interrupteurs d'ouverture ailleurs dans l'admin : { abonnements: { pret, raisons }, boutique: { pret, raisons } }, ou null si le contrôle
  // ne répond pas (on ne grise pas sur une supposition). Gardé deux minutes : plusieurs pages le demandent.
  let memo = null, memoLe = 0;
  async function ventes(force) {
    if (!force && memo && Date.now() - memoLe < 120e3) return memo;
    const j = await appel(); if (!j || j.panne) return null;
    const o = {}; lecture(j).V.forEach((x) => { o[x.v] = { pret: x.pret, raisons: x.raisons }; }); memo = o; memoLe = Date.now(); return o;
  }
  /** Grise un bouton ou une case d'ouverture quand la vente n'est pas prête, et écrit pourquoi juste après. Ne touche jamais à une fermeture. */
  async function garder(bouton, vente) {
    if (!bouton) return; let v = null; try { v = await ventes(false); } catch (e) { return; }   // pas connecté : la page affichée s'en occupe déjà
    if (!v || !v[vente] || v[vente].pret || !bouton.isConnected) return;
    bouton.disabled = true; bouton.title = "Pas encore possible : voir Prêt à vendre";
    const p = document.createElement("p"); p.className = "err tiny pr-garde"; p.innerHTML = "Ouverture impossible pour l'instant : " + esc(v[vente].raisons.length ? v[vente].raisons.length + " point(s) à régler d'abord" : "le serveur ne donne pas son accord") + '. <a href="#pret">Voir « Prêt à vendre »</a>';
    (bouton.closest(".row, label, p") || bouton).insertAdjacentElement("afterend", p);
  }
  A.pret = { lecture, ventes, garder };   // lecture : lu par tests/pret.test.js
  A.SECTIONS.pret = "Prêt à vendre";
  A.rendus.pret = async function (force) {
    const el = $("sec-pret"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Vérification en cours…</p>';
    const [j, abo] = await Promise.all([appel(), A.lireAbos ? A.lireAbos().catch((e) => { if (AUTH.test(e.message)) throw e; return null; }) : null]); if (A.courant() !== "pret") return;
    const ouverte = !!(abo && abo.paiement && abo.paiement.actif === true);   // état actuel de la vente des abonnements (inconnu = traité comme fermée)
    // Le bouton de la vente des abonnements : fermer est toujours possible ; ouvrir seulement si le verdict est « prêt ».
    const bouton = (pret, reste) => (ouverte ? '<button class="btn" id="prAbo" data-actif="non">Fermer la vente</button>'
      : '<button class="btn pri" id="prAbo" data-actif="oui"' + (pret ? "" : ' disabled title="Pas encore possible"') + ">Ouvrir la vente</button>");
    const relire = '<div class="barre-liste"><span class="mut tiny">Vérifié à ' + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + '. Le serveur revérifie avant toute ouverture.</span><span class="sp"></span><button class="btn" id="prRelire">↻ Revérifier</button></div>';
    if (j.panne) el.innerHTML = relire + '<div class="ensuite urg"><div><b>Le contrôle n\'est pas disponible.</b><span>' + (j.panne === "absent" ? "La partie serveur de cette page n'est pas encore en ligne." : "Le serveur a répondu : " + esc(j.panne) + ".") + " Tant qu'il ne répond pas, considère qu'aucune vente ne doit être ouverte.</span></div>" + (ouverte ? bouton(false, 0) : "") + "</div>";
    else { const L = lecture(j); memo = null;
      el.innerHTML = relire + '<div class="grid-2">' + L.V.map((x) => '<div class="ensuite ' + (x.pret ? "ok" : "urg") + '"><div><b>' + esc(x.nom) + " : " + (x.pret ? "tout est prêt, tu peux ouvrir la vente." : x.reste ? "il reste " + x.reste + " point(s) avant de pouvoir vendre." : "le serveur ne donne pas encore son accord.") + "</b><span>" +
          (x.pret ? badge("Prêt", "green") : badge("Pas prêt", "red")) + (x.surveille ? " " + x.surveille + " point(s) à surveiller, qui n'empêchent pas de vendre." : "") +
          (x.v === "abonnements" ? " " + (ouverte ? badge("vente ouverte", "green") : badge("vente fermée", "gray")) + (!ouverte && !x.pret ? " Ouverture grisée : " + (x.reste ? x.reste + " point(s) à régler d'abord." : "le serveur ne donne pas son accord.") : "") : "") +
          "</span></div>" + (x.v === "abonnements" ? bouton(x.pret, x.reste) : "") + "</div>").join("") + "</div>" +
        '<div class="card pr-c"><div class="card-head"><h3>Les contrôles</h3><span class="sub">' + L.C.filter((c) => c.etat === "vert").length + " prêt(s) sur " + L.C.length + '</span></div>' + (L.C.length ? '<ul class="pr-l">' +
        L.C.map((c) => { const e = ETATS[c.etat] || INCONNU; return '<li class="pr-i pr-' + e[1] + '"><span class="pr-e">' + badge(e[0], e[1]) + (c.bloquant && c.etat !== "vert" && c.etat !== "orange" ? " " + badge("bloque la vente", "red") : "") + '</span><div><b>' + esc(c.texte) + "</b>" + (c.aide ? "<p>" + esc(c.aide) + "</p>" : "") +
          '<small class="mut">' + (c.ventes.length === VENTES.length ? "abonnements et boutique" : esc(c.ventes.map((v) => (VENTES.find((x) => x[0] === v) || ["", v])[1].toLowerCase()).join(", ")) + " seulement") + "</small></div></li>"; }).join("") + "</ul>" : '<p class="vide">Le serveur n\'a rendu aucun contrôle : aucune vente ne doit être ouverte.</p>') + "</div>" +
        '<p class="mut tiny">Ces contrôles sont faits par le serveur, pas par cette page : rien ne se coche à la main. Une ligne passe à « Prêt » toute seule quand sa condition est remplie.</p>'; }
    el.querySelector("#prRelire").onclick = (ev) => { ev.currentTarget.disabled = true; A.rendus.pret(true).catch(A.erreur); };
    const bA = el.querySelector("#prAbo"); if (bA) bA.onclick = async () => {
      const ouvrir = bA.dataset.actif === "oui";
      if (!(await A.confirmer(ouvrir ? "Ouvrir la vente des abonnements" : "Fermer la vente des abonnements", ouvrir
        ? "<p>Les <b>vrais paiements</b> deviennent possibles tout de suite, pour tous les comptes.</p><ul><li>La date d'ouverture est notée aujourd'hui : un compte créé ensuite aura 15 jours d'essai ; les comptes d'avant gardent l'accès complet tant que tu n'as pas décidé.</li><li>La date d'ouverture de l'offre Fondateur est posée, si elle ne l'est pas déjà.</li><li>Le serveur revérifie « Prêt à vendre » juste avant, et refuse si un point bloque.</li></ul>"
        : "<p>Plus aucun nouvel abonnement ne peut être acheté. Les accès déjà payés restent.</p>", ouvrir ? "Ouvrir la vente" : "Fermer la vente", !ouvrir))) return;
      bA.disabled = true;
      try { await A.admin("paiement.vente.set", { actif: ouvrir }); A.cache.abos = undefined; memo = null; A.toast(ouvrir ? "Vente des abonnements ouverte" : "Vente des abonnements fermée", "ok"); await A.rendus.pret(true); }
      catch (e) { bA.disabled = false; if (AUTH.test(e.message)) A.erreur(e); else A.toast(/Action inconnue/i.test(e.message) ? "Le serveur ne sait pas encore ouvrir ou fermer la vente : la fonction « admin » doit être mise à jour." : e.message, "err"); }
    };
  };
});
