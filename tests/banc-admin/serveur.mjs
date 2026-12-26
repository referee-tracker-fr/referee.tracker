// Serveur du banc de l'ADMIN pour Mac (équivalent de serveur.ps1) : node tests/banc-admin/serveur.mjs [port]
// Sert le dépôt tel quel, et /banc-admin.html = admin.html avec le faux serveur chargé en premier. Écoute sur cet ordinateur seulement.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const banc = dirname(fileURLToPath(import.meta.url)), racine = resolve(banc, "../.."), port = Number(process.argv[2]) || 8810;
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const garde = '<script src="./rt-garde.js';

createServer(async (req, res) => {
  const rendre = (code, corps, type) => { res.writeHead(code, { "Content-Type": type || "text/plain; charset=utf-8", "Cache-Control": "no-store" }); res.end(corps); };
  try {
    const chemin = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (chemin === "/" || chemin === "/banc-admin.html") {
      const page = await readFile(resolve(racine, "admin.html"), "utf8");
      if (!page.includes(garde)) throw new Error("rt-garde.js introuvable dans admin.html : le faux serveur ne serait pas chargé");
      return rendre(200, page.replace(garde, '<script src="/__test/faux-boutique.js"></script><script src="/__test/faux-admin.js"></script><script src="/__test/faux-listes.js"></script><script src="/__test/faux-site.js"></script><script src="/__test/faux-com.js"></script><script src="/__test/appels.js"></script><script src="/__test/controle.js"></script>\n  ' + garde), types[".html"]);
    }
    const fichier = chemin.startsWith("/__test/") ? resolve(banc, chemin.slice(8)) : resolve(racine, "." + chemin);
    if (!fichier.startsWith(racine + sep)) return rendre(404, "introuvable");
    rendre(200, await readFile(fichier), types[extname(fichier).toLowerCase()] || "application/octet-stream");
  } catch (e) { rendre(e.code === "ENOENT" || e.code === "EISDIR" ? 404 : 500, e.code ? "introuvable" : e.message); }
}).listen(port, "127.0.0.1", () => console.log("Banc admin sur http://localhost:" + port + "/banc-admin.html"));
