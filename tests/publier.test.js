/* Publications à valider (admin) : lecture d'un lot et gestes permis selon l'état, sans navigateur. Données inventées. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-publier.js"), "utf8"));
const A = { esc: String, SECTIONS: {}, rendus: {}, cache: {} }; window.RT_ADMIN_PAGES.forEach((f) => f(A));
const { lireLot, GESTES } = A.publier;
const p = (o) => Object.assign({ outil: "otm-tracker", format: "image", medias: [{ url: "https://exemple.test/a.jpg", alt: "Une image" }], legende: "Texte", reseaux: ["instagram", "facebook"], prevue_le: "2027-01-12T11:00:00Z" }, o);
const lot = (L) => lireLot({ lot: "2027-01", publications: L });
let r = lot([p({}), p({ outil: "marque", contenu_ia: true, hashtags: " #basket " })]);
assert.deepStrictEqual(r.pb, []); assert.strictEqual(r.lignes.length, 2);
assert.ok(r.lignes.every((x) => x.etat === "a_valider" && x.lot === "2027-01"), "tout arrive « à valider », jamais validé d'office");
assert.strictEqual(r.lignes[1].contenu_ia, true); assert.strictEqual(r.lignes[1].hashtags, "#basket");
const refus = (o, mot) => assert.ok(lot([p(o)]).pb.some((x) => x.includes(mot)), "devait être refusé : " + mot);
refus({ outil: "autre" }, "outil"); refus({ format: "gif" }, "format"); refus({ medias: [] }, "adresse https"); refus({ medias: [{ url: "http://x/a.jpg", alt: "a" }] }, "adresse https");
refus({ medias: [{ url: "https://x/a.jpg" }] }, "texte alternatif"); refus({ legende: " " }, "légende"); refus({ reseaux: ["snapchat"] }, "réseau"); refus({ prevue_le: "bientôt" }, "date");
refus({ hashtags: "#FFBB" }, "fédération"); refus({ legende: "Arbitres ffbb" }, "fédération");
assert.ok(lireLot({ publications: [p({})] }).pb.some((x) => x.includes("nom du lot")));
assert.ok(lireLot({ lot: "x", publications: [] }).pb.length && lireLot(null).pb.length);
// Jamais deux fois : une publication partie ou en cours d'envoi n'offre plus aucun geste ; « tout valider » n'existe pas.
assert.deepStrictEqual(GESTES.publiee, []); assert.deepStrictEqual(GESTES.programmee, []);
assert.ok(GESTES.a_valider.includes("valider") && GESTES.erreur.includes("valider") && !GESTES.validee.includes("valider"));
assert.ok(!/tout valider/i.test(fs.readFileSync(path.join(__dirname, "..", "admin-publier.js"), "utf8").replace(/Pas de « tout valider »/, "")), "pas de bouton « tout valider »");
// File « à programmer à la main » : seulement les publications validées, seulement les réseaux sans accès, vide si tout est suspendu.
const { fileMain } = A.publier, P = [{ id: 1, etat: "validee", reseaux: ["instagram", "linkedin", "tiktok"], a_la_main: { linkedin: { etat: "programmee" }, tiktok: { etat: "erreur", motif: "x" } } },
  { id: 2, etat: "a_valider", reseaux: ["linkedin"] }, { id: 3, etat: "publiee", reseaux: ["instagram", "youtube"] }, { id: 4, etat: "refusee", reseaux: ["linkedin"] }];
assert.deepStrictEqual(fileMain(P, false).map((l) => l.p.id + ":" + l.reseau), ["1:tiktok", "3:youtube"], "ni Instagram, ni non validée, ni déjà programmée");
assert.deepStrictEqual(fileMain(P, true), [], "tout suspendre vide la file");
// Chiffres : saisie de trois nombres, affichage par réseau.
assert.deepStrictEqual(A.publier.lireChiffres("1200 45 12"), { vues: 1200, reactions: 45, clics: 12 }); assert.deepStrictEqual(A.publier.lireChiffres("1200;45;12"), { vues: 1200, reactions: 45, clics: 12 });
for (const faux of ["", "12 3", "a b c", "1 2 3 4", "-1 2 3", "1.5 2 3"]) assert.strictEqual(A.publier.lireChiffres(faux), null, "refusé : " + faux);
assert.deepStrictEqual(A.publier.chiffresTxt({ chiffres: { instagram: { le: "x", vues: 1240, jaime: 85 }, linkedin: { vues: 300, reactions: 4, clics: 0 } } }).map((t) => t.replace(/\s/g, " ")), ["Instagram : 1 240 vues · 85 j'aime", "LinkedIn : 300 vues · 4 réactions · 0 clics"]);
assert.deepStrictEqual(A.publier.chiffresTxt({}), []);
// rappels de renouvellement : rien sans date de fin ni à plus de 14 jours ; rappel à 14 jours et quand c'est dépassé
{ const n = Date.parse("2027-02-10T00:00:00Z"), d = (j) => ({ ok: true, expire_le: new Date(n + j * 864e5).toISOString() });
  assert.deepStrictEqual(A.publier.aRenouveler({ Meta: { ok: true, expire_le: null }, LinkedIn: d(13), TikTok: d(40), Autre: null }, n), [{ nom: "LinkedIn", j: 13 }]);
  assert.deepStrictEqual(A.publier.aRenouveler({ LinkedIn: d(-2) }, n), [{ nom: "LinkedIn", j: -2 }]); assert.deepStrictEqual(A.publier.aRenouveler(null, n), []); }
console.log("publier : OK (lot lu, 11 refus, gestes par état, file à la main, chiffres)");
