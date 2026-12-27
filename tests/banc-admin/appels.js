/* Journal des demandes au serveur (banc seulement) : window.__appels = [{ ms, nom, dur }]. Chargé après les faux serveurs.
   « ?lent=300 » ajoute 300 ms à chaque réponse, pour voir ce qui part l'un après l'autre. */
(function () {
  "use strict";
  const suivant = window.fetch, lent = Number(new URLSearchParams(location.search).get("lent")) || 0; window.__appels = [];
  window.fetch = async function (url, init) {
    const u = String(url && url.url || url), t = performance.now(); let c = {}; try { c = JSON.parse((init && init.body) || "{}"); } catch (e) { /* corps non JSON */ }
    const a = { ms: Math.round(t), nom: u.replace(/^https?:\/\/[^/]+/, "").replace(/\?.*(select|cle)/, "?$1").slice(0, 110) + (c.action ? " · " + c.action : "") + (c.cle ? " " + c.cle : ""), corps: String((init && init.body) || "").slice(0, 200) }; window.__appels.push(a);
    if (lent) await new Promise((r) => setTimeout(r, lent));
    try { return await suivant.apply(this, arguments); } finally { a.dur = Math.round(performance.now() - t); }
  };
})();
