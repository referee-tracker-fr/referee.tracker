// Exécute un test Node (tests/*.test.js) dans le navigateur : fs, path et assert remplacés par de petites versions locales.
window.lancerTest = async function (nomTest) {
  const lignes = [];
  const lf = t => t.replace(/\r\n/g, "\n");   // le dépôt stocke les fichiers en fins de ligne Linux (core.autocrlf)
  const lire = async u => lf(await (await fetch(u, { cache: "no-store" })).text());
  const fichiers = { "app.js": await lire("/app.js"), "rt-auth.js": await lire("/rt-auth.js"),"questions-rt.json": await lire("/data/questions-rt.json") };
  const code = lf(await (await fetch("/tests/" + nomTest, { cache: "no-store" })).text());
  const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  class ErreurAssert extends Error {}
  const assert = {
    ok: (v, m) => { if (!v) throw new ErreurAssert("ok : " + (m || v)); },
    strictEqual: (a, b, m) => { if (a !== b) throw new ErreurAssert("strictEqual : " + (m || "") + " — obtenu " + JSON.stringify(a) + ", attendu " + JSON.stringify(b)); },
    deepStrictEqual: (a, b, m) => { if (!egal(a, b)) throw new ErreurAssert("deepStrictEqual : " + (m || "") + "\n  obtenu  " + JSON.stringify(a) + "\n  attendu " + JSON.stringify(b)); }
  };
  const modules = { fs: { readFileSync: p => fichiers[String(p).split("/").pop()] }, path: { join: (...a) => a.join("/") }, assert };
  const consoleLocal = { log: (...a) => lignes.push(a.join(" ")), warn: (...a) => lignes.push("AVERTISSEMENT " + a.join(" ")) };
  try {
    new Function("require", "__dirname", "console", code)(n => modules[n], "tests", consoleLocal);
    lignes.push("RÉSULTAT : RÉUSSI");
  } catch (e) {
    lignes.push("RÉSULTAT : ÉCHEC — " + (e && e.message ? e.message : e));
  }
  document.getElementById("sortie").textContent = lignes.join("\n");
  return lignes.join("\n");
};
document.getElementById("sortie").textContent = "Prêt.";
