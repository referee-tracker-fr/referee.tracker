/* Lectures partagées de l'admin (b289) : une seule demande pour deux lectures identiques, jamais d'ancienne réponse après une écriture. */
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "admin.js"), "utf8"), bloc = /  const enVol = new Map\(\)[\s\S]*?\n  }\n/.exec(src);
assert(bloc, "bloc « partager » introuvable dans admin.js");
const neuf = () => new Function(bloc[0] + "return partager;")();
(async () => {
  let n = 0; const p = neuf(), lire = () => { n++; return new Promise((ok) => setTimeout(() => ok({ data: [n] }), 5)); };
  const [a, b] = await Promise.all([p("arbitres.liste", undefined, lire), p("arbitres.liste", {}, lire)]);
  assert.strictEqual(n, 1, "deux lectures identiques = une demande"); a.data.push("x"); assert.deepStrictEqual(b.data, [1], "chacun sa copie");
  await p("arbitres.liste", {}, lire); assert.strictEqual(n, 2, "réponse arrivée : la lecture suivante redemande");
  await Promise.all([p("liste", { page: 0 }, lire), p("liste", { page: 1 }, lire)]); assert.strictEqual(n, 4, "deux pages différentes = deux demandes");
  const avant = p("tickets.liste", {}, lire); await p("ticket.repondre", {}, async () => ({ ok: true })); const apres = p("tickets.liste", {}, lire);
  assert.strictEqual(n, 6, "après une écriture, la lecture repart"); await Promise.all([avant, apres]);
  await Promise.all([p("commande.creer", {}, lire), p("commande.creer", {}, lire)]); assert.strictEqual(n, 8, "deux écritures identiques partent toutes les deux");
  const rate = () => { n++; return Promise.reject(new Error("panne")); };
  const R = await Promise.allSettled([p("liste", {}, rate), p("liste", {}, rate)]); assert(R.every((r) => r.status === "rejected" && r.reason.message === "panne")); assert.strictEqual(n, 9);
  await p("liste", {}, lire); assert.strictEqual(n, 10, "après une panne, on peut redemander");
  console.log("OK lectures partagées");
})().catch((e) => { console.error(e); process.exit(1); });
