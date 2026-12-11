/* Banc — contrôle des dimensions (b199). Chargé dans /banc.html : window.rtAuditDims(nom) renvoie les problèmes
   de l'écran affiché : page plus large que l'écran, élément qui sort à droite ou à gauche (hors zones qui défilent
   exprès), texte coupé, bouton trop petit pour un doigt (téléphone). Jamais publié (dossier tests/). */
(function () {
  const vis = el => { const s = getComputedStyle(el); if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const defile = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 1) return true; } return false; };
  const cache = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/(hidden|clip)/.test(s.overflowX) || /(hidden|clip)/.test(s.overflow)) { const r = p.getBoundingClientRect(), e = el.getBoundingClientRect(); if (e.left >= r.left - 1 && e.right <= r.right + 1) return false; return true; } } return false; };
  const nom = el => (el.id ? "#" + el.id : el.tagName.toLowerCase()) + (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
  const texte = el => (el.innerText || el.value || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 40);
  window.rtAuditDims = function (ecran, racine) {
    const W = document.documentElement.clientWidth, P = [], vus = new Set();
    const ajoute = (type, el, detail) => { const k = type + nom(el) + texte(el); if (vus.has(k)) return; vus.add(k); P.push({ ecran, type, el: nom(el), texte: texte(el), detail }); };
    const sw = document.documentElement.scrollWidth;
    if (sw > W + 1) P.push({ ecran, type: "page trop large", el: "html", texte: "", detail: sw + " px pour " + W + " px" });
    const tous = (racine || document.body).querySelectorAll("*");
    for (const el of tous) {
      if (!vis(el) || el.closest("svg, .leaflet-container, canvas, #rtTour .rt-tour-spot")) continue;
      const r = el.getBoundingClientRect();
      if ((r.right > W + 1 || r.left < -1) && !defile(el) && !cache(el) && getComputedStyle(el).position !== "fixed" || (getComputedStyle(el).position === "fixed" && (r.right > W + 1 || r.left < -1) && r.width < W)) {
        if (![...el.children].some(c => vis(c) && (c.getBoundingClientRect().right > W + 1))) ajoute("sort de l'écran", el, Math.round(r.left) + " → " + Math.round(r.right) + " (écran " + W + ")");
      }
      const s = getComputedStyle(el);
      if (el.children.length === 0 && el.scrollWidth > el.clientWidth + 2 && /(hidden|clip)/.test(s.overflowX + s.overflow) && s.textOverflow !== "ellipsis" && el.clientWidth > 0) ajoute("texte coupé", el, el.scrollWidth + " > " + el.clientWidth);
      if (W < 768 && /^(BUTTON|A|SUMMARY|SELECT|INPUT)$/.test(el.tagName) && !/hidden|checkbox|radio/.test(el.type || "") && (r.height < 32 || r.width < 32) && !el.closest(".leaflet-container")) ajoute("cible petite", el, Math.round(r.width) + "×" + Math.round(r.height));
    }
    return P;
  };
})();
