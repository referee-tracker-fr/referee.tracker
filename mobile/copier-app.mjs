// Copie dans www/ les seuls fichiers de l'app destinés aux téléphones (jamais l'admin, les tests ni les réglages du site).
// Liste fermée : un nouveau fichier de l'app s'ajoute ici. Le contrôle plus bas signale un oubli.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ici = path.dirname(fileURLToPath(import.meta.url));
const app = path.join(ici, ".."), www = path.join(ici, "www");
const FICHIERS = ["index.html", "cgu.html", "confidentialite.html", "mentions-legales.html", "manuel.html",
  "style.css", "legal.css", "manifest.json", "manifest-otm.json", "apple-touch-icon.png", "favicon-32.png",
  "app.js", "nouveautes.js", "rt-abonnement.js", "rt-auth.js", "rt-equipement.js", "rt-format.js",
  "rt-formulaires.js", "rt-garde.js", "rt-marque.js", "rt-natif.js", "rt-stats.js",
  "data", "fonts", "img", "manuel", "vendor"];
// Demandés par l'app mais volontairement absents : service worker (inutile dans l'app), questionnaire (ouvert en ligne).
const ABSENTS = ["sw.js", "avis.html"];

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www);
for (const f of FICHIERS) fs.cpSync(path.join(app, f), path.join(www, f), { recursive: true });

const manquants = new Set();
for (const f of fs.readdirSync(www).filter(f => /\.(html|js)$/.test(f))) {
  const texte = fs.readFileSync(path.join(www, f), "utf8");
  for (const [, r] of texte.matchAll(/["'`(]\.\/([\w./-]+\.(?:html|json|js|css|png|webp|svg|pdf|woff2)\b)/g))
    if (!ABSENTS.includes(r) && !fs.existsSync(path.join(www, r))) manquants.add(`${r} (demandé par ${f})`);
}
if (manquants.size) { console.error("Fichiers manquants dans www/ :\n" + [...manquants].join("\n")); process.exit(1); }
const interdit = fs.readdirSync(www, { recursive: true }).filter(f => /(^|\/)(admin|tests|worker|wrangler)/.test(f));
if (interdit.length) { console.error("Fichiers interdits : " + interdit.join(", ")); process.exit(1); }
// Essai seulement (npm run banc) : saison inventée du banc, aucun appel au vrai serveur. JAMAIS pour un envoi aux stores.
if (process.env.RT_BANC === "1") {
  fs.cpSync(path.join(app, "tests/banc/faux-serveur.js"), path.join(www, "__test/faux-serveur.js"), { recursive: true });
  if (process.env.RT_BANC_ESSAI === "1") fs.appendFileSync(path.join(www, "__test/faux-serveur.js"), "\n;window.__bancAcces = \"essai\";\n");
  const i = path.join(www, "index.html");
  fs.writeFileSync(i, fs.readFileSync(i, "utf8").replace('<script src="./rt-garde.js', '<script src="./__test/faux-serveur.js"></script>\n  <script src="./rt-garde.js'));
  console.log("ATTENTION : www/ contient le banc d'essai (faux serveur). Refaire « npm run sync » avant tout envoi aux stores.");
} else console.log("www/ prêt");
