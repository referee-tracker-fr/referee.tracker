// Contrôle des écrans (b299) : ouvre chaque page de l'app ou de l'admin à chaque largeur, avec des noms longs et beaucoup de lignes,
// et échoue si quelque chose déborde, se chevauche, est coupé ou devient illisible.
// Lancer : node tests/ecrans/controle.mjs app|admin [largeurs, « 375s » = thème sombre] [--images=dossier]   (playwright-core doit être installé ; CHROME = chemin du navigateur)
import { createRequire } from "node:module"; import { spawn } from "node:child_process"; import { readFileSync, mkdirSync } from "node:fs"; import { dirname, resolve } from "node:path"; import { fileURLToPath } from "node:url";
const ici = dirname(fileURLToPath(import.meta.url)), { chromium } = createRequire(process.env.PLAYWRIGHT || import.meta.url)("playwright-core");
const quoi = process.argv[2] === "admin" ? "admin" : "app", admin = quoi === "admin", images = (process.argv.find(a => a.startsWith("--images=")) || "").slice(9);
// 1512 = MacBook Pro 14 pouces ; les autres couvrent petit téléphone, téléphone, tablette dans les deux sens et grands écrans.
const LARGEURS = /^\d/.test(process.argv[3] || "") ? process.argv[3].split(",") : [...(admin ? [] : ["320"]), "360", "375", "375s", "430", "600", "768", "820", "1024", "1280", "1440", "1512", "1512s", "1920"];
const SIGNALES = new Set(["texte raccourci par …", "bouton trop petit au doigt"]);   // voulus par endroits (zone de toucher invisible, liste serrée) : affichés, jamais bloquants
// Faux défauts connus, vérifiés à l'œil : [page, morceau du chemin de l'élément, raison].
const CONNUS = [["*", "span.eu > i", "le € est posé dans la marge du champ, le montant s'arrête avant"]];
const port = 8900 + Math.floor(Math.random() * 90), serveur = spawn(process.execPath, [resolve(ici, admin ? "../banc-admin/serveur.mjs" : "../banc/serveur.mjs"), port], { stdio: ["ignore", "pipe", "inherit"] });
await new Promise(ok => serveur.stdout.once("data", ok));
const mesure = readFileSync(resolve(ici, "mesure.js"), "utf8"), url = `http://localhost:${port}/` + (admin ? "banc-admin.html?abos=oui" : "banc.html");
// Le banc a des noms courts : la vraie vie, non.
const allonger = admin ? t => t.replace(/niveau: "Région 2"/g, 'niveau: "Fédéral Bleu (stagiaire fédéral)"').replace(/niveau: "Région 1"/g, 'niveau: "Région 2 (REG-2) – JPR Rouge"').replace(/([a-z]+)@example\.com/g, "$1.nom-compose@example.com")
  .replace("  const email = (a) =>", '  if (A.length) for (let i = 0; i < 16; i++) A.push({ ...A[i % 4], id: "00000000-0000-4000-8000-0000000001" + String(i).padStart(2, "0"), prenom: "Jean-Christophe", nom: "VANDENBERGHE-SCHWEIGHOFFER " + i });\n  const email = (a) =>')
  : t => t.replace(/recevant: "SCHWEIGHOUSE BC"/g, 'recevant: "ENTENTE SPORTIVE SCHWEIGHOUSE-SUR-MODER BASKET CLUB - 1"').replace(/visiteur_evenement: "ILLKIRCH BC"/g, 'visiteur_evenement: "ILLKIRCH-GRAFFENSTADEN ASSOCIATION SPORTIVE ET CULTURELLE - 2"')
  .replace(/collegue_nom: "DUPONT Sam"/g, 'collegue_nom: "VANDENBERGHE-SCHWEIGHOFFER Jean-Christophe"').replace("  const T = {\n", "  M.slice().forEach((m, i) => { for (let k = 1; k < 4; k++) M.push({ ...m, uid: m.uid + \"-\" + k }); });\n  const T = {\n");
const nav = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" }), R = [];
let tableaux = 0, vues = 0;
if (images) mkdirSync(images, { recursive: true });
async function largeur(cas) {
  const w = parseInt(cas), sombre = /s$/.test(cas);
  const c = await nav.newContext({ viewport: { width: w, height: w < 768 ? 780 : 900 }, isMobile: w < 768, hasTouch: w < 1100, reducedMotion: "reduce", colorScheme: sombre ? "dark" : "light", serviceWorkers: "block" }), p = await c.newPage();
  const noter = (page, x) => R.push({ w: cas, page, ...x }); let ou = "ouverture";
  p.on("pageerror", e => /sandboxed/.test(e.message) || noter(ou, { t: "erreur de programme", el: "", txt: "", d: String(e.message).slice(0, 160), n: 1 }));
  await c.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await p.route(/\/faux-(serveur|admin)\.js/, async r => { const x = await r.fetch(), avant = await x.text(), t = allonger(avant); if (t === avant) throw new Error("données longues : rien remplacé"); r.fulfill({ response: x, body: t }); });
  if (sombre) await p.addInitScript(() => { try { localStorage.setItem("rt-theme", "dark"); localStorage.setItem("rt_theme", "dark"); } catch (e) {} });
  await p.clock.setFixedTime(new Date("2026-12-01T18:00:00Z"));   // le banc a une saison fixe : sans date fixe, il n'y aurait bientôt plus de match à venir
  await p.goto(url); await p.waitForFunction(a => (a ? document.querySelectorAll("section[id^=sec-]").length > 20 : typeof state !== "undefined" && state.allRows.length > 0), admin, { timeout: 20000 }); await p.waitForTimeout(admin ? 2000 : 1500);
  await p.evaluate(mesure);
  const pages = await p.evaluate(a => (a ? [...document.querySelectorAll("section[id^=sec-]")].map(s => s.id.slice(4)) : [...document.querySelectorAll(".tab[data-tab]")].map(x => x.dataset.tab)), admin);
  for (const g of pages) {
    ou = g; await p.evaluate(([a, g]) => { if (a) location.hash = "#" + g; else setActiveTab(g); scrollTo(0, 0); }, [admin, g]); await p.waitForTimeout(450);
    const r = await p.evaluate(async ([a, g]) => {
      const z = a ? document.getElementById("sec-" + g) : document.querySelector(".panel.active") || document.body;
      z.querySelectorAll("details:not([open])").forEach(d => { if (d.closest("th, .nv, .aide, label")) return; d.open = true; if ([...d.children].some(x => x.tagName !== "SUMMARY" && getComputedStyle(x).position === "absolute")) d.open = false; }); await new Promise(ok => setTimeout(ok, 250));   // les blocs repliés aussi
      const T = [...z.querySelectorAll("table")].filter(t => t.offsetWidth);
      return { P: __mesure(document.body), n: T.length, fiches: T.filter(t => t.classList.contains("fiches")).length, vide: z.innerText.trim().length < 20 };
    }, [admin, g]);
    vues++; tableaux += r.n; r.P.forEach(x => noter(g, x));
    if (r.vide) noter(g, { t: "page vide", el: "", txt: "", d: "", n: 1 });
    if (r.fiches && w >= 1100) noter(g, { t: "tableau en fiches sur ordinateur", el: "", txt: "", d: r.fiches + " tableau(x)", n: 1 });
    if (images) await p.screenshot({ path: `${images}/${quoi}-${g}-${cas}.jpg`, type: "jpeg", quality: 60, fullPage: !admin }).catch(() => {});
  }
  await c.close();
}
try { const file = LARGEURS.slice(); await Promise.all(Array.from({ length: 4 }, async () => { while (file.length) await largeur(file.shift()); })); }
finally { await nav.close(); serveur.kill(); }
const connu = x => CONNUS.some(([g, el]) => (g === "*" || g === x.page) && (x.el + " " + x.d).includes(el)), bloquants = R.filter(x => !SIGNALES.has(x.t) && !connu(x)), par = new Map();
for (const x of bloquants) { const k = [x.page, x.t, x.el].join(" | "), v = par.get(k) || { ...x, L: [] }; v.L.push(x.w); par.set(k, v); }
for (const v of par.values()) console.log(`${process.env.GITHUB_ACTIONS ? "::error::" : ""}${v.page} | ${v.t} | ${v.el} | « ${v.txt} » | ${v.d} | à ${[...new Set(v.L)].join(", ")} px`);
console.log(`${quoi} : ${vues} écrans vus (${LARGEURS.length} largeurs), ${tableaux} tableaux, ${par.size} défaut(s), ${R.length - bloquants.length} remarque(s) non bloquante(s)`);
if (!vues || par.size) process.exitCode = 1;
