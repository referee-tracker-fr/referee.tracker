// Registre des documents (b217) : numéros suivis CMD / AV / ACH / DEP / SAV / TK, sans navigateur. Données inventées.
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
global.window = global; window.RT_ADMIN_PAGES = [];
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-documents.js"), "utf8"));
const cmd = (s, le, extra) => Object.assign({ session: s, cree_le: le, nom: "Client " + s, total: 1000, statut: "livree", lignes: [] }, extra);
const B = { commandes: [cmd("b", "2027-02-01T10:00:00Z", { remboursements: [{ le: "2027-02-10", montant: 300 }, { le: "2027-01-20", montant: 200 }] }), cmd("a", "2027-01-05T10:00:00Z", { remboursements: [{ le: "2027-01-15", montant: 1000 }] }), cmd("c", "2027-02-01T10:00:00Z")],
  achats: [{ id: 7, cree_le: "2027-01-03", fournisseur: "F", cout: 500, statut: "recu" }], sav: [{ id: 12, cree_le: "2027-02-02", session: "b", statut: "ouvert" }] };
const A = { esc: String, badge: String, toast() {}, rendus: {}, cache: { arbitres: [] }, nomDe: () => "X", admin: async (a) => (a === "compta.depenses.liste" ? { data: [{ id: 3, le: "2027-01-09", quoi: "Q", cat: "Matériel", montant: 890 }] } : { data: [{ id: 11, user_id: "u", created_at: "2027-01-02" }] }),
  bq: { charger: async () => B, eurC: (c) => c / 100 + " €", refCmd: (s) => "TT-" + s, statutTxt: (s) => s } };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-gestion.js"), "utf8")); Object.assign(A, { SECTIONS: {}, aFaire: { ajouter() {} } });   // les achats et dépenses sont comptés par A.compta.charges
window.RT_ADMIN_PAGES.reverse().forEach((f) => f(A));
A.docs.pieces(false).then((R) => {
  const n = (t) => R.L.filter((x) => x.t === t).map((x) => x.n + ":" + x.cle).sort();
  assert.deepStrictEqual(n("CMD"), ["CMD-0001:a", "CMD-0002:b", "CMD-0003:c"], "ordre des ventes, égalité départagée par la session");
  assert.deepStrictEqual(R.L.filter((x) => x.t === "AV").sort((x, y) => x.n.localeCompare(y.n)).map((x) => x.n + ":" + x.montant), ["AV-0001:-1000", "AV-0002:-200", "AV-0003:-300"], "avoirs dans l'ordre des dates");
  assert.deepStrictEqual([n("ACH")[0], n("DEP")[0], n("SAV")[0], n("TK")[0]], ["ACH-0007:7", "DEP-0003:3", "SAV-12:12", "TK-11:11"]);
  assert.strictEqual(R.L.find((x) => x.t === "SAV").ref, "CMD-0002", "le SAV renvoie au numéro de sa commande");
  // audit 13/12 : commande « remboursée » sans ligne datée → un avoir du montant manquant, à la date de la vente ; achat annulé sans montant
  B.commandes.push(cmd("d", "2027-03-01T10:00:00Z", { statut: "remboursee", remboursements: [] })); B.achats.push({ id: 8, cree_le: "2027-03-02", fournisseur: "F", cout: 900, statut: "annule" });
  return A.docs.pieces(false).then((R2) => { const av = R2.L.filter((x) => x.t === "AV" && x.o.session === "d"); assert.strictEqual(av.length, 1); assert.strictEqual(av[0].montant, -1000);
    assert.strictEqual(R2.L.find((x) => x.t === "ACH" && x.cle === "8").montant, null, "achat annulé : aucun montant");
    // b274 — mise en page des PDF : la bibliothèque du dépôt (vendor/) chargée hors navigateur, un vrai fichier en sortie.
  const charge = (f) => new Function("module", "exports", "define", "require", fs.readFileSync(path.join(__dirname, "..", "vendor", f), "utf8")).call(global);
  global.self = global; charge("jspdf.umd.min.js"); charge("jspdf.plugin.autotable.min.js");
  assert.strictEqual(A.docs.euroPdf(-123456), "-1 234,56 €"); assert.strictEqual(A.docs.euroPdf(990), "9,90 €");
  const lignes = Array.from({ length: 70 }, (_, i) => ["0" + (1 + (i % 9)) + "/02/2027", "CMD-" + i, "Client é à ç " + i, "Vente", "TT-" + i, A.docs.euroPdf(1000 + i)]);
  const pdf = A.docs.mettreEnPage(global.jspdf.jsPDF, { titre: "Livre des recettes 2027", sous: "70 pièces", emetteur: "Prénom Nom EI", le: "24/12/2026", entetes: ["Date", "N°", "Client", "Nature", "Référence", "Montant"], droite: [5], lignes, pied: ["", "", "", "", "Total", "1,00 €"] });
  const brut = Buffer.from(pdf.output("arraybuffer"));
  assert.strictEqual(brut.slice(0, 5).toString(), "%PDF-"); assert.ok(pdf.internal.getNumberOfPages() >= 2, "70 lignes tiennent sur plusieurs pages");
  if (process.env.RT_PDF_SORTIE) fs.writeFileSync(process.env.RT_PDF_SORTIE, brut);
  // b284 — grand livre en PDF : recette et charge dans leur colonne, solde courant, totaux
{ const G = A.docs.grandLivre([{ le: "2027-01-05", compte: 706, lib: "Paiement A", piece: "RT-1", v: 799 }, { le: "2027-01-05", compte: 627, lib: "Frais Stripe", piece: "RT-1", v: -37 }, { le: "2027-01-08", compte: 628, lib: "Hébergement", piece: "DEP-0001", v: -2532 }], { 706: "Prestations de services (abonnements)" });
  assert.deepStrictEqual(G.lignes.map((l) => [l[0], l[1], l[4], l[5], l[6]]), [["05/01/2027", "706 Prestations de services", "7,99 €", "", "7,99 €"], ["05/01/2027", "627", "", "0,37 €", "7,62 €"], ["08/01/2027", "628", "", "25,32 €", "-17,70 €"]]);
  assert.deepStrictEqual([G.recettes, G.charges, G.solde], [799, 2569, -1770]); }
// 26/12 (lot 3) — dons : 1 € par sifflet rose ou bleu, année au jour de Paris, commande remboursée exclue, partielle à vérifier
{ const D = A.docs.calculDons([{ cree_le: "2026-12-31T23:30:00Z", statut: "payee", lignes: [{ id: "fox", couleur: "rose", qte: 2 }, { id: "tee", couleur: "rose", qte: 5 }] }, { cree_le: "2027-02-01T10:00:00Z", statut: "remboursee", lignes: [{ id: "fox", couleur: "rose", qte: 9 }] }, { cree_le: "2027-02-01T10:00:00Z", statut: "livree", rembourse: 990, lignes: [{ id: "fox", couleur: "bleu", qte: 1 }] }],
    [{ cat: "Don cancer du sein", statut: "ok", le: "2027-03-01", montant: 100 }, { cat: "Don cancer du sein", statut: "a_verifier", le: "2027-03-02", montant: 900 }], (id) => id === "fox");
  assert.deepStrictEqual(D.map((c) => [c.du, c.verse, c.averif]), [[200, 100, 0], [100, 0, 1]]); assert.deepStrictEqual(Object.keys(D[0].ans), ["2027"]); }
console.log("documents : OK (numéros suivis des 6 types de pièces, avoirs non datés, achats annulés)"); });
}).catch((e) => { console.error(e); process.exit(1); });
