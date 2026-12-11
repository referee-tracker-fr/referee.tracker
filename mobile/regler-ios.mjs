// Après chaque copie vers l'iPhone : numéro de version tiré de l'app, et adresse interne capacitor://localhost
// (la seule de l'iPhone que les fonctions serveur acceptent ; Android garde app.referee-tracker.fr).
import fs from "node:fs";
if (process.env.CAPACITOR_PLATFORM_NAME !== "ios") process.exit(0);
const c = "ios/App/App/capacitor.config.json", p = "ios/App/App.xcodeproj/project.pbxproj";
const conf = JSON.parse(fs.readFileSync(c, "utf8"));
delete conf.server;
fs.writeFileSync(c, JSON.stringify(conf, null, "\t") + "\n");
const build = /name="rt-version" content="[\d-]+-b(\d+)"/.exec(fs.readFileSync("www/index.html", "utf8"))[1];
const t = fs.readFileSync(p, "utf8");
fs.writeFileSync(p, t.replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${build};`).replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = 1.0.${build};`));
console.log("iPhone : version 1.0." + build);
