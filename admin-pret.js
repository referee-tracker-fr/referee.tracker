/* Page « Prêt à vendre » (b283, demande de la session PAIEMENTS ET COMPTA du 26/12, principe : DOCS/OUVERTURE/BASCULE-ARGENT.md).
   Une seule question : peut-on ouvrir la vente ? La réponse vient ENTIÈREMENT du serveur (fonction « paiement », lecture seule, admin et double
   authentification) : { ok, pret, controles: [{ cle, etat: "vert" | "orange" | "rouge", bloquant, texte, aide }] }. La page n'invente rien :
   une ligne par contrôle, le texte et l'aide tels que le serveur les donne, aucune case à cocher à la main, aucun bouton d'ouverture de la vente.
   L'état est écrit en toutes lettres à côté de la pastille (jamais la couleur seule). Chargé avant admin.js (voir RT_ADMIN_PAGES). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge } = A, AUTH = /AUTH_REQUIRED|MFA_REQUIRED/;
  const ACTION = "admin_pret";   // nom de l'action côté « paiement » : à aligner sur celui que PACKS écrit dans INBOX/_RETOURS.md
  const ETATS = { rouge: ["À faire", "red", 0], orange: ["À surveiller", "orange", 1], vert: ["Prêt", "green", 2] }, INCONNU = ["À vérifier", "gray", 0];
  /** Ce que la page affiche à partir de la réponse du serveur. reste = contrôles bloquants pas encore verts ; pret = le serveur le dit ET rien ne bloque. */
  function lecture(j) {
    const C = (Array.isArray(j && j.controles) ? j.controles : []).filter((c) => c && (c.texte || c.cle)).map((c) => ({ cle: String(c.cle || ""), etat: ETATS[c.etat] ? c.etat : "", bloquant: c.bloquant === true, texte: String(c.texte || c.cle), aide: String(c.aide || "") }));
    C.sort((x, y) => (ETATS[x.etat] || INCONNU)[2] - (ETATS[y.etat] || INCONNU)[2] || Number(y.bloquant) - Number(x.bloquant));
    const reste = C.filter((c) => c.bloquant && c.etat !== "vert").length, surveille = C.filter((c) => c.etat !== "vert").length - reste;
    return { C, reste, surveille, pret: !!j && j.pret === true && reste === 0 && C.length > 0 };
  }
  A.pret = { lecture };   // lu par tests/pret.test.js
  A.SECTIONS.pret = "Prêt à vendre";
  A.rendus.pret = async function (force) {
    const el = $("sec-pret"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Vérification en cours…</p>';
    let j = null, panne = "";
    try { const r = await fetch(A.SB_URL + "/functions/v1/paiement", { method: "POST", headers: { apikey: A.SB_KEY, Authorization: "Bearer " + (await A.jeton()), "Content-Type": "application/json" }, body: JSON.stringify({ action: ACTION }) });
      j = await r.json().catch(() => null); if (r.status === 401 || r.status === 403) throw new Error((j && j.error) === "MFA_REQUIRED" ? "MFA_REQUIRED" : "AUTH_REQUIRED");
      if (!r.ok || !j || j.ok !== true || !Array.isArray(j.controles)) { panne = !j || /inconnu|unknown|introuvable/i.test(String(j.error || "")) || r.status === 404 || r.status === 400 ? "absent" : String((j && j.error) || "erreur " + r.status); j = null; } }
    catch (e) { if (AUTH.test(e.message)) throw e; panne = e.message; }
    if (A.courant() !== "pret") return;
    const relire = '<button class="btn" id="prRelire">↻ Revérifier</button>';
    if (!j) { el.innerHTML = '<div class="ensuite"><div><b>Le contrôle n\'est pas disponible.</b><span>' + (panne === "absent" ? "La partie serveur de cette page n'est pas encore en ligne. Tant qu'elle ne répond pas, considère que la vente ne doit pas être ouverte." : "Le serveur a répondu : " + esc(panne) + ". Tant qu'il ne répond pas, considère que la vente ne doit pas être ouverte.") + "</span></div>" + relire + "</div>"; }
    else { const L = lecture(j);
      el.innerHTML = '<div class="ensuite ' + (L.pret ? "ok" : "urg") + '"><div><b>' + (L.pret ? "Tout est prêt, tu peux ouvrir la vente." : !L.C.length ? "Le serveur n'a rendu aucun contrôle : la vente ne doit pas être ouverte." : L.reste ? "Il reste " + L.reste + " point(s) avant de pouvoir vendre." : "Le serveur ne donne pas encore son accord pour vendre.") + "</b><span>" +
          (L.surveille ? L.surveille + " point(s) à surveiller, qui n'empêchent pas de vendre. " : "") + "Vérifié à " + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + ". La vente ne s'ouvre pas d'ici.</span></div>" + relire + "</div>" +
        '<div class="card pr-c"><div class="card-head"><h3>Les contrôles</h3><span class="sub">' + L.C.filter((c) => c.etat === "vert").length + " prêt(s) sur " + L.C.length + '</span></div><ul class="pr-l">' +
        L.C.map((c) => { const e = ETATS[c.etat] || INCONNU; return '<li class="pr-i pr-' + e[1] + '"><span class="pr-e">' + badge(e[0], e[1]) + (c.bloquant && c.etat !== "vert" ? " " + badge("bloque la vente", "red") : "") + '</span><div><b>' + esc(c.texte) + "</b>" + (c.aide ? "<p>" + esc(c.aide) + "</p>" : "") + "</div></li>"; }).join("") + "</ul></div>" +
        '<p class="mut tiny">Ces contrôles sont faits par le serveur, pas par cette page : rien ne se coche à la main. Une ligne passe à « Prêt » toute seule quand sa condition est remplie.</p>'; }
    el.querySelector("#prRelire").onclick = (ev) => { ev.currentTarget.disabled = true; A.rendus.pret(true).catch(A.erreur); };
  };
});
