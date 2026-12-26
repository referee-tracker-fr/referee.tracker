/* Registre des documents (b217), sur le modèle des pièces de Business Central : chaque pièce a un numéro suivi, une fiche et un historique.
   Numéros : CMD-0001 (commandes, dans l'ordre des ventes ; la référence client TT-XXXXXX ne change pas), AV-0001 (avoirs = remboursements,
   dans l'ordre des dates), ACH-0001 et DEP-0001 (numéro en base), SAV-12 et TK-11 (inchangés, déjà cités aux clients et aux arbitres).
   Lecture seule. L'historique vient des dates de la pièce et du journal d'audit (gestes de l'admin), sans changement côté serveur. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, bq, toast } = A;
  const pad = (n) => String(n).padStart(4, "0"), jour = (d) => (d ? new Date(d).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "—"), eur = (c) => bq.eurC(Number(c) || 0);
  const sur = (p) => p.then((v) => v, (e) => { if (/AUTH_REQUIRED/.test(e.message)) throw e; return null; });
  const TYPES = { CMD: "Commande", AV: "Avoir", ACH: "Achat fournisseur", DEP: "Dépense", SAV: "Service client", TK: "Ticket" };
  const PLURIEL = { CMD: "Commandes", AV: "Avoirs", ACH: "Achats fournisseurs", DEP: "Dépenses", SAV: "Demandes du service client", TK: "Tickets" };

  // Toutes les pièces, avec leur numéro. Une source absente (boutique pas installée…) donne simplement moins de pièces.
  async function pieces(force) {
    if (!A.cache.arbitres) A.cache.arbitres = await sur(A.admin("arbitres.liste")).then((j) => (j ? j.data || [] : null));
    const [b, dep, tk] = await Promise.all([sur(bq.charger(force)), sur(A.admin("compta.depenses.liste")).then((j) => (j ? j.data || [] : null)), sur(A.cache.tickets && !force ? Promise.resolve(A.cache.tickets) : A.admin("tickets.liste").then((j) => (A.cache.tickets = j.data || [])))]);
    const L = [], C = ((b && b.commandes) || []).slice().sort((x, y) => String(x.cree_le).localeCompare(String(y.cree_le)) || String(x.session).localeCompare(String(y.session)));
    const nCmd = new Map(C.map((c, i) => [c.session, "CMD-" + pad(i + 1)]));
    C.forEach((c) => L.push({ t: "CMD", n: nCmd.get(c.session), cle: c.session, le: c.cree_le, tiers: c.nom || c.email || "—", montant: Number(c.total) || 0, statut: bq.statutTxt(c.statut), ref: bq.refCmd(c.session), o: c }));
    // Avoirs : chaque remboursement daté ; et l'écart non daté (statut « remboursée » ou montant remboursé plus grand que la liste),
    // rangé à la date de la vente : même règle que la Comptabilité (recettesBoutique), audit 13/12.
    const av = []; C.forEach((c) => { const R = c.remboursements || [], dit = R.reduce((t, x) => t + (Number(x.montant) || 0), 0), reel = c.statut === "remboursee" ? Number(c.total) || 0 : Math.max(Number(c.rembourse) || 0, dit);
      R.forEach((r, i) => av.push({ c, r: { le: r.le || c.cree_le, montant: r.montant }, i })); if (reel > dit) av.push({ c, r: { le: c.cree_le, montant: reel - dit }, i: R.length }); });
    av.sort((x, y) => String(x.r.le).localeCompare(String(y.r.le))).forEach((x, i) => L.push({ t: "AV", n: "AV-" + pad(i + 1), cle: x.c.session + "#" + x.i, le: x.r.le, tiers: x.c.nom || x.c.email || "—", montant: -(Number(x.r.montant) || 0), statut: "remboursé", ref: nCmd.get(x.c.session) + " · " + bq.refCmd(x.c.session), o: x.c }));
    ((b && b.achats) || []).forEach((a) => L.push({ t: "ACH", n: "ACH-" + pad(a.id), cle: String(a.id), le: a.cree_le, tiers: a.fournisseur || "—", montant: a.cout == null || a.statut === "annule" ? null : -a.cout, statut: a.statut === "recu" ? "reçu" : a.statut === "annule" ? "annulé" : "commandé", ref: a.ref || "", o: a }));
    ((b && b.sav) || []).forEach((s) => L.push({ t: "SAV", n: "SAV-" + s.id, cle: String(s.id), le: s.cree_le, tiers: s.nom || s.email || "—", montant: null, statut: s.statut === "resolu" ? "résolu" : s.statut === "en_cours" ? "en cours" : "ouvert", ref: s.session ? nCmd.get(s.session) || bq.refCmd(s.session) : "", o: s }));
    (dep || []).forEach((d) => L.push({ t: "DEP", n: "DEP-" + pad(d.id), cle: String(d.id), le: d.le, tiers: d.quoi, montant: d.montant == null ? null : -Number(d.montant), statut: d.cat + (d.justificatif ? " (justificatif)" : "") + (d.statut === "a_verifier" ? " · à vérifier" : d.statut === "annule" ? " · annulée" : ""), ref: d.piece || "", o: d }));   // b234 : lues par le robot RT Compta
    const arb = (id) => { const a = (A.cache.arbitres || []).find((x) => x.id === id); return a ? A.nomDe(a.profil, a.email) : "arbitre"; };
    (tk || []).forEach((t) => L.push({ t: "TK", n: "TK-" + t.id, cle: String(t.id), le: t.created_at, tiers: arb(t.user_id), montant: null, statut: t.statut || "Ouvert", ref: t.categorie || "", o: t }));
    L.sort((x, y) => String(y.le).localeCompare(String(x.le)));
    return { L, nCmd, absent: { boutique: !b, depenses: !dep, tickets: !tk } };
  }
  // Date d'une pièce au jour de Paris : une vente le 1er janvier à 0 h 30 est de la nouvelle année (audit 13/12).
  const jourParis = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? String(d) : d ? new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }) : "");
  A.docs = { pieces, jourParis };
  // b274 (retour du 24/12 : « dans Documents, je veux que ça me génère le PDF, avec une mise en page par défaut ») — un vrai fichier PDF,
  // fait avec jsPDF déjà présent dans vendor/ (chargé seulement au premier clic). Montants écrits à la main : la police du PDF ne connaît
  // pas les espaces fines que met toLocaleString.
  const euroPdf = (c) => (c < 0 ? "-" : "") + (Math.abs(c) / 100).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " €";
  // o : { titre, sous, emetteur, le, entetes: [...], lignes: [[...]], droite: [colonnes alignées à droite], pied: [ligne de total] }
  const mettreEnPage = (jsPDF, o) => {
    const doc = new jsPDF({ unit: "mm", format: "a4", orientation: o.entetes.length > 6 ? "landscape" : "portrait" }), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    doc.autoTable({ head: [o.entetes], body: o.lignes, foot: o.pied ? [o.pied] : undefined, showFoot: "lastPage", startY: 43, margin: { top: 43, left: 12, right: 12, bottom: 16 },
      styles: { font: "helvetica", fontSize: 8.5, cellPadding: 1.8, textColor: [17, 24, 39], lineColor: [226, 232, 240], lineWidth: 0.1, overflow: "linebreak" },
      headStyles: { fillColor: [11, 31, 59], textColor: 255, fontStyle: "bold" }, footStyles: { fillColor: [243, 246, 251], textColor: [11, 31, 59], fontStyle: "bold" }, alternateRowStyles: { fillColor: [248, 250, 252] },
      didParseCell: (d) => { if ((o.droite || []).includes(d.column.index)) d.cell.styles.halign = "right"; },
      didDrawPage: () => { doc.setFillColor(11, 31, 59); doc.rect(0, 0, W, 20, "F"); doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.text("REFEREE TRACKER", 12, 12.5);
        doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.text(String(o.emetteur || ""), W - 12, 12.5, { align: "right", maxWidth: W - 90 });
        doc.setTextColor(11, 31, 59); doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text(o.titre, 12, 31); doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(91, 107, 130); doc.text(String(o.sous || ""), 12, 37, { maxWidth: W - 24 });
        if (o.mention) { doc.setFont("helvetica", "bold"); doc.setFontSize(9.5); if (o.definitif) doc.setTextColor(14, 123, 71); else doc.setTextColor(180, 35, 24); doc.text(o.mention, W - 12, 31, { align: "right" }); doc.setFont("helvetica", "normal"); }
        doc.setFontSize(8); doc.setTextColor(120); doc.text("Édité le " + o.le, 12, H - 8); doc.text("Page " + doc.internal.getNumberOfPages(), W - 12, H - 8, { align: "right" }); } });
    return doc;
  };
  const charger1 = (src) => new Promise((ok, ko) => { const sc = document.createElement("script"); sc.src = src; sc.onload = ok; sc.onerror = () => ko(new Error("Le générateur de PDF n'a pas pu se charger")); document.head.appendChild(sc); });
  /** Écritures (triées) → lignes du grand livre en PDF, avec le solde courant. v > 0 = recette, v < 0 = charge ; montants en centimes. */
  function grandLivre(E, comptes) { let solde = 0, recettes = 0, charges = 0;
    const lignes = (E || []).map((e) => { const v = Number(e.v) || 0; solde += v; if (v >= 0) recettes += v; else charges += -v;
      return [String(e.le).split("-").reverse().join("/"), e.compte + (comptes[e.compte] ? " " + String(comptes[e.compte]).split(" (")[0] : ""), String(e.lib || ""), String(e.piece || ""), v >= 0 ? euroPdf(v) : "", v < 0 ? euroPdf(-v) : "", euroPdf(solde)]; });
    return { lignes, recettes, charges, solde }; }
  A.docs.grandLivre = grandLivre;
  A.docs.euroPdf = euroPdf; A.docs.mettreEnPage = mettreEnPage;
  A.docs.jsPDF = async () => {
    if (!(window.jspdf && window.jspdf.jsPDF)) await charger1("./vendor/jspdf.umd.min.js");
    if (!window.jspdf.jsPDF.API.autoTable) await charger1("./vendor/jspdf.plugin.autotable.min.js");
    return window.jspdf.jsPDF;
  };
  const faire = async (o) => {
    const jsPDF = await A.docs.jsPDF();
    let emetteur = "LUMIVEL"; try { const c = A.cache.config || (A.cache.config = await A.admin("config.get")), v = (((c.data || []).find((r) => r.cle === "pub.boutique") || {}).valeur || {}).vendeur; if (v) emetteur = v; } catch (e) { /* réglages illisibles : le nom commercial suffit */ }
    return mettreEnPage(jsPDF, Object.assign({ emetteur, le: new Date().toLocaleDateString("fr-FR") }, o));
  };
  A.docs.pdf = async (o) => (await faire(o)).save(o.nom + ".pdf");

  // ---------- Historique : dates de la pièce + gestes de l'admin trouvés dans le journal (300 dernières lignes de la boutique) ----------
  const GESTES = { "boutique.statut": "Statut ou note changé", "boutique.ligne": "Pièce mise à jour (atelier)", "boutique.achat.creer": "Achat créé", "boutique.achat.maj": "Achat modifié", "boutique.achat.recu": "Achat reçu",
    "boutique.achat.annuler": "Achat annulé", "boutique.sav.maj": "Service client mis à jour", "boutique.etiquette": "Étiquette créée", "boutique.etiquette.refaite": "Étiquette refaite", "boutique.etiquette.rattachee": "Étiquette rattachée",
    "boutique.etiquette_retour": "Étiquette de retour envoyée", "boutique.echange": "Échange de taille", "boutique.rembourser": "Remboursement" };
  async function gestes(p) {
    const lignes = [];
    for (let page = 0; page < 3; page++) { const j = await sur(A.admin("journal.liste", { page, filtre_action: "boutique" })); const d = (j && j.data) || []; lignes.push(...d); if (d.length < 100) break; }
    const D = (x) => x.details || {}, id = Number(p.cle);
    return lignes.filter((x) => (p.t === "CMD" || p.t === "AV" ? [D(x).session, D(x).boutique_ligne].includes(p.o.session) || (D(x).commandes || []).includes(p.o.session)
      : p.t === "ACH" ? [D(x).boutique_achat, D(x).boutique_achat_maj, D(x).achat].includes(id) : p.t === "SAV" ? [D(x).boutique_sav, D(x).sav].includes(id) : false))
      .map((x) => [x.at, GESTES[x.action] || x.action, D(x).boutique_statut || D(x).statut || D(x).motif || ""]);
  }
  function evenements(p) {
    const o = p.o, E = [];
    if (p.t === "CMD" || p.t === "AV") { E.push([o.cree_le, "Paiement reçu", eur(o.total)]); (o.mails && Object.entries(o.mails) || []).filter(([k]) => !/_demandee$/.test(k)).forEach(([k, v]) => E.push([v, "Mail au client : " + k.replace(/:.*$/, ""), ""]));
      if (o.etiquette && o.etiquette.cree_le) E.push([o.etiquette.cree_le, "Étiquette d'envoi", o.etiquette.service || ""]); if (o.expediee_le) E.push([o.expediee_le, "Expédiée", o.suivi ? "suivi " + o.suivi : ""]); if (o.livree_le) E.push([o.livree_le, "Livrée", ""]);
      (o.remboursements || []).forEach((r) => E.push([r.le, "Remboursement", eur(r.montant)])); (o.retractations || []).forEach((r) => E.push([r.le, "Rétractation en ligne", ""])); }
    if (p.t === "ACH") { E.push([o.cree_le, "Commande passée chez " + (o.fournisseur || "le fournisseur"), o.cout == null ? "" : eur(o.cout)]); if (o.recu_le) E.push([o.recu_le, "Reçue", ""]); }
    if (p.t === "SAV") { E.push([o.cree_le, "Demande du client", o.motif || ""]); if (o.maj_le) E.push([o.maj_le, "Dernière mise à jour", o.statut || ""]); }
    if (p.t === "TK") { E.push([o.created_at, "Ticket envoyé", o.gravite || ""]); if (o.reponse) E.push([o.repondu_le || o.updated_at || o.created_at, "Réponse envoyée", ""]); }
    if (p.t === "DEP") E.push([o.cree_le || o.le, "Dépense notée", eur(o.montant)]);
    return E;
  }
  async function ouvrir(p) {
    A.ouvrirDrawer(TYPES[p.t] + " " + p.n, '<p class="mut">Chargement…</p>');
    const o = p.o, ligne = (t, v) => "<dt>" + esc(t) + "</dt><dd>" + v + "</dd>", lies = [];
    let corps = '<dl class="kv card">' + ligne("Numéro", "<b>" + esc(p.n) + "</b>" + (p.ref ? ' <span class="mut">· ' + esc(p.ref) + "</span>" : "")) + ligne("Date", esc(jour(p.le))) + ligne(p.t === "ACH" ? "Fournisseur" : p.t === "DEP" ? "Objet" : "Client", esc(p.tiers)) +
      (p.montant != null ? ligne("Montant", esc(eur(Math.abs(p.montant)))) : "") + ligne(p.t === "DEP" ? "Catégorie" : "État", esc(p.statut)) + "</dl>";
    if (p.t === "CMD" || p.t === "AV") { corps += '<div class="card"><h3>Lignes</h3><ul class="an-l">' + (o.lignes || []).map((l) => "<li>" + esc(bq.ligneTxt(l)) + " — " + esc(eur(l.prix * l.qte)) + "</li>").join("") + "</ul></div>";
      if (o.email) lies.push(['<button type="button" class="btn sm" data-cli>Fiche client</button>']); lies.push(['<button type="button" class="btn sm" data-cmd>Ouvrir la commande</button>']);
      if (/^https:\/\/(pay|invoice)\.stripe\.com\//.test(o.facture_pdf || "")) lies.push(['<a class="btn sm" target="_blank" rel="noopener" href="' + esc(o.facture_pdf) + '">Facture ' + esc(o.facture_numero || "") + "</a>"], ['<button type="button" class="btn sm" data-renv>Renvoyer la facture</button>']);   // b236
      const achats = (bq.lignesAt(o) || []).map((x) => x.a).filter(Boolean); [...new Set(achats)].forEach((a) => lies.push(['<span class="badge">ACH-' + esc(pad(a)) + "</span>"])); }
    if (p.t === "ACH") { corps += '<div class="card"><h3>Lignes</h3><ul class="an-l">' + (o.lignes || []).map((l) => "<li>" + esc([l.qte + " ×", l.article, l.design, l.coloris, l.coupe, l.taille, l.ref].filter(Boolean).join(" · ")) + "</li>").join("") + "</ul></div>";
      (o.commandes || []).forEach((s) => lies.push(['<span class="badge">' + esc(bq.refCmd(s)) + "</span>"])); }
    if (p.t === "DEP" && /^https:\/\/drive\.google\.com\//.test(o.pdf_url || "")) lies.push(['<a class="btn sm" target="_blank" rel="noopener" href="' + esc(o.pdf_url) + '">PDF de la facture</a>']);   // b234
    if (p.t === "SAV" || p.t === "TK") corps += '<div class="card"><h3>Message</h3><p class="doc-msg">' + esc(String(o.message || o.description || "").slice(0, 2000)) + "</p></div>";
    if (lies.length) corps += '<div class="card"><h3>Pièces et fiches liées</h3><div class="row">' + lies.map((x) => x[0]).join(" ") + "</div></div>";
    corps += '<div class="card"><h3>Historique</h3><ol class="doc-h" id="docH"><li class="mut">Lecture du journal…</li></ol></div>';
    $("drawerBody").innerHTML = corps;
    const z = $("drawerBody"), cl = z.querySelector("[data-cli]"), cm = z.querySelector("[data-cmd]");
    if (cl) cl.onclick = () => A.compte.ouvrir({ email: o.email }).catch(A.erreur);
    const rv = z.querySelector("[data-renv]");   // b236 : renvoyer le lien de la facture Stripe (adresse modifiable : le client peut en demander une autre)
    if (rv) rv.onclick = async () => {
      const em = await A.saisir("Renvoyer la facture " + (o.facture_numero || ""), "Adresse qui reçoit le lien de la facture :", "adresse e-mail", (x) => (/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(x.trim()) ? null : "Adresse invalide"), "Envoyer", o.email || "");
      if (em == null) return;
      try { await A.admin("facture.renvoyer", { email: em.trim(), lien: o.facture_pdf, numero: o.facture_numero || "" }); toast("Facture renvoyée (tracé dans le journal)", "ok"); }
      catch (e) { toast(/Action inconnue/.test(e.message) ? "Le serveur ne sait pas encore renvoyer une facture : la fonction « admin » doit être mise à jour." : e.message, "err"); }
    };
    if (cm) cm.onclick = () => { A.fermerDrawer(); bq.ouvrir(o.session); location.hash = "#boutique"; };
    let G = []; try { G = await gestes(p); } catch (e) { if (/AUTH_REQUIRED/.test(e.message)) throw e; }
    const H = evenements(p).concat(G).filter((x) => x[0]).sort((x, y) => String(x[0]).localeCompare(String(y[0])));
    const h = $("docH"); if (h) h.innerHTML = H.length ? H.map((x) => '<li><time>' + esc(new Date(x[0]).toLocaleString("fr-FR", { timeZone: "Europe/Paris", day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" })) + "</time><span>" + esc(x[1]) + (x[2] ? ' <span class="mut">· ' + esc(x[2]) + "</span>" : "") + "</span></li>").join("") : '<li class="mut">Rien de noté.</li>';
  }
  A.docs.ouvrir = ouvrir;
  A.docs.ouvrirCommande = async (session) => { const R = await pieces(false), p = R.L.find((x) => x.t === "CMD" && x.cle === session); if (p) return ouvrir(p); toast("Commande introuvable", "err"); };

  // ---------- Documents de l'année : un clic = un PDF ----------
  const DOCS = [["recettes", "Livre des recettes", "Tout ce que tu as encaissé, facture par facture. Obligatoire."], ["achats", "Registre des achats", "Tout ce que tu as payé, avec le numéro de chaque facture. Obligatoire."], ["bilan", "Bilan de l'année", "Une page : ce qui est rentré, ce qui est sorti, ce qu'il reste."], ["grandlivre", "Grand livre", "Toutes les opérations dans l'ordre, avec le solde. Pour l'expert-comptable."], ["plafonds", "Plafonds de l'année", "Où tu en es des limites de la micro-entreprise et de la TVA."], ["dons", "Dons", "Sifflets roses et bleus : dû, versé, reste."], ["pieces", "Registre des pièces", "Ventes, avoirs, achats, dépenses et demandes, avec leur numéro."]];
  /** Le contenu d'un document pour l'année « an » : l'objet attendu par mettreEnPage, ou null s'il n'y a rien à y mettre. */
  async function contenu(k, an, AN) {
    const e2 = A.docs.euroPdf, som = (T) => T.reduce((t, x) => t + (x.montant || 0), 0), mt = (x) => (x.montant == null ? "" : e2(x.montant));
    if (k === "grandlivre") { const r = await A.finance.ecritures(Number(an), false), E = r.E || []; if (!E.length) return null; const L = grandLivre(E, A.finance.COMPTES || {});
      return { nom: "grand-livre-" + an, titre: "Grand livre " + an, sous: E.length + " écriture(s) · source : " + r.source, entetes: ["Date", "Compte", "Libellé", "Pièce", "Recette", "Charge", "Solde"], droite: [4, 5, 6], lignes: L.lignes, pied: ["", "", "", "Total", e2(L.recettes), e2(-L.charges), e2(L.recettes - L.charges)] }; }
    if (k === "bilan") { const O = await A.finance.operations(an + "-01-01", an + "-12-31", false); if (!O.L.length) return null;
      const G = {}; O.L.forEach((x) => { const n = x.compte > 700 ? (x.compte === 707 ? "Ventes de la boutique, remboursements déduits" : "Abonnements, remboursements déduits") : x.poste, c = (x.compte > 700 ? "0" : "1") + n; G[c] = (G[c] || 0) + x.v; });
      const g = { m: 0, s: 0 }; O.L.filter((x) => x.compte > 700).forEach((x) => (g[x.compte === 707 ? "m" : "s"] += x.v)); const c = A.compta.cotisations(g);
      return { nom: "bilan-" + an, titre: "Bilan simple " + an, sous: "Referee Tracker seulement, en argent reçu et payé. Ce n'est pas un bilan comptable officiel.", entetes: ["", "Poste", "Montant"], droite: [2], lignes: Object.keys(G).sort().map((n) => [n[0] === "0" ? "Entrées" : "Sorties", n.slice(1), e2(G[n])]).concat([["Total", "Entrées", e2(O.entre)], ["Total", "Sorties", e2(-O.sorti)], ["Estimation", "Cotisations à prévoir", e2(-c)]]), pied: ["", "Reste avant impôt", e2(O.reste - c)] }; }
    if (k === "dons") { const D = await etatDons(false); const L = D.causes.map((c) => { const a = c.ans[an] || { du: 0, verse: 0 }; return [c.nom, c.organisme || "à choisir", String(a.du / 100), e2(a.du), e2(a.verse), e2(a.du - a.verse)]; }); if (!D.causes.some((c) => c.ans[an])) return null;
      return { nom: "dons-" + an, titre: "Dons " + an, sous: "1 € par sifflet rose ou bleu vendu. Commandes remboursées exclues.", entetes: ["Cause", "Organisme", "Sifflets", "Dû", "Versé", "Reste à verser"], droite: [2, 3, 4, 5], lignes: L }; }
    if (k === "plafonds") {   // b277 : même calcul que la page Cotisations (A.compta.etatPlafonds), et le périmètre est écrit sur le PDF
      const P = await A.compta.etatPlafonds(Number(an)), o = A.compta.autres(Number(an));
      return { nom: "plafonds-" + an, titre: "Plafonds de l'année " + an, sous: "Micro-entreprise et franchise de TVA · " + (o.m + o.s ? "Referee Tracker, plus " + e2(o.m + o.s) + " des autres activités de l'entreprise" : "Referee Tracker seulement : ajouter les autres activités de l'entreprise s'il y en a"), entetes: ["Plafond", "Encaissé", "Plafond", "Utilisé"], droite: [1, 2, 3], lignes: P.map((x) => [x.nom, e2(x.v), e2(x.max), x.p + " %"]) }; }
    if (k === "recettes") {
      // b276 (audit de l'argent, défaut 8) — le livre des recettes vient du VRAI livre (Stripe : abonnements et boutique, avec le numéro de
      // facture et le mode de règlement), plus de la liste des pièces de la boutique. Sans Stripe : la boutique seule, et le PDF le dit.
      const src = A.comptaSource ? await A.comptaSource.recettes(an + "-01-01", an + "-12-31").catch((e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return null; }) : null;
      const L = src && src.stripe ? src.L.slice().sort((x, y) => String(x.jour).localeCompare(String(y.jour))).map((x) => [String(x.jour).split("-").reverse().join("/"), x.ref, x.client, x.nature, x.mode || "Carte bancaire", e2(x.v), x.v])
        : AN.filter((x) => x.t === "CMD" || x.t === "AV").map((x) => [jour(x.le), x.n + (x.ref ? " · " + x.ref : ""), x.tiers, x.t === "AV" ? "Avoir (vente de marchandises)" : "Vente de marchandises", "Carte bancaire", mt(x), x.montant || 0]);
      if (!L.length) return null;
      return { nom: "livre-des-recettes-" + an, titre: "Livre des recettes " + an, sous: L.length + " ligne(s) · " + (src && src.stripe ? "abonnements et boutique, encaissés" : "boutique seule : Stripe n'est pas branché, les abonnements manquent"), entetes: ["Date", "N° de facture", "Client", "Nature", "Mode de règlement", "Montant"], droite: [5], lignes: L.map((l) => l.slice(0, 6)), pied: ["", "", "", "", "Total encaissé", e2(L.reduce((t, l) => t + l[6], 0))] }; }
    if (k === "achats") {
      // b276 (défaut 9) — une facture « justificatif » double un achat déjà inscrit : elle reste dans le registre, mais hors du total.
      const T = AN.filter((x) => x.t === "ACH" || x.t === "DEP"), just = (x) => x.t === "DEP" && x.o && (A.compta && A.compta.compte ? !A.compta.compte(x.o) : x.o.justificatif === true); if (!T.length) return null;
      // b277 (lot 2) : mode de règlement de chaque ligne. Une dépense porte le sien ; un achat prend celui de sa facture rattachée ; sinon le mode habituel (réglage).
      const habituel = ((A.regle && A.regle("admin.compta")) || {}).mode_defaut || "Carte bancaire", mode = (x) => (x.t === "DEP" ? x.o.mode : ((T.find((y) => y.t === "DEP" && y.o.achat_id === x.o.id && y.o.mode) || {}).o || {}).mode) || habituel;
      return { nom: "registre-des-achats-" + an, titre: "Registre des achats " + an, sous: T.length + " pièce(s) · achats fournisseurs et dépenses, par date" + (T.some(just) ? " · entre parenthèses : hors total (justificatif, à vérifier ou annulée)" : ""), entetes: ["Date", "N°", "Fournisseur ou objet", "Nature", "Référence", "Règlement", "Montant"], droite: [6],
        lignes: T.map((x) => [jour(x.le), x.n, x.tiers, x.t === "ACH" ? "Achat fournisseur" : x.statut, x.ref || "", mode(x), x.montant == null ? "" : just(x) ? "(" + e2(-x.montant) + ")" : e2(-x.montant)]), pied: ["", "", "", "", "", "Total", e2(-som(T.filter((x) => x.montant != null && !just(x))))] }; }
    if (!AN.length) return null;
    return { nom: "registre-des-pieces-" + an, titre: "Registre des pièces " + an, sous: AN.length + " pièce(s) · ventes, avoirs, achats, dépenses, service client, tickets", entetes: ["Date", "N°", "Type", "Client, fournisseur ou objet", "Montant", "État", "Référence"], droite: [4], lignes: AN.map((x) => [jour(x.le), x.n, TYPES[x.t], x.tiers, mt(x), x.statut, x.ref || ""]) };
  }
  A.docs.contenu = contenu;
  const lienArchive = async (chemin) => { const r = await A.admin("compta.archive.lien", { chemin }); window.open(r.url, "_blank", "noopener"); };

  let filtre = "", an = String(new Date().getFullYear()), final = false, page = 0, cherche = "";
  A.rendus.docs = async function (force) {
    const el = $("sec-docs"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture…</p>'; const voulu = an;
    const [R, CL] = await Promise.all([pieces(force), sur(A.admin("compta.cloture.liste", { an: Number(an) })).then((j) => (j ? j.data || [] : null))]); if (A.courant() !== "docs" || voulu !== an) return;
    const cette = String(new Date().getFullYear()), ans = [...new Set([cette].concat(R.L.map((x) => jourParis(x.le).slice(0, 4))).filter((x) => /^\d{4}$/.test(x)))].sort().reverse(), finie = an < cette; if (!finie) final = false;
    const AN = R.L.filter((x) => jourParis(x.le).startsWith(an)).slice().sort((x, y) => String(x.le).localeCompare(String(y.le))), fige = (k) => (CL || []).find((x) => x.doc === k), nF = DOCS.filter((d) => fige(d[0])).length;
    el.innerHTML = '<div class="ct-tete"><label class="chk">Année <select id="docAn" aria-label="Année">' + ans.map((a) => "<option" + (a === an ? " selected" : "") + ">" + esc(a) + "</option>").join("") + '</select></label><label class="chk"' + (finie ? "" : ' title="Possible à partir du 1er janvier ' + (Number(an) + 1) + '"') + '><input type="checkbox" id="docFin"' + (final ? " checked" : "") + (finie ? "" : " disabled") + "><span>Clôture de l'année</span></label></div>" +
      '<p class="ct-dit">' + (nF === DOCS.length ? "L'année " + esc(an) + " est <b>clôturée</b> : les versions finales sont rangées et ne changent plus." : final ? "<b>Version finale</b> : chaque document que tu crées est figé et gardé 10 ans. Vérifie bien avant, il ne pourra plus être remplacé." : "Un clic crée le PDF à la date d'aujourd'hui, marqué <b>provisoire</b>. " + (finie ? "Pour la version finale, coche « Clôture de l'année »." : "La version finale se fera à partir du 1er janvier " + (Number(an) + 1) + ".")) + "</p>" +
      '<div class="card"><ul class="ct-l">' + DOCS.map(([k, t, d]) => { const f = fige(k); return "<li><div><b>" + esc(t) + "</b><small>" + esc(d) + (f ? " Version finale du " + esc(jour(f.le)) + "." : "") + "</small></div>" + (f ? badge("figé", "green") + '<button class="btn" data-fige="' + esc(f.chemin) + '">Ouvrir la version finale</button>' : '<button class="btn" data-pdf="' + k + '">' + (final ? "Figer le PDF final" : "Créer le PDF") + "</button>") + "</li>"; }).join("") + "</ul></div>" +
      '<details class="card pli"><summary class="card-head"><h3>Fichiers pour Excel et archives</h3><span class="sub">livre des recettes par période, archives automatiques</span></summary><p><button class="btn sm" id="docXlsx">Dossier Excel complet ' + esc(an) + '</button></p><div id="docLivres"></div></details>' +
      '<details class="card pli" id="docReg"' + (cherche || filtre ? " open" : "") + '><summary class="card-head"><h3>Toutes les pièces</h3><span class="sub">' + (AN.length ? AN.length + " pièce(s) en " + esc(an) : "aucune pièce en " + esc(an)) + '</span></summary><div class="toolbar doc-t"><input type="search" id="docQ" placeholder="Numéro, nom, objet…" aria-label="Rechercher une pièce" value="' + esc(cherche) + '"><select id="docType" aria-label="Type de pièce"><option value="">Toutes</option>' + Object.keys(TYPES).map((k) => '<option value="' + k + '"' + (k === filtre ? " selected" : "") + ">" + esc(PLURIEL[k]) + "</option>").join("") + '</select><span class="sp"></span><button class="btn sm" id="docCsv">Exporter (CSV)</button></div><div id="docL"></div></details>';
    A.compta.livresDans(el.querySelector("#docLivres"), Number(an));
    const visibles = () => AN.slice().reverse().filter((x) => (!filtre || x.t === filtre) && (!cherche || (x.n + " " + x.tiers + " " + x.ref + " " + x.statut).toLowerCase().includes(cherche.toLowerCase())));
    const dessiner = () => { const L = visibles(), z = $("docL"); page = Math.min(page, Math.max(0, Math.ceil(L.length / 25) - 1)); const V = L.slice(page * 25, page * 25 + 25);
      z.innerHTML = V.length ? '<div class="tbl"><table class="doc-tab"><thead><tr><th>N°</th><th>Date</th><th>Type</th><th>Client, fournisseur ou objet</th><th class="right">Montant</th><th>État</th><th></th></tr></thead><tbody>' + V.map((x, i) => "<tr><td><b>" + esc(x.n) + "</b>" + (x.ref ? '<br><span class="mut tiny">' + esc(x.ref) + "</span>" : "") + "</td><td>" + esc(jour(x.le)) + "</td><td>" + esc(TYPES[x.t]) + "</td><td>" + esc(x.tiers) + '</td><td class="num right">' + (x.montant == null ? '<span class="mut">sans montant</span>' : esc((x.montant < 0 ? "−" : "") + eur(Math.abs(x.montant)))) + "</td><td>" + badge(x.statut, "gray") + '</td><td><button class="btn sm" data-doc="' + i + '">Ouvrir</button></td></tr>').join("") + "</tbody></table></div>" + A.compta.pagesHtml(page, L.length, 25, "docp") : '<p class="vide">Aucune pièce pour ce choix.</p>';
      z.querySelectorAll("[data-doc]").forEach((b) => (b.onclick = () => ouvrir(V[Number(b.dataset.doc)]).catch(A.erreur))); z.querySelectorAll("[data-docp]").forEach((b) => (b.onclick = () => { page = Number(b.dataset.docp); dessiner(); })); };
    dessiner();
    $("docQ").oninput = (e) => { cherche = e.target.value.trim(); page = 0; dessiner(); }; $("docType").onchange = (e) => { filtre = e.target.value; page = 0; dessiner(); };
    $("docAn").onchange = (e) => { an = e.target.value; page = 0; final = false; A.rendus.docs(false).catch(A.erreur); }; $("docFin").onchange = (e) => { final = e.target.checked; A.rendus.docs(false).catch(A.erreur); };
    $("docXlsx").onclick = () => A.dossierComptable(an).catch(A.erreur);
    $("docCsv").onclick = () => A.csv([["N°", "Date", "Type", "Tiers", "Montant (€)", "État", "Référence"]].concat(visibles().map((x) => [x.n, jour(x.le), TYPES[x.t], x.tiers, x.montant == null ? "" : (x.montant / 100).toFixed(2).replace(".", ","), x.statut, x.ref])), "registre-documents-" + an + ".csv");
    el.querySelectorAll("[data-fige]").forEach((b) => (b.onclick = () => lienArchive(b.dataset.fige).catch((e) => toast(e.message, "err"))));
    el.querySelectorAll("[data-pdf]").forEach((b) => (b.onclick = async () => { const k = b.dataset.pdf, nom = DOCS.find((d) => d[0] === k)[1]; b.disabled = true;
      try { const o = await contenu(k, an, AN); if (!o) return toast(nom + " : rien à y mettre pour " + an, "err"); const le = new Date().toLocaleDateString("fr-FR");
        if (!final) { await A.docs.pdf(Object.assign(o, { nom: o.nom + "-provisoire-" + A.jourIso(), mention: "PROVISOIRE au " + le })); return toast("PDF provisoire téléchargé", "ok"); }
        // On ne fige pas un document incomplet : sans Stripe il manque les abonnements, et une facture à vérifier ne compte pas encore.
        if (!["achats", "dons", "pieces"].includes(k) && !(await A.comptaSource.recettes(an + "-01-01", an + "-12-31")).stripe) return toast("Stripe ne répond pas : il manquerait les abonnements. Rien n'est figé, réessaie plus tard.", "err");
        const reste = (A.cache.depenses || ((await A.admin("compta.depenses.liste")).data || [])).filter((d) => String(d.le).startsWith(an) && (d.statut === "a_verifier" || A.compta.sansPiece(d))).length;
        if (reste && k !== "recettes" && k !== "plafonds") return toast(reste + " facture(s) de " + an + " à vérifier ou à joindre d'abord, dans la page Factures.", "err");
        if (!(await A.confirmer("Figer « " + nom + " » " + an + " ?", "Ce PDF devient la version finale de l'année. Il est gardé 10 ans et ne pourra plus être remplacé.", "Figer", true))) return;
        const doc = await faire(Object.assign(o, { mention: "VERSION FINALE du " + le, definitif: true })), b64 = doc.output("datauristring").split("base64,")[1];
        await A.admin("compta.cloture.figer", { an: Number(an), doc: k, pdf: b64 }); doc.save(o.nom + "-final.pdf"); toast(nom + " " + an + " figé ✓", "ok"); await A.rendus.docs(false);
      } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) A.erreur(e); else toast(A.compta.pasAJour(e, "figer un document"), "err"); } finally { b.disabled = false; } }));
  };

  // ---------- Dons : 1 € par sifflet rose ou bleu vendu ; dû, versé, reçu rangé ----------
  // Un versement est une dépense comme une autre (facture d'abord : ici le reçu de l'organisme), rangée au poste du don. Dû : mêmes règles que la
  // boutique (payé, remboursé ou contesté exclu, jour de Paris).
  const CAUSES = [["rose", "Don cancer du sein", "Cancer du sein"], ["bleu", "Don cancers masculins", "Cancers masculins"]];
  function calculDons(commandes, depenses, estSifflet) {
    return CAUSES.map(([couleur, cat, nom]) => { const ans = {}, de = (a) => ans[a] || (ans[a] = { du: 0, verse: 0, averif: 0 });
      (commandes || []).filter((c) => !["remboursee", "contestee"].includes(c.statut)).forEach((c) => (c.lignes || []).filter((l) => l.couleur === couleur && estSifflet(l.id)).forEach((l) => { const a = de(jourParis(c.cree_le).slice(0, 4)), q = Number(l.qte) || 0; a.du += q * 100; if ((c.rembourse || 0) > 0) a.averif += q; }));
      const V = (depenses || []).filter((d) => d.cat === cat && d.statut === "ok"); V.forEach((d) => (de(String(d.le).slice(0, 4)).verse += Number(d.montant) || 0));
      const T = Object.values(ans); return { couleur, cat, nom, ans, versements: V, du: T.reduce((t, x) => t + x.du, 0), verse: T.reduce((t, x) => t + x.verse, 0), averif: T.reduce((t, x) => t + x.averif, 0) }; });
  }
  A.docs.calculDons = calculDons;
  async function etatDons(force) {
    const [b, dep, cfg] = await Promise.all([sur(bq.charger(force)), sur(A.admin("compta.depenses.liste")).then((j) => (j ? (A.cache.depenses = j.data || []) : [])), sur(A.compta.lireCle("pub.boutique")), sur(bq.catalogue())]);
    const causes = calculDons(b && b.commandes, dep, (id) => (bq.fiche(id) || {}).cat === "equip"), noms = (cfg && cfg.dons) || {}; causes.forEach((c) => (c.organisme = noms[c.couleur] || "")); return { causes, boutique: !!b };
  }
  A.rendus.dons = async function (force) {
    const el = $("sec-dons"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture…</p>';
    const D = await etatDons(force); if (A.courant() !== "dons") return; const du = D.causes.reduce((t, c) => t + c.du, 0), verse = D.causes.reduce((t, c) => t + c.verse, 0), reste = du - verse;
    el.innerHTML = '<p class="ct-dit">' + (!D.boutique ? "La boutique ne répond pas : le montant dû n'est <b>pas mesuré</b>." : reste > 0 ? "Il reste <b>" + esc(eur(reste)) + "</b> à verser." : du ? "Tout ce qui est dû a été <b>versé</b>." : "Aucun sifflet rose ou bleu vendu pour l'instant : rien à verser.") + " Chaque sifflet rose ou bleu vendu, c'est 1 € donné. Une commande remboursée ne compte pas.</p>" +
      '<div class="grid-2">' + D.causes.map((c) => '<div class="card"><h3>' + esc(c.nom) + '</h3><p class="mut">' + (c.organisme ? "Pour " + esc(c.organisme) + "." : 'Organisme pas encore choisi. <a href="#bqreglages">Le nommer</a> : c\'est obligatoire avant de vendre.') + "</p>" + '<table><tbody><tr><td>Dû (' + c.du / 100 + ' sifflet(s))</td><td class="num right">' + esc(D.boutique ? eur(c.du) : "pas mesuré") + '</td></tr><tr><td>Versé</td><td class="num right">' + esc(eur(c.verse)) + '</td></tr><tr><td><b>Reste à verser</b></td><td class="num right"><b>' + esc(D.boutique ? eur(Math.max(0, c.du - c.verse)) : "pas mesuré") + "</b></td></tr></tbody></table>" + (c.averif ? '<p class="mut tiny">' + c.averif + " sifflet(s) sur une commande remboursée en partie : à vérifier.</p>" : "") +
        '<p><button class="btn' + (c.du > c.verse ? " pri" : "") + '" data-don="' + c.couleur + '">Noter un versement avec son reçu</button></p>' + (c.versements.length ? '<ul class="an-l">' + c.versements.slice(0, 5).map((v) => "<li>" + esc(jour(v.le)) + " : " + esc(eur(v.montant)) + (A.compta.aPiece(v) ? ", reçu rangé" : ", reçu manquant") + "</li>").join("") + "</ul>" : "") + "</div>").join("") + "</div>" +
      '<div class="card"><h3>Et les impôts ?</h3><p>Une réduction d\'impôt existe pour les entreprises qui donnent. On ne sait pas encore si elle s\'applique à la micro-entreprise dans ce cas : <b>à demander à l\'expert-comptable</b>. En attendant, ne compte pas dessus et garde chaque reçu.</p><p><a class="btn sm" href="#docs">Créer le PDF des dons</a></p></div>';
    el.querySelectorAll("[data-don]").forEach((b) => (b.onclick = () => { const c = D.causes.find((x) => x.couleur === b.dataset.don), r = c.du - c.verse; A.compta.nouvelleDepense({ quoi: "Don : " + c.nom.toLowerCase(), cat: c.cat, fournisseur: c.organisme || null, montant: r > 0 ? r : null }); }));
  };

  // ---------- Connexions : ce qui remplit la comptabilité tout seul, et l'accès du futur logiciel de l'entreprise ----------
  A.rendus.connexions = async function (force) {
    const el = $("sec-connexions"), a = new Date().getFullYear(); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture…</p>';
    const [R, K] = await Promise.all([A.comptaSource.recettes(a + "-01-01", a + "-12-31"), sur(A.admin("compta.api.liste"))]); if (A.courant() !== "connexions") return;
    const L = [["Stripe", "Abonnements et boutique : chaque paiement et chaque remboursement.", R.stripe ? ["relié", "green"] : ["pas relié", "orange"]], ["App Store", "Ventes faites sur iPhone.", R.apple ? ["relié", "green"] : ["pas encore relié", "gray"]], ["Compte bancaire", "Aucune banque reliée. En attendant, charge ton relevé dans la page Trésorerie.", ["pas encore relié", "gray"]]], cles = (K && K.cles) || [], act = cles.filter((c) => !c.revoquee_le);
    el.innerHTML = '<p class="ct-dit">' + L.filter((x) => x[2][1] === "green").length + " connexion(s) sur " + L.length + " remplissent tes comptes toutes seules. Le reste s'ajoute à la main ou par fichier.</p>" +
      '<div class="card"><h3>Ce qui arrive tout seul</h3><ul class="ct-l">' + L.map((x) => "<li><div><b>" + esc(x[0]) + "</b><small>" + esc(x[1]) + "</small></div>" + badge(x[2][0], x[2][1]) + "</li>").join("") + '</ul></div><div class="grid-2"><div id="coRobot"></div><div class="card" id="coPl"><p class="mut">Lecture de Pennylane…</p></div></div>' +
      '<div class="card"><div class="card-head"><h3>Accès pour le logiciel de l\'entreprise</h3>' + badge(!K ? "pas installé" : act.length ? act.length + " clé(s) active(s)" : "aucune clé", act.length ? "green" : "gray") + '</div><p>Un autre logiciel peut lire tes recettes, dépenses, factures et dons par période. Il ne peut <b>rien modifier</b> et ne voit <b>aucun nom de client</b>.</p>' + (!K ? '<p class="mut">Prêt, mais pas encore installé sur le serveur.</p>' : (cles.length ? '<ul class="ct-l">' + cles.map((c) => "<li><div><b>" + esc(c.nom) + "</b><small>Créée le " + esc(jour(c.cree_le)) + (c.revoquee_le ? ", coupée le " + esc(jour(c.revoquee_le)) : c.derniere_le ? ", dernière lecture le " + esc(jour(c.derniere_le)) + ", " + c.appels + " lecture(s)" : ", jamais utilisée") + "</small></div>" + (c.revoquee_le ? badge("coupée", "gray") : '<button class="btn sm danger" data-coupe="' + esc(c.id) + '">Couper l\'accès</button>') + "</li>").join("") + "</ul>" : "") + '<p><button class="btn" id="coCle">Créer une clé</button></p>') + "</div>";
    A.compta.robotDans($("coRobot")).catch((e) => { $("coRobot").innerHTML = '<div class="card"><p class="mut">Robot des factures illisible : ' + esc(e.message) + "</p></div>"; }); A.compta.pennylaneDans($("coPl"), a);
    const bc = $("coCle"); if (bc) bc.onclick = async () => { const nom = await A.saisir("Créer une clé d'accès", "Quel logiciel va s'en servir ?", "Logiciel de l'entreprise", (x) => (x.trim().length >= 2 ? null : "Écris un nom."), "Créer"); if (nom == null) return;
      try { const r = await A.admin("compta.api.creer", { nom: nom.trim() });   // la clé n'est montrée qu'ici, une seule fois : le serveur n'en garde qu'une empreinte
        A.dialogue("Clé créée", '<p>Copie-la maintenant dans l\'autre logiciel : <b>elle ne sera plus jamais affichée</b>. Ne l\'envoie ni par mail ni dans une conversation.</p><p><input readonly id="coV" aria-label="Clé d\'accès" value="' + esc(r.cle) + '" style="width:100%"></p><div class="row"><button class="btn pri" id="coC">Copier</button></div>', (z) => { z.querySelector("#coC").onclick = async () => { try { await navigator.clipboard.writeText(r.cle); toast("Clé copiée", "ok"); } catch (e) { z.querySelector("#coV").select(); toast("Copie-la à la main : elle est sélectionnée", "err"); } }; });
        await A.rendus.connexions(false); } catch (e) { toast(A.compta.pasAJour(e, "créer une clé"), "err"); } };
    el.querySelectorAll("[data-coupe]").forEach((b) => (b.onclick = async () => { const c = cles.find((x) => String(x.id) === b.dataset.coupe); if (!(await A.confirmer("Couper l'accès de « " + c.nom + " » ?", "Ce logiciel ne pourra plus rien lire, tout de suite. Pour le rouvrir, il faudra créer une nouvelle clé.", "Couper", true))) return; try { await A.admin("compta.api.revoquer", { id: c.id }); toast("Accès coupé", "ok"); await A.rendus.connexions(false); } catch (e) { toast(e.message, "err"); } }));
  };
});
