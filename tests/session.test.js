// Session et réglages d'appareil (b283) : une panne ne déconnecte jamais, un vrai refus oui ; deux comptes sur un appareil. Lancer : node tests/session.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "rt-auth.js"), "utf8");
const jeton = (sub, aal) => "x." + Buffer.from(JSON.stringify({ sub, email: sub + "@example.com", aal: aal || "aal1" })).toString("base64") + ".y";
function app(reponse) {
  const m = {}, cache = { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, clear() {} };
  const localStorage = new Proxy(m, { get: (t, k) => cache[k] || t[k] });
  const rien = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => "" : rien()), apply: () => rien() });
  const c = { localStorage, sessionStorage: cache, document: { addEventListener() {}, getElementById: () => null, querySelector: () => null, documentElement: rien(), body: rien(), visibilityState: "visible" },
    navigator: { onLine: true, userAgent: "" }, location: { hash: "", search: "", pathname: "/", href: "http://localhost/", hostname: "localhost" }, history: { replaceState() {} }, performance, console: { log() {}, warn() {}, error() {} },
    fetch: async () => { const r = reponse(); if (r instanceof Error) throw r; return new Response(JSON.stringify(r.corps || {}), { status: r.status }); },
    Response, AbortController, URLSearchParams, URL, atob, btoa, setTimeout: (f, ms) => setTimeout(f, Math.min(ms || 0, 1)).unref(), clearTimeout, setInterval() {}, addEventListener() {} };
  c.window = c; vm.createContext(c); vm.runInContext(src + "\n;Object.assign(globalThis, { SB, MFA_U, Session, _apiCallUnique, rtReglagesDuCompte_ });", c); return c;
}
const expire = { access_token: jeton("a"), refresh_token: "r", expires_at: 1 };
(async () => {
  for (const [nom, rep, garde] of [["hors ligne (Safari)", () => new TypeError("Load failed"), true], ["message réseau traduit", () => new TypeError("La connexion a échoué"), true], ["panne 503", () => ({ status: 503 }), true], ["trop d'appels 429", () => ({ status: 429 }), true], ["jeton refusé 400", () => ({ status: 400, corps: { msg: "Invalid Refresh Token" } }), false]]) {
    const a = app(rep); a.localStorage.setItem("rt_sb_session", JSON.stringify(expire));
    const err = await a._apiCallUnique("me").then(() => null, e => e);
    assert.ok(err, nom + " : l'appel échoue");
    assert.strictEqual(/AUTH_REQUIRED/.test(err.message), !garde, nom + " : déconnexion demandée seulement sur un vrai refus");
    assert.strictEqual(!!a.SB.session, garde, nom + " : session " + (garde ? "gardée" : "effacée"));
  }
  const b = app(() => ({ status: 200, corps: { access_token: jeton("a"), refresh_token: "neuf", expires_in: 3600 } }));
  b.localStorage.setItem("rt_sb_session", JSON.stringify({ access_token: jeton("a", "aal2"), refresh_token: "r", expires_at: 9e9 }));
  await b.SB.login("a@example.com", "x", false);
  assert.strictEqual(b.MFA_U.aal(), "aal2", "vérifier l'ancien mot de passe ne remplace pas la session validée par code");
  const L = b.localStorage; b.rtReglagesDuCompte_("a"); L.setItem("rt-note-salle:x", "note de a"); L.setItem("rt_officiel", "otm"); L.setItem("rt_push_off", "1");
  b.Session.clear(); assert.strictEqual(L.getItem("rt_push_off"), "1", "notifications coupées : le choix survit à la déconnexion");
  b.rtReglagesDuCompte_("b"); assert.strictEqual(L.getItem("rt-note-salle:x"), null, "b ne voit pas la note de a"); assert.strictEqual(L.getItem("rt_officiel"), null);
  b.rtReglagesDuCompte_("a"); assert.strictEqual(L.getItem("rt-note-salle:x"), "note de a", "a retrouve sa note"); assert.strictEqual(L.getItem("rt_officiel"), "otm");
  console.log("session : OK");
})().catch(e => { console.error(e); process.exit(1); });
