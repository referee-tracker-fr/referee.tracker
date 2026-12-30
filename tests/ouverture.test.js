// Ouverture de l'app (b299) : les matchs gardés s'affichent sans attendre, mais jamais avant le code de sécurité. Lancer : node tests/ouverture.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "rt-auth.js"), "utf8");
const jeton = (seance, aal) => "x." + Buffer.from(JSON.stringify({ sub: "a", email: "a@example.com", aal: aal || "aal1", session_id: seance })).toString("base64url") + ".y";
function app(m, facteurs) {
  const cache = { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }, etat = { appels: 0, code: 0 };
  const rien = () => new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => "" : rien()), apply: () => rien() });
  const c = { localStorage: cache, sessionStorage: cache, document: { addEventListener() {}, getElementById: () => null, querySelector: () => null, documentElement: rien(), body: rien(), visibilityState: "visible" },
    navigator: { onLine: true, userAgent: "" }, location: { hash: "", search: "", pathname: "/", href: "http://localhost/", hostname: "localhost" }, history: { replaceState() {} }, performance, console: { log() {}, warn() {}, error() {} },
    fetch: async () => new Response("{}"), Response, AbortController, URLSearchParams, URL, atob, btoa, setTimeout: (f, ms) => setTimeout(f, ms || 0).unref(), clearTimeout, setInterval() {}, addEventListener() {} };
  c.window = c; vm.createContext(c); vm.runInContext(src + "\n;Object.assign(globalThis, { SB, MFA_U, rtMatchsGardes_, _cacheEcrire, _cacheKey });", c);
  c.MFA_U.facteurs = async () => { etat.appels++; await new Promise(r => setTimeout(r, 30)); if (facteurs instanceof Error) throw facteurs; return facteurs; };
  c.MFA_U.demander = () => { etat.code++; };   // la fenêtre du code : ne rend la main qu'une fois le code bon
  return { c, etat };
}
const session = s => JSON.stringify({ access_token: jeton(s), refresh_token: "r", expires_at: 9e9 }), vite = p => Promise.race([p.then(() => "ouvert"), new Promise(r => setTimeout(() => r("attend"), 10))]), pause = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const m = { rt_sb_session: session("s1") }, sans = app(m, []);
  assert.strictEqual(await vite(sans.c.MFA_U.porteOuverture()), "attend", "première ouverture : on attend la réponse du serveur"); await pause(50);
  assert.strictEqual(m.rt_sans_code, "s1", "connexion contrôlée, sans code");
  const deux = app(m, []); assert.strictEqual(await vite(deux.c.MFA_U.porteOuverture()), "ouvert", "deuxième ouverture : tout de suite"); assert.strictEqual(deux.etat.appels, 1, "et on revérifie derrière");
  m.rt_sb_session = session("s2"); assert.strictEqual(await vite(app(m, []).c.MFA_U.porteOuverture()), "attend", "nouvelle connexion : on attend de nouveau");
  const n = { rt_sb_session: session("s3"), rt_sans_code: "s3" }, avec = app(n, [{ id: "f", status: "verified", factor_type: "totp" }]);
  avec.c.MFA_U.porteOuverture(); await pause(50);
  assert.strictEqual(avec.etat.code, 1, "double authentification activée depuis : le code est demandé"); assert.ok(!("rt_sans_code" in n), "et la prochaine ouverture attendra");
  const p = { rt_sb_session: session("s4") }; await app(p, new Error("réseau")).c.MFA_U.porteOuverture(); assert.ok(!("rt_sans_code" in p), "panne : ne vaut pas contrôle");
  assert.strictEqual(sans.c.rtMatchsGardes_(), null, "aucune copie : rien à montrer");
  sans.c._cacheEcrire(sans.c._cacheKey("matchs", {}), { success: true, data: [{ UID: "1" }] });
  assert.strictEqual(sans.c.rtMatchsGardes_().data[0].UID, "1", "la copie de l'appareil est relue");
  // b301 — lecture commune : une seule demande pour plusieurs lecteurs, relue après une écriture, un échec ou un changement de compte.
  const q = { rt_sb_session: session("s5") }, u = app(q, []).c, vus = []; let code = 200;
  u.fetch = async (url, o) => { vus.push((o.method || "GET") + " " + url.split("/rest/v1/")[1].split("?")[0]); return new Response(JSON.stringify([{ cle: "pub.app", valeur: { a: 1 }, prenom: "Alex" }]), { status: code }); };
  const [f1, f2] = await Promise.all([u.SB.profil(), u.SB.profil()]); f1[0].prenom = "modifié";
  assert.deepStrictEqual(vus, ["GET profils"], "une seule demande"); assert.strictEqual(f2[0].prenom, "Alex", "chacun sa copie");
  assert.strictEqual((await u.SB.reglage("pub.app")).a, 1); assert.strictEqual(JSON.stringify(await u.SB.reglage("pub.textes")), "{}", "réglage absent : vide");
  vus.length = 0; await u.SB.write("POST", "rpc/rt_usage", {}); await u.SB.profil(); assert.deepStrictEqual(vus, ["POST rpc/rt_usage"], "la mesure d'usage ne fait rien relire");
  vus.length = 0; await u.SB.write("POST", "rpc/rt_fiche_maj", {}); await u.SB.profil(); assert.strictEqual(vus[1], "GET profils", "après une écriture : relu");
  q.rt_sb_session = session("s6"); vus.length = 0; code = 403; await assert.rejects(u.SB.profil()); code = 200; await u.SB.profil();
  assert.strictEqual(vus.length, 2, "autre connexion : relu, et un échec n'est pas gardé");
  console.log("ouverture : OK");
})().catch(e => { console.error(e.message); process.exit(1); });
