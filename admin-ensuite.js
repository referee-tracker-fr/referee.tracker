/* Pilotage (b240, D38) : en tête de « Aujourd'hui », l'encadré « Et maintenant » (le point le plus urgent de la liste À faire,
   avec son bouton) et le parcours des commandes de la boutique (combien à chaque étape, en retard sur le délai promis).
   Lit seulement ce qui existe déjà : liste À faire (admin-afaire.js) et commandes de la boutique (bq.charger). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { esc, bq } = A;
  const J = 864e5, PROMIS_J = 21, ALERTE_J = 5;   // CGV : 3 semaines au plus ; alerte à J-5 (L10)
  const FINIES = ["expediee", "livree", "remise", "remboursee", "remboursee_partiel", "contestee"];
  // Étapes du parcours, dans l'ordre (statuts actuels de boutique_commandes).
  const ETAPES = [["payee", "Reçues, à acheter"], ["fournisseur", "Chez le fournisseur"], ["marquage", "À floquer"], ["expediee", "Expédiées"], ["livree", "Livrées"]];

  /** Commandes pas encore parties dont le délai promis arrive (≤ 5 jours) ou est dépassé. */
  const enRetard = (C, maintenant) => C.filter((c) => !FINIES.includes(c.statut) && c.cree_le && maintenant - Date.parse(c.cree_le) >= (PROMIS_J - ALERTE_J) * J);
  const parcours = (C, maintenant) => ETAPES.map(([k, l]) => ({ k, l, n: C.filter((c) => c.statut === k).length })).concat([{ k: "retard", l: "Délai promis proche", n: enRetard(C, maintenant).length }]);

  async function monter(el) {
    if (!el) return;
    const [af, d] = await Promise.all([A.aFaire ? A.aFaire.lire(false).catch(() => null) : null, bq.charger(false).catch(() => null)]);
    if (!el.isConnected) return;
    const P = ((af && af.points) || []).slice().sort((a, b) => a.s - b.s)[0];
    const ensuite = P ? '<div class="pi-ensuite' + (P.s === 1 ? " pi-urg" : "") + '"><span class="pi-i" aria-hidden="true">→</span><div class="pi-t"><b>Et maintenant : ' + esc(P.t) + "</b><small>" + esc(P.mod + (P.d ? " · " + P.d : "")) + '</small></div><a class="btn pri" href="' + esc(P.l) + '">Ouvrir</a></div>'
      : '<div class="pi-ensuite pi-ok"><span class="pi-i" aria-hidden="true">✓</span><div class="pi-t"><b>Rien d\'urgent : tout tourne.</b><small>La liste À faire est vide.</small></div></div>';
    const C = (d && d.commandes) || [];
    const flux = '<div class="card pi-flux"><div class="card-head"><h3>Le parcours des commandes</h3><span class="sub">' + C.length + " commande(s) au total · délai promis " + PROMIS_J + " jours</span></div><div class=\"pi-etapes\">" +
      parcours(C, Date.now()).map((e) => '<a href="#boutique" class="pi-e' + (e.k === "retard" && e.n ? " pi-r" : e.n && ["payee", "marquage"].includes(e.k) ? " pi-a" : "") + '"><b>' + e.n + "</b><span>" + esc(e.l) + "</span></a>").join("") + "</div></div>";
    el.innerHTML = ensuite + (d ? flux : "");
  }
  A.pilotage = { monter, parcours, enRetard };
});
