/* b289 — Rapports : ce que font les visiteurs de la boutique (compteurs anonymes du lot 2, rt_admin_boutique_stats). Une phrase par chiffre, comparée à la période d'avant. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { esc, $ } = A, pct = (a, b) => (b > 0 ? Math.round(a / b * 100) : null), pl = (n, un, des) => n + " " + (n > 1 ? des : un);
  /** Phrases à partir de la réponse du serveur. s = null : rien de mesuré. Testée par tests/bqstats.test.js. */
  function phrases(s) {
    if (!s || !s.depuis_le) return null;
    // La période d'avant ne compte que si les compteurs tournaient déjà au début de cette période.
    const deb = new Date(Date.now() - 2 * s.jours * 864e5).toISOString().slice(0, 10), compare = s.depuis_le <= deb, m = s.maintenant || {}, v = s.avant || {}, n = (o, k) => Number(o[k]) || 0;
    const ligne = (t, k, bas) => ({ t, v: n(m, k), avant: compare ? n(v, k) : null, bas });
    const panier = n(m, "panier"), lances = n(m, "paiement"), cmd = Number(s.commandes) || 0, conv = pct(cmd, panier), laisses = Math.max(0, panier - lances);
    const motifs = { retour: "retour", echange: "échange", defaut: "défaut", colis: "colis" }, ret = Object.entries(s.retours || {}).sort((a, b) => b[1] - a[1]);
    return { chiffres: [ligne("Fiches vues", "vue"), ligne("Ajouts au panier", "ajout"), ligne("Articles retirés du panier", "retrait", true), ligne("Paniers ouverts", "panier"), ligne("Paiements lancés", "paiement"), ligne("Paiements abandonnés", "paiement_abandonne", true)],
      dits: [conv == null ? "Aucun panier ouvert sur la période : le taux d'achat n'est pas encore mesuré." : "Sur 100 paniers ouverts, " + conv + " deviennent une commande (" + pl(cmd, "commande", "commandes") + " pour " + pl(panier, "panier", "paniers") + ").",
        panier ? pl(laisses, "panier a été laissé", "paniers ont été laissés") + " avant le paiement, soit " + pct(laisses, panier) + " %." : "",
        (s.paires || []).length ? "Achetés ensemble le plus souvent : " + String(s.paires[0][0]).replace(/[|+]/, " et ") + " (" + s.paires[0][1] + " fois)." : "",
        ret.length ? "Retours par motif : " + ret.map(([k, x]) => (motifs[k] || k) + " " + x).join(", ") + "." : "Aucune demande de retour sur la période."].filter(Boolean) };
  }
  A.bqStats = { phrases };
  const avant = A.rendus.rapports;
  A.rendus.rapports = async function (force) {
    await avant(force); const el = $("sec-rapports"), j = el.querySelector("[data-j].pri"); if (A.courant() !== "rapports" || !j) return;
    const box = document.createElement("div"); box.className = "card"; box.innerHTML = '<div class="card-head"><h3>Visiteurs de la boutique</h3></div><p class="mut">Chargement…</p>'; el.appendChild(box);
    let p = null, faute = false; try { p = phrases(await A.rpcP("rt_admin_boutique_stats", { p_jours: Number(j.dataset.j) })); } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; faute = true; }
    box.innerHTML = '<div class="card-head"><h3>Visiteurs de la boutique</h3><span class="sub">compteurs anonymes, sans cookie</span></div>' + (p ? p.chiffres.map((x) => '<div class="rp-l"><span class="rp-n">' + esc(x.t) + "</span><b>" + x.v + '</b><span class="rp-a">' + (x.avant == null ? "" : "avant " + x.avant) + "</span></div>").join("") + p.dits.map((t) => A.dit(esc(t))).join("")
      : '<p class="mut">Pas encore mesuré. ' + (faute ? "Les compteurs de la boutique ne sont pas encore posés dans la base." : "Le premier chiffre arrivera avec la première visite comptée.") + "</p>");
  };
});
