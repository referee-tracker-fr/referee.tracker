/* Ventes (b247, D39 lot 2) : deux pages qui lisent ce que la boutique sait déjà (bq.charger), sans nouvelle action serveur.
   - Retours et échanges : rétractations faites en ligne, étiquettes retour, échanges de taille, remboursements, avec la barre d'étapes
     Demandé → Étiquette envoyée → Colis revenu → Remboursé ou échangé. Les gestes se font dans la commande ou la demande SAV (déjà en place).
   - Factures : factures Stripe des commandes (numéro, PDF) et avoirs (chaque remboursement en crée un chez Stripe). Export CSV pour le comptable. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, bq, badge, fmt, fmtD, csv, tableau } = A;
  A.SECTIONS.retours = "Retours et échanges";
  A.SECTIONS.factures = "Factures clients";
  const tuile = (v, l, cl, sub) => '<div class="tile ' + (cl || "") + '"><b>' + esc(v) + "</b><span>" + esc(l) + "</span>" + (sub ? "<small>" + esc(sub) + "</small>" : "") + "</div>";
  const fleches = (etapes, k) => '<ol class="fleches">' + etapes.map((e, i) => '<li class="' + (i < k ? "fait" : i === k ? "ici" : "") + '">' + esc(e) + "</li>").join("") + "</ol>";
  const pasInstallee = (el) => { el.innerHTML = '<div class="card bq-absente"><h3>La boutique est prête, mais pas encore installée</h3><p>Cette page se remplira quand la partie serveur de la boutique sera installée.</p></div>'; };

  // Un « retour » = une rétractation, une étiquette retour, un échange ou un remboursement. Étape 0 demandé, 1 étiquette envoyée, 2 colis revenu, 3 terminé.
  function retours(d) {
    const C = d.commandes || [], S = d.sav || [], parSession = new Map(C.map((c) => [c.session, c])), R = [];
    C.forEach((c) => (c.retractations || []).forEach((r) => { const s = S.find((x) => x.session === c.session && x.etiquette && x.etiquette.id), et = s && s.etiquette;
      R.push({ type: "Rétractation" + (r.hors_delai ? " hors délai" : ""), c, s, le: r.le, tard: !!r.hors_delai && !(Number(c.rembourse) > 0), etape: r.hors_delai && !(Number(c.rembourse) > 0) ? 0 : !A.bq.retractationATraiter(c) ? 3 : et && et.recu_le ? 2 : et ? 1 : 0, quoi: r.articles === "tout" ? "toute la commande" : (r.articles || []).length + " article(s)", montant: Number(c.rembourse) || 0 }); }));
    S.filter((s) => (s.etiquette && s.etiquette.id) || s.echange).forEach((s) => { const c = parSession.get(s.session); if (!c || R.some((r) => r.s === s)) return; const et = s.etiquette || {};
      R.push({ type: s.echange ? "Échange de taille" : "Retour (étiquette offerte)", c, s, le: s.cree_le, etape: s.echange || s.statut === "resolu" ? 3 : et.recu_le ? 2 : et.id ? 1 : 0, quoi: s.motif || "", montant: Number(c.rembourse) || 0 }); });
    C.filter((c) => (Number(c.rembourse) > 0 || c.statut === "remboursee") && !R.some((r) => r.c === c)).forEach((c) => R.push({ type: c.statut === "remboursee" ? "Remboursement" : "Remboursement partiel", c, s: null, le: ((c.remboursements || [])[0] || {}).le || c.cree_le, etape: 3, quoi: "", montant: Number(c.rembourse) || 0 }));
    return R.sort((a, b) => Date.parse(b.le || 0) - Date.parse(a.le || 0));
  }
  const ETR = ["Demandé", "Étiquette envoyée", "Colis revenu", "Remboursé ou échangé"];
  A.rendus.retours = async function (force) {
    const el = $("sec-retours"); if (!el.innerHTML) el.innerHTML = '<p class="mut">Chargement…</p>';
    let d; try { d = await bq.charger(force); } catch (e) { if (bq.absente(e)) return pasInstallee(el); throw e; }
    if (A.courant() !== "retours") return;
    const R = retours(d), enCours = R.filter((r) => r.etape < 3), aFaire = R.filter((r) => r.etape === 0 && !r.tard && /Rétractation/.test(r.type));
    A.compter("retours", aFaire.length);
    el.innerHTML = '<div class="tiles">' + tuile(aFaire.length, "Rétractations à traiter", aFaire.length ? "red" : "gray", aFaire.length ? "rembourser sous 14 jours" : "") + tuile(enCours.filter((r) => r.etape === 1).length, "Colis retour attendus", "gold") +
      tuile(R.filter((r) => r.etape === 3 && /Échange/.test(r.type)).length, "Échanges faits", "green") + tuile(bq.eurC([...new Set(R.map((r) => r.c))].reduce((t, c) => t + (Number(c.rembourse) || 0), 0)), "Remboursé au total", "gray") + "</div>" +
      // b268 (question du 23/12 : « c'est quoi notre politique de retour ? ») — la règle appliquée, en trois lignes, sous les yeux au moment de traiter.
      '<details class="card pa-det" open><summary><b>Notre règle de retour</b> <span class="mut tiny">ce que dit la loi et ce que tu as décidé</span></summary><table class="dense"><tbody>' +
        "<tr><td><b>Le client change d'avis ou s'est trompé de taille</b><br><span class=\"mut tiny\">14 jours après la livraison pour le dire, puis 14 jours pour renvoyer</span></td><td>Retour à ses frais</td><td>Tu rembourses le prix et le port de départ sous 14 jours</td></tr>" +
        "<tr><td><b>Article abîmé, défaut de flocage ou erreur de notre part</b><br><span class=\"mut tiny\">garantie légale de conformité : 2 ans</span></td><td>Étiquette de retour à notre charge</td><td>Échange ou remboursement, au choix du client</td></tr>" +
        "<tr><td><b>Colis jamais arrivé</b></td><td>Rien à renvoyer</td><td>Réclamation au transporteur, puis renvoi ou remboursement</td></tr>" +
      '</tbody></table><p class="mut tiny">Chaque remboursement crée un avoir chez Stripe. Les gestes (rembourser, étiquette de retour, échange) se font depuis la commande ou la demande du client.</p></details>' +
      (R.length ? R.map((r) => '<div class="card rt-ret"><div class="card-head"><h3>' + esc(r.type) + " · " + esc(bq.refCmd(r.c.session)) + " · " + esc(r.c.nom || r.c.email || "") + '</h3><span class="sub">' + esc(fmtD(r.le)) + (r.quoi ? " · " + esc(r.quoi) : "") + (r.montant ? " · remboursé " + esc(bq.eurC(r.montant)) : "") + "</span></div>" +
        (r.tard ? '<p class="ct-dit ct-att">Demande arrivée après les 14 jours : rien ne t\'oblige à rembourser, mais le client attend une réponse par mail.</p>' : fleches(ETR, r.etape)) + '<div class="row"><button class="btn sm" data-s="' + esc(r.c.session) + '">Ouvrir la commande</button>' + (r.etape >= 2 ? '<button class="btn sm" data-rs="' + esc(r.c.session) + '">Remettre en stock…</button>' : "") + (r.s ? '<a class="btn sm" href="#bqsav">Ouvrir la demande SAV-' + esc(r.s.id) + "</a>" : "") + (r.etape === 0 && !r.tard ? '<span class="mut tiny">Et maintenant : ouvre la commande et clique « Rembourser » (ou envoie une étiquette retour depuis la demande).</span>' : r.etape === 1 ? '<span class="mut tiny">Et maintenant : attends le colis ; Boxtal préviendra à son arrivée.</span>' : r.etape === 2 ? '<span class="mut tiny">Et maintenant : vérifie l\'article puis rembourse ou lance l\'échange.</span>' : "") + "</div></div>").join("")
        : '<div class="card"><p class="mut">Aucun retour, aucune rétractation pour l\'instant.</p></div>');
    el.querySelectorAll("button[data-s]").forEach((b) => (b.onclick = () => { location.hash = "#boutique"; bq.ouvrir(b.dataset.s); }));
    // b274 — remise en stock d'un article revenu : jamais toute seule, il faut l'avoir regardé (demande de la session Automatismes, 24/12).
    // Seuls les articles tenus en stock (sifflets, accessoires, produits finis) reviennent dans l'inventaire ; une pièce floquée n'est pas
    // un textile vierge, elle n'y retourne donc pas. Un article déjà remis en stock pour cette commande n'est pas proposé deux fois.
    el.querySelectorAll("button[data-rs]").forEach((b) => (b.onclick = async () => {
      const c = (d.commandes || []).find((x) => x.session === b.dataset.rs), ref = bq.refCmd(b.dataset.rs); if (!c) return;
      let V, M; try { [V, M] = await Promise.all([A.admin("erp.stock.liste").then((r) => r.data || []), A.admin("erp.mouvements.liste", { limite: 1000 }).then((r) => r.data || [], () => [])]); }
      catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) return A.erreur(e); return A.toast(/ERP|erp_|pas encore installé/i.test(e.message) ? "L'inventaire n'est pas encore installé sur le serveur." : e.message, "err"); }
      const L = (c.lignes || []).map((l, i) => { const v = V.find((x) => x.article_id === l.id && (x.couleur || "") === (l.couleur || "") && (x.taille || "") === (l.taille || "")) || V.find((x) => x.article_id === l.id && (x.couleur || "") === (l.couleur || "") && !x.taille);
        return { i, l, v, textile: !!v && (v.erp_articles || {}).type === "textile", deja: !!v && M.some((m) => m.type === "retour_client" && m.doc === ref && (m.erp_variantes || {}).code === v.code) }; });
      A.dialogue("Remettre en stock · " + ref, '<p class="mut tiny">Coche seulement ce que tu as eu en main et qui peut être revendu tel quel.</p><table class="dense"><tbody>' + L.map((x) => "<tr><td>" + (x.v && !x.textile && !x.deja ? '<input type="checkbox" data-rl="' + x.i + '" aria-label="Remettre en stock">' : "") + "</td><td><b>" + esc(bq.ligneTxt ? bq.ligneTxt(x.l) : (x.l.qte || 1) + " × " + (x.l.nom || x.l.id)) + '</b><br><span class="mut tiny">' +
          (!x.v ? "pas dans l'inventaire" : x.textile ? "pièce floquée : elle ne retourne pas dans le textile vierge" : x.deja ? "déjà remis en stock pour cette commande" : esc(x.v.code) + " · " + esc(x.v.qte) + " en stock") + "</span></td></tr>").join("") +
        '</tbody></table><div class="dlg-actions"><button class="btn" id="rsNon">Fermer</button><button class="btn pri" id="rsOui">Remettre en stock</button></div>', (z) => {
        z.querySelector("#rsNon").onclick = A.fermerDlg;
        z.querySelector("#rsOui").onclick = async () => { const choix = [...z.querySelectorAll("[data-rl]:checked")].map((x) => L[Number(x.dataset.rl)]); if (!choix.length) return A.toast("Coche au moins un article", "err");
          z.querySelector("#rsOui").disabled = true;
          try { for (const x of choix) await A.admin("erp.mouvement.ajouter", { variante_id: x.v.id, qte: Number(x.l.qte) || 1, type: "retour_client", note: "Retour de la commande " + ref + ", article vérifié", doc: ref });
            A.fermerDlg(); A.toast(choix.length + " article(s) remis en stock ✓", "ok"); }
          catch (e) { z.querySelector("#rsOui").disabled = false; A.toast(e.message, "err"); } };
      });
    }));
  };

  const VF = [["boutique", "Boutique"], ["toutes", "Toutes, abonnements compris"]]; let vf = "boutique";
  A.rendus.factures = async function (force, sous) {
    const el = $("sec-factures"); if (sous) vf = sous[0] === "toutes" ? "toutes" : "boutique"; const vue = vf, onglets = A.compta.barre("factures", VF, vue);
    if (vue === "toutes") {   // le livre Stripe : boutique, abonnements, avoirs, avec le PDF que le client a reçu
      const P = A.ca.P(); A.ca.seule("factures"); el.innerHTML = A.ca.tete(" ") + onglets + '<div id="fcV"><p class="mut">Lecture des factures…</p></div>'; A.ca.brancherTete("factures");
      return A.compta.ventesDans($("fcV"), P, () => A.courant() === "factures" && vf === "toutes" && P.cle === A.ca.P().cle, force);
    }
    if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    let d; try { d = await bq.charger(force); } catch (e) { if (bq.absente(e)) return pasInstallee(el); throw e; }
    if (A.courant() !== "factures") return;
    const C = (d.commandes || []).filter((c) => !/^cs_ech_/.test(c.session || "")).sort((a, b) => Date.parse(b.cree_le) - Date.parse(a.cree_le)), j30 = Date.now() - 30 * 864e5;
    const AV = C.flatMap((c) => (c.remboursements || []).map((r) => ({ c, le: r.le, montant: r.montant })));
    const payees = C.filter((c) => !["remboursee", "contestee"].includes(c.statut));
    el.innerHTML = onglets + '<div class="tiles">' + tuile(bq.eurC(payees.filter((c) => Date.parse(c.cree_le) > j30).reduce((t, c) => t + (Number(c.total) || 0), 0)), "Facturé sur 30 jours", "navy", "avoirs non déduits") + tuile(C.filter((c) => c.facture_numero).length + " / " + C.length, "Factures numérotées", "green", "numéro Stripe, PDF joint") +
      tuile(AV.length, "Avoirs", AV.length ? "orange" : "gray", AV.length ? bq.eurC(AV.reduce((t, a) => t + (Number(a.montant) || 0), 0)) + " remboursés" : "créés tout seuls à chaque remboursement") + tuile(C.filter((c) => c.contestation && c.contestation.etat === "ouverte").length, "Contestations ouvertes", C.some((c) => c.contestation && c.contestation.etat === "ouverte") ? "red" : "gray") + "</div>" +
      '<div class="card"><div class="card-head"><h3>Factures des commandes</h3><span class="sub">le PDF affiché est celui que ton client a reçu</span><span class="sp"></span><button class="btn sm" id="fcCsv">Exporter (CSV)</button></div><div id="fcT"></div></div>' +
      '<div class="card"><div class="card-head"><h3>Avoirs</h3><span class="sub">une facture ne s\'efface jamais : un remboursement crée un avoir</span></div><div id="fcA"></div></div>' +
      '<p class="mut tiny">Les factures des abonnements sont dans l\'onglet « Toutes » et dans la fiche de chaque abonné.</p>';
    const pdf = (c) => A.voirPdf("Facture " + (c.facture_numero || bq.refCmd(c.session)), "boutique.facture", { session: c.session }), aller = (c) => { location.hash = "#boutique"; bq.ouvrir(c.session); };
    tableau($("fcT"), [
      { t: "N°", k: "facture_numero", r: (c) => (c.facture_numero ? "<b>" + esc(c.facture_numero) + "</b>" : '<span class="mut nw" title="Le numéro arrive de Stripe">en attente</span>') },
      { t: "Date", k: "cree_le", r: (c) => '<span title="' + esc(fmt(c.cree_le)) + '">' + esc(A.fmtD(c.cree_le)) + "</span>" },
      { t: "Client", k: "nom", r: (c) => esc(c.nom || c.email || "—") },
      { t: "Commande", k: "session", r: (c) => esc(bq.refCmd(c.session)) },
      { t: "État", k: "statut", r: (c) => bq.badge(c.statut) + (Number(c.rembourse) > 0 && c.statut !== "remboursee" ? " " + badge("avoir " + bq.eurC(c.rembourse), "orange") : "") },
      { t: "Montant", k: "total", cl: "num right", r: (c) => esc(bq.eurC(c.total)) },
      { t: "", cl: "actions", r: (c) => (c.facture_pdf ? '<button class="btn sm pri" data-act="pdf">Ouvrir la facture</button> ' : "") + '<button class="btn sm" data-act="cmd">Voir la commande</button>' },
    ], C, { recherche: A.recherche, vide: "Aucune commande, donc aucune facture", clic: (c) => (c.facture_pdf ? pdf(c) : aller(c)), action: (act, c) => (act === "pdf" ? pdf(c) : aller(c)) });
    tableau($("fcA"), [
      { t: "Date", k: "le", r: (a) => esc(fmt(a.le)) }, { t: "Client", r: (a) => esc(a.c.nom || a.c.email || "—") }, { t: "Commande", r: (a) => esc(bq.refCmd(a.c.session)) + (a.c.facture_numero ? '<br><span class="mut tiny">facture ' + esc(a.c.facture_numero) + "</span>" : "") },
      { t: "Montant", k: "montant", cl: "num right", r: (a) => "− " + esc(bq.eurC(a.montant)) }, { t: "Avoir", r: () => badge("créé par Stripe", "green") },
    ], AV, { vide: "Aucun avoir" });
    $("fcCsv").onclick = () => csv([["numero", "date", "client", "email", "commande", "statut", "total_eur", "rembourse_eur", "pdf"]].concat(C.map((c) => [c.facture_numero || "", c.cree_le, c.nom || "", c.email || "", bq.refCmd(c.session), c.statut, (Number(c.total) || 0) / 100, (Number(c.rembourse) || 0) / 100, c.facture_pdf || ""])), "factures-boutique");
  };
});
