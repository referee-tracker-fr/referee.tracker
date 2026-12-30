/* Carte de France de la console (admin-carte.js), sans navigateur. Personnes inventées. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), lire = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
global.window = { RT_ADMIN_PAGES: [] };
for (const f of ["vendor/france.js", "vendor/france-om.js", "admin-carte.js"]) (0, eval)(lire(f));
const A = { SECTIONS: {}, rendus: {}, esc: String }; window.RT_ADMIN_PAGES.forEach((f) => f(A)); const { depDe, parDep, parContact, pas } = A.carte;

// Tous les comités que l'app propose ont leur place sur la carte ; le reste n'est jamais deviné.
const T = /const RT_TERRITOIRES_ = (\[[\s\S]*?\n\]);/.exec(lire("rt-auth.js"))[1], codes = (0, eval)(T).flatMap((l) => l[2].map((c) => c[0]));
assert.ok(codes.length >= 100); codes.forEach((c) => assert.strictEqual(depDe("CD" + c), c, "comité " + c + " absent de la carte"));
assert.deepStrictEqual(["cd6", "CD 67", "69D", "CD69M", "cd2a", "971"].map(depDe), ["06", "67", "69", "69", "2A", "971"]); assert.deepStrictEqual(["AUTRE", "", null, "CD20", "CD99", "LRGEB"].map(depDe), ["", "", "", "", "", ""]);

const a = (cd, plus) => Object.assign({ id: cd, profil: { zones: cd == null ? null : { cd } } }, plus), P = parDep([a("CD67"), a("cd67"), a("CD974"), a("AUTRE"), a(null), a("CD67", { banni: true })]);
assert.deepStrictEqual([P.get("67").length, P.get("974").length, P.get("").length, P.size], [2, 1, 2, 3], "suspendu pas compté, comité illisible rangé à part");
assert.deepStrictEqual([0, 1, 4, 5, 19, 500].map(pas), [0, 1, 2, 3, 4, 5]);

const K = [{ type: "comite", dep: "67", etat: "contacte" }, { type: "comite", dep: "67", etat: "a_contacter" }, { type: "comite", dep: "57", etat: "a_contacter" }, { type: "club", dep: "68", etat: "relais" }, { type: "ligue", ligue: "Grand Est", dep: "54", etat: "repondu" }];
const C = parContact(K, "comite"); assert.deepStrictEqual([C.get("67").etat, C.get("67").L.length, C.get("57").etat, C.has("68")], ["contacte", 2, "a_contacter", false], "la fiche la plus avancée donne la couleur ; un club n'est pas un comité");
assert.strictEqual(parContact(K, "ligue").get("Grand Est").etat, "repondu");
assert.ok(fs.statSync(path.join(__dirname, "../vendor/france.js")).size + fs.statSync(path.join(__dirname, "../vendor/france-om.js")).size < 80 * 1024, "carte de plus de 80 Ko");
console.log("carte : OK (" + codes.length + " comités placés, comité inconnu à part, contacts par comité et par ligue)");
