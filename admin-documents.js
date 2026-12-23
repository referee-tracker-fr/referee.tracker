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
    (dep || []).forEach((d) => L.push({ t: "DEP", n: "DEP-" + pad(d.id), cle: String(d.id), le: d.le, tiers: d.quoi, montant: d.montant == null ? null : -Number(d.montant), statut: d.cat + (d.justificatif ? " (justificatif)" : "") + (d.statut === "a_verifier" ? " · à vérifier" : ""), ref: d.piece || "", o: d }));   // b234 : lues par le robot RT Compta
    const arb = (id) => { const a = (A.cache.arbitres || []).find((x) => x.id === id); return a ? A.nomDe(a.profil, a.email) : "arbitre"; };
    (tk || []).forEach((t) => L.push({ t: "TK", n: "TK-" + t.id, cle: String(t.id), le: t.created_at, tiers: arb(t.user_id), montant: null, statut: t.statut || "Ouvert", ref: t.categorie || "", o: t }));
    L.sort((x, y) => String(y.le).localeCompare(String(x.le)));
    return { L, nCmd, absent: { boutique: !b, depenses: !dep, tickets: !tk } };
  }
  // Date d'une pièce au jour de Paris : une vente le 1er janvier à 0 h 30 est de la nouvelle année (audit 13/12).
  const jourParis = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? String(d) : d ? new Date(d).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }) : "");
  A.docs = { pieces, jourParis };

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
          .map(([k, t, d]) => '<a href="#' + ({ recettes: "recettes", finance: "finance", xlsx: "finance", achats: "compta", plafonds: "compta", pieces: "docs" })[k] + '" data-xc="' + k + '"><span class="choix-i" aria-hidden="true">▤</span><b>' + esc(t) + "</b><span>" + esc(d) + "</span></a>").join("") + "</div></div>" +
      '<div class="toolbar doc-t"><select id="docType" aria-label="Type de pièce"><option value="">Toutes les pièces</option>' + Object.keys(TYPES).map((k) => '<option value="' + k + '"' + (k === filtre ? " selected" : "") + ">" + esc(PLURIEL[k]) + "</option>").join("") +
      '</select><select id="docAn" aria-label="Année">' + ans.map((a) => '<option' + (a === an ? " selected" : "") + ">" + esc(a) + "</option>").join("") + '</select><span class="sp"></span><button class="btn sm" id="docCsv">Exporter (CSV)</button></div>' +
      (manque.length ? '<p class="mut tiny">Pas encore installé sur le serveur : ' + esc(manque.join(", ")) + ".</p>" : "") +
      '<div class="an-stock">' + [["CMD", "ventes"], ["AV", "avoirs"], ["ACH", "achats"], ["DEP", "dépenses"]].map(([t, l]) => "<div><b>" + esc(eur(Math.abs(tot(t)))) + "</b><span>" + esc(l) + " " + esc(an) + "</span></div>").join("") + "</div>" +
      '<div class="card"><div class="tbl"><table class="doc-tab"><thead><tr><th>N°</th><th>Date</th><th>Type</th><th>Client, fournisseur ou objet</th><th class="right">Montant</th><th>État</th><th></th></tr></thead><tbody>' +
      (L.length ? L.map((x, i) => "<tr><td><b>" + esc(x.n) + '</b>' + (x.ref ? '<br><span class="mut tiny">' + esc(x.ref) + "</span>" : "") + "</td><td>" + esc(jour(x.le)) + "</td><td>" + esc(TYPES[x.t]) + "</td><td>" + esc(x.tiers) + '</td><td class="num right">' + (x.montant == null ? '<span class="mut">—</span>' : esc((x.montant < 0 ? "−" : "") + eur(Math.abs(x.montant)))) + "</td><td>" + badge(x.statut, "gray") + '</td><td><button class="btn sm" data-doc="' + i + '">Ouvrir</button></td></tr>').join("") : '<tr><td colspan="7" class="vide">Aucune pièce pour ce choix.</td></tr>') +
      "</tbody></table></div></div>";
    $("docType").onchange = (e) => { filtre = e.target.value; A.rendus.docs(false).catch(A.erreur); };
    $("docAn").onchange = (e) => { an = e.target.value; A.rendus.docs(false).catch(A.erreur); };
    // les autres cartes sont de vrais liens ; ces deux-là déclenchent un téléchargement sur leur page ; « Registre des pièces » descend à la liste
    el.querySelectorAll("[data-xc]").forEach((a) => (a.onclick = (ev) => { const k = a.dataset.xc; if (k === "xlsx") { ev.preventDefault(); aller("#finance", "#fiXlsx", "clic"); } else if (k === "achats") { ev.preventDefault(); aller("#compta", "#cpAch", "clic"); } else if (k === "pieces") { ev.preventDefault(); el.querySelector(".doc-t").scrollIntoView({ block: "start" }); } }));
    $("docCsv").onclick = () => A.csv([["N°", "Date", "Type", "Tiers", "Montant (€)", "État", "Référence"]].concat(L.map((x) => [x.n, jour(x.le), TYPES[x.t], x.tiers, x.montant == null ? "" : (x.montant / 100).toFixed(2).replace(".", ","), x.statut, x.ref])), "registre-documents-" + an + ".csv");
    el.querySelectorAll("[data-doc]").forEach((b) => (b.onclick = () => ouvrir(L[Number(b.dataset.doc)]).catch(A.erreur)));
  };
});
