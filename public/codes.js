// Interpretação do texto lido no código de barras/QR e do texto da etiqueta (OCR).
// Etiquetas Allen-Bradley observadas:
//  - QR (etiquetas novas): https://rok.auto/1783-USP8T?SN=SV5CU5LW  → CAT e série
//  - ITF-14 / UPC: só o GTIN (ex.: 10612598167972), sem o CAT
//  - Code128 pequeno "QTY": quantidade da caixa (ex.: 001) — ignorado
const Codes = (() => {
  const GS = '\x1d';
  // Catálogo típico: 2–4 dígitos (+ até 2 letras), hífen, blocos alfanuméricos. Ex.: 1756-L81ES, 100S-E146ED12C, 2711P-T10C21D8S
  const CAT_RE = /\b(\d{2,4}[A-Z]{0,2}-[A-Z0-9]{1,}(?:-[A-Z0-9]+)*)\b/i;
  const CAT_RE_G = /(^|[^A-Z0-9-])(\d{2,4}[A-Z]{0,2}-[A-Z0-9]{1,}(?:-[A-Z0-9]+)*)/gi;
  // PowerFlex 750 sem hífen (ex.: 20F11NC011JA0NNNNN)
  const PF750_RE = /\b(2[01][FG]\d{2}[A-Z]{2}\d{3}[A-Z0-9]{4,})\b/i;

  const limpar = raw => String(raw || '').replace(/^\][A-Za-z]\d/, '').trim(); // remove prefixo de simbologia (ex.: ]d2)

  function digitoGtinOk(d) {
    let soma = 0;
    for (let i = d.length - 2, peso = 3; i >= 0; i--, peso = 4 - peso) soma += Number(d[i]) * peso;
    return (10 - (soma % 10)) % 10 === Number(d[d.length - 1]);
  }
  // Normaliza EAN-8/UPC-A/EAN-13/GTIN-14 para 14 dígitos; '' se não for GTIN válido.
  function gtin14(s) {
    const d = String(s || '').replace(/\s/g, '');
    if (!/^\d{8}$|^\d{12,14}$/.test(d) || !digitoGtinOk(d)) return '';
    return d.padStart(14, '0');
  }
  // Mesmo produto: GTIN-14 com indicador de embalagem 1–8 (caixa) ↔ GTIN do item (indicador 0).
  // Retorna as variantes para busca (com indicador 0 e o próprio).
  function variantesGtin(g) {
    if (!g) return [];
    const base = g.slice(1, 13);
    const out = new Set([g]);
    for (const ind of '0123456789') {
      const semDv = ind + base;
      let soma = 0;
      for (let i = semDv.length - 1, peso = 3; i >= 0; i--, peso = 4 - peso) soma += Number(semDv[i]) * peso;
      out.add(semDv + ((10 - (soma % 10)) % 10));
    }
    return [...out];
  }

  // GS1 (ex.: DataMatrix GS1): (01) GTIN, (21) série, (240) id adicional do produto/catálogo
  function gs1(s) {
    const out = {};
    const texto = s.replace(/\((\d{2,4})\)/g, GS + '$1');
    if (!/^\x1d?(01|02|10|21|240|241)/.test(texto) || /^\d+$/.test(texto)) return out;
    const fixed = { '01': 14, '02': 14, '11': 6, '13': 6, '15': 6, '17': 6 };
    let i = texto[0] === GS ? 1 : 0;
    while (i < texto.length) {
      const ai3 = texto.substr(i, 3), ai2 = texto.substr(i, 2);
      let ai, len;
      if (ai3 === '240' || ai3 === '241') ai = ai3;
      else if (fixed[ai2]) { ai = ai2; len = fixed[ai2]; }
      else if (ai2 === '10' || ai2 === '21') ai = ai2;
      else break;
      i += ai.length;
      let val;
      if (len) { val = texto.substr(i, len); i += len; }
      else { const end = texto.indexOf(GS, i); val = texto.slice(i, end < 0 ? undefined : end); i = end < 0 ? texto.length : end; }
      if (texto[i] === GS) i++;
      out[ai] = val;
    }
    return out;
  }

  function acharCat(txt) {
    const up = String(txt || '').toUpperCase();
    const pf = up.match(PF750_RE); if (pf) return pf[1];
    CAT_RE_G.lastIndex = 0;
    const m = CAT_RE_G.exec(up);
    return m ? m[2] : '';
  }

  function interpretar(raw) {
    const s = limpar(raw);
    const r = { bruto: s, catalogo: '', serie: '', gtin: '' };

    const g14 = gtin14(s);
    if (g14) { r.gtin = g14; return r; }              // código só numérico = GTIN (sem CAT)

    const g = gs1(s);
    if (g['01']) r.gtin = gtin14(g['01']) || g['01'];
    if (g['21']) r.serie = g['21'];
    if (g['240'] || g['241']) r.catalogo = (g['240'] || g['241']).toUpperCase();

    // URL de QR (ex.: https://rok.auto/1783-USP8T?SN=XXXX)
    if (/^https?:\/\//i.test(s)) {
      try {
        const u = new URL(s);
        for (const [k, v] of u.searchParams) if (/^(sn|ser|serial)$/i.test(k)) r.serie = v;
        const segs = u.pathname.split('/').map(decodeURIComponent).filter(Boolean);
        for (const seg of segs.reverse()) { const c = acharCat(seg.replace(/^details\./i, '').replace(/\.html?$/i, '')); if (c) { r.catalogo = c; break; } }
        if (!r.catalogo) r.catalogo = acharCat([...u.searchParams.values()].join(' '));
      } catch (_) {}
      return r;
    }

    // Identificadores ANSI MH10: 1P = part number, S = série
    if (!r.catalogo) {
      const partes = s.split(/[\x1d\x1e\x04|;,\s]+/).filter(Boolean);
      for (const p of partes) { const m1 = p.match(/^(?:1P|P)(.+)$/i); if (m1 && acharCat(m1[1]) === m1[1].toUpperCase()) { r.catalogo = m1[1].toUpperCase(); break; } }
      if (!r.serie) for (const p of partes) { const m = p.match(/^S([A-Z0-9]{5,})$/i); if (m && !CAT_RE.test(p)) { r.serie = m[1]; break; } }
    }
    if (!r.catalogo) r.catalogo = acharCat(s.toUpperCase().replace(/^CAT(ALOG)?\.?\s*(NO\.?)?\s*/, ''));
    return r;
  }

  // ---- OCR: acha o CAT no texto da etiqueta ----
  // Corrige confusões típicas do OCR no prefixo numérico (O→0, I/l→1, S→5, B→8, Z→2).
  function corrigirPrefixo(tok) {
    const m = tok.match(/^([0-9OIlSBZ]{2,4})([A-Z]{0,2}-.*)$/);
    if (!m) return tok;
    return m[1].replace(/O/g, '0').replace(/[Il]/g, '1') + m[2];
  }
  // Retorna candidatos em ordem de probabilidade.
  function catsDoTexto(texto) {
    const linhas = String(texto || '').toUpperCase().replace(/[—–]/g, '-').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const cands = [];
    const add = (c, peso) => { c = corrigirPrefixo(c.replace(/[^A-Z0-9-]+$/, '')); if (!/^\d{2,4}[A-Z]{0,2}-[A-Z0-9]/.test(c) && !PF750_RE.test(c)) return; const e = cands.find(x => x.cat === c); if (e) e.peso += peso; else cands.push({ cat: c, peso }); };
    const tokensCat = l => {
      const out = []; CAT_RE_G.lastIndex = 0; let m;
      const lc = l.replace(/([0-9OIlSBZ]{2,4}[A-Z]{0,2})\s*-\s*/g, '$1-'); // "1756 - N2" → "1756-N2"
      while ((m = CAT_RE_G.exec(lc))) out.push(m[2]);
      const pf = lc.match(PF750_RE); if (pf) out.push(pf[1]);
      // tokens com prefixo trocado pelo OCR (ex.: "I756-N2")
      for (const t of lc.split(/\s+/)) if (/^[0-9OIlSBZ]{2,4}[A-Z]{0,2}-[A-Z0-9]/.test(t) && /\d/.test(t.slice(0, 4))) out.push(t);
      return out;
    };
    linhas.forEach((l, i) => {
      const ehLinhaCat = /\bCAT\b|CAT\s*NO|CATALOG/.test(l);
      for (const t of tokensCat(l)) {
        let peso = 1;
        if (ehLinhaCat) peso += 5;                                  // "CAT 1756-N2" na mesma linha
        if (i > 0 && /\bCAT\b/.test(linhas[i - 1])) peso += 5;       // "CAT" na linha de cima
        if (/^(KCC|R-R|PN|DIR|INSTRUCTION)/.test(l)) peso -= 3;     // certificações, publicações, P/N
        add(t, peso);
      }
    });
    return cands.filter(c => c.peso > 0).sort((a, b) => b.peso - a.peso).map(c => c.cat);
  }

  return { interpretar, catsDoTexto, gtin14, variantesGtin, CAT_RE };
})();
if (typeof module !== 'undefined') module.exports = Codes;
