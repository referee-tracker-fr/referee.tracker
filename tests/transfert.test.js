// Guide du transfert automatique (b302). Lancer : node tests/transfert.test.js
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "rt-auth.js"), "utf8");
const i = src.indexOf("const RT_EXPEDITEUR_"), j = src.indexOf("\n};", src.indexOf("\nconst TRANSFERT = {", i)) + 3;
const { G, T, EXP } = new Function("window", "esc", src.slice(i, j) + "\nreturn { G: RT_GUIDES_MAIL_, T: TRANSFERT, EXP: RT_EXPEDITEUR_ };")({ innerWidth: 1280 }, String);
const liens = mail => G.gmail.etapes(mail).map(e => e[2]);
assert.deepStrictEqual(liens("julie@example.com"), ["https://mail.google.com/mail/u/0/#settings/fwdandpop", "confirmation", "https://mail.google.com/mail/u/0/#create-filter/from=" + encodeURIComponent(EXP)]);
const url = "https://mail-settings.google.com/mail/vf-%5BANGjdJ8%5D-abc_DEF";
assert.deepStrictEqual(T.confirmation({ warning_fbi: url }), { lien: url });
for (const faux of ["https://mail.google.com.pirate.fr/mail/vf-1", "https://pirate.fr/?https://mail.google.com/mail/vf-1", "javascript:alert(1)", "http://mail.google.com/mail/vf-1", 'https://mail.google.com/mail/vf-1" onclick="x', "", null]) assert.strictEqual(T.confirmation({ warning_fbi: faux }), null, String(faux));
assert.deepStrictEqual(T.confirmation({ warning_general: "Code de confirmation Gmail : 123456789 — dans Gmail" }), { code: "123456789" });
assert.strictEqual(T.confirmation(null), null);
for (const k of Object.keys(G)) assert.ok(T.html("alex@example.com", k, "alex@example.com").includes("alex@<wbr>example.com"), k);
console.log("Transfert automatique : OK");
