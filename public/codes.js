// Interpretação do texto lido no código de barras/QR.
// Tenta extrair número de catálogo (ex.: 1756-L81ES, 1734-IE4C, 2711P-T10C21D8S, 25B-D010N104)
// e número de série. É heurístico: o texto bruto sempre fica disponível na tela.
const Codes = (() => {
  const GS = '\x1d';
  // Padrão típico de catálogo Allen-Bradley: 2–5 dígitos (+ letra opcional), hífen, blocos alfanuméricos.
  const CAT_RE = /\b(\d{2,4}[A-Z]{0,2}-[A-Z0-9]{2,}(?:-[A-Z0-9]+)*)\b/i;

  function limpar(raw) {
    return String(raw || '').replace(/^\][A-Za-z]\d/, '').trim(); // remove prefixo de simbologia (ex.: ]d2)
  }

  // GS1 (ex.: DataMatrix GS1): (01) GTIN, (21) série, (240) id adicional do produto/catálogo
  function gs1(s) {
    const out = {};
    const texto = s.replace(/\((\d{2,4})\)/g, GS + '$1'); // aceita formato legível "(01)...(21)..."
    if (!/^\x1d?(01|02|10|21|240|241)/.test(texto)) return out;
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

  function interpretar(raw) {
    const s = limpar(raw);
    const r = { bruto: s, catalogo: '', serie: '', gtin: '' };
    const g = gs1(s);
    if (g['01']) r.gtin = g['01'];
    if (g['21']) r.serie = g['21'];
    if (g['240'] || g['241']) r.catalogo = (g['240'] || g['241']).toUpperCase();

    // URL (QR de etiqueta): procura catálogo nos parâmetros/caminho
    let alvo = s;
    try { if (/^https?:\/\//i.test(s)) { const u = new URL(s); alvo = decodeURIComponent(u.pathname + ' ' + [...u.searchParams.values()].join(' ')); } } catch (_) {}

    // Identificadores ANSI MH10 comuns em etiquetas: 1P = part number, S = série
    if (!r.catalogo) {
      const partes = alvo.split(/[\x1d\x1e\x04|;,\s]+/).filter(Boolean);
      for (const p of partes) {
        const m1 = p.match(/^(?:1P|P)(.+)$/i);
        if (m1 && CAT_RE.test(m1[1])) { r.catalogo = m1[1].toUpperCase(); break; }
      }
      if (!r.serie) for (const p of partes) { const m = p.match(/^S([A-Z0-9]{5,})$/i); if (m && !CAT_RE.test(p)) { r.serie = m[1]; break; } }
    }
    if (!r.catalogo) {
      const m = alvo.toUpperCase().replace(/^CAT(ALOG)?\.?\s*(NO\.?)?\s*/, '').match(CAT_RE);
      if (m) r.catalogo = m[1].toUpperCase();
    }
    return r;
  }

  return { interpretar, CAT_RE };
})();
if (typeof module !== 'undefined') module.exports = Codes;
