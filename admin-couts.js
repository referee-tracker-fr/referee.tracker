/* admin-couts.js — Produits et stock > Coût réel (30/12/2026) : où va l'argent d'une pièce vendue. Reçoit les outils de l'admin (OUTILS, admin.js).
   Lecture seule : chaque montant se change à un seul endroit, la page y mène. Le calcul est A.coutPiece (admin-gestion.js), le même que la règle de prix D20. */
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  "use strict";
  const { $, esc, badge, bq } = A, eur = (c) => bq.eurC(c), pc = (x) => String(x).replace(".", ",") + "\u00a0%", pl = (n, un, des) => n + " " + (n > 1 ? des : un);
  const MIN_OF = 10;   // moins de 10 pièces floquées : une part de ratés ne voudrait rien dire
  /** Ce qui se mesure sur le vrai travail, essais exclus. commandes : sans les essais ; ofs : ordres de flocage ; essais : sessions des commandes d'essai.
      port = (étiquettes − port payé par les clients, une fois Stripe et les cotisations retirés) / pièces, jamais négatif. null = pas encore mesuré. */
  function mesures({ commandes, variantes, ofs, essais }) {
    const reste = 1 - A.regle("admin.compta").stripe_pct / 100 - A.compta.taux("m") / 100, C = (commandes || []).filter((c) => c.cout_envoi != null && c.statut !== "remboursee" && !/^cs_ech_/.test(c.session || ""));
    const pieces = C.reduce((t, c) => t + (c.lignes || []).reduce((s, l) => s + (Number(l.qte) || 1), 0), 0), charge = C.reduce((t, c) => t + Number(c.cout_envoi) - (Number(c.port) || 0) * reste, 0), S = {}, cmp = {};
    (variantes || []).forEach((v) => { const q = Number(v.qte) || 0, m = Number(v.cmp) || 0; if (q > 0 && m > 0) { const x = S[v.article_id] || (S[v.article_id] = [0, 0]); x[0] += q; x[1] += q * m; } });
    Object.keys(S).forEach((k) => (cmp[k] = Math.round(S[k][1] / S[k][0])));
    const O = (ofs || []).filter((o) => !(essais || []).includes(o.session)), rate = O.filter((o) => o.statut === "rebut").length, n = rate + O.filter((o) => o.statut === "fini").length;
    return { cmp, port: pieces ? Math.max(0, Math.round(charge / pieces)) : null, envois: C.length, rates: n >= MIN_OF ? rate / n : null, floquees: n };
  }
  A.couts = { mesures };

  const interdit = (d) => (e) => { if (/AUTH_REQUIRED|MFA_REQUIRED/.test(e.message)) throw e; return d; };
  // Où se remplit chaque ligne : un seul endroit. « à remplir » = à taper ; « pas encore mesuré » = viendra tout seul du travail.
  const OU = { textile: ["#catalogue/", "la fiche"], marquage: ["#catalogue/", "la fiche"], livraison: ["#catalogue/", "la fiche"], emballage: ["#config/admin.atelier", "Paramètres"], stripe: ["#config/admin.compta", "Paramètres"], cotisations: ["#config/admin.compta", "Paramètres"], port: ["#boutique", "Commandes"], rates: ["#of", "l'atelier"] };
  const D_OU = { port: "le prix de chaque étiquette, tapé à l'expédition", rates: "les pièces marquées « Ratée » au flocage" };
  function detail(p, k, M) {
    const lien = (c) => (OU[c][0] === "#catalogue/" ? "#catalogue/" + encodeURIComponent(p.id) + "/fab" : OU[c][0]), part = (v) => (k.prix ? pc(Math.round((v * 1000) / k.prix) / 10) : "—");
    const source = (l) => (l.k === "textile" && M.cmp[p.id] ? '<a href="#articles">coût moyen du stock</a>' : l.v == null && D_OU[l.k] ? '<a href="' + OU[l.k][0] + '">' + (l.k === "rates" ? pl(M.floquees, "pièce floquée", "pièces floquées") + " sur " + MIN_OF + " nécessaires" : "aucune étiquette notée") + "</a>" : l.k === "port" ? '<a href="#boutique">moyenne de ' + pl(M.envois, "envoi", "envois") + "</a>" : l.k === "rates" ? '<a href="#of">' + pc(Math.round(M.rates * 1000) / 10) + " de ratés sur " + M.floquees + " pièces</a>" : '<a href="' + lien(l.k) + '">' + (l.v == null ? "Remplir" : "Modifier") + " dans " + OU[l.k][1] + "</a>");
    A.dialogue("Où va l'argent\u00a0: " + p.fiche.nom[0], '<p>Une pièce vendue seule, au prix affiché\u00a0: <b>' + esc(eur(k.prix)) + '</b>.</p><div class="tbl"><table class="reste ct-ou"><thead><tr><th>Poste</th><th class="num right">Montant</th></tr></thead><tbody>' +
      k.lignes.map((l) => "<tr><td><b>" + esc(l.t) + '</b><br><small class="mut">' + source(l) + '</small></td><td class="num right">' + (l.v == null ? (D_OU[l.k] ? '<span class="mut">pas encore mesuré</span>' : badge("à remplir", "orange")) : esc(eur(l.v)) + '<br><small class="mut">' + part(l.v) + "</small>") + "</td></tr>").join("") +
      '<tr><td><b>Il te reste</b></td><td class="num right"><b>' + (k.net == null ? A.mesure(null) : esc(eur(k.net)) + "</b><br><small>" + pc(k.pct) + "</small><b>") + "</b></td></tr></tbody></table></div>" +
      (k.net != null && k.manque.length ? A.dit("C'est un maximum\u00a0: il manque encore " + k.manque.map((c) => ({ marquage: "le flocage", port: "le port", rates: "les pièces ratées" }[c] || c)).join(", ").replace(/, ([^,]*)$/, " et $1") + ".") : "") + '<p class="mut tiny">Un code promo ou une remise se retire de ce qu\'il te reste.</p>', (z) => z.querySelectorAll("a").forEach((a) => (a.onclick = () => A.fermerDlg())));
  }

  A.rendus.couts = async function (force, sub) {
    const el = $("sec-couts"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Calcul des coûts…</p>';
    let cat; try { cat = await bq.catalogue(); } catch (e) { if (!bq.absente(e)) throw e; el.innerHTML = '<div class="card"><p class="mut">Le catalogue de la boutique n\'est pas encore installé sur le serveur.</p></div>'; return; }
    const [BD, V, O] = await Promise.all([bq.charger(force).catch(interdit({})), A.stock.charger(force).catch(interdit([])), A.admin("erp.of.liste").then((r) => r.data || [], interdit([]))]); if (A.courant() !== "couts") return;
    const M = mesures({ commandes: BD.commandes, variantes: V, ofs: O, essais: (BD.lesEssais || []).map((c) => c.session) }), P = cat.produits || [], calcul = (p) => A.coutPiece(Object.assign({ id: p.id }, p.fiche), { cmp: M.cmp[p.id], port: M.port, rates: M.rates });
    const L = P.map((p) => ({ p, k: calcul(p) })).map((x) => Object.assign(x, { vide: x.k.manque.filter((c) => !D_OU[c]) })), faits = L.filter((x) => x.k.net != null), perte = faits.filter((x) => x.k.net < 0), vides = L.filter((x) => x.vide.length), moy = faits.length ? Math.round((faits.reduce((t, x) => t + x.k.pct, 0) / faits.length) * 10) / 10 : null;
    const tuile = (v, t, s, c) => '<div class="tile ' + (c || "") + '"><b>' + v + "</b><span>" + t + "</span><small>" + s + "</small></div>";
    const flou = [M.port == null && "le port à ta charge", M.rates == null && "les pièces ratées"].filter(Boolean);
    el.innerHTML = (perte.length ? A.encadre("urg", pl(perte.length, "article vendu à perte", "articles vendus à perte"), esc(perte.slice(0, 3).map((x) => x.p.fiche.nom[0]).join(", ")) + ". Monte le prix ou change de fournisseur.") : vides.length ? A.encadre("info", pl(vides.length, "article attend un coût", "articles attendent un coût"), "Clique sur l'article : le lien « Remplir » ouvre la bonne case de sa fiche.") : L.length ? A.encadre("ok", "Aucun coût à remplir", "") : "") +
      '<div class="tiles">' + tuile(moy == null ? A.mesure(null) : pc(moy), "Ce qu'il te reste", "du prix, en moyenne par article", "navy") + tuile(faits.length + " sur " + L.length, "Articles calculés", "prix et achat connus", "green") + tuile(vides.length, "À remplir", "achat ou flocage manquant", vides.length ? "orange" : "") + tuile(perte.length, "Vendus à perte", "au prix affiché", perte.length ? "red" : "") + "</div>" +
      '<div id="ctC"></div>' + (flou.length ? A.dit("Pas encore mesuré : <b>" + flou.join("</b> et <b>") + "</b>. Les montants « Il te reste » sont donc des maximums.") : "");
    A.tableau($("ctC"), [{ t: "Article", k: (x) => x.p.fiche.nom[0], r: (x) => "<strong>" + esc(x.p.fiche.nom[0]) + "</strong>" + (x.vide.length ? "<br>" + badge("à remplir : " + x.vide.map((c) => ({ textile: "achat", marquage: "flocage" }[c] || "prix")).join(", "), "orange") : "") }, { t: "Prix", k: (x) => x.k.prix, cl: "num right", r: (x) => esc(eur(x.k.prix)) },
      { t: "Ça te coûte", k: (x) => (x.k.net == null ? null : x.k.connu), cl: "num right", r: (x) => (x.k.net == null ? '<span class="mut">—</span>' : esc(eur(x.k.connu))) }, { t: "Il te reste", k: (x) => x.k.net, cl: "num right", r: (x) => (x.k.net == null ? '<span class="mut">—</span>' : "<b>" + esc(eur(x.k.net)) + "</b>") },
      { t: "Part du prix", k: (x) => x.k.pct, cl: "num right", r: (x) => (x.k.pct == null ? '<span class="mut">—</span>' : badge(pc(x.k.pct), x.k.net < 0 ? "red" : x.k.pct < 15 ? "gold" : "green")) }, { t: "", cl: "actions", r: () => '<button type="button" class="btn sm" data-act="detail">Détail</button>' }],
    L, { titre: "Chaque article", ouvert: true, resume: pl(L.length, "article", "articles"), chercher: L.length > 8 ? "Trouver un article" : "", tri: "Part du prix", sens: 1, texte: (x) => x.p.fiche.nom[0] + " " + x.p.id, vide: "Le catalogue est vide.", clic: (x) => detail(x.p, x.k, M), action: (_a, x) => detail(x.p, x.k, M) });
    const vise = sub && sub[0] && L.find((x) => x.p.id === sub[0]); if (vise && !force) detail(vise.p, vise.k, M);
  };
});
