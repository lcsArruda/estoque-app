// App de estoque — telas e fluxo. Rotas por hash: #/scan, #/ocr, #/produto/ID, #/novo, #/editar/ID, #/estoque, #/historico, #/mais
const $ = (sel, el = document) => el.querySelector(sel);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtData = iso => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const TIPO = { E: 'Entrada', S: 'Saída', A: 'Ajuste' };

let pendente = null;   // dados da última leitura (para pré-preencher cadastro / registrar código lido)
let scanner = null;    // instância Html5Qrcode

function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
  clearTimeout(t._h); t._h = setTimeout(() => (t.className = ''), 2600);
}
function setTitulo(txt, voltar = false) {
  $('#titulo').textContent = txt;
  $('#btnVoltar').hidden = !voltar;
}
$('#btnVoltar').onclick = () => history.length > 1 ? history.back() : (location.hash = '#/scan');

// ---------- Roteador ----------
async function rota() {
  await pararCamera();
  Ocr.parar();
  const [, nome, arg] = (location.hash || '#/scan').split('/');
  document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === nome));
  try {
    if (nome === 'produto') return await telaProduto(Number(arg));
    if (nome === 'novo') return await telaForm(null);
    if (nome === 'ocr') return await telaOcr();
    if (nome === 'editar') return await telaForm(Number(arg));
    if (nome === 'estoque') return await telaEstoque();
    if (nome === 'historico') return await telaHistorico();
    if (nome === 'mais') return await telaMais();
    return telaScan();
  } catch (e) { console.error(e); toast(e.message || String(e), true); }
}
window.addEventListener('hashchange', rota);
const ir = h => (location.hash === h ? rota() : (location.hash = h));   // recarrega a tela mesmo se a rota for a mesma

// ---------- Escanear ----------
function telaScan() {
  setTitulo('Escanear');
  view.innerHTML = `
    <div class="card stack">
      <div id="reader"></div>
      <button id="btnCam" class="btn primary block">Ligar câmera</button>
      <p class="muted small" id="camMsg">Aponte para o código de barras, QR ou DataMatrix da etiqueta.</p>
    </div>
    <form id="fManual" class="card stack">
      <label for="codManual">Ou digite / use leitor USB-Bluetooth</label>
      <div class="row"><input id="codManual" class="grow" placeholder="Ex.: 1756-L81ES" autocomplete="off" autocapitalize="characters">
      <button class="btn">OK</button></div>
    </form>`;
  $('#btnCam').onclick = () => scanner && scanner.isScanning ? pararCamera().then(() => $('#btnCam').textContent = 'Ligar câmera') : ligarCamera();
  $('#fManual').onsubmit = e => { e.preventDefault(); const v = $('#codManual').value.trim(); if (v) tratarCodigo(v); };
  ligarCamera();
}

async function ligarCamera() {
  const btn = $('#btnCam'), msg = $('#camMsg');
  if (!btn) return;
  if (!window.isSecureContext) { msg.textContent = 'A câmera só funciona em HTTPS (ou localhost). Use o endereço https:// mostrado no servidor.'; return; }
  try {
    const F = Html5QrcodeSupportedFormats;
    scanner = new Html5Qrcode('reader', {
      formatsToSupport: [F.QR_CODE, F.DATA_MATRIX, F.CODE_128, F.CODE_39, F.CODE_93, F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.ITF, F.PDF_417, F.AZTEC],
      experimentalFeatures: { useBarCodeDetectorIfSupported: true }, verbose: false,
    });
    btn.disabled = true;
    await scanner.start({ facingMode: 'environment' },
      { fps: 10, qrbox: (w, h) => ({ width: Math.floor(w * 0.85), height: Math.floor(Math.min(h * 0.6, w * 0.6)) }) },
      txt => {
        if (txt.trim().length < 5) return;          // ignora o código pequeno "QTY" (ex.: 001)
        navigator.vibrate && navigator.vibrate(80); pararCamera().then(() => tratarCodigo(txt));
      },
      () => {});
    btn.textContent = 'Desligar câmera';
  } catch (e) {
    console.error(e);
    msg.textContent = 'Não foi possível abrir a câmera: ' + (e.message || e) + '. Verifique a permissão de câmera do navegador.';
  } finally { if (btn) btn.disabled = false; }
}
async function pararCamera() {
  if (scanner && scanner.isScanning) { try { await scanner.stop(); scanner.clear(); } catch (_) {} }
}

// Fluxo automático:
//  1. produto já conhecido (código, GTIN ou CAT) → abre o produto (e aprende o GTIN, se novo)
//  2. CAT no código (QR rok.auto etc.) → cadastro já preenchido
//  3. só GTIN → procura na planilha importada; senão lê o CAT impresso na etiqueta (OCR)
async function tratarCodigo(raw) {
  const info = Codes.interpretar(raw);
  pendente = info;
  let p = await DB.findByCodigo(info.bruto);
  if (!p && info.gtin) p = await DB.findByGtin(info.gtin);
  if (!p && info.catalogo) p = await DB.findByCatalogo(info.catalogo);
  if (!p && !info.gtin) p = await DB.findByCatalogo(info.bruto);
  if (p) return abrirProdutoAprendendo(p, info);
  if (!info.catalogo && info.gtin) {
    const c = await DB.catalogoPorGtin(info.gtin);
    if (c) info.catalogo = c.cat;
  }
  if (info.catalogo) return resolverCat(info.catalogo, info);
  if (info.gtin) return ir('#/ocr');   // etiqueta antiga: só GTIN no código de barras
  toast('Produto não cadastrado'); ir('#/novo');
}
async function abrirProdutoAprendendo(p, info) {
  if (info.gtin && !(await DB.findByGtin(info.gtin))) { await DB.vincularCodigo(p.id, info.gtin); toast('GTIN vinculado a ' + p.catalogo); }
  pendente = info;
  ir('#/produto/' + p.id);
}
// CAT conhecido (do QR, da planilha ou do OCR): abre o produto existente ou o cadastro preenchido.
async function resolverCat(cat, info) {
  info.catalogo = cat;
  const p = await DB.findByCatalogo(cat);
  if (p) return abrirProdutoAprendendo(p, info);
  pendente = info;
  ir('#/novo');
}
// Dados do catálogo: planilha importada > tabela interna > família pelo prefixo
async function sugestao(cat) {
  if (!cat) return null;
  const c = await DB.catalogoPorCat(cat);
  const ab = CatalogoAB.sugerir(cat);
  if (c) return { descricao: c.descricao || ab?.descricao || '', familia: c.familia || ab?.familia || '', fabricante: c.fabricante || ab?.fabricante || '', fonte: 'planilha importada' };
  return ab;
}
const linkRockwell = cat => cat ? `<a href="https://rok.auto/${encodeURIComponent(cat)}" target="_blank" rel="noopener">Ver na Rockwell ↗</a>` : '';

// ---------- OCR: ler o CAT impresso ----------
async function telaOcr() {
  const info = pendente || {};
  setTitulo('Ler CAT da etiqueta', true);
  view.innerHTML = `
    <div class="card stack">
      <p class="small">${info.gtin ? `Código de barras só tem o GTIN <span class="mono">${esc(info.gtin)}</span>. ` : ''}<b>Enquadre o texto “CAT …” da etiqueta</b> no retângulo.</p>
      <div class="ocr-box"><video id="ocrVideo" playsinline muted></video><div class="ocr-frame"></div></div>
      <p class="muted small" id="ocrMsg">Preparando leitura de texto…</p>
      <div id="ocrCands" class="chips"></div>
    </div>
    <form id="fCat" class="card stack">
      <label for="catManual">Ou digite o CAT</label>
      <div class="row"><input id="catManual" class="grow" placeholder="Ex.: 1756-A13" autocapitalize="characters" autocomplete="off"><button class="btn">OK</button></div>
    </form>`;
  const escolher = cat => { Ocr.parar(); navigator.vibrate && navigator.vibrate(80); resolverCat(cat.toUpperCase(), info); };
  $('#fCat').onsubmit = e => { e.preventDefault(); const v = $('#catManual').value.trim(); if (v) escolher(v); };
  $('#ocrCands').onclick = e => { const b = e.target.closest('button'); if (b) escolher(b.dataset.cat); };
  const conhecido = async c => CatalogoAB.conhece(c) || !!(await DB.catalogoPorCat(c)) || !!(await DB.findByCatalogo(c));
  try {
    await Ocr.iniciar($('#ocrVideo'), {
      status: t => { const m = $('#ocrMsg'); if (m) m.textContent = t; },
      candidatos: async lista => {
        const box = $('#ocrCands'); if (!box) return;
        box.innerHTML = lista.slice(0, 4).map(c => `<button type="button" class="chip" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
      },
      // aceita sozinho se o CAT é conhecido ou se apareceu igual em 2 leituras
      aceitar: async (cat, repeticoes) => (await conhecido(cat)) || repeticoes >= 2,
      lido: cat => escolher(cat),
    });
  } catch (e) { const m = $('#ocrMsg'); if (m) m.textContent = 'Não foi possível ler texto: ' + (e.message || e) + '. Digite o CAT abaixo.'; }
}

// ---------- Produto + movimentação ----------
async function telaProduto(id) {
  const p = await DB.getProduto(id);
  if (!p) { toast('Produto não encontrado', true); location.hash = '#/estoque'; return; }
  const lido = pendente; pendente = null;
  setTitulo(p.catalogo, true);
  const movs = await DB.listMovimentacoes(id);
  const baixo = p.estoqueMin > 0 && p.saldo <= p.estoqueMin;
  view.innerHTML = `
    <div class="card">
      <div class="row"><div class="grow">
        <b class="mono">${esc(p.catalogo)}</b>
        <div>${esc(p.descricao) || '<span class="muted">sem descrição</span>'}</div>
        <div class="muted small">${esc(p.fabricante)}${p.familia ? ' · ' + esc(p.familia) : ''}${p.localizacao ? ' · Local: ' + esc(p.localizacao) : ''}</div>
        <div class="small">${linkRockwell(p.catalogo)}</div>
      </div>
      <div style="text-align:right"><div class="saldo" id="saldo">${p.saldo}</div><span class="badge ${baixo ? 'low' : ''}">${baixo ? 'abaixo do mínimo' : 'saldo'}</span></div></div>
      ${lido ? `<p class="muted small">Lido: <span class="mono">${esc(lido.bruto)}</span>${lido.serie ? ' · Série: ' + esc(lido.serie) : ''}</p>` : ''}
    </div>
    <form id="fMov" class="card stack">
      <div class="seg" id="seg"><button type="button" data-t="E" class="on">Entrada</button><button type="button" data-t="S">Saída</button><button type="button" data-t="A">Ajuste</button></div>
      <label id="lblQtd" for="qtd">Quantidade</label>
      <div class="qty"><button type="button" class="btn" id="menos">−</button><input id="qtd" type="number" inputmode="numeric" min="0" step="1" value="1"><button type="button" class="btn" id="mais">+</button></div>
      <input id="obs" placeholder="Observação (OS, máquina, requisitante…)" maxlength="200">
      <button class="btn ok block" id="btnLancar">Lançar entrada</button>
    </form>
    <div class="row" style="margin-bottom:12px"><a class="btn grow" href="#/editar/${p.id}">Editar produto</a><a class="btn grow" href="#/scan">Escanear outro</a></div>
    <h3>Histórico</h3>
    ${listaMovs(movs, false)}`;

  let tipo = 'E';
  const btn = $('#btnLancar');
  $('#seg').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    tipo = b.dataset.t;
    $('#seg').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
    $('#lblQtd').textContent = tipo === 'A' ? 'Saldo contado (inventário)' : 'Quantidade';
    $('#qtd').value = tipo === 'A' ? p.saldo : 1;
    btn.textContent = { E: 'Lançar entrada', S: 'Lançar saída', A: 'Ajustar saldo' }[tipo];
    btn.className = 'btn block ' + (tipo === 'E' ? 'ok' : 'primary');
  };
  $('#menos').onclick = () => { $('#qtd').value = Math.max(0, (parseInt($('#qtd').value) || 0) - 1); };
  $('#mais').onclick = () => { $('#qtd').value = (parseInt($('#qtd').value) || 0) + 1; };
  $('#fMov').onsubmit = async e => {
    e.preventDefault();
    btn.disabled = true;
    try {
      const novo = await DB.movimentar(p.id, tipo, $('#qtd').value, $('#obs').value.trim(), lido ? lido.bruto : '');
      toast(`${TIPO[tipo]} registrad${tipo === "A" ? "o" : "a"}. Saldo: ${novo}`);
      await telaProduto(p.id);
    } catch (err) { toast(err.message, true); btn.disabled = false; }
  };
}

function listaMovs(movs, comProduto, prods = {}) {
  if (!movs.length) return '<p class="empty">Nenhuma movimentação.</p>';
  return '<ul class="list">' + movs.map(m => {
    const p = prods[m.produtoId];
    return `<li ${comProduto ? `onclick="location.hash='#/produto/${m.produtoId}'"` : ''}>
      <div class="grow">
        ${comProduto ? `<b class="mono">${esc(p ? p.catalogo : '#' + m.produtoId)}</b>` : ''}
        <span class="mv-${m.tipo}">${TIPO[m.tipo]}</span> <span class="muted small">${fmtData(m.data)} · saldo após: ${m.saldoApos}</span>
        ${m.obs ? `<div class="small">${esc(m.obs)}</div>` : ''}
      </div>
      <div class="q mv-${m.tipo}">${m.qtd > 0 ? '+' : ''}${m.qtd}</div></li>`;
  }).join('') + '</ul>';
}

// ---------- Cadastro / edição ----------
async function telaForm(id) {
  const p = id ? await DB.getProduto(id) : { catalogo: '', descricao: '', familia: '', fabricante: '', localizacao: '', codigos: [], estoqueMin: 0 };
  if (!p) { location.hash = '#/estoque'; return; }
  const lido = !id ? pendente : null;
  let sug = null;
  if (lido) {
    p.catalogo = lido.catalogo;
    if (!p.catalogo && !lido.gtin && lido.bruto.length <= 40 && !/\s/.test(lido.bruto)) p.catalogo = lido.bruto.toUpperCase();
    // guarda o GTIN (identifica o produto); códigos com nº de série (únicos por peça) não são vinculados
    p.codigos = lido.gtin ? [lido.gtin] : (!lido.serie && lido.bruto.toUpperCase() !== p.catalogo ? [lido.bruto] : []);
    sug = await sugestao(p.catalogo);
    if (sug) { p.descricao = sug.descricao; p.familia = sug.familia; p.fabricante = sug.fabricante; }
  }
  if (!p.fabricante && !id) p.fabricante = 'Allen-Bradley';
  setTitulo(id ? 'Editar produto' : 'Novo produto', true);
  view.innerHTML = `
    <form id="fProd" class="card stack">
      ${lido ? `<p class="muted small">Código lido: <span class="mono">${esc(lido.bruto)}</span>${lido.serie ? '<br>Série: ' + esc(lido.serie) : ''}${lido.gtin ? '<br>GTIN: ' + esc(lido.gtin) : ''}</p>` : ''}
      <div><label for="cat">Nº de catálogo (CAT) *</label><input id="cat" required autocapitalize="characters" value="${esc(p.catalogo)}" placeholder="1756-L81ES"></div>
      <p class="small" id="sugInfo"></p>
      <div><label for="desc">Descrição</label><input id="desc" value="${esc(p.descricao)}" placeholder="ControlLogix 5580 Controlador 3 MB"></div>
      <div><label for="famil">Família</label><input id="famil" value="${esc(p.familia)}" placeholder="ControlLogix"></div>
      <div><label for="fab">Fabricante</label><input id="fab" list="fabs" value="${esc(p.fabricante)}">
        <datalist id="fabs"><option>Allen-Bradley</option><option>Rockwell Automation</option><option>Siemens</option><option>Schneider Electric</option><option>Phoenix Contact</option><option>SICK</option><option>WEG</option><option>Banner</option><option>Festo</option></datalist></div>
      <div><label for="loc">Localização</label><input id="loc" value="${esc(p.localizacao)}" placeholder="Armário A / Prateleira 3"></div>
      <div><label for="min">Estoque mínimo (0 = sem alerta)</label><input id="min" type="number" inputmode="numeric" min="0" value="${p.estoqueMin || 0}"></div>
      <div><label for="cods">Códigos de barras vinculados (um por linha)</label><textarea id="cods" class="mono">${esc((p.codigos || []).join('\n'))}</textarea></div>
      <button class="btn primary block">${id ? 'Salvar' : 'Cadastrar'}</button>
    </form>`;
  const mostrarFonte = (s, cat) => { $('#sugInfo').innerHTML = (s ? `<span class="badge">Preenchido: ${esc(s.fonte)}</span> ` : (cat ? '<span class="muted">CAT não encontrado nas tabelas — complete a descrição.</span> ' : '')) + linkRockwell(cat); };
  mostrarFonte(sug, p.catalogo);
  // Ao digitar/alterar o CAT, preenche o que estiver vazio ou que veio de sugestão anterior.
  let ultimaSug = sug;
  $('#cat').onchange = async () => {
    const cat = $('#cat').value.trim().toUpperCase();
    $('#cat').value = cat;
    const s = await sugestao(cat);
    for (const [campo, chave] of [['#desc', 'descricao'], ['#famil', 'familia'], ['#fab', 'fabricante']]) {
      const el = $(campo);
      if (s && s[chave] && (!el.value.trim() || (ultimaSug && el.value === ultimaSug[chave]) || (chave === 'fabricante' && el.value === 'Allen-Bradley'))) el.value = s[chave];
    }
    ultimaSug = s; mostrarFonte(s, cat);
  };
  $('#fProd').onsubmit = async e => {
    e.preventDefault();
    Object.assign(p, {
      catalogo: $('#cat').value, descricao: $('#desc').value.trim(), familia: $('#famil').value.trim(), fabricante: $('#fab').value.trim(),
      localizacao: $('#loc').value.trim(), estoqueMin: Math.max(0, parseInt($('#min').value) || 0),
      codigos: $('#cods').value.split('\n').map(s => s.trim()).filter(Boolean),
    });
    try {
      const novoId = await DB.salvarProduto(p);
      toast(id ? 'Produto salvo' : 'Produto cadastrado');
      pendente = lido;
      location.replace('#/produto/' + novoId);
    } catch (err) { toast(err.message, true); }
  };
}

// ---------- Estoque ----------
async function telaEstoque() {
  setTitulo('Estoque');
  const prods = (await DB.listProdutos()).sort((a, b) => a.catalogo.localeCompare(b.catalogo));
  view.innerHTML = `
    <div class="row" style="margin-bottom:12px"><input id="busca" class="grow" placeholder="Buscar catálogo, descrição, local…" type="search"><a class="btn primary" href="#/novo">+ Novo</a></div>
    <p class="muted small" id="resumo"></p>
    <ul class="list" id="lista"></ul>`;
  const desenhar = () => {
    const q = $('#busca').value.trim().toUpperCase();
    const f = prods.filter(p => !q || [p.catalogo, p.descricao, p.familia, p.fabricante, p.localizacao].join(' ').toUpperCase().includes(q));
    $('#resumo').textContent = `${f.length} itens · ${f.reduce((s, p) => s + (p.saldo || 0), 0)} unidades`;
    $('#lista').innerHTML = f.length ? f.map(p => {
      const baixo = p.estoqueMin > 0 && p.saldo <= p.estoqueMin;
      return `<li onclick="location.hash='#/produto/${p.id}'"><div class="grow"><b class="mono">${esc(p.catalogo)}</b>
        <span class="small">${esc(p.descricao)}</span><div class="muted small">${esc(p.fabricante)}${p.localizacao ? ' · ' + esc(p.localizacao) : ''}
        ${baixo ? ' <span class="badge low">mínimo</span>' : ''}</div></div><div class="q">${p.saldo}</div></li>`;
    }).join('') : '<p class="empty">Nenhum produto. Escaneie um código ou toque em “+ Novo”.</p>';
  };
  $('#busca').oninput = desenhar;
  desenhar();
}

// ---------- Histórico geral ----------
async function telaHistorico() {
  setTitulo('Histórico');
  const [movs, prods] = await Promise.all([DB.listMovimentacoes(), DB.listProdutos()]);
  const mapa = Object.fromEntries(prods.map(p => [p.id, p]));
  view.innerHTML = `<input id="busca" placeholder="Filtrar por catálogo ou observação" type="search" style="margin-bottom:12px"><div id="hist"></div>`;
  const desenhar = () => {
    const q = $('#busca').value.trim().toUpperCase();
    const f = movs.filter(m => !q || ((mapa[m.produtoId]?.catalogo || '') + ' ' + m.obs).toUpperCase().includes(q));
    $('#hist').innerHTML = listaMovs(f.slice(0, 300), true, mapa) + (f.length > 300 ? '<p class="muted small">Mostrando 300 mais recentes. Exporte o CSV para ver tudo.</p>' : '');
  };
  $('#busca').oninput = desenhar;
  desenhar();
}

// ---------- Exportar / backup ----------
function baixar(nome, conteudo, tipo) {
  const blob = new Blob([conteudo], { type: tipo });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const csvCampo = v => { const s = String(v ?? ''); return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const csv = linhas => '﻿' + linhas.map(l => l.map(csvCampo).join(';')).join('\r\n'); // ; e BOM: abre direto no Excel pt-BR
const hoje = () => new Date().toISOString().slice(0, 10);

async function telaMais() {
  setTitulo('Exportar e backup');
  view.innerHTML = `
    <div class="card stack">
      <b>Exportar para Excel (CSV)</b>
      <button class="btn block" id="csvProd">Produtos e saldos</button>
      <button class="btn block" id="csvMov">Histórico de movimentações</button>
    </div>
    <div class="card stack">
      <b>Catálogo de produtos (auto-preenchimento)</b>
      <p class="muted small">Importe uma planilha salva como CSV (ex.: lista de preços do distribuidor ou lista de materiais). Colunas reconhecidas: CAT/Catálogo, Descrição, Família, Fabricante, GTIN/UPC/EAN. Ela tem prioridade sobre a tabela interna.</p>
      <p class="small" id="catInfo"></p>
      <label class="btn block" for="arqCat" style="margin:0;color:var(--text)">Importar planilha de catálogo (.csv)…</label>
      <input type="file" id="arqCat" accept=".csv,text/csv,text/plain" hidden>
      <button class="btn block" id="catModelo">Baixar modelo de planilha</button>
      <button class="btn block" id="catLimpar">Limpar catálogo importado</button>
    </div>
    <div class="card stack">
      <b>Backup</b>
      <p class="muted small">Os dados ficam só neste celular/navegador. Faça backup regularmente; limpar os dados do navegador apaga o estoque.</p>
      <button class="btn block" id="bkp">Salvar backup (.json)</button>
      <label class="btn block" for="arq" style="margin:0;color:var(--text)">Restaurar backup…</label>
      <input type="file" id="arq" accept=".json,application/json" hidden>
    </div>
    <div class="card stack">
      <b>Verificação</b>
      <button class="btn block" id="conf">Conferir saldos × histórico</button>
      <p class="muted small" id="confRes"></p>
    </div>`;
  $('#csvProd').onclick = async () => {
    const ps = (await DB.listProdutos()).sort((a, b) => a.catalogo.localeCompare(b.catalogo));
    baixar(`estoque-produtos-${hoje()}.csv`, csv([['Catálogo', 'Descrição', 'Família', 'Fabricante', 'Localização', 'Saldo', 'Estoque mínimo', 'Códigos vinculados', 'Cadastrado em'],
      ...ps.map(p => [p.catalogo, p.descricao, p.familia, p.fabricante, p.localizacao, p.saldo, p.estoqueMin, (p.codigos || []).join(' | '), fmtData(p.criadoEm)])]), 'text/csv');
  };
  $('#csvMov').onclick = async () => {
    const [ms, ps] = await Promise.all([DB.listMovimentacoes(), DB.listProdutos()]);
    const mp = Object.fromEntries(ps.map(p => [p.id, p]));
    baixar(`estoque-movimentacoes-${hoje()}.csv`, csv([['Data', 'Tipo', 'Catálogo', 'Descrição', 'Quantidade', 'Saldo após', 'Observação', 'Código lido'],
      ...ms.map(m => [fmtData(m.data), TIPO[m.tipo], mp[m.produtoId]?.catalogo, mp[m.produtoId]?.descricao, m.qtd, m.saldoApos, m.obs, m.codigoLido])]), 'text/csv');
  };
  const atualizarCatInfo = async () => { $('#catInfo').textContent = `${await DB.catalogoContar()} itens importados.`; };
  atualizarCatInfo();
  $('#catModelo').onclick = () => baixar('modelo-catalogo.csv', csv([['CAT', 'Descrição', 'Família', 'Fabricante', 'GTIN'], ['1756-A13', 'ControlLogix Chassis 13 slots', 'ControlLogix', 'Allen-Bradley', '10612598...']]), 'text/csv');
  $('#catLimpar').onclick = async () => { if (confirm('Apagar o catálogo importado? (Produtos e estoque não são afetados.)')) { await DB.catalogoLimpar(); atualizarCatInfo(); } };
  $('#arqCat').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const itens = lerCatalogoCsv(await lerTexto(f));
      if (!itens.length) throw new Error('Nenhuma linha com CAT encontrada. Verifique o cabeçalho (coluna CAT ou Catálogo).');
      const substituir = confirm(`${itens.length} itens lidos. OK = substituir o catálogo atual; Cancelar = juntar ao atual.`);
      await DB.catalogoImportar(itens, substituir);
      toast(`${itens.length} itens importados`); atualizarCatInfo();
    } catch (err) { toast(err.message, true); }
    e.target.value = '';
  };
  $('#bkp').onclick = async () => baixar(`estoque-backup-${hoje()}.json`, JSON.stringify(await DB.exportarTudo()), 'application/json');
  $('#arq').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!confirm(`Substituir TODOS os dados deste aparelho pelo backup (${data.produtos?.length ?? 0} produtos, ${data.movimentacoes?.length ?? 0} movimentações)?`)) return;
      await DB.importarTudo(data); toast('Backup restaurado');
    } catch (err) { toast(err.message, true); }
    e.target.value = '';
  };
  $('#conf').onclick = async () => {
    const dif = await DB.conferirSaldos();
    $('#confRes').textContent = dif.length ? 'Divergências: ' + dif.map(d => `${d.catalogo} (saldo ${d.saldo}, histórico ${d.historico})`).join('; ') : 'OK — todos os saldos batem com o histórico.';
  };
}

// ---------- Importação de catálogo (CSV) ----------
// Lê UTF-8; se tiver caracteres inválidos, tenta Windows-1252 (CSV salvo pelo Excel em PT-BR).
async function lerTexto(f) {
  const buf = await f.arrayBuffer();
  const utf = new TextDecoder('utf-8').decode(buf);
  return utf.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(buf) : utf;
}
function parseCsv(txt) {
  txt = txt.replace(/^\uFEFF/, '');
  const prim = txt.split(/\r?\n/, 1)[0];
  const sep = [';', '\t', ','].sort((a, b) => prim.split(b).length - prim.split(a).length)[0];
  const linhas = []; let campo = '', linha = [], aspas = false;
  for (let i = 0; i < txt.length; i++) {
    const c = txt[i];
    if (aspas) { if (c === '"') { if (txt[i + 1] === '"') { campo += '"'; i++; } else aspas = false; } else campo += c; }
    else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && txt[i + 1] === '\n') i++; linha.push(campo); linhas.push(linha); linha = []; campo = ''; }
    else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas.filter(l => l.some(x => x.trim()));
}
function lerCatalogoCsv(txt) {
  const linhas = parseCsv(txt);
  if (!linhas.length) return [];
  const sem = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const cab = linhas[0].map(sem);
  const col = re => cab.findIndex(h => re.test(h));
  const iCat = col(/^(cat|cat\.? ?no\.?|catalogo|catalog|catalogo rockwell|n.? ?catalogo|codigo do fabricante|part ?number|pn|modelo|material)$/);
  const iCat2 = iCat >= 0 ? iCat : col(/cat|catalog/);
  if (iCat2 < 0) throw new Error('Não achei a coluna do CAT. Use um cabeçalho "CAT" ou "Catálogo".');
  const iDesc = col(/descri/), iFam = col(/famil/), iFab = col(/fabric|marca|brand|manufact/), iG = col(/gtin|upc|ean|cod.*barra/);
  const out = new Map();
  for (const l of linhas.slice(1)) {
    const cat = (l[iCat2] || '').trim().toUpperCase();
    if (!cat) continue;
    const g = iG >= 0 ? (l[iG] || '').split(/[\s|/]+/).map(Codes.gtin14).filter(Boolean) : [];
    const prev = out.get(cat);
    out.set(cat, {
      cat, descricao: (iDesc >= 0 ? l[iDesc] : '').trim() || prev?.descricao || '',
      familia: (iFam >= 0 ? l[iFam] : '').trim() || prev?.familia || '',
      fabricante: (iFab >= 0 ? l[iFab] : '').trim() || prev?.fabricante || '',
      gtins: [...new Set([...(prev?.gtins || []), ...g])],
    });
  }
  return [...out.values()];
}

// ---------- Início ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW não registrado:', e.message));
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
rota();
