/* Applications et rapports (b214) : les trois applications sur une page, les rapports de la semaine et du mois, et l'alerte sur le coût de l'IA.
   Tout est lu avec les actions qui existent déjà ; rien n'est écrit. OTM Tracker n'a pas encore de base : sa carte le dit. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, regle, bq } = A, J = 864e5;
  const sur = (p) => p.then((v) => v, (e) => { if (/AUTH_REQUIRED/.test(e.message)) throw e; return null; });
  const arbitres = async (force) => { if (force || !A.cache.arbitres) A.cache.arbitres = (await A.admin("arbitres.liste")).data || []; return A.cache.arbitres; };
  const tickets = async (force) => { if (force || !A.cache.tickets) A.cache.tickets = (await A.admin("tickets.liste")).data || []; return A.cache.tickets; };
  const services = async (force) => { if (force || !A.cache.services) A.cache.services = await A.rpcAdmin("rt_services_etat"); return A.cache.services || {}; };
  const vu = (a) => [(a.usage || {}).derniere_activite, a.derniere_connexion].filter(Boolean).sort().pop();
  const compte = (o) => Object.entries(o).sort((x, y) => y[1] - x[1]);
  const versionAdmin = () => { const s = document.querySelector('script[src^="./admin.js"]'); return s ? new URL(s.src).searchParams.get("v") || "?" : "?"; };
  const usd = (v) => (Number(v) || 0).toFixed(2).replace(".", ",") + " $";
  const ligne = (l, v) => "<div><b>" + v + "</b><span>" + esc(l) + "</span></div>";

  // ---------- Applications ----------
  A.rendus.apps = async function (force) {
    const el = $("sec-apps"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const [L, M, abo, rc] = await Promise.all([arbitres(force), sur(A.admin("moteurs.liste")), sur(A.lireAbos()), sur(A.rpcAdmin("refclips_stats_admin", { p_depuis: A.jourIso(Date.now() - 30 * J) }))]);
    if (A.courant() !== "apps") return;
    const t = Date.now(), actifs7 = L.filter((a) => vu(a) && t - new Date(vu(a)) < 7 * J).length, vMot = {};
    ((M && M.data) || []).forEach((m) => { const v = (m.etat || {}).version || "inconnue"; vMot[v] = (vMot[v] || 0) + 1; });
    const LA = (abo && abo.liste) || [], payants = LA.filter((a) => a.formule && a.etat !== "essai").length, essais = LA.filter((a) => a.etat === "essai").length;
    const clips = LA.filter((a) => a.formule === "clips" || a.option_clips).length, T = (rc && rc.totaux) || {}, vRc = compte((rc && (rc.environnements || {}).version) || {});
    const carte = (nom, coul, etat, chiffres, details, liens) => '<div class="card ap-c"><div class="card-head"><h3><span class="ap-pt" style="background:' + coul + '"></span>' + esc(nom) + "</h3>" + etat + '</div><div class="an-stock">' + chiffres + "</div>" + details + '<div class="row">' + liens + "</div></div>";
    const vers = (V) => (V.length ? '<p class="mut tiny">Versions en service : ' + V.map(([v, n]) => esc(v) + " (" + n + ")").join(" · ") + "</p>" : "");
    el.innerHTML = '<div class="ap">' +
      carte("Referee Tracker", "#2563EB", badge("version " + versionAdmin().replace(/^\d{4}-\d{2}-\d{2}-/, ""), "blue"),
        ligne("comptes", L.length) + ligne("actifs 7 j", actifs7) + ligne("moteurs", (M && M.data || []).length) + ligne("abonnés payants", abo ? payants : "—") + ligne("en essai", abo ? essais : "—"),
        vers(compte(vMot)) + (abo ? "" : '<p class="mut tiny">Abonnements : base pas encore installée, tout le monde garde l\'accès complet.</p>'),
        '<a class="btn sm" href="#arbitres">Arbitres</a><a class="btn sm" href="#moteurs">Moteurs</a><a class="btn sm" href="#abos">Abonnements</a><a class="btn sm" href="#config/pub.app">Réglages de l\'app</a>') +
      carte("REF CLIPS", "#E0313C", rc ? badge((T.arbitres || 0) + " utilisateur(s) sur 30 j", "green") : badge("statistiques illisibles", "orange"),
        ligne("licences (abonnements)", abo ? clips : "—") + ligne("utilisateurs connus", T.arbitres_total ?? "—") + ligne("nouveaux 30 j", T.nouveaux ?? "—") + ligne("exports 30 j", T.exports ?? "—") + ligne("échecs d'export", T.echecs_export ?? "—"),
        vers(vRc) + (vRc.length > 1 ? '<p class="mut tiny">' + (vRc.slice(1).reduce((s, x) => s + x[1], 0)) + " utilisateur(s) pas sur la version " + esc(vRc[0][0]) + ".</p>" : ""),
        '<a class="btn sm" href="#rcaccueil">Tableau de bord REF CLIPS</a><a class="btn sm" href="#rctech">Versions et erreurs</a><a class="btn sm" href="#rcsignal">Signalements</a>') +
      carte("OTM Tracker", "#0FB5AE", badge("pas encore lancé", "gray"), ligne("licences", "—") + ligne("activations", "—") + ligne("version", "—"),
        '<p class="mut tiny">L\'app OTM attend sa base de données. Ses chiffres apparaîtront ici à son ouverture, à côté de ceux de Referee Tracker.</p>', '<a class="btn sm" href="#seo">Pages OTM du site</a>') +
      "</div>";
  };

  // Chiffre d'affaires de la boutique sur une période : ventes, moins les remboursements à leur date (sans date : date de la vente).
  // Même règle que la Comptabilité (admin-gestion.js, recettesBoutique), audit 13/12.
  const ca = (C, dans) => C.reduce((s, c) => { const R = c.remboursements || [], dit = R.reduce((t, x) => t + (Number(x.montant) || 0), 0), reel = c.statut === "remboursee" ? Number(c.total) || 0 : Math.max(Number(c.rembourse) || 0, dit);
    return s + (dans(c.cree_le) ? (Number(c.total) || 0) - (reel - dit) : 0) - R.filter((x) => dans(x.le || c.cree_le)).reduce((t, x) => t + (Number(x.montant) || 0), 0); }, 0);
  // ---------- Rapports de la semaine et du mois ----------
  let jours = 7;
  async function chiffres(n, force) {
    const t = Date.now(), dans = (d, a, b) => d && t - new Date(d) < a * J && t - new Date(d) >= b * J, P = (f) => [f(n, 0), f(2 * n, n)];
    const [L, T, B, S, Pa] = await Promise.all([arbitres(force), sur(tickets(force)), sur(bq.charger(force)), sur(services(force)), sur(A.admin("paiements.global"))]);
    const C = (B && B.commandes) || [], payee = (c) => c.statut !== "remboursee";
    const R = [
      ["Arbitres", "Nouveaux comptes", P((a, b) => L.filter((x) => dans(x.cree, a, b)).length)],
      ["Arbitres", "Venus dans l'app", [L.filter((x) => dans(vu(x), n, 0)).length, null], "dernière visite dans la période"],
      ["Arbitres", "Convocations reçues", [L.reduce((s, x) => s + ((x.convocations || {})[n === 7 ? "j7" : "j30"] || 0), 0), null]],
      ["Échanges", "Tickets reçus", T ? P((a, b) => T.filter((x) => dans(x.created_at, a, b)).length) : null],
      ["Échanges", "Tickets encore ouverts", T ? [T.filter((x) => x.statut !== "Fermé").length, null] : null],
      ["Boutique", "Commandes", B ? P((a, b) => C.filter((c) => payee(c) && dans(c.cree_le, a, b)).length) : null],
      ["Boutique", "Chiffre d'affaires", B ? P((a, b) => ca(C, (d) => dans(d, a, b)) / 100) : null, "ventes moins remboursements", "€"],
      ["Argent", "Indemnités en retard (total)", Pa ? [(Pa.total || {}).retard || 0, null] : null, "", "€"],
      ["Coûts", "IA, mois en cours", S ? [Number(S.ia_cout_mois) || 0, null] : null, S ? "mois dernier entier : " + usd(S.ia_cout_mois_prec) : "", "$"],
    ];
    return R.map(([g, l, v, d, u]) => ({ g, l, v, d, u }));
  }
  const nombre = (v, u) => (u === "€" ? (Math.round(v * 100) / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" }) : u === "$" ? usd(v) : String(v));
  const ecart = (x) => { if (!x.v || x.v[1] == null) return ""; const d = x.v[0] - x.v[1]; return d === 0 ? '<span class="mut">=</span>' : badge((d > 0 ? "+" : "−") + nombre(Math.abs(d), x.u), x.l === "Tickets reçus" || x.g === "Coûts" ? (d > 0 ? "orange" : "green") : d > 0 ? "green" : "orange"); };
  A.rendus.rapports = async function (force) {
    const el = $("sec-rapports"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const R = await chiffres(jours, force); if (A.courant() !== "rapports") return;
    const avant = jours === 7 ? "la semaine d'avant" : "le mois d'avant", fin = new Date(), debut = new Date(Date.now() - (jours - 1) * J), f = (d) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
    el.innerHTML = '<div class="toolbar rp-t"><div class="seg" role="group" aria-label="Période">' + [[7, "Semaine"], [30, "Mois"]].map(([n, l]) => '<button class="btn sm' + (n === jours ? " pri" : "") + '" data-j="' + n + '">' + l + "</button>").join("") + '</div><span class="mut tiny">Du ' + f(debut) + " au " + f(fin) + ", comparé à " + avant + '</span><span class="sp"></span><button class="btn sm" id="rpCsv">Exporter (CSV)</button><button class="btn sm" id="rpImp">Imprimer</button><button class="btn sm" id="rpIa">✦ Commenter avec l\'IA</button></div>' +
      '<div class="card"><div class="tbl"><table class="rp"><thead><tr><th>Domaine</th><th>Indicateur</th><th class="right">Période</th><th class="right">Avant</th><th>Écart</th></tr></thead><tbody>' +
      R.map((x) => "<tr><td>" + esc(x.g) + "</td><td>" + esc(x.l) + (x.d ? '<br><span class="mut tiny">' + esc(x.d) + "</span>" : "") + '</td><td class="right"><b>' + (x.v ? esc(nombre(x.v[0], x.u)) : '<span class="mut">illisible</span>') + '</b></td><td class="right">' + (x.v && x.v[1] != null ? esc(nombre(x.v[1], x.u)) : '<span class="mut">—</span>') + "</td><td>" + ecart(x) + "</td></tr>").join("") +
      '</tbody></table></div><p class="mut tiny">« illisible » = la donnée n\'a pas pu être lue (service pas installé ou en panne). Le rapport du soir et le bilan mensuel des arbitres se règlent dans Synthèse et Automatismes.</p></div>';
    el.querySelectorAll("[data-j]").forEach((b) => (b.onclick = () => { jours = Number(b.dataset.j); A.rendus.rapports(false).catch(A.erreur); }));
    $("rpCsv").onclick = () => A.csv([["Domaine", "Indicateur", "Période", "Avant"]].concat(R.map((x) => [x.g, x.l, x.v ? x.v[0] : "", x.v && x.v[1] != null ? x.v[1] : ""])), "rapport-" + (jours === 7 ? "semaine" : "mois") + "-" + A.jourIso(Date.now()) + ".csv");
    $("rpImp").onclick = () => window.print();
    $("rpIa").onclick = () => A.ia.demander("Voici le rapport " + (jours === 7 ? "de la semaine" : "du mois") + " (période / " + avant.replace(/^(la|le) /, "") + ") : " + R.map((x) => x.l + " " + (x.v ? x.v[0] + (x.v[1] != null ? " / " + x.v[1] : "") : "illisible")).join(" ; ") + ". Dis-moi en 5 lignes ce qui va bien, ce qui se dégrade et quoi faire en premier.");
  };

  // ---------- Alerte sur le coût de l'IA (même seuil que les alertes par mail, Paramètres › Alertes pour toi) ----------
  A.aFaire.ajouter({ id: "couts", nom: "Coûts", lire: async (force) => {
    const R = regle("admin.alertes"); if (R.n_ia === "non") return [];
    const S = await services(force), v = Number(S.ia_cout_mois) || 0, d = new Date(), j = d.getDate(), nj = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), prevu = j >= 5 ? (v / j) * nj : v;
    if (v >= R.ia_usd) return [{ cle: "ia|" + d.getMonth() + "|" + R.ia_usd, s: 2, t: "IA : " + usd(v) + " dépensés ce mois-ci", d: "au-dessus de ton seuil de " + usd(R.ia_usd), l: "#services" }];
    if (prevu >= R.ia_usd) return [{ cle: "ia-prevu|" + d.getMonth() + "|" + R.ia_usd, s: 3, t: "IA : environ " + usd(prevu) + " prévus ce mois-ci", d: usd(v) + " à ce jour, seuil " + usd(R.ia_usd), l: "#services" }];
    return [];
  } });
});
