// Première connexion courte (b279). Lancer : node tests/premiere-connexion.test.js
// Inscrit depuis le site : seulement convocations et notifications, puis la fiche est validée avec ce qu'il a déjà rempli.
const fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "..", "rt-auth.js"), "utf8");
const objet = nom => { const i = src.indexOf("\nconst " + nom + " = {"); assert.ok(i >= 0, nom + " introuvable"); return src.slice(i, src.indexOf("\n};", i) + 3).replace("const " + nom + " =", "return"); };
const envois = [];
const SB = { write: async (m, chemin, corps) => { envois.push([chemin, corps.p]); return { niveau: "NIVEAU RENDU", cf: false }; } };
const jsonp = async (action, corps) => { envois.push([action, corps.profil]); return { success: true }; };
const FICHE = globalThis.FICHE = new Function(objet("FICHE"))();   // FICHE se cite lui-même
const ONBOARD = new Function("RT_TERRITOIRES_", "RT_NOM_LIGUE_", "SB", "jsonp", "FICHE", objet("ONBOARD"))([], {}, SB, jsonp, FICHE);
ONBOARD.lire = ONBOARD.rendre = () => {};

const parcours = (etapes) => { ONBOARD.etapes = etapes; ONBOARD.etape = 0; ONBOARD.aller(0); const vues = [ONBOARD.etape]; for (let i = 0; i < 9 && ONBOARD.etape < etapes[etapes.length - 1]; i++) { ONBOARD.aller(ONBOARD.etape + 1); vues.push(ONBOARD.etape); } return vues; };
assert.deepStrictEqual(parcours(ONBOARD.COURTES), [4, 6], "court : convocations puis notifications");
ONBOARD.aller(5); assert.strictEqual(ONBOARD.etape, 4, "court : retour en arrière");
ONBOARD.aller(3); assert.strictEqual(ONBOARD.etape, 4, "court : jamais avant les convocations");
assert.deepStrictEqual(parcours(ONBOARD.AVEC_VEHICULE), [2, 4, 6], "court : le véhicule d'abord s'il manque"); assert.strictEqual(ONBOARD.sansVehicule(), true);
assert.deepStrictEqual(parcours(ONBOARD.TOUTES), [0, 1, 2, 3, 4, 5, 6], "complet : les sept étapes, comme avant");
ONBOARD.aller(1); assert.strictEqual(ONBOARD.etape, 1, "complet : retour direct à une étape en erreur");

// Compte neuf en Découverte (02/01/2027, plus d'essai à l'inscription) : la visite guidée le dit, une fois, juste après l'accueil.
{ const doc = { documentElement: { classList: { contains: () => false } } }, win = { innerWidth: 1280 };
  const TOUR = new Function("window", "document", "rtMarque_", objet("TOUR"))(win, doc, () => ({ nom: "OTM Tracker" })), n = TOUR.etapes().length;
  assert.ok(!TOUR.etapes().some(e => /Découverte/.test(e.titre)), "formule payante ou vente fermée : visite inchangée");
  win.rtDecouverte = { actif: true }; const L = TOUR.etapes();
  assert.strictEqual(L.length, n + 1); assert.strictEqual(L[1].titre, "Tu es en Découverte"); assert.ok(/gratuite, sans limite de durée\..*dans Mon profil\.$/.test(L[1].texte), L[1].texte);
  doc.documentElement.classList.contains = c => c === "rt-store"; assert.ok(!/Mon profil/.test(TOUR.etapes()[1].texte), "app des stores : aucune invitation à changer de formule"); }

(async () => {
  const base = { telephone: "0612345678", nom_ffbb: "MARTIN JULIE", email_ffbb: "julie@exemple.fr", zones: { cd: "CD67", ligue: "LRGEB", cf: true } };
  ONBOARD.profil = Object.assign({ officiel: "arbitre", niveau: "Région 2 (REG-2) – JPR Bleu" }, base);
  await ONBOARD.validerFiche();
  assert.deepStrictEqual(envois.map(e => e[0]), ["rpc/rt_fiche_maj", "settings.profil"]);
  assert.strictEqual(envois[0][1].niveau, "reg2"); assert.strictEqual(envois[0][1].parcours, "jpr_bleu");
  assert.strictEqual(envois[1][1].niveau, "NIVEAU RENDU"); assert.strictEqual(envois[1][1].zones.cf, true, "Championnat de France coché sur le site : gardé");
  envois.length = 0; ONBOARD.profil = Object.assign({}, base, { officiel: "otm", niveau: null });
  await ONBOARD.validerFiche();
  assert.deepStrictEqual(envois.map(e => e[0]), ["settings.profil"], "OTM seul : pas de fiche d'arbitre");
  assert.strictEqual(envois[0][1].niveau, "", "le moteur range le texte reçu : jamais « null »");
  envois.length = 0; ONBOARD.profil = null; await ONBOARD.validerFiche(); assert.strictEqual(envois.length, 0, "profil illisible : rien n'est envoyé");
  console.log("Première connexion : OK");
})().catch(e => { console.error(e); process.exit(1); });
