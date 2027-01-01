// Test du rapprochement « J'ai reçu un virement » et de l'historique annulable (app.js, b181). Lancer : node tests/virement.test.js
// Cas réel du 25/11/2026 (montants de l'app) : virement de la Ligue, 7 matchs prévus par son calendrier.
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
// une fonction = de « function nom( » jusqu'à la fonction suivante (certaines tiennent sur une ligne)
const bloc = nom => { const i = src.indexOf("\nfunction " + nom + "("); assert.ok(i >= 0, nom + " introuvable"); return src.slice(i, src.indexOf("\nfunction ", i + 1)); };
const fn = nom => eval("(" + bloc(nom).trim().replace(/\n(const|let|\/\*|\/\/)[\s\S]*$/, "") + ")");
const get = (r, k) => r[k] ?? "", toNumber = v => Number(String(v).replace(",", ".")) || 0, cleanText = s => String(s || "");
const parseFrDate = fn("parseFrDate"), rbFmtDate_ = d => d.toLocaleDateString("fr-FR"), rbClasse_ = r => r._cls || "ligue", Profil = {};
const VIR_PAYEURS_ = { cd: "Comité départemental", ligue: "Ligue régionale", ffbb: "FFBB", club: "Club" };
const BENEVOLE = "Bénévole", normaliserRecherche = s => String(s).toLowerCase(), codeCompetition = r => r["Code compétition"], paiementRegime_ = fn("paiementRegime_"), echPrevue_ = fn("echPrevue_");
const virCote_ = fn("virCote_"), virCle_ = fn("virCle_"), virAttCoteC_ = fn("virAttCoteC_"), virRecuCoteC_ = fn("virRecuCoteC_");
const virDejaRecu_ = fn("virDejaRecu_"), virDuC_ = fn("virDuC_"), virCandidats_ = fn("virCandidats_"), virTaux_ = fn("virTaux_"), virEstime_ = fn("virEstime_"),
  virLieu_ = fn("virLieu_"), virExplique_ = fn("virExplique_"), virSelection_ = fn("virSelection_"), virChercher_ = fn("virChercher_"), virGroupes_ = fn("virGroupes_"), virParts_ = fn("virParts_");
const M = [["1504", "2026-10-03", "PNF", 69, "25/11/2026"], ["2010", "2026-10-03", "RM2", 69, "25/11/2026"], ["2533", "2026-10-10", "RF2", 62.6, "25/11/2026"], ["2050", "2026-10-17", "RM2", 61.8, "25/11/2026"],
  ["181111", "2026-10-21", "CPE", 84.2, "25/11/2026"], ["1529", "2026-11-07", "PNF", 53, "25/11/2026"], ["1535", "2026-11-14", "PNF", 49, "25/11/2026"],
  ["2106", "2026-11-21", "RM2", 61.8, "11/01/2027"], ["21034", "2026-11-22", "RMU21", 61.8, "11/01/2027"]];
var state = { allRows: M.map(([u, d, c, t, a]) => ({ UID: u, "Code compétition": c, "Indemnité totale": t, "Statut paiement": "À recevoir", "Date attendue": a, _isActive: true, _format: "5x5", _date: new Date(d + "T12:00:00"), _reste: t })) };
const jour = new Date("2026-11-25T23:59:59"), cands = virCandidats_("ligue", jour);
const choix = m => [...virSelection_(cands, m, jour).sel].sort();
const prevus = ["1504", "1529", "1535", "181111", "2010", "2050", "2533"];
assert.deepStrictEqual(choix(448.6), prevus, "total exact : les 7 matchs prévus");
assert.deepStrictEqual(choix(378.8), prevus, "pas de total exact : les matchs prévus, jamais le RM2 du 21/11 payable en janvier");
assert.ok(!choix(123.6).includes("2106"), "jamais un match pas encore dû quand le payeur a annoncé ses matchs");
assert.deepStrictEqual(choix(130.6), [], "montant trop loin des matchs prévus : rien de coché");
assert.deepStrictEqual(choix(69), ["1504"], "un seul match");
// Virement réel reçu le 25/11 : 440,60 € (8 € de moins que les 7 convocations). Les 7 bons matchs, jamais ceux payables en janvier.
assert.deepStrictEqual(choix(440.6), prevus, "440,60 € : les 7 matchs prévus (la version b177 prenait le RM2 du 21/11 et le RMU21 du 22/11)");
{ const sel = cands.filter(r => prevus.includes(r.UID)), uids = sel.map(r => r.UID), du = new Map(sel.map(r => [r.UID, virDuC_(r)]));
  const somme = p => p.reduce((a, b) => a + b, 0);
  const choisi = virParts_(uids, du, 44060, "181111");
  assert.strictEqual(somme(choisi), 44060, "la somme des parts = le virement");
  assert.strictEqual(choisi[uids.indexOf("181111")], 8420 - 800, "l'écart va sur le match désigné");
  assert.ok(uids.filter(u => u !== "181111").every(u => choisi[uids.indexOf(u)] === du.get(u)), "les autres reçoivent leur dû");
  const inconnu = virParts_(uids, du, 44060, "");
  assert.strictEqual(somme(inconnu), 44060, "sans choix : la somme reste exacte");
  assert.strictEqual(somme(virParts_(uids, du, 44060, "1535")), 44060);
  assert.strictEqual(virParts_(["1535"], new Map([["1535", 4900]]), 4000, "1535")[0], 4000, "écart plus petit que le dû : ok");
  assert.strictEqual(somme(virParts_(uids, du, 10000, "1535")), 10000, "écart plus grand que le dû du match choisi : règle d'avant, somme exacte"); }

// Historique : un virement = payeur + date ; montant total ; le plus récent d'abord
const recu = (uid, montant, date) => Object.assign(state.allRows.find(r => r.UID === uid), { "Statut paiement": "Reçu", "Reçu recevant": montant, "Mode recevant": "Virement", "Date reçu recevant": date });
["1504", "2050", "181111", "1529", "1535", "2106"].forEach(u => recu(u, state.allRows.find(r => r.UID === u)["Indemnité totale"], "25/11/2026"));
recu("2533", 62.6, "2026-10-30");
const G = virGroupes_();
assert.strictEqual(G.length, 2);
assert.strictEqual(G[0].date, "25/11/2026"); assert.strictEqual(G[0].total, 37880); assert.strictEqual(G[0].matchs.length, 6);
assert.strictEqual(G[1].date, "30/10/2026", "date au format AAAA-MM-JJ lue aussi");
state.allRows.find(r => r.UID === "2533")["Mode recevant"] = "Espèces";
assert.strictEqual(virGroupes_().length, 1, "un paiement en espèces n'est pas un virement");

// b199 — tous les matchs en attente sont déjà dus et le virement a un écart : les matchs annoncés pour cette date sont cochés
// (avant : rien n'était coché, car l'étape « matchs annoncés » n'était tentée que s'il restait des matchs pas encore dus).
state.allRows = [["A1", "2026-10-03", "RM2", 69], ["A2", "2026-10-10", "RF2", 62.6], ["A3", "2026-11-07", "PNF", 53]].map(([u, d, c, t]) => ({ UID: u, "Code compétition": c, "Indemnité totale": t, "Statut paiement": "À recevoir", "Date attendue": "25/11/2026", _isActive: true, _format: "5x5", _date: new Date(d + "T12:00:00"), _reste: t }));
const tousDus = virCandidats_("ligue", jour);
assert.deepStrictEqual([...virSelection_(tousDus, 184.6, jour).sel].sort(), ["A1", "A2", "A3"], "total exact");
const ecart = virSelection_(tousDus, 176.6, jour);
assert.deepStrictEqual([...ecart.sel].sort(), ["A1", "A2", "A3"], "8 € de moins : les 3 matchs annoncés sont cochés, l'écart est affiché");
assert.ok(ecart.prevus, "signalé comme « matchs annoncés »");
assert.deepStrictEqual([...virSelection_(tousDus, 40, jour).sel], [], "montant trop loin : rien de coché");
// b199 — 2e virement de même montant : le match encore en attente est choisi, pas celui déjà payé 9 jours plus tôt.
state.allRows = [["C1", "2026-10-03", "DM3", 45, "Reçu", "25/11/2026"], ["C2", "2026-10-10", "DM3", 45, "À recevoir", ""]].map(([u, d, c, t, s, dr]) => ({ UID: u, "Code compétition": c, "Indemnité totale": t, "Statut paiement": s, "Date reçu recevant": dr, "Date attendue": "11/11/2026", _isActive: true, _format: "5x5", _date: new Date(d + "T12:00:00"), _reste: s === "Reçu" ? 0 : t, _cls: "cd" }));
const jour2 = new Date("2026-12-04T23:59:59");
assert.deepStrictEqual([...virSelection_(virCandidats_("cd", jour2), 45, jour2).sel], ["C2"], "le match en attente, pas le match déjà reçu");
console.log("virement : OK (rapprochement sur le cas réel du 25/11, historique, écart quand tout est dû, 2e virement identique)");

// b211 — virement d'un club : CF Jeunes payé à parts égales, chaque club ne paie que SA moitié.
{
  const cf = { UID: "CFJ1", _cls: "club", "Code compétition": "NFU18", "Indemnité totale": 75.2, "Attendu recevant": 37.6, "Attendu visiteur": 37.6, Recevant: "SIG", "Visiteur / événement": "TEMPLEUVE",
    "Statut paiement": "À recevoir", _isActive: true, _format: "5x5", _date: new Date("2026-11-15T12:00:00"), _reste: 75.2 };
  const coupe = { UID: "CPE1", _cls: "club", "Code compétition": "CPE", "Indemnité totale": 44.4, Recevant: "FURDENHEIM", "Statut paiement": "À recevoir", _isActive: true, _format: "5x5", _date: new Date("2026-11-20T12:00:00"), _reste: 44.4 };
  state.allRows = [cf, coupe];
  const c = virCandidats_("club", new Date("2026-12-01T23:59:59"));
  assert.deepStrictEqual(c.map(virCle_), ["CFJ1|recevant", "CFJ1|visiteur", "CPE1|recevant"], "CF Jeunes : une ligne par club ; coupe : le recevant seul paie tout");
  assert.deepStrictEqual(c.map(virDuC_), [3760, 3760, 4440], "chaque club doit sa moitié, le recevant de la coupe doit tout");
  const sel = [...virSelection_(c, 37.6, new Date("2026-12-01T23:59:59")).sel];
  assert.strictEqual(sel.length, 1, "37,60 € : une seule moitié cochée, jamais le match entier");
  // la part du recevant déjà reçue : il ne reste que celle du visiteur
  cf["Reçu recevant"] = 37.6; cf["Mode recevant"] = "Virement"; cf["Date reçu recevant"] = "20/11/2026";
  const c2 = virCandidats_("club", new Date("2026-12-15T23:59:59")).map(virCle_);
  assert.ok(c2.includes("CFJ1|visiteur") && !c2.includes("CFJ1|recevant"), "après le virement du recevant, seul le visiteur reste à payer");
  // historique : le virement du club recevant est retrouvé, avec sa part seulement
  const g = virGroupes_().find(x => x.cls === "club");
  assert.ok(g && g.total === 3760 && g.matchs[0].__cote === "recevant", "historique : 37,60 € du club recevant");
}
console.log("virement (clubs) : OK");
// b307 — « Virements attendus » : la période officielle payée par chaque virement (pas les dates du premier et du dernier match), et les mots devant la date.
var echJour_ = fn("echJour_");
{ const echMot_ = fn("echMot_"), per = fn("echPeriode_"), J = d => new Date(d + "T12:00:00"), R = (...l) => l.map(d => ({ _date: J(d) })), t = d => new Date(d + "T00:00:00").getTime();
  const P = { "2026/2027": { cd67: [["30/11/2026", "31/12/2026", "11/01/2027"]], lrgeb: [["01/09/2026", "15/11/2026", "25/11/2026"], ["16/11/2026", "20/12/2026", "11/01/2027"]], lrgeb_marge_jours: 7 } };
  assert.strictEqual(per("ligue", t("2026-11-25"), R("2026-10-03", "2026-11-14"), P, "lrgeb"), "2 matchs, période du 1er sept. au 15 nov.");
  assert.strictEqual(per("ligue", t("2027-01-11"), R("2026-11-21", "2026-12-20"), P, "lrgeb"), "2 matchs, période du 16 nov. au 20 déc.");   // dernier jour compris
  assert.strictEqual(per("cd", t("2027-01-11"), R("2026-12-02"), P, "cd67"), "1 match, période du 30 nov. au 31 déc.");
  assert.strictEqual(per("cd", t("2027-01-11"), R("2026-12-02"), P, "cd68"), "1 match", "comité sans calendrier : aucune période inventée");
  assert.strictEqual(per("ligue", t("2027-01-12"), R("2026-12-05"), P, "lrgeb"), "1 match", "date modifiée à la main : aucune période inventée");
  assert.strictEqual(per("ligue", t("2026-11-25"), R("2026-10-03"), null, "lrgeb"), "1 match"); assert.strictEqual(per("cd", 0, [{}], P, "cd67"), "1 match");
  assert.strictEqual(per("ffbb", 0, R("2026-11-29"), P, ""), "1 match de novembre"); assert.strictEqual(per("ffbb", 0, R("2026-10-04"), P, ""), "1 match d'octobre");
  assert.strictEqual(per("cfj", 0, R("2026-12-06"), P, ""), "1 match, le 6 déc.");
  assert.deepStrictEqual(["cd", "ligue", "ffbb", "cfj", "club"].map(echMot_), ["", "à partir du ", "à partir du ", "d'ici le ", "d'ici le "]); }
// b307 — « prochain gros virement » : ni un retard, ni un jour passé, ni un petit virement qui tombe avant ; les virements du même jour s'ajoutent.
{ const T = d => +new Date(d + "T00:00:00"), L = [["2026-11-25", 448.6, 1], ["2026-12-15", 900], ["2027-01-05", 103.2], ["2027-01-11", 327.4], ["2027-01-11", 216.4], ["2027-02-10", 121.2]].map(([d, v, r]) => ({ t: T(d), v, ret: !!r })), gros = fn("echGros_");
  const g = gros(L, T("2027-01-01")); assert.deepStrictEqual([g.t, Math.round(g.v * 100), g.l.length], [T("2027-01-11"), 54380, 2]);
  assert.strictEqual(gros(L, T("2027-01-11")).t, T("2027-01-11"), "le jour même compte encore"); assert.strictEqual(gros(L, T("2027-01-12")).v, 121.2);
  assert.strictEqual(gros(L, T("2027-03-01")), null); assert.strictEqual(gros([], 0), null); }

// b306 — Fédération : virement à partir du 15 du mois suivant (relevé réel : matchs de novembre, 106,40 €, « virement à partir du 15/12/2026 »),
// pas à la fin du mois. En retard seulement après la fin de ce mois. Les autres payeurs gardent leur date.
var payeurAffiche_ = fn("payeurAffiche_"), paVersements_ = () => [];
var RealDate = Date, le = iso => { global.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [iso + "T10:00:00"])); } static now() { return new RealDate(iso + "T10:00:00").getTime(); } }; };
var paiementEnRetard = fn("paiementEnRetard"), moisPaiementsData_ = fn("moisPaiementsData_"), echMot_ = fn("echMot_"), echeancesChips_ = fn("echeancesChips_"), formatMoney = v => v + " €", escapeHtml = s => s;
{ const m = { UID: "F1", _cls: "ffbb", "Régime": "federation", "Date attendue": "31/12/2026", "Date paiement": "15/12/2026", "Indemnité totale": 106.4, "Statut paiement": "À recevoir", _isActive: true, _format: "5x5", _reste: 106.4, _encaisse: 0, _season: "2026/2027", _date: new Date("2026-11-29T12:00:00") };
  assert.strictEqual(rbFmtDate_(echPrevue_(m)), "15/12/2026"); assert.strictEqual(rbFmtDate_(echPrevue_({ ...m, "Régime": "region", "Date attendue": "25/11/2026" })), "25/11/2026"); assert.strictEqual(echPrevue_({}), null);
  state.allRows = [m]; const puce = iso => { le(iso); const d = moisPaiementsData_(), h = echeancesChips_(d.par.ffbb, d); global.Date = RealDate; return h; };
  assert.ok(/Ce mois-ci : 106.4 € · à partir du 15 déc\.</.test(puce("2026-12-10")), puce("2026-12-10"));
  assert.ok(/à partir du 15 déc\., pas encore noté</.test(puce("2026-12-30")) && !/mp-chip--ret/.test(puce("2026-12-30")), "après le 15 : signalé, pas en retard");
  assert.ok(/mp-chip--ret/.test(puce("2027-01-02")), "passé la fin du mois : en retard"); }
