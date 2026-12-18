/* Tableau de bord comparé (b220), bloc 5 du modèle Business Central : chaque chiffre de la période face à la période d'avant
   (ou à la même période l'an dernier), à durée égale (1er au 13 décembre face au 1er au 13 novembre). Graphiques de l'année.
   + « Dossier Excel pour l'expert-comptable » : un fichier .xlsx, une feuille par registre (balance, grand livre, recettes, achats,
   autres charges, pièces). Lecture seule ; tout vient du grand livre (admin-finance.js) et du registre des pièces (admin-documents.js). */
"use strict";
(window.RT_ADMIN_PAGES = window.RT_ADMIN_PAGES || []).push(function (A) {
  const { $, esc, VZ, bq } = A, J = 864e5;
  const iso = (d) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  // Période en cours (jusqu'à aujourd'hui) et période comparée, de même durée. → { cur: [début, fin], comp: [début, fin], lib, libComp } (dates AAAA-MM-JJ incluses)
  function periodes(type, comp, maintenant) {
    const t = new Date(maintenant), d0 = type === "annee" ? new Date(t.getFullYear(), 0, 1) : type === "trimestre" ? new Date(t.getFullYear(), Math.floor(t.getMonth() / 3) * 3, 1) : new Date(t.getFullYear(), t.getMonth(), 1);
    const ecart = Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - d0) / J);
    const c0 = comp === "an" ? new Date(d0.getFullYear() - 1, d0.getMonth(), 1) : type === "annee" ? new Date(d0.getFullYear() - 1, 0, 1) : type === "trimestre" ? new Date(d0.getFullYear(), d0.getMonth() - 3, 1) : new Date(d0.getFullYear(), d0.getMonth() - 1, 1);
    let c1 = new Date(c0.getFullYear(), c0.getMonth(), c0.getDate() + ecart); if (c1 >= d0) c1 = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() - 1);   // jamais sur la période en cours (audit 13/12)
    const f = (d) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
    return { cur: [iso(d0), iso(t)], comp: [iso(c0), iso(c1)], lib: f(d0) + " → " + f(t), libComp: f(c0) + " → " + f(c1) };
  }
  const dans = (d, p) => { const x = String(d).slice(0, 10); return x >= p[0] && x <= p[1]; };
  const somme = (E, p, comptes, signe) => E.filter((e) => dans(e.le, p) && comptes.includes(e.compte) && (!signe || Math.sign(e.v) === signe)).reduce((t, e) => t + e.v, 0);
  A.bord = { periodes, somme };

  let type = "mois", comp = "avant";
  A.rendus.bord = async function (force) {
    const el = $("sec-bord"); if (!el.innerHTML || force) el.innerHTML = '<p class="mut">Chargement…</p>';
    const P = periodes(type, comp, Date.now()), ans = [...new Set([P.cur[0], P.comp[0]].map((x) => x.slice(0, 4)))];
    if (!A.cache.arbitres) { const j = await A.admin("arbitres.liste").catch((e) => { if (/AUTH_REQUIRED/.test(e.message)) throw e; return null; }); if (j) A.cache.arbitres = j.data || []; }   // une erreur passagère ne vide plus la liste partout (audit 13/12)
    const [G, D] = await Promise.all([Promise.all(ans.map((a) => A.finance.ecritures(a, force))), A.docs.pieces(false)]);
    if (A.courant() !== "bord") return;
    const E = G.flatMap((g, i) => g.E.filter((e) => String(e.le).startsWith(ans[i]))), arb = A.cache.arbitres || [], L = D.L.map((x) => Object.assign({}, x, { le: A.docs.jourParis(x.le) }));
    const cmd = (p) => L.filter((x) => x.t === "CMD" && dans(x.le, p)), tk = (p) => L.filter((x) => x.t === "TK" && dans(x.le, p)).length, neufs = (p) => arb.filter((a) => a.cree && dans(iso(new Date(a.cree)), p)).length;
    const m = (p) => { const ca = somme(E, p, [706, 707]), ch = somme(E, p, [607, 624, 627, 628]), C = cmd(p); return { ca, abo: somme(E, p, [706]), bq: somme(E, p, [707]), ch: -ch, res: ca + ch, n: C.length, panier: C.length ? Math.round(C.reduce((t, x) => t + x.montant, 0) / C.length) : 0, arb: neufs(p), tk: tk(p) }; };
    const a = m(P.cur), b = m(P.comp), eur = (c) => bq.eurC(Math.round(c));
    const delta = (x, y, inverse) => { if (!y) return x ? '<span class="bd-d up">nouveau</span>' : '<span class="bd-d">=</span>'; const p = Math.round(((x - y) / Math.abs(y)) * 100); const bon = inverse ? p <= 0 : p >= 0; return '<span class="bd-d ' + (p === 0 ? "" : bon ? "up" : "down") + '">' + (p > 0 ? "+" : "") + p + " %</span>"; };
    const K = [["Chiffre d'affaires", eur(a.ca), delta(a.ca, b.ca), eur(b.ca)], ["Abonnements", eur(a.abo), delta(a.abo, b.abo), eur(b.abo)], ["Boutique", eur(a.bq), delta(a.bq, b.bq), eur(b.bq)], ["Charges", eur(a.ch), delta(a.ch, b.ch, true), eur(b.ch)],
      ["Résultat", eur(a.res), delta(a.res, b.res), eur(b.res)], ["Commandes", VZ.n(a.n), delta(a.n, b.n), VZ.n(b.n)], ["Panier moyen", eur(a.panier), delta(a.panier, b.panier), eur(b.panier)], ["Nouveaux arbitres", VZ.n(a.arb), delta(a.arb, b.arb), VZ.n(b.arb)], ["Tickets reçus", VZ.n(a.tk), delta(a.tk, b.tk, true), VZ.n(b.tk)]];
    const an = Number(P.cur[0].slice(0, 4)), mois = (y) => Array.from({ length: 12 }, (_, i) => Math.round(somme(E, [y + "-" + String(i + 1).padStart(2, "0") + "-01", y + "-" + String(i + 1).padStart(2, "0") + "-31"], [706, 707]) / 100));
    const prec = ans.includes(String(an - 1)) ? mois(an - 1) : null;
    const charges = [[607, "Achats"], [624, "Étiquettes"], [627, "Frais Stripe"], [628, "Autres charges"]].map(([c, l]) => ({ l, v: Math.round(-somme(E, P.cur, [c]) / 100) }));
    el.innerHTML = '<div class="toolbar bd-t"><div class="seg" role="group" aria-label="Période">' + [["mois", "Mois"], ["trimestre", "Trimestre"], ["annee", "Année"]].map(([k, l]) => '<button class="btn sm' + (k === type ? " pri" : "") + '" data-ty="' + k + '">' + l + "</button>").join("") +
      '</div><select id="bdComp" aria-label="Comparer à"><option value="avant"' + (comp === "avant" ? " selected" : "") + '>comparé à la période d\'avant</option><option value="an"' + (comp === "an" ? " selected" : "") + '>comparé à l\'an dernier</option></select><span class="sp"></span><button class="btn sm" id="bdXlsx">Exporter (Excel)</button></div>' +
      '<p class="mut tiny">' + esc(P.lib) + " face à " + esc(P.libComp) + " (même durée).</p>" +
      '<div class="bd-k">' + K.map((k) => '<div class="card bd-c"><span class="bd-l">' + esc(k[0]) + "</span><b>" + esc(k[1]) + "</b>" + k[2] + '<span class="mut tiny">avant : ' + esc(k[3]) + "</span></div>").join("") + "</div>" +
      '<div class="vz-g2">' + VZ.carte("Chiffre d'affaires par mois", "en euros, " + an + (prec ? " face à " + (an - 1) : ""), VZ.aire([{ nom: String(an), v: mois(an) }].concat(prec ? [{ nom: String(an - 1), v: prec, c: "#94A3B8" }] : []), ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"], { h: 220 })) +
      VZ.carte("Charges de la période", "en euros", charges.some((x) => x.v) ? VZ.barresH(charges) : '<p class="vide">Aucune charge sur la période.</p>') + "</div>";
    el.querySelectorAll("[data-ty]").forEach((x) => (x.onclick = () => { type = x.dataset.ty; A.rendus.bord(false).catch(A.erreur); }));
    $("bdComp").onchange = (e) => { comp = e.target.value; A.rendus.bord(false).catch(A.erreur); };
    $("bdXlsx").onclick = () => window.rtXlsx("tableau-de-bord-" + P.cur[1], [{ nom: "Tableau de bord", lignes: [["Indicateur", P.lib, P.libComp, "Écart"]].concat(K.map((k) => [k[0], k[1], k[3], k[2].replace(/<[^>]+>/g, "")])) }]);
  };

  // ---------- Dossier Excel pour l'expert-comptable (une feuille par registre) ----------
  A.dossierComptable = async (an) => {
    const [{ E, source }, D] = await Promise.all([A.finance.ecritures(an, false), A.docs.pieces(false)]), e2 = (c) => Math.round(c) / 100, jj = (d) => String(d).slice(0, 10).split("-").reverse().join("/");
    const COMPTES = { 706: "Prestations de services (abonnements)", 707: "Ventes de marchandises (boutique)", 607: "Achats de marchandises", 624: "Transports (étiquettes)", 627: "Frais bancaires (Stripe, estimés)", 628: "Autres charges" };
    const lignes = (f) => E.filter(f).map((e) => [jj(e.le), e.compte, e.lib, e.piece || "", e2(Math.abs(e.v))]);
    window.rtXlsx("dossier-expert-comptable-" + an, [
      { nom: "Lisez-moi", lignes: [["Dossier comptable " + an], ["Source des recettes : " + source], ["Montants en euros TTC (micro-entreprise, TVA non applicable)."], ["Frais Stripe estimés d'après les réglages de l'admin : à rapprocher des relevés Stripe."], ["Cotisations URSSAF : non incluses (estimations seulement dans l'admin)."]] },
      { nom: "Balance", lignes: [["Compte", "Intitulé", "Montant"]].concat(Object.keys(COMPTES).map((c) => [Number(c), COMPTES[c], e2(E.filter((e) => String(e.compte) === c).reduce((t, e) => t + e.v, 0))])) },
      { nom: "Grand livre", lignes: [["Date", "Compte", "Libellé", "Pièce", "Débit", "Crédit"]].concat(E.map((e) => [jj(e.le), e.compte, e.lib, e.piece || "", e.v < 0 ? e2(-e.v) : "", e.v > 0 ? e2(e.v) : ""])) },
      { nom: "Livre des recettes", lignes: [["Date", "Compte", "Libellé", "Pièce", "Montant"]].concat(E.filter((e) => e.compte === 706 || e.compte === 707).map((e) => [jj(e.le), e.compte, e.lib, e.piece || "", e2(e.v)])) },
      { nom: "Registre des achats", lignes: [["Date", "Compte", "Libellé", "Pièce", "Montant"]].concat(lignes((e) => e.compte === 607)) },
      { nom: "Autres charges", lignes: [["Date", "Compte", "Libellé", "Pièce", "Montant"]].concat(lignes((e) => e.compte === 624 || e.compte === 627 || e.compte === 628)) },
      { nom: "Registre des pièces", lignes: [["N°", "Date", "Type", "Tiers", "Montant", "État", "Référence"]].concat(D.L.filter((x) => A.docs.jourParis(x.le).startsWith(String(an))).map((x) => [x.n, jj(x.le), x.t, x.tiers, x.montant == null ? "" : e2(x.montant), x.statut, x.ref])) },
    ]);
  };
});
