// Service worker (b283) : ce qui est lu est vraiment gardé, une mise à jour incomplète ne remplace pas l'ancienne. Lancer : node tests/hors-ligne.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "sw.js"), "utf8"), attendre = () => new Promise(r => setTimeout(r, 20));
function sw(enPanne, version) {   // version : celle qu'annonce le serveur, selon le fichier
  const garde = {}, ecoute = {}, etat = { pris: false };
  const c = { put: async (q, r) => { garde[q.url || q] = await r.text(); } };
  const ctx = { URL, Response, Promise, console, setTimeout, clearTimeout, caches: { open: async () => { await attendre(); return c; }, match: async () => undefined, keys: async () => [], delete: async () => true }, Request: class { constructor(u) { this.url = u; } },
    fetch: async q => { if (enPanne(q.url)) throw new Error("réseau"); const v = version && version(q.url); return new Response("contenu", v ? { headers: { "X-RT-Version": v } } : {}); },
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
  // b300 — mise en ligne en cours : un serveur en retard sert l'ancien rt-auth.js
  const V = /const VERSION = "([^"]+)"/.exec(src)[1], retard = u => (/rt-auth/.test(u) ? "2026-01-01-b1" : V), mixte = sw(() => false, retard);
  assert.ok(!(await installer(mixte)) && !mixte.etat.pris, "mélange de deux versions : pas installé");
  assert.ok(await installer(sw(() => false, () => V)), "même version partout : installé");
  for (const [f, attendu] of [["rt-auth.js", undefined], ["app.js", "contenu"]]) {
    const url = "https://app.example/" + f + "?v=" + V; let p; mixte.ecoute.fetch({ request: { method: "GET", url, mode: "no-cors" }, respondWith: x => { p = x; } });
    assert.strictEqual(await (await p).text(), "contenu", "la page s'ouvre quand même"); await attendre(); await attendre();
    assert.strictEqual(mixte.garde[url], attendu, "gardé seulement si c'est la bonne version : " + f);
  }
  console.log("hors-ligne : OK");
})().catch(e => { console.error(e.message); process.exit(1); });
// Le serveur annonce la même version que la page, sinon plus rien ne serait gardé.
assert.strictEqual(/VERSION = "([^"]+)"/.exec(fs.readFileSync(path.join(__dirname, "..", "worker.js"), "utf8"))[1], /rt-version" content="([^"]+)"/.exec(fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8"))[1], "worker.js et index.html : même version");
