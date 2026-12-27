/* Communication (b281) : chiffres de la page Ads, sans navigateur. Chiffres inventés. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
global.window = { RT_ADMIN_PAGES: [] }; global.document = { addEventListener() {} }; global.localStorage = { getItem: () => null, setItem() {} };
(0, eval)(fs.readFileSync(path.join(__dirname, "..", "admin-comm.js"), "utf8"));
const A = { SECTIONS: {}, rendus: {}, $: () => ({}), esc: String, badge: String, toast() {}, confirmer: async () => true, evolution: (v, a, q) => (v < a ? "moins que " : "plus que ") + q };
window.RT_ADMIN_PAGES.forEach((f) => f(A));
const c = A.comm.chiffresAds([{ budget: 100, depense: 80, impressions: 4000, clics: 100, resultats: 8 }, { budget: 50, depense: "20", impressions: 1000, clics: 0, resultats: 0 }, { budget: 30 }]);
assert.deepStrictEqual([c.n, c.budget, c.depense, c.impressions, c.clics, c.resultats], [3, 180, 100, 5000, 100, 8]);
assert.strictEqual(c.ctr, 2, "taux de clic : 100 clics sur 5 000 affichages"); assert.strictEqual(c.cpc, 1, "coût par clic : 100 € pour 100 clics"); assert.strictEqual(c.cpr, 12.5, "coût par résultat");
const vide = A.comm.chiffresAds([{ budget: 30, depense: 12 }]);
assert.deepStrictEqual([vide.ctr, vide.cpc, vide.cpr], [null, null, null], "aucun affichage, clic ni résultat : pas de rapport inventé (affiché « — »)");
assert.strictEqual(A.comm.chiffresAds([{ depense: -5, clics: "abc" }]).depense, 0, "valeur négative ou illisible : comptée zéro");
assert.deepStrictEqual(Object.keys(A.rendus).sort(), ["comclubs", "comm", "commails", "compubs"], "un seul planning ; E-mails est une page à part (entonnoir, écriture, résultats)");
// b282 — entonnoir des mails automatiques : chaque mail dans UNE étape, les mails « pour toi » dehors
const G = A.comm.entonnoirMails([{ id: "a", c: "mail", a: "futur inscrit", n: "Liste d'attente" }, { id: "b", c: "mail", a: "abonnés", n: "Fin d'essai" }, { id: "c", c: "mail", a: "client", n: "Commande confirmée" },
  { id: "d", c: "mail", a: "arbitres", n: "Bilan du mois" }, { id: "e", c: "mail", a: "toi", n: "Alertes" }, { id: "f", c: "notif", a: "arbitres", n: "Rappel" }, { id: "g", c: "mail", a: "anciens essais qui acceptent les offres", n: "Relance" }], (x) => (x.id === "b" ? "on" : "off"));
assert.deepStrictEqual(G.map((g) => [g.nom, g.L.map((x) => x.n)]), [["Accueillir", ["Liste d'attente"]], ["Abonner", ["Fin d'essai", "Relance"]], ["Vendre en boutique", ["Commande confirmée"]], ["Fidéliser", ["Bilan du mois"]]]);
assert.strictEqual(G[1].L[0].k, "on");
// 26/12 — campagnes lues toutes seules : la lecture remplace la saisie du même nom (même plateforme), garde son budget, et ne double rien
{ const { fusionner, conclusionAds, chiffresAds } = A.comm, eur = (v) => v.toFixed(2) + " €";
  const lue = (o) => Object.assign({ plateforme: "pub_meta", nom: "Rentrée 2026", depense: 80, impressions: 100, clics: 10, inscriptions: 8, etat: "active" }, o), S = [{ nom: "rentree  2026", plateforme: "pub_meta", budget: 100, depense: 5, saisie: true }, { nom: "Rentrée 2026", plateforme: "pub_google", depense: 7, saisie: true }];
  const T = fusionner([lue({})], S); assert.deepStrictEqual(T.map((x) => [x.plateforme, x.depense, x.budget, !!x.saisie]), [["pub_meta", 80, 100, false], ["pub_google", 7, undefined, true]]); assert.strictEqual(T[0].resultats, 8);
  assert.deepStrictEqual(fusionner([], S), S); assert.deepStrictEqual(fusionner(null, null), []);
  // une dépense sans inscriptions mesurées ne gonfle pas le coût par inscription ; inconnu reste inconnu
  const K = [{ nom: "A", depense: 50, resultats: 10 }, { nom: "B", depense: 30, resultats: 5 }, { nom: "C", depense: 1, resultats: 1 }, { nom: "D", depense: 500, resultats: null }], t = chiffresAds(K);
  assert.strictEqual(t.cpr, 81 / 16); assert.strictEqual(chiffresAds([{ depense: 3 }]).resultats, null); assert.strictEqual(chiffresAds([{ depense: 3, resultats: 0 }]).resultats, 0);
  assert.match(conclusionAds(K, t, null, "avant", eur)[0], /meilleure campagne : « A »/, "C a un meilleur coût mais une seule inscription : pas désignée");
  assert.deepStrictEqual(conclusionAds(K, t, { cpr: 9 }, "avant", eur)[1], "bien"); assert.deepStrictEqual(conclusionAds(K, t, { cpr: 2 }, "avant", eur)[1], "mal");
  assert.match(conclusionAds([K[3]], chiffresAds([K[3]]), null, "", eur)[0], /pas encore mesurées/); assert.match(conclusionAds([], chiffresAds([]), null, "", eur)[0], /Aucune publicité/); assert.match(conclusionAds([K[2]], chiffresAds([{ depense: 9, resultats: 0 }]), null, "", eur)[0], /aucune inscription/); }
// 26/12 — format d'un visuel par réseau, et heure de Paris
{ const { controler, verdict, forme, instantParis } = A.comm, f = (o) => Object.assign({ type: "image/jpeg", l: 1080, h: 1350, poids: 1e6, duree: 0 }, o), v = (o, x) => controler(f(o), x)[0];
  for (const x of ["instagram", "facebook", "linkedin", "tiktok"]) assert.strictEqual(v({}, x), "ok", x); assert.match(forme(f({})), /trop large pour une story/); assert.match(forme(f({ l: 1080, h: 1920 })), /story/);
  assert.strictEqual(v({ type: "image/png" }, "instagram"), "mal"); assert.strictEqual(v({ type: "image/png" }, "tiktok"), "mal"); assert.strictEqual(v({ type: "image/png" }, "linkedin"), "ok"); assert.match(controler(f({ h: 1920 }), "instagram")[1], /story/);
  assert.strictEqual(v({ l: 2160, h: 2700 }, "instagram"), "attention"); assert.strictEqual(v({ l: 1200, h: 400 }, "instagram"), "mal"); assert.strictEqual(v({ poids: 9 * 1048576 }, "instagram"), "mal"); assert.strictEqual(v({ poids: 5 * 1048576 }, "facebook"), "mal"); assert.strictEqual(v({ l: 8000, h: 8000 }, "linkedin"), "mal");
  assert.strictEqual(v({ type: "application/pdf" }, "facebook"), "mal"); assert.strictEqual(v({ l: 0, h: 0 }, "instagram"), "attention"); assert.strictEqual(v({ type: "video/mp4", l: 1080, h: 1920, duree: 2 }, "instagram"), "mal"); assert.strictEqual(v({ type: "video/mp4", l: 1080, h: 1920, duree: 20 }, "instagram"), "attention");
  assert.strictEqual(verdict([f({}), f({ type: "image/png" })], "instagram")[0], "mal", "le pire l'emporte"); assert.strictEqual(verdict([f({}), f({ type: "video/mp4" })], "facebook")[0], "mal"); assert.strictEqual(verdict(Array(11).fill(f({})), "instagram")[0], "mal");
  assert.strictEqual(instantParis("2027-01-12", "12:00"), "2027-01-12T11:00:00.000Z"); assert.strictEqual(instantParis("2027-07-12", "00:30"), "2027-07-11T22:30:00.000Z"); }
// 27/12 — clubs : la prochaine action de chaque fiche
{ const f = (o) => A.comm.prochaine(o, "2027-01-20"); assert.deepStrictEqual(f({ etat: "a_contacter" }), ["Lui écrire", "faire"]); assert.deepStrictEqual(f({ etat: "contacte", le: "2027-01-10" }), ["Attendre sa réponse jusqu'au 24 janvier", ""]);
  assert.deepStrictEqual(f({ etat: "contacte", le: "2027-01-06" }), ["Relancer, sans réponse depuis 14 jours", "retard"]); assert.match(f({ etat: "contacte", le: "2027-01-01", relances: 2 })[0], /Deux relances/); assert.deepStrictEqual(f({ etat: "contacte" }), ["Relancer", "retard"], "ancienne fiche sans date");
  assert.strictEqual(f({ etat: "repondu", le: "2027-01-19" })[1], "faire"); assert.strictEqual(f({ etat: "repondu", le: "2027-01-01" })[1], "retard"); assert.strictEqual(f({ etat: "relais" })[1], ""); assert.deepStrictEqual(f({ etat: "inconnu" })[0], "Lui écrire"); }
console.log("comm : OK (publicités lues et saisies, format des visuels, un seul planning)");
