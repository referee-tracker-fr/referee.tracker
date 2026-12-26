/* Compte unique d'un client (b215, D10) : une seule carte pour une personne, qu'elle soit arbitre, client de la boutique ou les deux.
   Accès (arbitre, OTM, REF CLIPS), abonnement, factures, commandes, service client et tickets. Lecture seule : les gestes restent dans leurs pages.
   Règle des accès : la même que la base (rt_acces, b173) et la liste officielle des formules ; tant que la vente n'est pas ouverte, tout le monde a l'accès complet. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { esc, badge, bq, PACKS } = A;
  const sur = (p) => p.then((v) => v, (e) => { if (/AUTH_REQUIRED/.test(e.message)) throw e; return null; });
  const min = (x) => String(x || "").trim().toLowerCase();
  const date = (d) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "—");
  const ETATS = { essai: "en essai", actif: "payé", resilie: "résilié (accès jusqu'à la fin payée)", a_decider: "à décider", lecture_seule: "lecture seule", impaye: "impayé" };
  const facture = (u) => /^https:\/\/(pay|invoice)\.stripe\.com\//.test(String(u || ""));   // jamais un autre lien dans l'admin

  // Accès d'après la ligne d'abonnement (null = base des abonnements pas encore installée).
  function acces(a, venteOuverte) {
    if (!venteOuverte || !a) return { arbitre: true, otm: true, clips: true, pourquoi: venteOuverte ? "aucune ligne d'abonnement : accès complet" : "vente pas ouverte : accès complet pour tous" };
    const plein = a.pack === "complet" || a.pack === "elite", lecture = a.pack === "lecture_seule";
    const clips = plein || ((a.option_clips || a.formule === "clips") && a.payee_jusqu_au && new Date(a.payee_jusqu_au) > new Date());
    return { arbitre: !lecture, otm: !lecture, clips: !!clips, pourquoi: lecture ? (a.formule === "clips" ? "REF CLIPS seul : l'app reste en lecture" : "rien de payé : app en lecture seule") : a.pack === "decouverte" ? "Découverte (gratuit)" : a.etat === "essai" ? "essai jusqu'au " + date(a.essai_fin) : "formule " + (PACKS[a.formule] || a.formule || a.pack) };
  }
  async function donnees(cle) {
    if (!A.cache.arbitres) A.cache.arbitres = (await A.admin("arbitres.liste")).data || [];
    const em = min(cle.email), arb = A.cache.arbitres.find((a) => a.id === cle.userId || (em && [a.email, (a.profil || {}).email_ffbb, (a.profil || {}).email_connexion].map(min).includes(em))) || null;
    const mails = new Set([em, arb && min(arb.email), arb && min((arb.profil || {}).email_ffbb), arb && min((arb.profil || {}).email_connexion)].filter(Boolean)), id = arb ? arb.id : cle.userId;
    const [abos, b, t] = await Promise.all([A.cache.abos ? A.cache.abos : sur(A.lireAbos()).then((x) => (x ? (A.cache.abos = x) : null)), sur(bq.charger(false)), id ? sur(A.cache.tickets ? Promise.resolve(A.cache.tickets) : A.admin("tickets.liste").then((j) => (A.cache.tickets = j.data || []))) : null]);
    const moi = (x) => (id && x.user_id === id) || mails.has(min(x.email));
    return { arb, id, abos, abo: abos && id ? (abos.liste || []).find((x) => x.user_id === id) || null : null, commandes: b ? (b.commandes || []).filter(moi) : null, sav: b ? (b.sav || []).filter(moi) : null, tickets: t ? t.filter((x) => x.user_id === id) : null, email: em || (arb && min(arb.email)) };
  }
  function html(D) {
    const P = (D.arb && D.arb.profil) || {}, venteOuverte = !!(D.abos && (D.abos.paiement || {}).actif), X = acces(D.abo, venteOuverte);
    const oui = (v, l) => badge(l + (v ? " ✓" : " ✗"), v ? "green" : "gray");
    const C = D.commandes || [], payeC = C.reduce((t, x) => t + (x.statut === "remboursee" ? 0 : (Number(x.total) || 0) - (Number(x.rembourse) || 0)), 0);
    const F = C.filter((x) => x.facture_numero || facture(x.facture_pdf)).sort((a, b) => String(b.cree_le).localeCompare(String(a.cree_le)));
    const parAn = {}; F.forEach((x) => (parAn[String(x.cree_le).slice(0, 4)] = parAn[String(x.cree_le).slice(0, 4)] || []).push(x));
    const ouverts = (D.tickets || []).filter((t) => t.statut !== "Fermé"), savO = (D.sav || []).filter((s) => s.statut !== "resolu");
    const ligne = (t, v) => "<dt>" + esc(t) + "</dt><dd>" + v + "</dd>";
    return '<div class="card cu"><div class="card-head"><h3>Compte</h3><span class="sub">' + esc(D.email || "adresse inconnue") + "</span></div>" +
      '<div class="row cu-acc">' + oui(X.arbitre, "Arbitre") + oui(X.otm, "OTM") + oui(X.clips, "REF CLIPS") + '<span class="mut tiny">' + esc(X.pourquoi) + "</span></div><dl class=\"kv\">" +
      ligne("Compte arbitre", D.arb ? esc(A.nomDe(P, D.arb.email)) + " · créé le " + esc(date(D.arb.cree)) : '<span class="mut">aucun (client de la boutique seulement)</span>') +
      ligne("Abonnement", !D.abos ? '<span class="mut">base pas encore installée</span>' : D.abo ? esc((PACKS[D.abo.formule] || "aucune formule choisie") + (D.abo.option_clips ? " + REF CLIPS" : "") + (D.abo.formule && D.abo.periode ? " · " + (D.abo.periode === "mois" ? "au mois" : "à la saison") : "")) + " · " + esc(ETATS[D.abo.etat] || D.abo.etat || "") + (D.abo.payee_jusqu_au ? " · payé jusqu'au " + esc(date(D.abo.payee_jusqu_au)) : "") : '<span class="mut">aucun</span>') +
      ligne("Factures", (F.length ? Object.keys(parAn).sort().reverse().map((an) => "<b>" + esc(an) + "</b> : " + parAn[an].map((x) => (facture(x.facture_pdf) ? '<a href="' + esc(x.facture_pdf) + '" target="_blank" rel="noopener">' + esc(x.facture_numero || bq.refCmd(x.session)) + "</a>" : esc(x.facture_numero))).join(", ")).join("<br>") : '<span class="mut">aucune facture de la boutique</span>') + '<br><span class="mut tiny">Factures d\'abonnement : dans Stripe, fiche du client.</span>') +
      ligne("Commandes", D.commandes ? C.length + " · " + esc(bq.eurC(payeC)) + (C.length ? "<br>" + C.slice(0, 4).map((x) => '<button type="button" class="af-lien" data-cu-cmd="' + esc(x.session) + '">' + esc(bq.refCmd(x.session)) + "</button> " + bq.badge(x.statut)).join(" · ") : "") : '<span class="mut">boutique pas installée</span>') +
      ligne("Service client", D.sav ? (savO.length ? savO.length + " en cours" : "rien en cours") + (D.sav.length ? ' · <a href="#bqsav">ouvrir</a>' : "") : "—") +
      ligne("Tickets", D.tickets ? (ouverts.length ? ouverts.length + " ouvert(s) · " : "") + D.tickets.length + " au total" + (D.tickets.length ? ' · <a href="#tickets/' + esc(D.id) + '">ouvrir</a>' : "") : "—") + "</dl></div>";
  }
  const brancher = (z, D) => z.querySelectorAll("[data-cu-cmd]").forEach((b) => (b.onclick = () => { A.fermerDrawer && A.fermerDrawer(); bq.ouvrir(b.dataset.cuCmd); location.hash = "#boutique"; }));
  A.compte = {
    acces,
    async remplir(z, cle) { try { const D = await donnees(cle); z.innerHTML = html(D); brancher(z, D); } catch (e) { if (/AUTH_REQUIRED/.test(e.message)) throw e; z.innerHTML = '<p class="err">Compte illisible : ' + esc(e.message) + "</p>"; } },
    // Fiche d'un client de la boutique (ou de n'importe quelle adresse) : renvoie vers la fiche arbitre complète s'il en a une.
    async ouvrir(cle) {
      A.ouvrirDrawer("Fiche client", '<div id="cuZ"><p class="mut">Chargement…</p></div>'); const z = document.getElementById("cuZ"), D = await donnees(cle);
      z.innerHTML = html(D) + (D.arb ? '<button class="btn" id="cuArb">Fiche arbitre complète</button>' : ""); brancher(z, D);
      const b = document.getElementById("cuArb"); if (b) b.onclick = () => A.ouvrirFiche(D.arb.id);
    },
  };
});
