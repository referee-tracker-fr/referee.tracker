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
    fetch: async (url, o) => { const r = reponse(url, o); if (r instanceof Error) throw r; return new Response(JSON.stringify(r.corps || {}), { status: r.status }); },
    Response, AbortController, URLSearchParams, URL, atob, btoa, setTimeout: (f, ms) => setTimeout(f, Math.min(ms || 0, 1)).unref(), clearTimeout, setInterval() {}, addEventListener() {} };
  c.window = c; vm.createContext(c); vm.runInContext(src + "\n;Object.assign(globalThis, { SB, MFA_U, Session, _apiCallUnique, rtReglagesDuCompte_, jsonp });", c); return c;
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
  // b290 — la base refuse une suppression ou une modification sans erreur (zéro ligne) : jamais annoncée comme réussie.
  const base = (reste, statut) => { const x = app((u, o) => ((o && o.method) && o.method !== "GET" ? { status: statut || 200, corps: statut ? { message: 'new row violates row-level security policy "rt_formule_ins"' } : [] } : { status: 200, corps: reste ? [{ id: 5 }] : [] }));
    x.localStorage.setItem("rt_sb_session", JSON.stringify({ access_token: jeton("a"), refresh_token: "r", expires_at: 9e9 })); x.rtAbonnement = { refusServeur: f => "refus " + f, refusEcriture: () => "" }; return x; };
  const suppr = { deleteNiveau: ["elite", { id: 5 }], deleteFormation: ["pro", { date: "2026-12-01", intitule: "Stage" }], deleteQcmSession: ["pro", { id: 5 }], deleteContact: ["", { id: 5 }], deleteProcedure: ["", { id: 5 }] };
  for (const [act, [formule, p]] of Object.entries(suppr)) {
    const refus = await base(true).jsonp(act, p);
    assert.strictEqual(refus.success, false, act + " refusée"); assert.strictEqual(refus.error, "refus " + formule, act + " : la raison");
    assert.strictEqual((await base(false).jsonp(act, p)).success, true, act + " : ligne déjà partie, rien à signaler");
  }
  assert.strictEqual((await base(true).jsonp("updateContact", { id: 5, nom: "X" })).error, "refus ", "modification refusée");
  assert.ok(/n'existe plus/.test((await base(false).jsonp("updateContact", { id: 5, nom: "X" })).error), "modification d'une ligne disparue");
  for (const m of ["DELETE", "PATCH"]) assert.ok(await base(true).SB.write(m, "depenses?id=eq.5", {}).then(() => null, e => /refus pro/.test(e.message)), "achat, " + m);
  assert.strictEqual((await base(true).SB.write("PATCH", "push_subscriptions?endpoint=eq.x", {})).length, 0, "autres tables : comme avant");
  assert.strictEqual((await base(true, 403).jsonp("addNiveau", { niveau: "R2" })).error, "refus elite", "ajout refusé");
  console.log("session : OK");
})().catch(e => { console.error(e); process.exit(1); });
