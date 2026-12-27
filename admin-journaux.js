/* Comptabilité comme dans un logiciel comptable (27/12/2026, demande de Clément) : journaux, grand livre, balance, compte de résultat, pièces.
   Lecture seule, sauf les actions sur une dépense (elles sont dans admin-gestion.js). Les comptes et la partie double viennent de A.finance (admin-finance.js).
   Une micro-entreprise n'est pas obligée de tenir ces états : la page Exports le dit. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, bq } = A, F = A.finance, eur = (c) => bq.eurC(Math.round(Number(c) || 0)), n2 = (c) => (c ? (c / 100).toFixed(2).replace(".", ",") : ""), jj = (d) => String(d).split("-").reverse().join("/");
  const moisLong = (m) => new Date(m + "-15T12:00:00").toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), som = (L, k) => L.reduce((t, x) => t + x[k], 0), fichier = (n, P) => n + "-" + P.nom.replace(/\s+/g, "-") + ".csv";
  const cell = (c, nom) => '<td class="num"' + (nom ? ' data-n="' + nom + '"' : "") + ">" + (c ? esc(eur(c)) : "") + "</td>";
  /** La barre bleue du haut : un onglet = une adresse, le bouton retour du navigateur marche. */
  const barre = (page, L, actif) => '<nav class="cx-on" aria-label="Vues">' + L.map(([k, t, n]) => '<a href="#' + page + "/" + k + '"' + (k === actif ? ' aria-current="page"' : "") + ">" + esc(t) + (n == null ? "" : ' <b data-n="' + k + '">' + n + "</b>") + "</a>").join("") + "</nav>";
  const lireLignes = async (P, force) => { const R = await F.entre(P.du, P.au, force), V = await F.versements(P.du, P.au, force); return { R, V, L: F.partieDouble(R.E, V.L) }; };
  const manque = (D) => (D.R.stripe ? "" : '<p class="ct-dit ct-att"><b>Chiffres incomplets.</b> Stripe ne répond pas ou la vente n\'est pas ouverte : seule la boutique est comptée.</p>') + (D.V.erreur && D.R.stripe ? '<p class="ct-dit ct-att"><b>Virements Stripe non lus</b> (' + esc(D.V.erreur) + ") : le compte 512 ne montre que les paiements.</p>" : "");
  const attendre = (el, force) => { if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Lecture des écritures…</p>'; };

  // ---------- Tableau d'écritures : une ligne par compte, un total par groupe ----------
  const CAP = 200;
  /** groupes : [{ nom, L, report? }] ; o.solde = colonne du solde progressif (grand livre), o.sansCompte = le compte est déjà dans le titre du groupe. */
  function ecrituresHtml(groupes, o) {
    const total = groupes.reduce((t, g) => t + g.L.length, 0), nb = 5 - (o.sansCompte ? 1 : 0); let reste = o.max || CAP;
    if (!total) return '<p class="vide">' + esc(o.vide || "Aucune écriture pour ce choix.") + "</p>";
    return '<div class="cx-t' + (o.solde ? " cx-u" : "") + '"><table class="reste"><thead><tr><th>Date</th><th>Jal</th>' + (o.sansCompte ? "" : "<th>Compte</th>") + '<th>Pièce</th><th>Libellé</th><th class="right">Débit</th><th class="right">Crédit</th>' + (o.solde ? '<th class="right">Solde</th>' : "") + "</tr></thead>" +
      groupes.map((g) => { if (reste <= 0) return ""; const V = g.L.slice(0, reste); reste -= V.length; let s = 0, avant = 0;
        return '<tbody><tr class="cx-g"><th colspan="' + (nb + 2 + (o.solde ? 1 : 0)) + '" scope="rowgroup">' + g.nom + "</th></tr>" + V.map((x) => { const suite = !o.sansCompte && x.n === avant; avant = x.n; s += x.d - x.c;
          return "<tr" + (suite ? ' class="cx-s"' : "") + '><td class="cx-d">' + (suite ? "" : esc(jj(x.le))) + '</td><td class="cx-j">' + (suite ? "" : "<i>" + x.j + "</i>") + "</td>" + (o.sansCompte ? "" : '<td class="cx-c"><a href="#grandlivre/' + x.compte + '"><b>' + x.compte + "</b> " + esc(F.COMPTES[x.compte] || "") + "</a></td>") +
            '<td class="cx-p">' + (suite ? "" : x.piece.length < 13 ? '<span class="nw">' + esc(x.piece) + "</span>" : esc(x.piece)) + '</td><td class="cx-l">' + (suite ? "" : esc(x.lib) + (x.est ? " <small>estimés</small>" : "")) + "</td>" + cell(x.d, "débit") + cell(x.c, "crédit") + (o.solde ? '<td class="num cx-so">' + esc(eur(s)) + "</td>" : "") + "</tr>"; }).join("") +
          (V.length === g.L.length ? '<tr class="cx-st"><td colspan="' + nb + '">Total ' + g.nom + "</td>" + cell(som(g.L, "d"), "débit") + cell(som(g.L, "c"), "crédit") + (o.solde ? '<td class="num cx-so">' + esc(eur(s)) + "</td>" : "") + "</tr>" : "") + "</tbody>"; }).join("") + "</table></div>" +
      (total > (o.max || CAP) ? '<p class="cx-pied"><button type="button" class="btn sm" data-suite>Afficher la suite (' + (total - (o.max || CAP)) + " lignes)</button></p>" : "");
  }
  const csvEcritures = (L, nom) => A.csv([["Journal", "Date", "Compte", "Intitulé du compte", "Pièce", "Libellé", "Débit", "Crédit"]].concat(L.map((x) => [x.j, jj(x.le), x.compte, F.COMPTES[x.compte] || "", x.piece, x.lib + (x.est ? " (estimés)" : ""), n2(x.d), n2(x.c)])), nom);
  const csvBalance = (L, nom) => A.csv([["Compte", "Intitulé", "Débit", "Crédit", "Solde débiteur", "Solde créditeur"]].concat(F.balance(L).map((b) => [b.compte, b.nom, n2(b.d), n2(b.c), n2(Math.max(0, b.solde)), n2(Math.max(0, -b.solde))])), nom);
  /** Exports de la page Documents : « journaux », « balance » ou « grandlivre » d'une année. */
  F.exporter = async (quoi, an) => { const P = A.ca.periode("annee:" + an), { L } = await lireLignes(P); if (!L.length) return A.toast("Aucune écriture en " + an, "err"); if (quoi === "balance") return csvBalance(L, fichier("balance", P)); csvEcritures(quoi === "journaux" ? L : L.slice().sort((x, y) => x.compte - y.compte), fichier(quoi === "journaux" ? "journaux" : "grand-livre", P)); };

  // ---------- Journaux ----------
  A.SECTIONS.recettes = "Journaux";
  const JX = [["tous", "Tous"], ["VE", "VE Ventes"], ["AC", "AC Achats"], ["BQ", "BQ Banque"], ["clair", "Liste simple"]]; let jx = "tous";
  A.rendus.recettes = async function (force, sous) {
    const el = $("sec-recettes"), P = A.ca.P(), voulu = P.cle; if (sous) jx = JX.some((x) => x[0] === sous[0]) ? sous[0] : "tous"; const vue = jx, ici = () => A.courant() === "recettes" && voulu === A.ca.P().cle && vue === jx; attendre(el, force);
    if (vue === "clair") { const O = await F.operations(P.du, P.au, force); if (!ici()) return; A.ca.seule("recettes"); return simple(el, P, O); }
    const D = await lireLignes(P, force); if (!ici()) return; A.ca.seule("recettes");
    const J = vue === "tous" ? D.L : D.L.filter((x) => x.j === vue), comptes = F.balance(J), ecart = som(J, "d") - som(J, "c");
    el.innerHTML = A.ca.tete('<button class="btn" id="jxCsv" type="button">Exporter</button><button class="btn pri" id="dpAjouter" type="button">Ajouter une dépense</button>') + barre("recettes", JX, vue) + manque(D) +
      A.compta.chiffres([{ l: "Total débit", v: eur(som(J, "d")) }, { l: "Total crédit", v: eur(som(J, "c")) }, { l: "Contrôle", v: ecart ? "Écart " + eur(ecart) : "Équilibré", c: ecart ? "danger" : "green", d: "débit moins crédit" }, { l: "Écritures", v: String(new Set(J.map((x) => x.n)).size), d: esc(P.nom) }]) +
      '<div class="card"><div class="cx-f"><label class="cherche"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg><input type="search" id="jxQ" placeholder="Pièce, libellé ou montant" aria-label="Chercher une écriture" autocomplete="off"></label><select id="jxC" aria-label="Compte"><option value="">Tous les comptes</option>' + comptes.map((b) => '<option value="' + b.compte + '">' + esc(F.nomCompte(b.compte)) + "</option>").join("") + '</select><select id="jxM" aria-label="Mois"><option value="">Tous les mois</option>' + [...new Set(J.map((x) => x.le.slice(0, 7)))].reverse().map((m) => '<option value="' + m + '">' + esc(moisLong(m)) + "</option>").join("") + '</select></div><div id="jxT"></div></div>';
    let max = CAP; const z = $("jxT"), q = $("jxQ"), c = $("jxC"), m = $("jxM");
    const choix = () => J.filter((x) => (!c.value || String(x.compte) === c.value) && (!m.value || x.le.startsWith(m.value)) && (!q.value.trim() || A.correspond([x.piece, x.lib, n2(x.d || x.c), F.nomCompte(x.compte)].join(" "), q.value.trim())));
    const peindre = () => { const L = choix(), G = {}; L.forEach((x) => (G[x.le.slice(0, 7)] = G[x.le.slice(0, 7)] || []).push(x));
      z.innerHTML = ecrituresHtml(Object.keys(G).sort().reverse().map((k) => ({ nom: esc(moisLong(k)), L: G[k] })), { max, vide: J.length ? "" : "Aucune écriture sur la période (" + P.nom + ")." }); const s = z.querySelector("[data-suite]"); if (s) s.onclick = () => { max += CAP; peindre(); }; };
    q.oninput = c.onchange = m.onchange = () => { max = CAP; peindre(); }; peindre();
    $("jxCsv").onclick = () => csvEcritures(choix(), fichier("journal" + (vue === "tous" ? "" : "-" + vue), P)); A.ca.brancherTete("recettes");
  };
  // La même période en mots simples : ce qui rentre, ce qui sort, et si la facture est là.
  const factureDe = (x) => (x.compte === 627 && !x.d ? "relevé Stripe" : x.compte > 700 ? "automatique" : x.facture === null ? "boutique" : x.facture ? "jointe" : "manquante");
  function simple(el, P, O) {
    el.innerHTML = A.ca.tete('<button class="btn" id="caLCsv" type="button">Exporter</button><button class="btn pri" id="dpAjouter" type="button">Ajouter une dépense</button>') + barre("recettes", JX, "clair") + A.ca.incomplet(O) + A.compta.chiffres([{ l: "Rentré", v: eur(O.entre), c: "green" }, { l: "Sorti", v: eur(O.sorti) }, { l: "Différence", v: eur(O.reste), d: "avant cotisations" }]) + '<div class="card"><div id="caL"></div></div>';
    A.tableau($("caL"), [{ t: "Date", k: "le", r: (x) => esc(jj(x.le)) }, { t: "Opération", k: "lib", r: (x) => "<b>" + esc(x.lib) + "</b>" + (x.piece ? '<br><small class="mut">' + esc(x.piece) + "</small>" : "") }, { t: "Nature", k: "genre", r: (x) => esc(x.genre) }, { t: "Compte", k: "compte", r: (x) => '<a href="#grandlivre/' + x.compte + '">' + x.compte + "</a>" }, { t: "Facture", k: factureDe, r: (x) => (x.compte < 700 && (x.compte !== 627 || x.d) ? '<a href="#charges">' + (x.facture === false ? badge("manquante", "red") : factureDe(x)) + "</a>" : '<span class="mut">' + factureDe(x) + "</span>") },
      { t: "Montant", k: "v", cl: "num right", r: (x) => "<b" + (x.v > 0 ? ' style="color:var(--green)"' : "") + ">" + (x.v > 0 ? "+" : x.v < 0 ? "−" : "") + esc(eur(Math.abs(x.v))) + "</b>" }], O.L, { chercher: "Trouver une opération", texte: (x) => x.lib + " " + x.genre + " " + (x.piece || ""), vide: "Aucune opération pour ce choix.", cases: [{ t: "Sens", v: (x) => (x.compte > 700 ? "Recettes" : "Dépenses") }, { t: "Nature", v: (x) => x.genre }, { t: "Facture", v: factureDe }] });
    $("caLCsv").onclick = () => A.csv([["Date", "Opération", "Nature", "Compte", "Pièce", "Facture", "Montant (€)"]].concat(O.L.map((x) => [jj(x.le), x.lib, x.genre, x.compte, x.piece || "", factureDe(x), (x.v / 100).toFixed(2).replace(".", ",")])), fichier("operations", P)); A.ca.brancherTete("recettes");
  }

  // ---------- Grand livre, balance, compte de résultat ----------
  A.SECTIONS.grandlivre = "Grand livre";
  const GX = [["balance", "Balance"], ["livre", "Grand livre"], ["resultat", "Compte de résultat"]], CLASSES = { 4: "Tiers", 5: "Trésorerie", 6: "Charges", 7: "Produits" }; let gx = "balance", gc = 0;
  const parClasse = (B) => Object.keys(CLASSES).map((k) => [k, B.filter((b) => String(b.compte)[0] === k)]).filter((x) => x[1].length);
  const unAnAvant = (d) => { const [a, m, j] = d.split("-"); return Number(a) - 1 + "-" + m + "-" + (m === "02" && j === "29" ? "28" : j); };
  A.rendus.grandlivre = async function (force, sous) {
    const el = $("sec-grandlivre"), P = A.ca.P(), voulu = P.cle, s = sous && sous[0]; if (s && F.COMPTES[s]) { gx = "livre"; gc = Number(s); } else if (sous) gx = GX.some((x) => x[0] === s) ? s : "balance"; const vue = gx; attendre(el, force);
    const D = await lireLignes(P, force), avant = vue === "resultat" ? await F.entre(unAnAvant(P.du), unAnAvant(P.au), force) : null; if (A.courant() !== "grandlivre" || voulu !== A.ca.P().cle || vue !== gx) return; A.ca.seule("grandlivre");
    const B = F.balance(D.L), T = { d: som(B, "d"), c: som(B, "c") };
    el.innerHTML = A.ca.tete('<button class="btn" id="glCsv" type="button"' + (D.L.length ? "" : " disabled") + ">Exporter</button>") + barre("grandlivre", GX, vue) + manque(D) + (!D.L.length ? '<div class="card"><p class="vide">Aucune écriture sur la période (' + esc(P.nom) + ").</p></div>" : { balance: balanceHtml, livre: livreHtml, resultat: resultatHtml }[vue](B, T, D, P, avant));
    const gs = $("glS"); if (gs) gs.onchange = () => { location.hash = "#grandlivre/" + gs.value; }; el.querySelectorAll("tr[data-c]").forEach((tr) => (tr.onclick = () => { location.hash = "#grandlivre/" + tr.dataset.c; }));
    $("glCsv").onclick = () => (vue === "balance" ? csvBalance(D.L, fichier("balance", P)) : vue === "livre" ? csvEcritures(D.L.slice().sort((x, y) => x.compte - y.compte), fichier("grand-livre", P)) : A.csv([["Compte", P.nom, "Un an avant"]].concat(resultat(D.R.E, avant.E).lignes.map((l) => [F.nomCompte(l.compte), (l.v / 100).toFixed(2).replace(".", ","), (l.a / 100).toFixed(2).replace(".", ",")])), fichier("compte-de-resultat", P)));
    let max = CAP; const suite = () => { const b = el.querySelector("[data-suite]"); if (b) b.onclick = () => { max += CAP; $("glT").innerHTML = lignesCompte(D.L, max); suite(); }; }; suite(); A.ca.brancherTete("grandlivre");
  };
  const balanceHtml = (B, T) => '<div class="card"><div class="card-head"><h3>Balance des comptes</h3>' + badge(T.d === T.c ? "équilibrée" : "écart " + eur(T.d - T.c), T.d === T.c ? "green" : "red") + '</div><div class="cx-t cx-b"><table class="reste"><thead><tr><th>Compte</th><th class="right cx-m">Débit</th><th class="right cx-m">Crédit</th><th class="right"><i>Solde </i>débiteur</th><th class="right"><i>Solde </i>créditeur</th></tr></thead>' +
    parClasse(B).map(([k, L]) => '<tbody><tr class="cx-g"><th colspan="5" scope="rowgroup">' + k + " · " + CLASSES[k] + "</th></tr>" + L.map((b) => '<tr class="clic" data-c="' + b.compte + '"><td><a href="#grandlivre/' + b.compte + '"><b>' + b.compte + "</b> " + esc(b.nom) + "</a></td>" + cell(b.d).replace("num", "num cx-m") + cell(b.c).replace("num", "num cx-m") + cell(Math.max(0, b.solde)) + cell(Math.max(0, -b.solde)) + "</tr>").join("") +
      '<tr class="cx-st"><td>Total ' + CLASSES[k].toLowerCase() + "</td>" + cell(som(L, "d")).replace("num", "num cx-m") + cell(som(L, "c")).replace("num", "num cx-m") + cell(L.reduce((t, b) => t + Math.max(0, b.solde), 0)) + cell(L.reduce((t, b) => t + Math.max(0, -b.solde), 0)) + "</tr></tbody>").join("") +
    '<tfoot><tr class="cx-tt"><td>Total général</td>' + cell(T.d).replace("num", "num cx-m") + cell(T.c).replace("num", "num cx-m") + cell(B.reduce((t, b) => t + Math.max(0, b.solde), 0)) + cell(B.reduce((t, b) => t + Math.max(0, -b.solde), 0)) + "</tr></tfoot></table></div></div>";
  const lignesCompte = (L, max) => ecrituresHtml([{ nom: esc(F.nomCompte(gc)), L: L.filter((x) => x.compte === gc) }], { solde: true, sansCompte: true, max, vide: "Aucune écriture sur ce compte pour la période." });
  const livreHtml = (B, T, D) => { if (!gc) gc = B[0].compte; const L = B.some((b) => b.compte === gc) ? B : B.concat({ compte: gc, nom: F.COMPTES[gc], solde: 0 }).sort((x, y) => x.compte - y.compte);
    return '<div class="cx-2"><div class="card cx-cp"><label>Compte <select id="glS">' + L.map((b) => '<option value="' + b.compte + '"' + (b.compte === gc ? " selected" : "") + ">" + esc(F.nomCompte(b.compte)) + "</option>").join("") + "</select></label><nav aria-label=\"Comptes\">" + parClasse(L).map(([k, C]) => "<h4>" + k + " · " + CLASSES[k] + "</h4>" + C.map((b) => '<a href="#grandlivre/' + b.compte + '"' + (b.compte === gc ? ' aria-current="page"' : "") + "><b>" + b.compte + "</b><span>" + esc(b.nom) + "</span><em>" + esc(eur(b.solde)) + "</em></a>").join("")).join("") + '</nav></div><div class="card" id="glT">' + lignesCompte(D.L, CAP) + "</div></div>"; };
  /** Produits et charges par compte, sur la période et un an avant. v et a : centimes, toujours dans le sens naturel du compte. */
  const resultat = (E, Eav) => { const S = (T, c) => T.filter((e) => e.compte === c).reduce((t, e) => t + e.v, 0), C = [...new Set(E.concat(Eav).map((e) => e.compte))].sort((x, y) => (y > 700) - (x > 700) || x - y), lignes = C.map((c) => ({ compte: c, v: S(E, c) * (c > 700 ? 1 : -1), a: S(Eav, c) * (c > 700 ? 1 : -1) })), t = (k, p) => lignes.filter((l) => l.compte > 700 === p).reduce((x, l) => x + l[k], 0);
    return { lignes, produits: t("v", true), charges: t("v", false), produitsA: t("a", true), chargesA: t("a", false) }; };
  F.resultat = resultat;
  const resultatHtml = (B, T, D, P, avant) => { const R = resultat(D.R.E, avant.E), g = (E) => ({ m: E.filter((e) => e.compte === 707).reduce((t, e) => t + e.v, 0), s: E.filter((e) => e.compte === 706).reduce((t, e) => t + e.v, 0) }), co = A.compta.cotisations(g(D.R.E)), res = R.produits - R.charges, vu = avant.E.length > 0, c2 = (v) => '<td class="num mut">' + (vu ? esc(eur(v)) : "") + "</td>";
    const bloc = (titre, p, tot, totA) => '<tbody><tr class="cx-g"><th colspan="4" scope="rowgroup">' + titre + "</th></tr>" + R.lignes.filter((l) => l.compte > 700 === p).map((l) => '<tr class="clic" data-c="' + l.compte + '"><td><a href="#grandlivre/' + l.compte + '"><b>' + l.compte + "</b> " + esc(F.COMPTES[l.compte]) + '</a></td><td class="cx-m"><span class="ct-j"><i style="width:' + (tot > 0 ? Math.max(0, Math.min(100, Math.round((l.v * 100) / tot))) : 0) + '%"></i></span></td><td class="num">' + esc(eur(l.v)) + "</td>" + c2(l.a) + "</tr>").join("") + '<tr class="cx-st"><td>Total ' + titre.toLowerCase() + '</td><td class="cx-m"></td><td class="num">' + esc(eur(tot)) + "</td>" + c2(totA) + "</tr></tbody>";
    return A.compta.chiffres([{ l: "Produits", v: eur(R.produits) }, { l: "Charges", v: eur(R.charges), d: R.produits > 0 ? Math.round((R.charges * 100) / R.produits) + " % des produits" : "" }, { l: "Résultat", v: eur(res), c: res < 0 ? "danger" : "green", d: "avant cotisations et impôt" }]) +
      '<div class="card"><div class="card-head"><h3>Compte de résultat</h3><span class="sub">' + esc(P.nom) + '</span></div><div class="cx-t cx-b"><table class="reste"><thead><tr><th>Compte</th><th class="cx-m">Part</th><th class="right">Période</th><th class="right">Un an avant</th></tr></thead>' + bloc("Produits", true, R.produits, R.produitsA) + bloc("Charges", false, R.charges, R.chargesA) +
      '<tfoot><tr class="cx-tt"><td>Résultat</td><td class="cx-m"></td><td class="num">' + esc(eur(res)) + "</td>" + c2(R.produitsA - R.chargesA) + '</tr><tr><td>Cotisations <small class="mut">estimées, pas une écriture</small></td><td class="cx-m"></td><td class="num">' + esc(eur(-co)) + '</td><td></td></tr><tr class="cx-tt"><td>Reste avant impôt</td><td class="cx-m"></td><td class="num">' + esc(eur(res - co)) + "</td><td></td></tr></tfoot></table></div>" + (vu ? "" : '<p class="mut tiny cx-pied">Aucune écriture un an avant : la colonne reste vide.</p>') + "</div>"; };

  // ---------- Pièces : la liste à gauche, la facture à droite ----------
  A.SECTIONS.charges = "Pièces";
  const PX = [["achats", "Achats"], ["verifier", "À vérifier"], ["manquantes", "Sans facture"], ["ventes", "Ventes"]]; let px = "achats";
  A.rendus.charges = async function (force, sous) {
    const el = $("sec-charges"), P = A.ca.P(), voulu = P.cle; if (sous) px = PX.some((x) => x[0] === sous[0]) ? sous[0] : "achats"; const vue = px, ici = () => A.courant() === "charges" && voulu === A.ca.P().cle && vue === px; if (force) A.cache.depenses = null; A.ca.seule("charges");
    el.innerHTML = A.ca.tete('<button class="btn pri" id="dpAjouter" type="button">Ajouter une facture</button>') + barre("charges", PX.map(([k, t]) => [k, t, ""]), vue) + '<div id="caDepZ"><p class="mut">Lecture des pièces…</p></div>'; A.ca.brancherTete("charges");
    const z = $("caDepZ"), compter = (N) => Object.entries(N).forEach(([k, n]) => { const b = el.querySelector('[data-n="' + k + '"]'); if (b) b.textContent = n; });
    try {
      const L = A.cache.depenses || (A.cache.depenses = (await A.admin("compta.depenses.liste")).data || []), T = L.filter((d) => d.le >= P.du && d.le <= P.au); if (!ici()) return;
      compter({ achats: T.length, verifier: T.filter((d) => d.statut === "a_verifier").length, manquantes: T.filter(A.compta.sansPiece).length });
    } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; }   // la liste elle-même dira la panne
    try {
      if (vue === "ventes") { const n = await ventes(z, P, ici, force); if (ici()) compter({ ventes: n }); }
      else { await A.compta.depensesDans(z, { du: P.du, au: P.au, nom: P.nom }, () => A.rendus.charges(false), vue); if (ici()) A.comptaSource.recettes(P.du, P.au).then((R) => ici() && compter({ ventes: R.L.length }), () => {}); }
    } catch (x) { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(x.message)) throw x; if (ici() && z.isConnected) z.innerHTML = '<div class="card"><p class="err">Pièces illisibles : ' + esc(x.message) + "</p></div>"; }
  };
  /** Liste + aperçu. L'aperçu est à droite s'il y a la place, sinon dans une fenêtre. o : { cols, L, tableau (options), cle(x), titre(x), panneau(x) → html, ouvrir(zone pdf, x), brancher(zone, x) } */
  A.compta.listeApercu = (box, o) => {
    box.innerHTML = '<div class="cx-pi"><div class="card"><div class="cx-li"></div>' + (o.pied || "") + '</div><aside class="card cx-ap" aria-label="Pièce choisie"></aside></div>'; const pi = box.querySelector(".cx-pi"), ap = pi.querySelector(".cx-ap"), li = pi.querySelector(".cx-li"); let choisi = null;
    const large = () => ap.offsetParent !== null, marquer = () => li.querySelectorAll("tr.clic").forEach((tr) => tr.classList.toggle("cx-sel", !!choisi && large() && tr.querySelector("[data-cle]")?.dataset.cle === String(o.cle(choisi))));
    const remplir = (z, x, dlg) => { z.innerHTML = (dlg ? "" : "<h3>" + esc(o.titre(x)) + "</h3>") + o.panneau(x) + '<div class="cx-pdf"></div>'; if (o.brancher) o.brancher(z, x, dlg); o.ouvrir(z.querySelector(".cx-pdf"), x); };
    const montrer = (x) => { choisi = x; if (large()) { remplir(ap, x); marquer(); } else A.dialogue(o.titre(x), '<div class="cx-dl"></div>', (z) => remplir(z.querySelector(".cx-dl"), x, true)); };
    A.tableau(li, o.cols, o.L, Object.assign({ clic: montrer }, o.tableau)); new MutationObserver(marquer).observe(li, { childList: true, subtree: true });
    if (!o.L.length) pi.classList.add("cx-vide"); else if (large()) montrer(o.L[0]);
  };
  // Le PDF est dessiné ici, page par page, avec le lecteur déjà présent dans vendor/ : même rendu sur ordinateur et téléphone, rien ne part ailleurs.
  let lecteur = null; const pdfjs = () => window.pdfjsLib ? Promise.resolve(window.pdfjsLib) : lecteur || (lecteur = new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "./vendor/pdf.min.js"; s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "./vendor/pdf.worker.min.js"; ok(window.pdfjsLib); }; s.onerror = () => { lecteur = null; ko(new Error("le lecteur de PDF n'a pas pu se charger")); }; document.head.appendChild(s); }));
  A.compta.pdfDans = async (z, source) => {   // une adresse, ou les octets déjà lus
    z.innerHTML = '<p class="mut">Ouverture de la facture…</p>'; let octets = source;
    if (typeof source === "string") { const r = await fetch(source); if (!r.ok) throw new Error("fichier introuvable (" + r.status + ")"); octets = await r.arrayBuffer(); }
    const lib = await pdfjs(), doc = await lib.getDocument({ data: octets, isEvalSupported: false }).promise; if (!z.isConnected) return; z.innerHTML = "";
    const n = Math.min(doc.numPages, 10), l = Math.max(260, z.clientWidth), dpr = Math.min(2, window.devicePixelRatio || 1);   // shortcut: dix pages au plus, le bouton « Ouvrir » montre le reste
    for (let i = 1; i <= n; i++) { const p = await doc.getPage(i), v = p.getViewport({ scale: (l * dpr) / p.getViewport({ scale: 1 }).width }), c = document.createElement("canvas"); if (!z.isConnected) return; c.width = v.width; c.height = v.height; c.setAttribute("role", "img"); c.setAttribute("aria-label", "Facture, page " + i + " sur " + doc.numPages); z.appendChild(c); await p.render({ canvasContext: c.getContext("2d"), viewport: v }).promise; }
    if (doc.numPages > n) z.insertAdjacentHTML("beforeend", '<p class="mut">' + (doc.numPages - n) + " page(s) de plus : ouvre la facture.</p>");
  };
  // Ventes : une ligne par facture ou avoir du livre. Le PDF vient des archives du mois ; avant l'archivage, il est chez Stripe.
  async function ventes(z, P, ici, force) {
    const [R, B, AR] = await Promise.all([A.comptaSource.recettes(P.du, P.au), bq.charger(force).then((b) => (b && b.commandes) || [], () => []), Promise.all([...new Set([P.du.slice(0, 4), P.au.slice(0, 4)])].map((a) => A.admin("compta.archives", { an: Number(a) }).then((j) => Object.values(j.pieces || {}).flat().map((x) => x.chemin), (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return []; })))]); if (!ici()) return 0;
    const chemins = AR.flat(), L = R.L.slice().sort((x, y) => y.jour.localeCompare(x.jour)).map((x, i) => Object.assign({ i, compte: x.m === true || (x.m == null && /marchandise/i.test(x.nature)) ? 707 : 706, chemin: chemins.find((c) => x.ref && c.endsWith("-" + x.ref + ".pdf")) }, (({ facture_pdf: web, session } = {}) => ({ web, session }))(B.find((c) => c.facture_numero && c.facture_numero === x.ref)), x)), etat = (x) => (x.v < 0 ? "avoir" : "payée");
    z.innerHTML = '<div id="caV"></div><p class="mut tiny">Les factures clients sont faites par Stripe. <a href="#factures">Voir la page Factures clients</a></p>';
    const lien = async (x) => (x.chemin ? (await A.admin("compta.archive.lien", { chemin: x.chemin })).url : /^https:\/\/(pay|invoice)\.stripe\.com\//.test(x.web || "") ? x.web : null);
    A.compta.listeApercu($("caV"), { L, cle: (x) => x.i, titre: (x) => (x.v < 0 ? "Avoir " : "Facture ") + (x.ref || "sans numéro"), tableau: { chercher: "Trouver une vente", texte: (x) => x.ref + " " + x.client + " " + x.nature, vide: "Aucune vente sur la période.", cases: [{ t: "Compte", v: (x) => F.nomCompte(x.compte) }, { t: "État", v: etat }] },
      cols: [{ t: "Date", k: "jour", r: (x) => esc(A.fmtD(x.jour)) }, { t: "Client", k: "client", r: (x) => '<b data-cle="' + x.i + '">' + esc(x.client || "Client inconnu") + '</b><br><small class="mut">' + esc(x.ref + " · " + x.compte + " " + x.nature) + "</small>" }, { t: "État", k: etat, r: (x) => badge(etat(x), x.v < 0 ? "orange" : "green") }, { t: "Montant", k: "v", cl: "num right", r: (x) => esc(eur(x.v)) }],
      panneau: (x) => A.compta.fichePiece([["Client", x.client], ["Date", jj(x.jour)], ["Montant", eur(x.v)], ["Compte", F.nomCompte(x.compte)], ["Nature", x.nature], ["Réglée par", x.mode]]) + (x.chemin || x.web ? '<div class="row"><button type="button" class="btn sm" data-ouvrir>Ouvrir</button></div>' : ""),
      brancher: (zz, x) => { const b = zz.querySelector("[data-ouvrir]"); if (b) b.onclick = async () => { try { const u = await lien(x); if (u) window.open(u, "_blank", "noopener"); } catch (e) { A.toast(e.message, "err"); } }; },
      ouvrir: async (zz, x) => { if (!x.chemin && !x.web) { zz.innerHTML = '<p class="vide">Le PDF arrive dans les archives au début du mois suivant.</p>'; return; } try { await A.compta.pdfDans(zz, x.chemin ? await lien(x) : (await A.lirePdf("boutique.facture", { session: x.session })).octets); } catch (e) { zz.innerHTML = '<p class="vide">Aperçu impossible ici : ' + esc(e.message) + "</p>"; } } });
    return L.length;
  }
  A.compta.fichePiece = (L) => '<dl class="cx-dd">' + L.filter((x) => x[1]).map(([k, v]) => "<div><dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd></div>").join("") + "</dl>";
});
