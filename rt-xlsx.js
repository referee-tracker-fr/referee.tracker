/* rt-xlsx.js — b89 : export Excel (.xlsx) sans bibliothèque externe.
   window.rtXlsx(nomFichier, [{ nom: "Feuille", lignes: [[...entêtes], [...], ...] }])
   Nombres → cellules numériques ; dates ISO → texte lisible ; le reste → texte. */
(function () {
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const enc = new TextEncoder();
  const xml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
  const col = (i) => { let s = ""; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const dateIso = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
  function cellule(v, ref, entete) {
    if (v === null || v === undefined || v === "") return "";
    if (typeof v === "boolean" || v === "true" || v === "false") v = (v === true || v === "true") ? "oui" : "non";
    if (typeof v === "number" && isFinite(v)) return '<c r="' + ref + '"' + (entete ? ' s="1"' : "") + "><v>" + v + "</v></c>";
    if (typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v) && v.length < 15 && !/^0\d/.test(v)) return '<c r="' + ref + '"><v>' + v + "</v></c>";
    if (typeof v === "string" && dateIso.test(v)) { const d = new Date(v); if (!isNaN(d)) v = d.toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }); }
    if (typeof v === "object") v = JSON.stringify(v);
    return '<c r="' + ref + '" t="inlineStr"' + (entete ? ' s="1"' : "") + "><is><t>" + xml(v) + "</t></is></c>";
  }
  function feuille(lignes) {
    const larg = [];
    lignes.forEach((l) => l.forEach((v, j) => { larg[j] = Math.min(60, Math.max(larg[j] || 8, String(v == null ? "" : v).length + 2)); }));
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      (larg.length ? "<cols>" + larg.map((w, j) => '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>').join("") + "</cols>" : "") +
      "<sheetData>" + lignes.map((l, i) => '<row r="' + (i + 1) + '">' + l.map((v, j) => cellule(v, col(j) + (i + 1), i === 0)).join("") + "</row>").join("") + "</sheetData>" +
      (lignes.length > 1 && lignes[0].length ? '<autoFilter ref="A1:' + col(lignes[0].length - 1) + lignes.length + '"/>' : "") + "</worksheet>";
  }
  function zip(fichiers, type) {   // archive ZIP « stockée » (sans compression) : lisible par Excel, Numbers, LibreOffice
    const parts = [], centre = []; let off = 0;
    const u16 = (n) => [n & 255, (n >> 8) & 255], u32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
    fichiers.forEach((f) => {
      const nom = enc.encode(f.nom), data = enc.encode(f.contenu), c = crc32(data);
      const loc = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(data.length), ...u32(data.length), ...u16(nom.length), ...u16(0)]);
      parts.push(loc, nom, data);
      centre.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(c), ...u32(data.length), ...u32(data.length), ...u16(nom.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nom);
      off += loc.length + nom.length + data.length;
    });
    const tailleC = centre.reduce((t, p) => t + p.length, 0);
    const fin = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(fichiers.length), ...u16(fichiers.length), ...u32(tailleC), ...u32(off), ...u16(0)]);
    return new Blob([...parts, ...centre, fin], { type: type || "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }
  window.rtXlsx = function (nomFichier, feuilles) {
    const fs = feuilles.filter((f) => f && f.lignes && f.lignes.length);
    const noms = fs.map((f, i) => (String(f.nom || "Feuille " + (i + 1)).replace(/[\\\/\?\*\[\]:]/g, " ").slice(0, 31)));
    const fichiers = [
      { nom: "[Content_Types].xml", contenu: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + fs.map((_, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("") + "</Types>" },
      { nom: "_rels/.rels", contenu: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { nom: "xl/workbook.xml", contenu: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + noms.map((n, i) => '<sheet name="' + xml(n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join("") + "</sheets></workbook>" },
      { nom: "xl/_rels/workbook.xml.rels", contenu: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + fs.map((_, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join("") + '<Relationship Id="rId' + (fs.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
      { nom: "xl/styles.xml", contenu: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' }
    ].concat(fs.map((f, i) => ({ nom: "xl/worksheets/sheet" + (i + 1) + ".xml", contenu: feuille(f.lignes) })));
    const url = URL.createObjectURL(zip(fichiers)), a = document.createElement("a");
    a.href = url; a.download = /\.xlsx$/i.test(nomFichier) ? nomFichier : nomFichier + ".xlsx";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  // b269 — PowerPoint (.pptx) écrit à la main, comme le .xlsx : pas de bibliothèque. Une diapo = un titre, un sous-titre, un tableau.
  //   window.rtPptx(nomFichier, [{ titre, sous, entetes: [...], lignes: [[...], ...] }])  ·  la première diapo sans lignes sert de page de garde.
  const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const ENT = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/";
  const rels = (l) => ENT + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + l.map((x, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + REL + x[0] + '" Target="' + x[1] + '"/>').join("") + "</Relationships>";
  const ARBRE = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
  const run = (t, sz, gras, coul) => (String(t == null ? "" : t) === "" ? '<a:p><a:endParaRPr lang="fr-FR" sz="' + sz + '"/></a:p>' : '<a:p><a:r><a:rPr lang="fr-FR" sz="' + sz + '"' + (gras ? ' b="1"' : "") + '><a:solidFill><a:srgbClr val="' + coul + '"/></a:solidFill></a:rPr><a:t>' + xml(t) + "</a:t></a:r></a:p>");
  const boite = (id, nom, x, y, w, h, corps) => '<p:sp><p:nvSpPr><p:cNvPr id="' + id + '" name="' + nom + '"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="' + x + '" y="' + y + '"/><a:ext cx="' + w + '" cy="' + h + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>' + corps + "</p:txBody></p:sp>";
  function diapo(d) {
    const L = d.lignes || [], E = d.entetes || [], n = Math.max(E.length, ...L.map((l) => l.length), 1), W = 10972800, w1 = n > 1 ? Math.round(W * 0.4) : W, wn = n > 1 ? Math.floor((W - w1) / (n - 1)) : 0;
    const cell = (v, entete, pair) => '<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>' + run(v, 1400, entete, entete ? "FFFFFF" : "0B1F3B") + '</a:txBody><a:tcPr><a:solidFill><a:srgbClr val="' + (entete ? "0B1F3B" : pair ? "F3F6FB" : "FFFFFF") + '"/></a:solidFill></a:tcPr></a:tc>';
    const ligne = (l, entete, i) => '<a:tr h="370840">' + Array.from({ length: n }, (_, k) => cell(l[k], entete, i % 2 === 1)).join("") + "</a:tr>";
    const tableau = L.length ? '<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="4" name="Tableau"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="609600" y="1524000"/><a:ext cx="' + W + '" cy="' + 370840 * (L.length + (E.length ? 1 : 0)) + '"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1" bandRow="1"/><a:tblGrid>' +
      Array.from({ length: n }, (_, k) => '<a:gridCol w="' + (k ? wn : w1) + '"/>').join("") + "</a:tblGrid>" + (E.length ? ligne(E, true, 0) : "") + L.map((l, i) => ligne(l, false, i)).join("") + "</a:tbl></a:graphicData></a:graphic></p:graphicFrame>" : "";
    const garde = !L.length;
    return ENT + "<p:sld " + NS + "><p:cSld><p:spTree>" + ARBRE + boite(2, "Titre", 609600, garde ? 2590800 : 381000, 10972800, 800100, run(d.titre, garde ? 4000 : 2800, true, "0B1F3B")) + boite(3, "Sous-titre", 609600, garde ? 3505200 : 1066800, 10972800, 400050, run(d.sous, garde ? 2000 : 1400, false, "5B6B82")) + tableau + '</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>';
  }
  window.rtPptxBlob = function (diapos) {
    const D = (diapos || []).filter(Boolean), tiers = (b) => "<a:" + b + '><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:' + b + ">";
    const coul = [["dk1", "0B1F3B"], ["lt1", "FFFFFF"], ["dk2", "1F2937"], ["lt2", "F3F6FB"], ["accent1", "257DE0"], ["accent2", "F2A600"], ["accent3", "16A34A"], ["accent4", "E0313C"], ["accent5", "7C3AED"], ["accent6", "0FB5AE"], ["hlink", "257DE0"], ["folHlink", "7C3AED"]];
    const police = (b) => "<a:" + b + '><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:' + b + ">";
    const types = "application/vnd.openxmlformats-officedocument.presentationml.";
    return zip([
      { nom: "[Content_Types].xml", contenu: ENT + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="' + types + 'presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="' + types + 'slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="' + types + 'slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>' + D.map((_, i) => '<Override PartName="/ppt/slides/slide' + (i + 1) + '.xml" ContentType="' + types + 'slide+xml"/>').join("") + "</Types>" },
      { nom: "_rels/.rels", contenu: rels([["officeDocument", "ppt/presentation.xml"]]) },
      { nom: "ppt/presentation.xml", contenu: ENT + "<p:presentation " + NS + '><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>' + D.map((_, i) => '<p:sldId id="' + (256 + i) + '" r:id="rId' + (i + 3) + '"/>').join("") + '</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>' },
      { nom: "ppt/_rels/presentation.xml.rels", contenu: rels([["slideMaster", "slideMasters/slideMaster1.xml"], ["theme", "theme/theme1.xml"]].concat(D.map((_, i) => ["slide", "slides/slide" + (i + 1) + ".xml"]))) },
      { nom: "ppt/slideMasters/slideMaster1.xml", contenu: ENT + "<p:sldMaster " + NS + '><p:cSld><p:bg><p:bgRef idx="1001"><a:schemeClr val="bg1"/></p:bgRef></p:bg><p:spTree>' + ARBRE + '</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>' },
      { nom: "ppt/slideMasters/_rels/slideMaster1.xml.rels", contenu: rels([["slideLayout", "../slideLayouts/slideLayout1.xml"], ["theme", "../theme/theme1.xml"]]) },
      { nom: "ppt/slideLayouts/slideLayout1.xml", contenu: ENT + "<p:sldLayout " + NS + ' type="blank" preserve="1"><p:cSld name="Vide"><p:spTree>' + ARBRE + "</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>" },
      { nom: "ppt/slideLayouts/_rels/slideLayout1.xml.rels", contenu: rels([["slideMaster", "../slideMasters/slideMaster1.xml"]]) },
      { nom: "ppt/theme/theme1.xml", contenu: ENT + '<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Referee Tracker"><a:themeElements><a:clrScheme name="Referee Tracker">' + coul.map((c) => "<a:" + c[0] + '><a:srgbClr val="' + c[1] + '"/></a:' + c[0] + ">").join("") + '</a:clrScheme><a:fontScheme name="Referee Tracker">' + police("majorFont") + police("minorFont") + '</a:fontScheme><a:fmtScheme name="Referee Tracker">' + tiers("fillStyleLst") + '<a:lnStyleLst>' + [9525, 19050, 28575].map((w) => '<a:ln w="' + w + '"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>').join("") + "</a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>" + tiers("bgFillStyleLst") + "</a:fmtScheme></a:themeElements></a:theme>" },
    ].concat(D.map((d, i) => ({ nom: "ppt/slides/slide" + (i + 1) + ".xml", contenu: diapo(d) })), D.map((_, i) => ({ nom: "ppt/slides/_rels/slide" + (i + 1) + ".xml.rels", contenu: rels([["slideLayout", "../slideLayouts/slideLayout1.xml"]]) }))), types + "presentation");
  };
  window.rtPptx = function (nomFichier, diapos) {
    const url = URL.createObjectURL(window.rtPptxBlob(diapos)), a = document.createElement("a");
    a.href = url; a.download = /\.pptx$/i.test(nomFichier) ? nomFichier : nomFichier + ".pptx";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  // objets → lignes (entêtes = union des clés, libellés lisibles)
  window.rtXlsxLignes = function (objets, libelles) {
    const cles = []; (objets || []).forEach((o) => Object.keys(o || {}).forEach((k) => { if (!cles.includes(k)) cles.push(k); }));
    return [cles.map((k) => (libelles && libelles[k]) || k.replace(/_/g, " "))].concat((objets || []).map((o) => cles.map((k) => o[k])));
  };
})();
