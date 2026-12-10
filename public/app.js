// App de estoque — telas e fluxo. Rotas por hash: #/scan, #/produto/ID, #/novo, #/editar/ID, #/estoque, #/historico, #/mais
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
  const [, nome, arg] = (location.hash || '#/scan').split('/');
  document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === nome));
  try {
    if (nome === 'produto') return await telaProduto(Number(arg));
    if (nome === 'novo') return await telaForm(null);
    if (nome === 'editar') return await telaForm(Number(arg));
    if (nome === 'estoque') return await telaEstoque();
    if (nome === 'historico') return await telaHistorico();
    if (nome === 'mais') return await telaMais();
    return telaScan();
  } catch (e) { console.error(e); toast(e.message || String(e), true); }
}
window.addEventListener('hashchange', rota);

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
      txt => { navigator.vibrate && navigator.vibrate(80); pararCamera().then(() => tratarCodigo(txt)); },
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

async function tratarCodigo(raw) {
  const info = Codes.interpretar(raw);
  let p = await DB.findByCodigo(info.bruto);
  if (!p && info.catalogo) p = await DB.findByCatalogo(info.catalogo);
  if (!p) p = await DB.findByCatalogo(info.bruto);
  pendente = info;
  if (p) location.hash = '#/produto/' + p.id;
  else { toast('Produto não cadastrado'); location.hash = '#/novo'; }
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
        <div class="muted small">${esc(p.fabricante)}${p.localizacao ? ' · Local: ' + esc(p.localizacao) : ''}</div>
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
  const p = id ? await DB.getProduto(id) : { catalogo: '', descricao: '', fabricante: 'Allen-Bradley', localizacao: '', codigos: [], estoqueMin: 0 };
  if (!p) { location.hash = '#/estoque'; return; }
  const lido = !id ? pendente : null;
  if (lido) {
    p.catalogo = lido.catalogo;
    if (!p.catalogo && lido.bruto.length <= 40 && !/\s/.test(lido.bruto)) p.catalogo = lido.bruto.toUpperCase();
    p.codigos = [lido.bruto];
  }
  setTitulo(id ? 'Editar produto' : 'Novo produto', true);
  view.innerHTML = `
    <form id="fProd" class="card stack">
      ${lido ? `<p class="muted small">Código lido: <span class="mono">${esc(lido.bruto)}</span>${lido.serie ? '<br>Série: ' + esc(lido.serie) : ''}${lido.gtin ? '<br>GTIN: ' + esc(lido.gtin) : ''}</p>` : ''}
      <div><label for="cat">Nº de catálogo *</label><input id="cat" required autocapitalize="characters" value="${esc(p.catalogo)}" placeholder="1756-L81ES"></div>
      <div><label for="desc">Descrição</label><input id="desc" value="${esc(p.descricao)}" placeholder="ControlLogix 5580 Safety Controller"></div>
      <div><label for="fab">Fabricante</label><input id="fab" list="fabs" value="${esc(p.fabricante)}">
        <datalist id="fabs"><option>Allen-Bradley</option><option>Rockwell Automation</option><option>Siemens</option><option>Schneider Electric</option><option>Phoenix Contact</option><option>SICK</option><option>WEG</option><option>Banner</option><option>Festo</option></datalist></div>
      <div><label for="loc">Localização</label><input id="loc" value="${esc(p.localizacao)}" placeholder="Armário A / Prateleira 3"></div>
      <div><label for="min">Estoque mínimo (0 = sem alerta)</label><input id="min" type="number" inputmode="numeric" min="0" value="${p.estoqueMin || 0}"></div>
      <div><label for="cods">Códigos de barras vinculados (um por linha)</label><textarea id="cods" class="mono">${esc((p.codigos || []).join('\n'))}</textarea></div>
      <button class="btn primary block">${id ? 'Salvar' : 'Cadastrar'}</button>
    </form>`;
  $('#fProd').onsubmit = async e => {
    e.preventDefault();
    Object.assign(p, {
      catalogo: $('#cat').value, descricao: $('#desc').value.trim(), fabricante: $('#fab').value.trim(),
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
    const f = prods.filter(p => !q || [p.catalogo, p.descricao, p.fabricante, p.localizacao].join(' ').toUpperCase().includes(q));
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
    baixar(`estoque-produtos-${hoje()}.csv`, csv([['Catálogo', 'Descrição', 'Fabricante', 'Localização', 'Saldo', 'Estoque mínimo', 'Códigos vinculados', 'Cadastrado em'],
      ...ps.map(p => [p.catalogo, p.descricao, p.fabricante, p.localizacao, p.saldo, p.estoqueMin, (p.codigos || []).join(' | '), fmtData(p.criadoEm)])]), 'text/csv');
  };
  $('#csvMov').onclick = async () => {
    const [ms, ps] = await Promise.all([DB.listMovimentacoes(), DB.listProdutos()]);
    const mp = Object.fromEntries(ps.map(p => [p.id, p]));
    baixar(`estoque-movimentacoes-${hoje()}.csv`, csv([['Data', 'Tipo', 'Catálogo', 'Descrição', 'Quantidade', 'Saldo após', 'Observação', 'Código lido'],
      ...ms.map(m => [fmtData(m.data), TIPO[m.tipo], mp[m.produtoId]?.catalogo, mp[m.produtoId]?.descricao, m.qtd, m.saldoApos, m.obs, m.codigoLido])]), 'text/csv');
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

// ---------- Início ----------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW não registrado:', e.message));
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
rota();
