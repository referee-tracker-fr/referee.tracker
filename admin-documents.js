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
        doc.setTextColor(11, 31, 59); doc.setFont("helvetica", "bold"); doc.setFontSize(15); doc.text(o.titre, 12, 31); doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(91, 107, 130); doc.text(String(o.sous || ""), 12, 37);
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
  A.docs.pdf = async (o) => {
    if (!(window.jspdf && window.jspdf.jsPDF)) await charger1("./vendor/jspdf.umd.min.js");
    if (!window.jspdf.jsPDF.API.autoTable) await charger1("./vendor/jspdf.plugin.autotable.min.js");
    let emetteur = "LUMIVEL"; try { const c = A.cache.config || (A.cache.config = await A.admin("config.get")), v = (((c.data || []).find((r) => r.cle === "pub.boutique") || {}).valeur || {}).vendeur; if (v) emetteur = v; } catch (e) { /* réglages illisibles : le nom commercial suffit */ }
    mettreEnPage(window.jspdf.jsPDF, Object.assign({ emetteur, le: new Date().toLocaleDateString("fr-FR") }, o)).save(o.nom + ".pdf");
  };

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

  // ---------- Page « Registre des documents » (module Comptabilité) ----------
  let filtre = "", an = String(new Date().getFullYear());
  A.rendus.docs = async function (force) {
    const el = $("sec-docs"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const R = await pieces(force); if (A.courant() !== "docs") return;
    const ans = [...new Set(R.L.map((x) => jourParis(x.le).slice(0, 4)).filter((x) => /^\d{4}$/.test(x)))].sort().reverse(); if (!ans.includes(an)) ans.unshift(an);
    const L = R.L.filter((x) => (!filtre || x.t === filtre) && jourParis(x.le).startsWith(an)), tot = (t) => L.filter((x) => x.t === t).reduce((s, x) => s + (x.montant || 0), 0);
    const manque = Object.entries(R.absent).filter((x) => x[1]).map((x) => ({ boutique: "boutique", depenses: "dépenses", tickets: "tickets" }[x[0]]));
    // b262 — « une rubrique Documents » : tout ce que demande un expert-comptable, à un clic.
    const aller = (h, sel, clic) => (A.aller ? A.aller(h, sel, clic) : (location.hash = h));
    el.innerHTML = '<div class="card"><div class="card-head"><h3>Pour l\'expert-comptable</h3><span class="sub">chaque document s\'ouvre ou se télécharge</span></div><div class="choix">' +
        [["recettes", "Livre des recettes", "chaque facture et avoir, export CSV ou PDF"], ["finance", "Grand livre", "toutes les écritures, par compte"], ["xlsx", "Dossier Excel complet", "le classeur de l'année, prêt à envoyer"], ["achats", "Registre des achats", "ce que tu as acheté, avec les pièces"], ["plafonds", "Plafonds de l'année", "micro-entreprise et franchise de TVA"], ["pieces", "Registre des pièces", "la liste ci-dessous : ventes, avoirs, achats, dépenses"]]
          .map(([k, t, d]) => '<a href="#' + ({ recettes: "recettes", finance: "finance", xlsx: "finance", achats: "charges", plafonds: "compta", pieces: "docs" })[k] + '" data-xc="' + k + '"><span class="choix-i" aria-hidden="true">▤</span><b>' + esc(t) + "</b><span>" + esc(d) + "</span></a>").join("") + "</div></div>" +
      '<div class="card"><div class="card-head"><h3>Générer en PDF</h3><span class="sub">année ' + esc(an) + ' · mise en page prête à envoyer</span></div><div class="row doc-pdf">' + [["recettes", "Livre des recettes"], ["achats", "Registre des achats"], ["pieces", "Registre des pièces"], ["grandlivre", "Grand livre"], ["plafonds", "Plafonds de l\'année"]].map(([k, t]) => '<button class="btn" data-pdf="' + k + '">⬇ ' + t + "</button>").join("") + "</div></div>" +
      '<div id="docLivres"></div>' +   // b282 : le livre des recettes, Pennylane et les archives comptables (rendus par admin-gestion.js)
      '<div class="toolbar doc-t"><select id="docType" aria-label="Type de pièce"><option value="">Toutes les pièces</option>' + Object.keys(TYPES).map((k) => '<option value="' + k + '"' + (k === filtre ? " selected" : "") + ">" + esc(PLURIEL[k]) + "</option>").join("") +
      '</select><select id="docAn" aria-label="Année">' + ans.map((a) => '<option' + (a === an ? " selected" : "") + ">" + esc(a) + "</option>").join("") + '</select><span class="sp"></span><button class="btn sm" id="docCsv">Exporter (CSV)</button></div>' +
      (manque.length ? '<p class="mut tiny">Pas encore installé sur le serveur : ' + esc(manque.join(", ")) + ".</p>" : "") +
      '<div class="an-stock">' + [["CMD", "ventes"], ["AV", "avoirs"], ["ACH", "achats"], ["DEP", "dépenses"]].map(([t, l]) => "<div><b>" + esc(eur(Math.abs(tot(t)))) + "</b><span>" + esc(l) + " " + esc(an) + "</span></div>").join("") + "</div>" +
      '<div class="card"><div class="tbl"><table class="doc-tab"><thead><tr><th>N°</th><th>Date</th><th>Type</th><th>Client, fournisseur ou objet</th><th class="right">Montant</th><th>État</th><th></th></tr></thead><tbody>' +
      (L.length ? L.map((x, i) => "<tr><td><b>" + esc(x.n) + '</b>' + (x.ref ? '<br><span class="mut tiny">' + esc(x.ref) + "</span>" : "") + "</td><td>" + esc(jour(x.le)) + "</td><td>" + esc(TYPES[x.t]) + "</td><td>" + esc(x.tiers) + '</td><td class="num right">' + (x.montant == null ? '<span class="mut">—</span>' : esc((x.montant < 0 ? "−" : "") + eur(Math.abs(x.montant)))) + "</td><td>" + badge(x.statut, "gray") + '</td><td><button class="btn sm" data-doc="' + i + '">Ouvrir</button></td></tr>').join("") : '<tr><td colspan="7" class="vide">Aucune pièce pour ce choix.</td></tr>') +
      "</tbody></table></div></div>";
    if (A.compta && A.compta.livresDans) A.compta.livresDans(el.querySelector("#docLivres"), Number(an));
    $("docType").onchange = (e) => { filtre = e.target.value; A.rendus.docs(false).catch(A.erreur); };
    $("docAn").onchange = (e) => { an = e.target.value; A.rendus.docs(false).catch(A.erreur); };
    // les autres cartes sont de vrais liens ; ces deux-là déclenchent un téléchargement sur leur page ; « Registre des pièces » descend à la liste
    el.querySelectorAll("[data-xc]").forEach((a) => (a.onclick = (ev) => { const k = a.dataset.xc; if (k === "xlsx") { ev.preventDefault(); aller("#finance", "#fiXlsx", "clic"); } else if (k === "achats") { ev.preventDefault(); aller("#compta", "#cpAch", "clic"); } else if (k === "pieces") { ev.preventDefault(); el.querySelector(".doc-t").scrollIntoView({ block: "start" }); } }));
    // Les PDF : mêmes pièces que la liste, pour toute l'année choisie (le filtre de type ne s'y applique pas).
    const AN = R.L.filter((x) => jourParis(x.le).startsWith(an)).slice().sort((x, y) => String(x.le).localeCompare(String(y.le))), mt = (x) => (x.montant == null ? "" : A.docs.euroPdf(x.montant)), som = (T) => T.reduce((t, x) => t + (x.montant || 0), 0);
    el.querySelectorAll("[data-pdf]").forEach((b) => (b.onclick = async () => { const k = b.dataset.pdf; b.disabled = true;
      try {
        if (k === "grandlivre") {   // b284 (liste du 24/12 : « grand livre en PDF ») — les écritures de la page Trésorerie, dans l'ordre, avec le solde qui court
          const r = await A.finance.ecritures(Number(an), false), E = r.E || []; if (!E.length) return toast("Aucune écriture en " + an, "err");
          const L = grandLivre(E, (A.finance.COMPTES || {}));
          await A.docs.pdf({ nom: "grand-livre-" + an, titre: "Grand livre " + an, sous: E.length + " écriture(s) · source : " + r.source, entetes: ["Date", "Compte", "Libellé", "Pièce", "Recette", "Charge", "Solde"], droite: [4, 5, 6],
            lignes: L.lignes, pied: ["", "", "", "Total", A.docs.euroPdf(L.recettes), A.docs.euroPdf(-L.charges), A.docs.euroPdf(L.recettes - L.charges)] }); return toast("PDF téléchargé", "ok"); }
        if (k === "plafonds") {   // b277 : même calcul que la page Comptabilité (A.compta.etatPlafonds), et le périmètre est écrit sur le PDF
          const P = await A.compta.etatPlafonds(Number(an)), o = A.compta.autres(Number(an)), e2 = A.docs.euroPdf;
          await A.docs.pdf({ nom: "plafonds-" + an, titre: "Plafonds de l'année " + an, sous: "Micro-entreprise et franchise de TVA · " + (o.m + o.s ? "Referee Tracker, plus " + e2(o.m + o.s) + " des autres activités de l'entreprise" : "Referee Tracker seulement : ajouter les autres activités de l'entreprise s'il y en a"), entetes: ["Plafond", "Encaissé", "Plafond", "Utilisé"], droite: [1, 2, 3],
            lignes: P.map((x) => [x.nom, e2(x.v), e2(x.max), x.p + " %"]) }); }
        else if (k === "recettes") {
          // b276 (audit de l'argent, défaut 8) — le livre des recettes vient du VRAI livre (Stripe : abonnements et boutique, avec le numéro de
          // facture et le mode de règlement), plus de la liste des pièces de la boutique. Sans Stripe : la boutique seule, et le PDF le dit.
          const src = A.comptaSource ? await A.comptaSource.recettes(an + "-01-01", an + "-12-31").catch((e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return null; }) : null;
          const L = src && src.stripe ? src.L.slice().sort((x, y) => String(x.jour).localeCompare(String(y.jour))).map((x) => [String(x.jour).split("-").reverse().join("/"), x.ref, x.client, x.nature, x.mode || "Carte bancaire", A.docs.euroPdf(x.v), x.v])
            : AN.filter((x) => x.t === "CMD" || x.t === "AV").map((x) => [jour(x.le), x.n + (x.ref ? " · " + x.ref : ""), x.tiers, x.t === "AV" ? "Avoir (vente de marchandises)" : "Vente de marchandises", "Carte bancaire", mt(x), x.montant || 0]);
          if (!L.length) return toast("Aucune recette en " + an, "err");
          await A.docs.pdf({ nom: "livre-des-recettes-" + an, titre: "Livre des recettes " + an, sous: L.length + " ligne(s) · " + (src && src.stripe ? "abonnements et boutique, encaissés" : "boutique seule : Stripe n'est pas branché, les abonnements manquent"),
            entetes: ["Date", "N° de facture", "Client", "Nature", "Mode de règlement", "Montant"], droite: [5], lignes: L.map((l) => l.slice(0, 6)), pied: ["", "", "", "", "Total encaissé", A.docs.euroPdf(L.reduce((t, l) => t + l[6], 0))] }); }
        else if (k === "achats") {
          // b276 (défaut 9) — une facture « justificatif » double un achat déjà inscrit : elle reste dans le registre, mais hors du total.
          const T = AN.filter((x) => x.t === "ACH" || x.t === "DEP"), just = (x) => x.t === "DEP" && x.o && (A.compta && A.compta.compte ? !A.compta.compte(x.o) : x.o.justificatif === true);
          // b277 (lot 2) : mode de règlement de chaque ligne. Une dépense porte le sien ; un achat prend celui de sa facture rattachée ; sinon le mode habituel (réglage).
          const habituel = ((A.regle && A.regle("admin.compta")) || {}).mode_defaut || "Carte bancaire", mode = (x) => (x.t === "DEP" ? x.o.mode : ((T.find((y) => y.t === "DEP" && y.o.achat_id === x.o.id && y.o.mode) || {}).o || {}).mode) || habituel;
          if (!T.length) return toast("Aucune pièce en " + an, "err");
          await A.docs.pdf({ nom: "registre-des-achats-" + an, titre: "Registre des achats " + an, sous: T.length + " pièce(s) · achats fournisseurs et dépenses, par date" + (T.some(just) ? " · entre parenthèses : hors total (justificatif, à vérifier ou annulée)" : ""), entetes: ["Date", "N°", "Fournisseur ou objet", "Nature", "Référence", "Règlement", "Montant"], droite: [6],
            lignes: T.map((x) => [jour(x.le), x.n, x.tiers, x.t === "ACH" ? "Achat fournisseur" : x.statut, x.ref || "", mode(x), x.montant == null ? "" : just(x) ? "(" + A.docs.euroPdf(-x.montant) + ")" : A.docs.euroPdf(-x.montant)]), pied: ["", "", "", "", "", "Total", A.docs.euroPdf(-som(T.filter((x) => x.montant != null && !just(x))))] }); }
        else { const T = AN;
          if (!T.length) return toast("Aucune pièce en " + an, "err");
          await A.docs.pdf({ nom: "registre-des-pieces-" + an, titre: "Registre des pièces " + an, sous: T.length + " pièce(s) · ventes, avoirs, achats, dépenses, service client, tickets", entetes: ["Date", "N°", "Type", "Client, fournisseur ou objet", "Montant", "État", "Référence"], droite: [4], lignes: T.map((x) => [jour(x.le), x.n, TYPES[x.t], x.tiers, mt(x), x.statut, x.ref || ""]) }); }
        toast("PDF téléchargé", "ok");
      } catch (e) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) A.erreur(e); else toast(e.message, "err"); } finally { b.disabled = false; } }));
    $("docCsv").onclick = () => A.csv([["N°", "Date", "Type", "Tiers", "Montant (€)", "État", "Référence"]].concat(L.map((x) => [x.n, jour(x.le), TYPES[x.t], x.tiers, x.montant == null ? "" : (x.montant / 100).toFixed(2).replace(".", ","), x.statut, x.ref])), "registre-documents-" + an + ".csv");
    el.querySelectorAll("[data-doc]").forEach((b) => (b.onclick = () => ouvrir(L[Number(b.dataset.doc)]).catch(A.erreur)));
  };
});
