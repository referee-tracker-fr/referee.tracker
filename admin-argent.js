/* Argent, la partie qu'on ouvre tous les jours (30/12/2026) :
   Mouvements (une ligne par entrée ou sortie, recherche, filtres, justificatif, export), Ventes de la boutique (période comparée) et ce que la marque
   apporte à la micro-entreprise, trimestre par trimestre. Lecture seule. Les montants viennent de A.finance.operations et de bq.charger : aucun autre calcul de recette ici. */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, badge, bq, VZ } = A, eur = (c) => bq.eurC(Math.round(Number(c) || 0)), n2 = (c) => (c / 100).toFixed(2).replace(".", ","), fr = (d) => String(d).slice(0, 10).split("-").reverse().join("/");
  const pl = (n, un, des) => n + " " + (n > 1 ? des : un), jourP = (d) => A.docs.jourParis(d), MARQUE = "Referee Tracker";
  const signe = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + eur(Math.abs(v)), activite = (compte) => (compte === 707 ? "Vente de marchandises" : compte === 706 ? "Prestation de services" : "");
  const interdit = (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return null; };

  // ---------- Comparer : la même durée, un mois plus tôt (un mois) ou un an plus tôt (une année, une saison) ----------
  function avant(P, auj) {
    if (P.du > auj) return null; const unMois = P.mois.length === 1, fini = P.au <= auj;
    const recule = (j, fin) => { let [a, m, d] = j.split("-").map(Number); if (unMois) { m--; if (!m) { m = 12; a--; } } else a--; const der = new Date(Date.UTC(a, m, 0)).getUTCDate(); return a + "-" + String(m).padStart(2, "0") + "-" + String(fin ? der : Math.min(d, der)).padStart(2, "0"); };
    return { du: recule(P.du), au: recule(fini ? P.au : auj, fini), nom: unMois ? "le mois d'avant" : "un an avant" };
  }
  /** « ↑ 12 % face au mois d'avant ». Sans chiffre avant, aucun pourcentage n'est inventé. */
  const ecart = (x, y, av) => (!av || y == null ? "" : !y ? (x ? "rien " + av.nom : "") : x === y ? "comme " + av.nom : (x > y ? "↑ " : "↓ ") + Math.abs(Math.round(((x - y) * 100) / Math.abs(y))) + " % (" + av.nom + ")");
  const essai = () => (A.etatStripe && A.etatStripe.essai ? '<p class="ct-dit ct-att"><b>Stripe est encore en mode essai.</b> Ses paiements d\'essai ne sont comptés nulle part. Les vrais chiffres arriveront avec la première vraie vente.</p>' : "");

  // ---------- Ventes de la boutique (calculs, testés par tests/argent.test.js) ----------
  const net = (c) => (c.statut === "remboursee" ? 0 : Math.max(0, (Number(c.total) || 0) - (Number(c.rembourse) || 0)));
  function ventesBoutique(commandes, sav, du, au) {
    const vraies = (commandes || []).filter((c) => !/^cs_ech_/.test(c.session || "")), dans = (d) => { const j = d ? jourP(d) : ""; return j >= du && j <= au; };   // un échange de taille n'est pas une vente
    const V = vraies.filter((c) => dans(c.cree_le)), som = (f, L) => (L || V).reduce((t, c) => t + (Number(f(c)) || 0), 0), cli = (c) => String(c.email || c.session).toLowerCase(), prem = {};
    vraies.forEach((c) => { const k = cli(c), j = jourP(c.cree_le); if (!prem[k] || j < prem[k]) prem[k] = j; });
    const brut = som((c) => c.total), garde = som(net), gens = [...new Set(V.map(cli))], P = {}, compte = (O, k, n) => { if (k) O[k] = (O[k] || 0) + n; }, tailles = {}, couleurs = {}, codes = {}, mois = {}, motifs = {};
    V.forEach((c) => { compte(mois, jourP(c.cree_le).slice(0, 7), net(c)); if (c.promo) { const x = codes[c.promo] || (codes[c.promo] = { n: 0, remise: 0 }); x.n++; x.remise += Number(c.remise) || 0; }
      if (c.statut === "remboursee") return;
      (c.lignes || []).forEach((l) => { const q = Number(l.qte) || 0, p = P[l.id] || (P[l.id] = { id: l.id, nom: l.nom || l.id, qte: 0, ventes: 0 }); p.qte += q; p.ventes += q * (Number(l.prix) || 0); compte(tailles, l.taille, q); compte(couleurs, l.id + "|" + (l.couleur || ""), q); }); });
    (sav || []).filter((s) => dans(s.cree_le) && s.motif !== "question" && s.motif !== "suivi").forEach((s) => compte(motifs, s.motif, 1));
    const parties = V.filter((c) => c.expediee_le), produits = Object.values(P).sort((a, b) => b.ventes - a.ventes);
    return { n: V.length, brut, rembourse: brut - garde, net: garde, panier: V.length ? Math.round(brut / V.length) : null, articles: produits.reduce((t, p) => t + p.qte, 0), remises: som((c) => c.remise), port: som((c) => c.port),
      clients: gens.length, fideles: gens.filter((k) => prem[k] < du || V.filter((c) => cli(c) === k).length > 1).length, produits, tailles, couleurs, codes, mois, motifs,
      relais: V.filter((c) => c.livraison === "relais").length, domicile: V.filter((c) => c.livraison === "domicile").length, contestees: V.filter((c) => c.statut === "contestee").length,
      delai: parties.length ? Math.round((som((c) => Date.parse(c.expediee_le) - Date.parse(c.cree_le), parties) / parties.length / 864e5) * 10) / 10 : null };
  }

  /** Recettes par activité et dépenses, trimestre par trimestre : ce que la marque apporte aux comptes de l'entreprise. L : opérations de l'année. */
  function trimestres(L, an) {
    const T = [1, 2, 3, 4].map((t) => ({ t, nom: "T" + t + " " + an, m: 0, s: 0, d: 0 }));
    L.forEach((x) => { if (!String(x.le).startsWith(an + "-")) return; const r = T[Math.floor((Number(x.le.slice(5, 7)) - 1) / 3)]; if (x.compte === 707) r.m += x.v; else if (x.compte === 706) r.s += x.v; else r.d -= x.v; });
    return T;
  }
  const justif = (x) => (x.compte > 700 ? "facture Stripe" : x.compte === 627 && !x.d ? "relevé Stripe" : x.facture === null ? "achat de la boutique" : x.facture ? "joint" : "manquant");
  /** Le fichier pour un logiciel de compta : une ligne par mouvement, la marque et l'activité sur chaque ligne. */
  const lignesCsv = (L) => [["Date", "Sens", "Libellé", "Nature", "Activité", "Marque", "Compte", "N° de pièce", "Justificatif", "Montant (€)", "Estimé"]].concat(L.map((x) => [fr(x.le), x.v < 0 ? "Sortie" : "Entrée", x.lib, x.genre, activite(x.compte), MARQUE, x.compte, x.piece || "", justif(x), n2(x.v), x.compte === 627 && !x.d ? "oui" : "non"]));
  const exporter = (L, nom) => (L.length ? A.csv(lignesCsv(L), "mouvements-" + nom.replace(/\s+/g, "-") + ".csv") : A.toast("Aucun mouvement à exporter", "err"));

  // ---------- Mouvements ----------
  const FL = [["tout", "Tout", () => true], ["entrees", "Entrées", (x) => x.v > 0], ["sorties", "Sorties", (x) => x.v < 0], ["sans", "Sans justificatif", (x) => justif(x) === "manquant"]], PAR = 40;
  const jourLong = (j) => new Date(j + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const icone = (x) => '<span class="mv-i ' + (x.v > 0 ? "in" : "out") + '" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="' + (x.v > 0 ? "M17 7 7 17M7 9v8h8" : "M7 17 17 7M9 7h8v8") + '"/></svg></span>';
  const ligne = (x, i) => { const manque = justif(x) === "manquant"; return '<button type="button" class="mv-l" data-mv="' + i + '">' + icone(x) + '<span class="mv-t"><b>' + esc(x.lib) + "</b><small>" + esc(x.genre + (x.piece ? " · " + x.piece : "")) + "</small></span>" + (manque ? badge("justificatif manquant", "orange") : "") + '<span class="mv-m' + (x.v > 0 ? " in" : "") + '">' + esc(signe(x.v)) + "</span></button>"; };
  const parJour = (L, I) => { let j = ""; return L.map((x) => { const t = x.le === j ? "" : '<h4 class="mv-j">' + esc(jourLong(x.le)) + "</h4>"; j = x.le; return t + ligne(x, I.get(x)); }).join(""); };
  function mouvements(el, P, O, barre) {
    const I = new Map(O.L.map((x, i) => [x, i])), natures = [...new Set(O.L.map((x) => x.genre))].sort(); let f = "tout", max = PAR, choisi = null;
    el.innerHTML = A.ca.tete('<button class="btn" id="mvCsv" type="button">Exporter</button><button class="btn pri" id="dpAjouter" type="button">Ajouter une dépense</button>') + barre + (essai() || A.ca.incomplet(O)) +
      A.compta.chiffres([{ l: "Entrées", v: eur(O.entre), c: O.entre > 0 ? "green" : "" }, { l: "Sorties", v: eur(O.sorti) }, { l: "Différence", v: eur(O.reste), c: O.reste < 0 ? "danger" : "", d: "avant cotisations et impôt" }]) +
      '<div class="cx-pi mv"><div class="card"><div class="cx-f"><label class="cherche"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/></svg><input type="search" id="mvQ" placeholder="Nom, pièce ou montant" aria-label="Chercher un mouvement" autocomplete="off"></label><select id="mvN" aria-label="Nature"><option value="">Toutes les natures</option>' + natures.map((n) => "<option>" + esc(n) + "</option>").join("") + "</select></div>" +
      '<div class="filtres" role="group" aria-label="Filtrer">' + FL.map(([k, t, test]) => '<button type="button" data-f="' + k + '">' + t + " (" + O.L.filter(test).length + ")</button>").join("") + '</div><div id="mvL"></div></div><aside class="card cx-ap" aria-label="Mouvement choisi"></aside></div>';
    const q = $("mvQ"), n = $("mvN"), z = $("mvL"), ap = el.querySelector(".cx-ap"), pi = el.querySelector(".mv");
    const choix = () => O.L.filter((x) => FL.find((y) => y[0] === f)[2](x) && (!n.value || x.genre === n.value) && (!q.value.trim() || A.correspond([x.lib, x.genre, x.piece, n2(Math.abs(x.v)), fr(x.le)].join(" "), q.value.trim())));
    const detail = (zz, x) => { zz.innerHTML = '<p class="mv-g' + (x.v > 0 ? " in" : "") + '">' + esc(signe(x.v)) + "</p>" + A.compta.fichePiece([["Libellé", x.lib], ["Date", fr(x.le)], ["Nature", x.genre], ["Activité", activite(x.compte)], ["N° de pièce", x.piece], ["Fournisseur", x.d && x.d.fournisseur], ["Réglé par", x.d && x.d.mode], ["Justificatif", justif(x)], ["Compte", A.finance.nomCompte(x.compte)]]) +
        '<div class="row">' + (x.compte > 700 ? '<a class="btn sm" href="#charges/ventes">Voir la facture</a>' : x.d ? '<a class="btn sm" href="#charges/' + (justif(x) === "manquant" ? 'manquantes">Joindre la facture' : 'achats">Ouvrir la pièce') + "</a>" : "") + '</div><div class="cx-pdf"></div>'; if (x.d && x.facture) A.compta.apercuDep(zz.querySelector(".cx-pdf"), x.d); };
    const large = () => ap.offsetParent !== null, marquer = () => z.querySelectorAll("[data-mv]").forEach((b) => b.classList.toggle("on", large() && O.L[b.dataset.mv] === choisi));
    const ouvrir = (x) => { choisi = x; if (large()) { detail(ap, x); marquer(); } else A.dialogue(x.lib, '<div class="mv-d"></div>', (d) => { detail(d.querySelector(".mv-d"), x); d.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => A.fermerDlg())); }); };
    const peindre = () => { const L = choix(); el.querySelectorAll("[data-f]").forEach((b) => { b.classList.toggle("on", b.dataset.f === f); b.setAttribute("aria-pressed", String(b.dataset.f === f)); });
      z.innerHTML = L.length ? parJour(L.slice(0, max), I) + (L.length > max ? '<p class="cx-pied"><button type="button" class="btn sm" data-suite>Afficher la suite (' + (L.length - max) + ")</button></p>" : "") : '<p class="vide">' + (O.L.length ? "Aucun mouvement pour ce choix." : "Aucun mouvement sur la période (" + esc(P.nom) + ").") + "</p>";
      pi.classList.toggle("cx-vide", !L.length); const s = z.querySelector("[data-suite]"); if (s) s.onclick = () => { max += PAR; peindre(); }; if (L.length && large() && !L.includes(choisi)) ouvrir(L[0]); else marquer(); };
    z.onclick = (e) => { const b = e.target.closest("[data-mv]"); if (b) ouvrir(O.L[b.dataset.mv]); }; el.querySelectorAll("[data-f]").forEach((b) => (b.onclick = () => { f = b.dataset.f; max = PAR; peindre(); })); q.oninput = n.onchange = () => { max = PAR; peindre(); };
    peindre(); $("mvCsv").onclick = () => exporter(choix(), P.nom); A.ca.brancherTete("recettes");
  }
  /** Les derniers mouvements, pour le tableau de bord. */
  const derniers = (O) => '<div class="card mv-c"><div class="card-head"><h3>Derniers mouvements</h3><a class="btn sm" href="#recettes/mouvements">Tout voir</a></div>' + (O.L.length ? O.L.slice(0, 6).map((x) => '<a class="mv-l" href="#recettes/mouvements">' + icone(x) + '<span class="mv-t"><b>' + esc(x.lib) + "</b><small>" + esc(fr(x.le) + " · " + x.genre) + '</small></span><span class="mv-m' + (x.v > 0 ? " in" : "") + '">' + esc(signe(x.v)) + "</span></a>").join("") : '<p class="vide">Rien pour l\'instant.</p>') + "</div>";

  // ---------- Ventes de la boutique ----------
  const MOTIFS = { retour: "Retour", echange: "Échange de taille", defaut: "Article abîmé", colis: "Colis perdu ou abîmé" };
  const barres = (O, nom, fmt) => VZ.barresH(Object.entries(O).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ l: nom ? nom(k) : k, v })), fmt);
  async function boutique(el, P, barre, ici, force) {
    const [B, cat, vis] = await Promise.all([bq.charger(force).then((d) => ({ d }), (e) => { interdit(e); return { err: e }; }), bq.catalogue().catch(interdit), A.rpcP("rt_admin_boutique_stats", { p_jours: 30 }).then((s) => ({ s }), (e) => { interdit(e); return {}; })]); if (!ici()) return;
    const tete = A.ca.tete('<button class="btn" id="vbCsv" type="button">Exporter</button>') + barre, fin = () => A.ca.brancherTete("ca");
    if (B.err) { el.innerHTML = tete + '<div class="card"><p class="mut">' + (bq.absente(B.err) ? "La boutique n'est pas encore installée sur le serveur." : "Commandes illisibles : " + esc(B.err.message)) + "</p></div>"; $("vbCsv").disabled = true; return fin(); }
    const auj = A.jourIso(), av = avant(P, auj), C = (B.d.commandes || []).filter((c) => !bq.estEssai(c)), V = ventesBoutique(C, B.d.sav, P.du, P.au), W = av && ventesBoutique(C, B.d.sav, av.du, av.au), F = {}; ((cat && cat.produits) || []).forEach((p) => (F[p.id] = p.fiche || {}));
    const nomC = (k) => { const [id, c] = k.split("|"), f = F[id] || {}, x = (f.couleurs || []).find((y) => y.k === c); return ((V.produits.find((p) => p.id === id) || {}).nom || id) + (c ? " " + ((x && x.fr) || c).toLowerCase() : ""); };
    const Z = A.bqStats && A.bqStats.phrases(vis.s), ouverte = (B.d.config || {}).actif === true, rienMesure = '<p class="mut">Pas encore mesuré. Le nombre de visites, les paniers laissés et le taux d\'achat demandent des compteurs anonymes, écrits mais pas encore installés.</p>';
    el.innerHTML = tete + (ouverte ? "" : '<p class="ct-dit ct-att"><b>La boutique n\'est pas ouverte à la vente.</b> ' + (C.length ? "" : "Les chiffres partiront de zéro à la première vraie commande.") + (B.d.essais ? " " + pl(B.d.essais, "commande d'essai est mise de côté.", "commandes d'essai sont mises de côté.") : "") + "</p>") +
      A.compta.chiffres([{ l: "Ventes", v: eur(V.net), d: esc(ecart(V.net, W && W.net, av)) }, { l: "Commandes", v: String(V.n), d: esc(ecart(V.n, W && W.n, av)) }, { l: "Panier moyen", v: V.panier == null ? "—" : eur(V.panier), d: V.panier == null ? "aucune commande" : esc(ecart(V.panier, W && W.panier, av)) }, { l: "Remboursé", v: eur(V.rembourse), d: V.brut ? Math.round((V.rembourse * 100) / V.brut) + " % des ventes" : "" }]) +
      (V.n ? '<div class="grid-2 vb">' + (P.mois.length > 1 ? '<div class="card"><h3>Ventes par mois</h3>' + VZ.aire([{ nom: P.nom, v: P.mois.map((m) => Math.round((V.mois[m] || 0) / 100)) }].concat(W && W.n ? [{ nom: "Un an avant", v: P.mois.map((m) => Math.round((W.mois[Number(m.slice(0, 4)) - 1 + m.slice(4)] || 0) / 100)) }] : []), P.mois.map((m) => m.slice(5)), { type: "groupes", u: "\u00a0€" }) + "</div>" : "") +
        '<div class="card"><h3>Produits les plus vendus</h3><div class="tbl"><table class="reste"><thead><tr><th>Produit</th><th class="right">Quantité</th><th class="right">Ventes</th></tr></thead><tbody>' + V.produits.slice(0, 10).map((p) => "<tr><td>" + esc(p.nom) + '</td><td class="num right">' + p.qte + '</td><td class="num right"><b>' + esc(eur(p.ventes)) + "</b></td></tr>").join("") + "</tbody></table></div></div>" +
        '<div class="card"><h3>Couleurs vendues</h3>' + barres(V.couleurs, nomC) + "</div>" + (Object.keys(V.tailles).length ? '<div class="card"><h3>Tailles vendues</h3>' + barres(V.tailles) + "</div>" : "") +
        '<div class="card"><h3>Commandes en détail</h3>' + A.compta.fichePiece([["Articles vendus", String(V.articles)], ["Articles par commande", (V.articles / V.n).toLocaleString("fr-FR", { maximumFractionDigits: 1 })], ["Clients", String(V.clients)], ["Déjà venus avant", String(V.fideles)], ["Point relais", String(V.relais)], ["À domicile", String(V.domicile)], ["Port payé par les clients", eur(V.port)], ["Remises", eur(V.remises)], ["Délai moyen d'envoi", V.delai == null ? "aucun envoi" : String(V.delai).replace(".", ",") + " jours"], ["Contestées à la banque", V.contestees ? String(V.contestees) : ""]]) + "</div>" +
        '<div class="card"><h3>Codes promo et retours</h3>' + (Object.keys(V.codes).length ? "<ul class=\"ct-l\">" + Object.entries(V.codes).map(([k, x]) => "<li><div><b>" + esc(k) + "</b><small>" + pl(x.n, "commande", "commandes") + "</small></div><b>−" + esc(eur(x.remise)) + "</b></li>").join("") + "</ul>" : '<p class="mut">Aucun code utilisé.</p>') + (Object.keys(V.motifs).length ? barres(V.motifs, (k) => MOTIFS[k] || k) : '<p class="mut">Aucune demande de retour ou d\'échange.</p>') + "</div></div>"
        : '<div class="card"><p class="vide">Aucune commande sur la période (' + esc(P.nom) + ").</p></div>") +
      '<div class="card"><div class="card-head"><h3>Visiteurs</h3><span class="sub">30 derniers jours</span></div>' + (Z ? A.compta.fichePiece(Z.chiffres.map((x) => [x.t, String(x.v)])) + Z.dits.map((t) => '<p class="mut">' + esc(t) + "</p>").join("") : rienMesure) + '<p class="mut">D\'où viennent les visiteurs et ce qu\'ils cherchent n\'est pas mesuré.</p></div>' +
      '<p class="mut tiny">Ventes : total payé, port compris, moins les remboursements, rangés à la date de la commande. En comptabilité, un remboursement compte à sa propre date. Produits : prix affiché, avant remise.</p>';
    $("vbCsv").disabled = !V.n; $("vbCsv").onclick = () => A.csv([["Produit", "Quantité", "Ventes (€)"]].concat(V.produits.map((p) => [p.nom, p.qte, n2(p.ventes)]), [["Commandes", V.n, ""], ["Ventes, port compris, remboursements déduits", "", n2(V.net)]]), "boutique-" + P.nom.replace(/\s+/g, "-") + ".csv"); fin();
  }

  // ---------- Connexions : ce que la marque apporte aux comptes de la micro-entreprise ----------
  const avantCo = A.rendus.connexions; let anE = null;
  async function entreprise(z) {
    const an0 = new Date().getFullYear(), an = anE || String(an0), O = await A.finance.operations(an + "-01-01", an + "-12-31", false); if (!z.isConnected) return;
    const T = trimestres(O.L, an), t = T.reduce((x, r) => ({ m: x.m + r.m, s: x.s + r.s, d: x.d + r.d }), { m: 0, s: 0, d: 0 }), c = (v) => '<td class="num right">' + esc(eur(v)) + "</td>";
    z.innerHTML = '<div class="card-head"><h3>À reporter dans la compta de l\'entreprise</h3><label class="chk">Année <select id="enAn">' + [an0, an0 - 1].map((a) => "<option" + (String(a) === an ? " selected" : "") + ">" + a + '</option>').join("") + "</select></label></div><p>" + MARQUE + " est une marque de ta micro-entreprise : ses recettes sont celles de l'entreprise. Il n'y a qu'une comptabilité et une déclaration, avec toutes tes activités ensemble.</p>" + (essai() || A.ca.incomplet(O)) +
      '<div class="tbl"><table class="reste"><thead><tr><th>Trimestre</th><th class="right">Ventes de marchandises</th><th class="right">Services</th><th class="right">Dépenses</th></tr></thead><tbody>' + T.map((r) => "<tr><td>" + r.nom + "</td>" + c(r.m) + c(r.s) + c(r.d) + "</tr>").join("") + "<tr><td><b>Total</b></td>" + c(t.m) + c(t.s) + c(t.d) + '</tr></tbody></table></div><div class="row cx-pied"><button type="button" class="btn sm pri" id="enCsv">Fichier pour le logiciel de compta (CSV)</button></div>' +
      '<p class="mut tiny">Montants encaissés, sans retirer les frais Stripe. Le CSV porte la marque, l\'activité et le numéro de pièce, et contient les noms des clients : ne l\'envoie qu\'à ton logiciel ou à ton comptable. En micro-entreprise, les dépenses ne réduisent ni les cotisations ni l\'impôt.</p>';
    $("enCsv").onclick = () => exporter(O.L, "annee " + an); $("enAn").onchange = (e) => { anE = e.target.value; entreprise(z).catch(A.erreur); };
  }
  if (avantCo) A.rendus.connexions = async function (force) {
    await avantCo(force); const el = $("sec-connexions"); if (A.courant() !== "connexions" || el.querySelector("#enZ")) return;
    const z = document.createElement("div"); z.className = "card"; z.id = "enZ"; z.innerHTML = '<p class="mut">Lecture…</p>'; el.prepend(z); await entreprise(z);
  };
  A.argent = { avant, ecart, essai, ventesBoutique, trimestres, lignesCsv, mouvements, derniers, boutique };
});
