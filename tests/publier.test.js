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
assert.ok(["a_valider", "validee", "refusee", "erreur"].every((e) => GESTES[e].includes("modifier")), "une publication se modifie ici tant qu'elle n'est pas partie");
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
// 26/12 — ce qui va arriver à chaque publication, dit honnêtement ; vidéo et IA jamais annoncées « toutes seules »
{ const { suite, reseaux } = A.publier, now = Date.parse("2027-01-12T10:00:00Z"), R = { cle_meta: { ok: true } }, d = (o) => Object.assign({ etat: "validee", format: "image", medias: [{ url: "https://x/a.jpg" }], reseaux: ["instagram"], prevue_le: "2027-01-12T11:00:00Z" }, o), t = (o, e) => suite(d(o), Object.assign({ R, pubs: [] }, e), now);
  assert.match(t({})[0], /^Partira seule le .* sur Instagram\.$/); assert.match(t({ prevue_le: "2027-01-12T09:55:00Z" })[0], /dans les 5 minutes/); assert.match(t({ prevue_le: "2027-01-12T09:00:00Z" })[0], /toujours pas partie/);
  assert.match(t({ format: "video" })[0], /Ne partira pas seule/); assert.match(t({ contenu_ia: true })[0], /Ne partira pas seule/); assert.match(t({}, { suspendu: true })[0], /suspendu/); assert.match(t({}, { R: {} })[0], /clé Meta/); assert.match(t({}, { arret: true })[0], /arrêté/);
  assert.match(t({ medias: [{ url: "https://x/a.png" }] })[0], /refuse le PNG/); assert.match(t({ reseaux: ["instagram", "linkedin"] })[0], /LinkedIn : à poser à la main/); assert.match(t({ etat: "a_valider", format: "video" })[0], /à poser à la main/); assert.match(t({ etat: "a_valider" }, { suspendu: true })[0], /elle attendra : l'envoi est suspendu/); assert.match(t({ etat: "a_valider" })[0], /Validée, elle partira seule le/);
  assert.match(t({ etat: "publiee", id_instagram: "1", erreur: "À programmer à la main : Facebook" })[0], /Partie sur Instagram\. À programmer à la main : Facebook/);
  assert.strictEqual(reseaux(R, []).instagram.t, "relié, mais jamais essayé pour de vrai"); assert.strictEqual(reseaux(R, [{ id_instagram: "1" }]).facebook.t, "relié, mais jamais essayé pour de vrai"); assert.strictEqual(reseaux({ cle_meta: { ok: true }, cle_linkedin: { ok: true }, li_auteur: "urn:li:person:x" }, []).linkedin.auto, false, "jamais le profil personnel"); assert.strictEqual(reseaux({ cle_meta: { ok: true }, cle_linkedin: { ok: true }, li_auteur: "urn:li:organization:12" }, []).linkedin.auto, true);
  const file = (o, auto) => fileMain([d(Object.assign({ id: 1 }, o))], false, auto).map((l) => l.reseau); assert.deepStrictEqual(file({ format: "video", etat: "erreur", reseaux: ["instagram", "facebook"] }), ["instagram", "facebook"], "vidéo : tout à la main, même après le refus du serveur");
  assert.deepStrictEqual(file({ etat: "publiee", id_instagram: "1", reseaux: ["instagram", "facebook"], erreur: "À programmer à la main : Facebook" }), ["facebook"]); assert.deepStrictEqual(file({ etat: "publiee", id_linkedin: "1", reseaux: ["linkedin"] }), [], "déjà parti"); assert.deepStrictEqual(file({ etat: "erreur", reseaux: ["instagram"] }), []); }
// 27/12 — chaque défaut dit comment le corriger ; rien d'inventé quand tout va bien ou quand tout est à la main
{ const { defauts } = A.publier, p = (o) => Object.assign({ etat: "a_valider", format: "image", legende: "Texte", hashtags: "", medias: [{ url: "https://x/a.jpg" }], reseaux: ["instagram", "facebook"] }, o), t = (o) => defauts(p(o)).map((x) => x.t);
  assert.deepStrictEqual(t({}), []); assert.match(t({ medias: [{ url: "https://x/a.png" }] })[0], /Instagram refuse le PNG\. Tant qu'Instagram refuse/); assert.deepStrictEqual(t({ medias: [{ url: "https://x/a.png" }], reseaux: ["facebook"] }), []); assert.deepStrictEqual(t({ medias: [{ url: "https://x/a.png" }], etat: "publiee" }), []);
  assert.match(t({ legende: "x".repeat(2199) })[0], /2 200/); assert.deepStrictEqual(t({ legende: "x".repeat(2190) }), []);
  const e = (erreur) => defauts(p({ etat: "erreur", erreur })); assert.match(e("The image aspect ratio is not supported")[0].t, /proportions/); assert.match(e("Error validating access token")[0].t, /clé/); assert.match(e("Envoi interrompu")[0].faire, /Regarde sur Instagram/); assert.match(e("Raison inconnue 42")[0].t, /inconnue 42/); assert.match(e("")[0].faire, /Réessayer/);
  assert.ok(e("Instagram : media download failed").every((x) => x.t && x.faire)); assert.deepStrictEqual(defauts(p({ etat: "erreur", erreur: "À poser à la main", contenu_ia: true })), [], "tout à la main : la carte le dit déjà"); }
console.log("publier : OK (lot lu, 11 refus, gestes par état, file à la main, suite de chaque publication, chiffres)");
