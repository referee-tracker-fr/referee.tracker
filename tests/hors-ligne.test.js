// Service worker (b283) : ce qui est lu est vraiment gardé, une mise à jour incomplète ne remplace pas l'ancienne. Lancer : node tests/hors-ligne.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8"), attendre = () => new Promise(r => setTimeout(r, 20));
function sw(enPanne) {
  const garde = {}, ecoute = {}, etat = { pris: false };
  const c = { put: async (q, r) => { garde[q.url] = await r.text(); }, add: async u => { if (enPanne(u)) throw new Error("réseau"); garde[u] = "ok"; } };
  const ctx = { URL, Response, Promise, console, setTimeout, clearTimeout, caches: { open: async () => { await attendre(); return c; }, match: async () => undefined, keys: async () => [], delete: async () => true }, fetch: async () => new Response("contenu"),
    self: { location: { origin: "https://app.example", href: "https://app.example/sw.js" }, addEventListener: (n, f) => { ecoute[n] = f; }, skipWaiting: () => { etat.pris = true; }, clients: { claim() {} }, registration: {} } };
  vm.createContext(ctx); vm.runInContext(src, ctx); return { garde, ecoute, etat };
}
const installer = async s => { let p; s.ecoute.install({ waitUntil: x => { p = x; } }); return p.then(() => true, () => false); };
(async () => {
  for (const [url, mode] of [["https://app.example/vendor/france.js", "no-cors"], ["https://app.example/index.html", "navigate"]]) {
    const s = sw(() => false); let p; s.ecoute.fetch({ request: { method: "GET", url, mode }, respondWith: x => { p = x; } });
    assert.strictEqual(await (await p).text(), "contenu"); await attendre(); await attendre();
    assert.strictEqual(s.garde[url], "contenu", "gardé pour le hors ligne : " + url);
  }
  const bon = sw(() => false); assert.ok(await installer(bon) && bon.etat.pris, "installation normale");
  const image = sw(u => /icon-512/.test(u)); assert.ok(await installer(image) && image.etat.pris, "une image manquante ne bloque pas");
  const code = sw(u => /app\.js/.test(u)); assert.ok(!(await installer(code)) && !code.etat.pris, "app.js manquant : l'ancienne version reste");
  console.log("hors-ligne : OK");
})().catch(e => { console.error(e.message); process.exit(1); });
