// Serveur du banc de l'APP pour Mac (équivalent de serveur.ps1) : node tests/banc/serveur.mjs [port]
// /banc.html = index.html avec le faux serveur chargé avant tout le reste (saison inventée, aucun appel réel) ;
// /__test/… = fichiers de tests/banc. Jamais publié (dossier tests/).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const banc = dirname(fileURLToPath(import.meta.url)), racine = resolve(banc, "../.."), port = Number(process.argv[2]) || 8792;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg", ".pdf": "application/pdf" };

createServer(async (req, res) => {
  let chemin = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (chemin === "/") chemin = "/index.html";
  res.setHeader("Cache-Control", "no-store");
  try {
    if (chemin === "/banc.html") {
      const html = (await readFile(resolve(racine, "index.html"), "utf8"))
        .replace('<script src="./rt-garde.js', '<script src="/__test/faux-serveur.js"></script>\n  <script src="./rt-garde.js')
        .replace(/;?\s*upgrade-insecure-requests/, "");   // Safari l'applique aussi à localhost (essai sur iPhone simulé)
      res.setHeader("Content-Type", TYPES[".html"]); return res.end(html);
    }
    const f = chemin.startsWith("/__test/") ? resolve(banc, chemin.slice(8)) : resolve(racine, chemin.replace(/^\/+/, ""));
    if (!(f.startsWith(racine + sep) || f.startsWith(banc + sep))) { res.statusCode = 403; return res.end(); }
    const contenu = await readFile(f);
    res.setHeader("Content-Type", TYPES[extname(f).toLowerCase()] || "application/octet-stream");
    res.end(contenu);
  } catch (e) { res.statusCode = 404; res.end(); }
}).listen(port, "127.0.0.1", () => console.log("Banc de l'app sur http://localhost:" + port + "/banc.html"));
