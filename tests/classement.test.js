// Test du classement des poules (app.js, b198). Lancer : node tests/classement.test.js
// Cas réel : NF3 poule H, résultats au 22/11/2026 (table ffbb_rencontres).
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const bloc = nom => { const i = src.indexOf("\nfunction " + nom + "("); assert.ok(i >= 0, nom + " introuvable"); return src.slice(i, src.indexOf("\nfunction ", i + 1)); };
const fn = nom => eval("(" + bloc(nom).trim().replace(/\n(const|let|\/\*|\/\/)[\s\S]*$/, "") + ")");
const get = (r, k) => r[k] ?? "", cleanText = s => String(s || "");
const cltNorm_ = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
const cltSansDoublons_ = fn("cltSansDoublons_"), cltClasser_ = fn("cltClasser_");
const CLT = { lignes: null, cache: {} };
const classementMatch_ = fn("classementMatch_");

const SIG = "S.I. GRAFFENSTADEN - 1", CHA = "CHAMBERY LA MOTTE COGNIN BASKET SAVOIE - 1", SCH = "SCHIRRHEIN C.S.C.SN", DUT = "DUTTLENHEIM LC - 1",
  BNS = "BASKET NORD SUNDGAU", GEI = "GEISPOLSHEIM C.J.S. - 2", BCN = "IE - BASKET CLUB NORD ALSACE", TFB = "TERRES FROIDES BASKET",
  CRA = "IE - CTC CRAN PRINGY - EPAGNY - METZ-TESSY", WIT = "US WITTENHEIM", BER = "BERRWILLER/STAFFELFELDEN BC - 1", VDV = "VAL DE VILLE B.C.";
const R = [["2026-09-13", BNS, BER, 71, 57], ["2026-09-13", CHA, SIG, 58, 57], ["2026-09-13", GEI, SCH, 58, 66], ["2026-09-13", CRA, BCN, 61, 74], ["2026-09-13", WIT, DUT, 58, 55], ["2026-09-13", VDV, TFB, 63, 65],
  ["2026-09-19", BCN, WIT, 71, 59], ["2026-09-19", SIG, BNS, 66, 55], ["2026-09-20", BER, VDV, 59, 49], ["2026-09-20", DUT, CHA, 62, 64], ["2026-09-20", SCH, CRA, 73, 54], ["2026-09-20", TFB, GEI, 54, 57],
  ["2026-09-27", BNS, DUT, 51, 58], ["2026-09-27", CHA, BCN, 65, 60], ["2026-09-27", GEI, BER, 58, 53], ["2026-09-27", CRA, TFB, 45, 49], ["2026-09-27", WIT, SCH, 56, 64], ["2026-09-27", VDV, SIG, 61, 85],
  ["2026-10-03", SIG, GEI, 77, 45], ["2026-10-04", BER, CRA, 43, 46], ["2026-10-04", DUT, VDV, 84, 62], ["2026-10-04", BCN, BNS, 61, 65], ["2026-10-04", SCH, CHA, 49, 62], ["2026-10-04", TFB, WIT, 73, 49],
  ["2026-10-10", CHA, TFB, 57, 61], ["2026-10-11", BNS, SCH, 69, 78], ["2026-10-11", GEI, DUT, 70, 73], ["2026-10-11", CRA, SIG, 38, 52], ["2026-10-11", WIT, BER, 72, 58], ["2026-10-11", VDV, BCN, 57, 74],
  ["2026-10-16", BCN, GEI, 67, 69], ["2026-10-24", SIG, WIT, 66, 49], ["2026-10-25", DUT, CRA, 70, 36], ["2026-10-25", SCH, VDV, 71, 64], ["2026-10-25", TFB, BNS, 60, 69], ["2026-10-31", SIG, BER, 67, 48],
  ["2026-11-01", CHA, BNS, 73, 53], ["2026-11-01", DUT, TFB, 79, 51], ["2026-11-01", BCN, SCH, 65, 77], ["2026-11-01", CRA, GEI, 51, 58], ["2026-11-01", WIT, VDV, 54, 65], ["2026-11-08", BNS, CRA, 66, 51],
  ["2026-11-08", BER, BCN, 45, 70], ["2026-11-08", GEI, WIT, 89, 48], ["2026-11-08", SCH, DUT, 62, 60], ["2026-11-08", TFB, SIG, 52, 72], ["2026-11-08", VDV, CHA, 72, 79], ["2026-11-14", SIG, SCH, 68, 65],
  ["2026-11-15", BNS, VDV, 79, 52], ["2026-11-15", BER, TFB, 68, 59], ["2026-11-15", CHA, GEI, 81, 78], ["2026-11-15", BCN, DUT, 59, 68], ["2026-11-15", CRA, WIT, 59, 52], ["2026-11-22", BER, CHA, 62, 69]];
const ligne = ([date, e1, e2, s1, s2], source, maj) => ({ date, competition: "nf3", equipe1: e1, equipe2: e2, score1: String(s1), score2: String(s2), joue: true, maj, source });

// 1) Deux sources : chaque rencontre d'avant le 16/11 était présente deux fois (bug signalé le 03/12/2026).
const brut = [...R.map(r => ligne(r, "nouvelle", "2026-11-30T15:00:00Z")), ...R.filter(r => r[0] < "2026-11-16").map(r => ligne(r, "ancienne", "2026-11-16T12:00:00Z"))];
const net = cltSansDoublons_(brut);
assert.strictEqual(net.length, R.length, "une rencontre en double n'est gardée qu'une fois");
assert.ok(net.every(r => r.source === "nouvelle"), "la ligne la plus récente l'emporte");
const corrige = cltSansDoublons_([ligne(["2026-10-11", GEI, DUT, 70, 73], "nouvelle", "2026-11-30"), ligne(["2026-10-11", GEI, DUT, 71, 73], "ancienne", "2026-11-16")]);
assert.strictEqual(corrige.length, 1); assert.strictEqual(corrige[0].score1, "70", "score corrigé par la source la plus récente");

CLT.lignes = net.map(r => [r.date, r.competition.toUpperCase(), r.equipe1, r.equipe2, r.score1, r.score2, 1]);
const match = { UID: "nf3-h-29-11", "Code compétition": "NF3", Recevant: "Duttlenheim LC - 1", "Visiteur / événement": "S.I. Graffenstaden - 1", _format: "5x5", _date: new Date("2026-11-29T12:00:00") };
const c = classementMatch_(match);
assert.ok(c, "classement trouvé");
assert.strictEqual(c.taille, 12, "12 équipes dans la poule");
const T = Object.fromEntries(c.tableau.map(t => [t.nom, t]));
assert.strictEqual(T[SIG].j, 9, "SIG : 9 matchs (l'app en affichait 18)");
assert.strictEqual(T[SIG].pts, 17, "SIG : 17 pts (l'app en affichait 34)");

// 2) Départage FFBB : à égalité de points, d'abord les rencontres entre les équipes à égalité.
assert.deepStrictEqual(c.tableau.map(t => t.nom), [CHA, SIG, SCH, DUT, BNS, GEI, BCN, TFB, CRA, WIT, BER, VDV],
  "ordre FFBB : Chambéry devant SIG (victoire 58-57), puis à 11 pts Cran-Pringy, Wittenheim, Berrwiller (rencontres entre elles)");
assert.strictEqual(c.rec.pos, 4, "Duttlenheim 4e"); assert.strictEqual(c.vis.pos, 2, "SIG 2e");

// 3) Pas de rencontre entre les équipes à égalité : différence générale (BNS +22 devant Geispolsheim +12).
assert.ok(T[BNS].pos < T[GEI].pos);

// 4) Nombre de rencontres entre elles différent : critères « entre elles » sautés, différence générale.
const st = n => ({ nom: n, pts: 0, pp: 0, pc: 0 });
const S = { A: st("A"), B: st("B"), C: st("C") }, M = [];
const joue = (a, b, s1, s2) => { M.push({ a, b, s1, s2, forfait: false }); S[a].pp += s1; S[a].pc += s2; S[b].pp += s2; S[b].pc += s1; const [W, P] = s1 > s2 ? [a, b] : [b, a]; S[W].pts += 2; S[P].pts += 1; };
joue("A", "B", 60, 59); S.C.pts = 3; S.C.pp = 200; S.C.pc = 100; S.A.pts = 3; S.B.pts = 3;   // A-B se sont joués, C n'a joué ni A ni B
assert.deepStrictEqual(cltClasser_(S, M).map(t => t.nom), ["C", "A", "B"], "C ne joue pas A ni B : différence générale (C +100)");

// 5) Forfait (20-0) : 0 point au perdant, et la rencontre compte dans le départage.
CLT.cache = {};
CLT.lignes = [["2026-10-01", "DM3", "XXX", "YYY", "20", "0", 1], ["2026-10-08", "DM3", "YYY", "ZZZ", "60", "50", 1]];
const f = classementMatch_({ UID: "forfait", "Code compétition": "DM3", Recevant: "XXX", "Visiteur / événement": "ZZZ", _format: "5x5", _date: new Date("2026-12-01T12:00:00") });
const TF = Object.fromEntries(f.tableau.map(t => [t.nom, t]));
assert.strictEqual(TF.YYY.pts, 2, "YYY : 0 pt pour le forfait + 2 pts pour sa victoire");
assert.deepStrictEqual(f.tableau.map(t => t.nom), ["XXX", "YYY", "ZZZ"], "XXX et YYY à 2 pts : XXX a gagné leur rencontre");

// 6) Plusieurs phases : la phase où les deux équipes se rencontrent ce jour-là est choisie.
CLT.cache = {};
CLT.lignes = [["2026-10-01", "DMU13", "AAA", "BBB", "50", "40", 1], ["2026-10-08", "DMU13", "BBB", "CCC", "50", "40", 1],
  ["2026-12-05", "DMU13-P2", "AAA", "DDD", "", "", 0], ["2026-11-28", "DMU13-P2", "DDD", "EEE", "55", "45", 1], ["2026-11-29", "DMU13-P2", "AAA", "EEE", "61", "60", 1]];
const p2 = classementMatch_({ UID: "p2", "Code compétition": "DMU13", Recevant: "AAA", "Visiteur / événement": "DDD", _format: "5x5", _date: new Date("2026-12-05T12:00:00") });
assert.strictEqual(p2.slug, "DMU13-P2", "match de phase 2 : classement de la phase 2");

console.log("OK classement : doublons retirés, départage FFBB, phases (" + c.tableau.length + " équipes)");
