// injecté dans la page : renvoie les défauts visibles de la zone affichée
window.__mesure = function (racine) {
  const W = innerWidth, P = [], vus = {};
  const st = new Map(), S = e => { let s = st.get(e); if (!s) st.set(e, s = getComputedStyle(e)); return s; };
  const nom = e => (e.id && !/\d{3}/.test(e.id) ? "#" + e.id : e.tagName.toLowerCase()) + (typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
  const chemin = e => (e.parentElement ? nom(e.parentElement) + " > " : "") + nom(e);
  const txt = e => (e.innerText || e.value || e.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 50);
  const aj = (t, e, d) => { const k = t + "|" + chemin(e); if (vus[k]) { vus[k].n++; return; } P.push(vus[k] = { t, el: chemin(e), txt: txt(e), d, n: 1 }); };
  const visible = e => { if (!e.checkVisibility()) return false; for (let a = e; a && a !== document.documentElement; a = a.parentElement) { const s = S(a); if (s.display === "none" || s.visibility === "hidden" || +s.opacity === 0) return false; } const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
  const lecteur = e => { const s = S(e); return s.clip === "rect(0px, 0px, 0px, 0px)" || s.clipPath === "inset(50%)" || (e.offsetWidth <= 1); };
  if (document.documentElement.scrollWidth > W + 1) P.push({ t: "page plus large que l'écran", el: "page", txt: "", d: document.documentElement.scrollWidth - W + " px de trop", n: 1 });
  // texte illisible : presque de la couleur de son fond (dégradé = moyenne de ses couleurs ; sur une image, on ne sait pas dire)
  const rvb = c => { const m = /rgba?\(([^)]+)\)/.exec(c); if (m) { const v = m[1].split(/[ ,/]+/).map(Number); return [v[0], v[1], v[2], v[3] === undefined ? 1 : v[3]]; } const k = /color\(srgb ([^)]+)\)/.exec(c); if (!k) return null; const v = k[1].split(/[ /]+/).map(Number); return [v[0] * 255, v[1] * 255, v[2] * 255, v[3] === undefined ? 1 : v[3]]; };
  const sur = (h, b) => [0, 1, 2].map(i => h[i] * h[3] + b[i] * (1 - h[3])), lum = c => c.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((t, v, i) => t + v * [.2126, .7152, .0722][i], 0);
  const contraste = e => { const pile = []; for (let a = e; a; a = a.parentElement) { const s = S(a), im = s.backgroundImage; if (/url\(/.test(im)) return 99; const L = im === "none" ? [] : (im.match(/rgba?\([^)]+\)|color\(srgb [^)]+\)/g) || []).map(rvb).filter(Boolean); if (L.length) pile.push([0, 1, 2, 3].map(i => L.reduce((t, c) => t + c[i], 0) / L.length)); const f = rvb(s.backgroundColor); if (f && f[3]) pile.push(f); if (pile.length && pile[pile.length - 1][3] >= .99) break; }
    let fond = [255, 255, 255]; for (const c of pile.reverse()) fond = sur(c, fond); const t = rvb(S(e).color); if (!t) return 99; const x = lum(sur(t, fond)), y = lum(fond); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const feuilles = [];
  for (const e of racine.querySelectorAll("*")) {
    if (e.closest("svg") && e.tagName !== "svg" || e.closest(".leaflet-container,canvas,option,select > *")) continue;
    if (!visible(e) || lecteur(e)) continue;
    if (e.closest("aside.side")) continue;
    const r = e.getBoundingClientRect(), s = S(e);
    // conteneur qui coupe ou défile
    let coupe = null, defil = false;
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const o = S(a); if (/auto|scroll/.test(o.overflowX) && a.scrollWidth > a.clientWidth + 1) { defil = true; break; } if (/hidden|clip/.test(o.overflowX)) { const q = a.getBoundingClientRect(); if (r.right > q.right + 2 || r.left < q.left - 2) { coupe = a; break; } } if (o.position === "fixed") break; }
    const texteDirect = [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim());
    // éléments collés : case à cocher ou pastille contre un voisin
    if ((e.type === "checkbox" || /rond|avatar/.test(e.className)) && e.nextElementSibling && visible(e.nextElementSibling)) { const q = e.nextElementSibling.getBoundingClientRect(), g = q.left - r.right; if (q.top < r.bottom && q.bottom > r.top && g < 4 && g > -40) aj("éléments collés", e, Math.round(g) + " px d'écart"); }
    const inter = /^(BUTTON|A|SUMMARY|SELECT|INPUT|TEXTAREA)$/.test(e.tagName);
    if (texteDirect || inter) {
      if (!defil && !coupe && (r.right > W + 1 || r.left < -1)) aj("sort de l'écran", e, Math.round(r.left) + "→" + Math.round(r.right));
      if (coupe && !defil) aj("contenu coupé par son cadre", e, nom(coupe));
      if (texteDirect && e.scrollWidth > e.clientWidth + 2 && e.clientWidth && /hidden|clip/.test(s.overflowX)) aj(s.textOverflow === "ellipsis" ? "texte raccourci par …" : "texte coupé net", e, e.scrollWidth - e.clientWidth + " px cachés");
      if (texteDirect && e.scrollHeight > e.clientHeight + 3 && e.clientHeight && /hidden|clip/.test(s.overflowY)) aj(s.webkitLineClamp !== "none" ? "texte raccourci par …" : "texte coupé en hauteur", e, e.scrollHeight - e.clientHeight + " px cachés");
      if (texteDirect && !e.disabled && parseFloat(s.fontSize) > 0 && !/text/.test(s.webkitBackgroundClip)) { const k = contraste(e); if (k < 1.8) aj("texte illisible sur son fond", e, "contraste " + k.toFixed(1)); }
      if (texteDirect && parseFloat(s.fontSize) > 0 && parseFloat(s.fontSize) < 11) aj("texte minuscule", e, s.fontSize);
      if (W < 768 && inter && !/hidden|checkbox|radio|range|file/.test(e.type || "") && (r.height < 32 || r.width < 28) && !(e.tagName === "A" && s.display === "inline")) aj("bouton trop petit au doigt", e, Math.round(r.width) + "×" + Math.round(r.height));
      if (texteDirect) { const lh = parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.3, g = document.createRange(), t = txt(e); g.selectNodeContents(e); const l = Math.round(Math.min(g.getBoundingClientRect().height, r.height) / lh); if (s.webkitLineClamp === "none" && l >= 4 && l < 99 && r.width < 90 && t.length > 12) aj("colonne écrasée", e, Math.round(r.width) + " px de large, " + l + " lignes"); }
      let masque = !e.checkVisibility(); if (!masque) for (let d = e.closest("details:not([open])"); d; d = d.parentElement && d.parentElement.closest("details:not([open])")) { const s = d.querySelector(":scope > summary"); if (!s || !s.contains(e)) { masque = true; break; } } for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { if (/auto|scroll|hidden|clip/.test(S(a).overflowY)) { const q = a.getBoundingClientRect(); if (r.bottom > q.bottom + 1 || r.top < q.top - 1) { masque = true; break; } } }
      if (!defil && !coupe && !masque && s.position !== "fixed") feuilles.push([e, r]);
    }
  }
  // chevauchements entre textes ou boutons voisins, à partir des vraies boîtes de texte
  const boites = feuilles.map(([e]) => { let b, lignes; if (/^(BUTTON|SELECT|INPUT|TEXTAREA)$/.test(e.tagName)) b = e.getBoundingClientRect(); else { const g = document.createRange(), L = [...e.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim()); if (!L.length) return null; g.setStartBefore(L[0]); g.setEndAfter(L[L.length - 1]); b = g.getBoundingClientRect(); lignes = [...g.getClientRects()]; if (/hidden|clip/.test(S(e).overflowX)) { const q = e.getBoundingClientRect(); lignes = lignes.filter(z => z.top < q.bottom - 3).map(z => ({ left: z.left, top: z.top, right: Math.min(z.right, q.right), bottom: z.bottom })); b = q; } } return { e, lignes: lignes || [b], l: b.left, r: b.right, t: b.top, b: b.bottom, f: (() => { for (let a = e; a; a = a.parentElement) { const p = S(a).position; if (p === "fixed" || p === "sticky") return a; } return null; })() }; }).filter(x => x && x.r - x.l > 2 && x.b - x.t > 2).sort((a, b) => a.t - b.t);
  for (let i = 0; i < boites.length; i++) for (let j = i + 1; j < boites.length && boites[j].t < boites[i].b - 3; j++) {
    const a = boites[i], b = boites[j]; if (a.f !== b.f || a.e.contains(b.e) || b.e.contains(a.e)) continue;
    let x = 0, y = 0; for (const p of a.lignes) for (const q of b.lignes) { const u = Math.min(p.right, q.right) - Math.max(p.left, q.left), v = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (u > 3 && v > 4 && u * v > x * y) { x = u; y = v; } }   // ligne par ligne : un texte qui continue à la ligne ne couvre pas son voisin
    const cou = e => { for (let z = e; z && z !== document.body; z = z.parentElement) { const s = S(z); if (z.hasAttribute("popover") || s.position === "fixed" || s.position === "sticky" || (s.position === "absolute" && s.zIndex !== "auto")) return z; } return null; }; if (x > 3 && y > 4 && cou(a.e) === cou(b.e)) aj("deux éléments se chevauchent", a.e, "avec " + chemin(b.e) + " « " + txt(b.e).slice(0, 25) + " » " + Math.round(x) + "×" + Math.round(y));
  }
  return P;
};
