// b288 — dossier fiscal de l'année civile (app.js). Lancer : node tests/dossier-fiscal.test.js
/* RÈGLES ET SOURCES (lues le 26/12/2026)
   - Date retenue = encaissement (virement : jour où il est inscrit au compte). BOFiP BOI-BNC-BASE-20-10-10, § 1 et 20 : https://bofip.impots.gouv.fr/bofip/6440-PGP.html
   - Impôt : exonération seulement si le total de l'année est INFÉRIEUR à 14,5 % du plafond. BOFiP BOI-BNC-CHAMP-10-40-10, § 60 : https://bofip.impots.gouv.fr/bofip/6458-PGP.html
     Seuil franchi : imposable dès le premier euro. Cour des comptes, rapport public 2011, p. 667 et 668.
   - Cotisations : seule la part au-dessus ; prévenir sa fédération ; liste des sommes à garder 3 ans : https://www.urssaf.fr/accueil/employeur/cotisations/base-forfaitaire-franchise-cotis/association-sportive.html
   - Frais de déplacement remboursés = recettes. BOFiP BOI-BNC-BASE-20-20, § 30 : https://bofip.impots.gouv.fr/bofip/4650-PGP.html
   - OTM : aucun texte officiel trouvé ne les nomme. L'app ne conclut pas pour eux. */
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const bloc = nom => { const i = src.indexOf("\nfunction " + nom + "("); assert.ok(i >= 0, nom + " introuvable"); return src.slice(i, src.indexOf("\n}\n", i) + 3); };
const seule = debut => { const i = src.indexOf(debut); assert.ok(i >= 0, debut); return src.slice(i, src.indexOf("\n", i)); };
const lib = new Function(`const window = {}, state = { allRows: [] }, get = (r, k) => r[k] ?? "", cleanText = s => String(s || "").trim(), toNumber = v => Number(v) || 0;
  const payeurAffiche_ = r => r.payeur || "cd", PAYEURS_LIB_ = { cd: "Comité", ligue: "Ligue", club: "Clubs" }, formatMoney = v => v.toFixed(2) + " €";
  ${["const PASS_ANNUEL_", "const PAYEURS_ORDRE_"].map(seule).join("\n")}
  const parseFrDate = s => { const m = /^(\\d\\d)\\/(\\d\\d)\\/(\\d{4})$/.exec(s); return m ? new Date(+m[3], m[2] - 1, +m[1]) : null; };
  ${seule("function round2(")}
  ${["paVersements_", "seuilArbitre_", "dossierFiscal_", "fiscalPhrase_"].map(bloc).join("")}
  return { state, seuilArbitre_, dossierFiscal_, fiscalPhrase_ };`)();
const jour = s => { const [j, m, a] = s.split("/").map(Number); return new Date(a, m - 1, j); };
// Match joué le `date`, `recu` reçu le `le` (sans `le` : reçu sans date)
const match = (date, montant, recu, le, plus) => Object.assign({ _isActive: true, _isPast: true, _format: "5x5", _role: "arbitre", _date: jour(date), _amount: montant, _encaisse: Math.min(recu, montant), _kmEff: 10, "Reçu recevant": recu, "Date reçu recevant": le || "" }, plus);
const dossier = (annee, ...rows) => { lib.state.allRows = rows; return lib.dossierFiscal_(annee); };

// Seuil : 14,5 % du plafond de l'année ; année absente = pas de seuil, jamais celui d'une autre année.
[[2024, 6723.36], [2025, 6829.5], [2026, 6968.7], [2027, 7090.5], [2031, null]].forEach(([a, s]) => assert.strictEqual(lib.seuilArbitre_(a), s, "seuil " + a));
assert.strictEqual(dossier(2031, match("05/01/2031", 50, 50, "10/01/2031")).etat, "inconnu");

// L'argent compte l'année où il est reçu, pas celle du match.
const decembre = match("20/12/2026", 100, 100, "11/01/2027");
let D = dossier(2026, decembre, match("15/12/2025", 40, 40, "10/01/2026"));
assert.deepStrictEqual([D.recu, D.attente, D.nbAttente, D.km], [40, 100, 1, 10], "2026 : reçu en janvier 2026, match de décembre 2026 encore dû au 31/12");
D = dossier(2027, decembre); assert.deepStrictEqual([D.recu, D.attente, D.km], [100, 0, 0], "2027 : le virement de janvier");
// 31 décembre et 1er janvier.
assert.strictEqual(dossier(2026, match("01/12/2026", 30, 30, "31/12/2026"), match("01/12/2026", 30, 30, "01/01/2027")).recu, 30);

// Deux clubs qui paient à cheval sur deux années.
const partage = match("19/12/2026", 310, 155, "19/12/2026", { payeur: "club", _encaisse: 310, "Reçu visiteur": 155, "Date reçu visiteur": "05/01/2027", Recevant: "REIMS", "Visiteur / événement": "SIG" });
D = dossier(2026, partage); assert.deepStrictEqual([D.recu, D.attente, D.lignes[0].payeur], [155, 155, "REIMS"]);
D = dossier(2027, partage); assert.deepStrictEqual([D.recu, D.lignes[0].payeur], [155, "SIG"]);

// Reçu sans date : à part, jamais dans le total ni dans « pas encore reçu ».
D = dossier(2026, match("10/10/2026", 60, 60)); assert.deepStrictEqual([D.recu, D.sansDate, D.nbSansDate, D.attente], [0, 60, 1, 0]);
D = dossier(2026, match("20/12/2026", 60, 60, "", { "Date attendue": "11/01/2027" })); assert.deepStrictEqual([D.sansDate, D.attente], [0, 60], "sans date, prévu en janvier : supposé reçu l'année suivante");
assert.strictEqual(dossier(2027, match("20/12/2026", 60, 60, "", { "Date attendue": "11/01/2027" })).sansDate, 60);

// Ne comptent pas : bénévolat, annulé, alerte, match à venir.
D = dossier(2026, match("10/10/2026", 0, 0, "", { _benevole: true }), match("10/10/2026", 50, 50, "12/10/2026", { _isActive: false }), match("10/10/2026", 50, 50, "12/10/2026", { _format: "Alerte" }), match("30/12/2026", 50, 0, "", { _isPast: false }));
assert.deepStrictEqual([D.recu, D.attente, D.km, D.etat], [0, 0, 0, "vide"]);

// Position par rapport au seuil. « Inférieur » : pile au seuil, l'exonération d'impôt tombe.
const recu = (m, plus) => match("10/10/2026", m, m, "12/10/2026", plus), etat = (...r) => dossier(2026, ...r).etat, otm = { _role: "otm" };
assert.strictEqual(etat(recu(5000)), "sous"); assert.strictEqual(etat(recu(5574.96)), "proche"); assert.strictEqual(etat(recu(6968.69)), "proche"); assert.strictEqual(etat(recu(6968.7)), "dessus");
assert.strictEqual(etat(recu(6000), match("10/10/2026", 1000, 1000)), "incertain", "paiements sans date");
assert.strictEqual(etat(recu(6000), recu(1000, otm)), "incertain", "arbitre + OTM"); assert.strictEqual(etat(recu(9000, otm)), "otm", "OTM seul : jamais de conclusion");
D = dossier(2026, recu(100), recu(30, otm)); assert.deepStrictEqual([D.arbitre, D.otm, D.recu, D.etat], [100, 30, 130, "sous"]);

// Textes : dépassement = impôt sur tout, cotisations sur la part au-dessus ; OTM = pas de promesse d'exonération.
const phrase = (...r) => lib.fiscalPhrase_(dossier(2026, ...r)).join(" ");
assert.ok(/dès le premier euro/.test(phrase(recu(8000))) && /seule la part au-dessus/.test(phrase(recu(8000))));
assert.ok(!/exonér/.test(phrase(recu(100, otm)))); assert.ok(/ne dit si ce seuil vaut pour les OTM/.test(phrase(recu(100), recu(30, otm))));
// Aucun numéro de case dans le code du dossier.
assert.ok(!/\bcase \d|\b\d[A-Z]{2}\b/.test(src.slice(src.indexOf("DOSSIER FISCAL"), src.indexOf("function exportTotals("))));
console.log("dossier fiscal : OK");
