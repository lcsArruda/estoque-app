// Banco local (IndexedDB) no próprio celular.
// produtos:      { id, catalogo, descricao, fabricante, localizacao, codigos[], estoqueMin, criadoEm, atualizadoEm }
// movimentacoes: { id, produtoId, tipo: 'E' | 'S' | 'A', qtd, saldoApos, data, obs, codigoLido }
//   E = entrada, S = saída, A = ajuste de inventário (qtd = novo saldo - saldo anterior, pode ser negativo)
// O saldo é guardado em produtos.saldo e atualizado na MESMA transação da movimentação.
const DB = (() => {
  let dbp;
  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open('estoque', 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        const p = db.createObjectStore('produtos', { keyPath: 'id', autoIncrement: true });
        p.createIndex('catalogo', 'catalogoNorm', { unique: true });
        p.createIndex('codigos', 'codigos', { multiEntry: true });
        const m = db.createObjectStore('movimentacoes', { keyPath: 'id', autoIncrement: true });
        m.createIndex('produtoId', 'produtoId');
        m.createIndex('data', 'data');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbp;
  }
  const norm = s => (s || '').trim().toUpperCase();
  const done = tx => new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('Transação abortada')); });
  const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  async function store(name, mode = 'readonly') { return (await open()).transaction(name, mode).objectStore(name); }

  return {
    norm,
    async getProduto(id) { return reqP((await store('produtos')).get(id)); },
    async listProdutos() { return reqP((await store('produtos')).getAll()); },
    async findByCodigo(code) { return reqP((await store('produtos')).index('codigos').get(code)); },
    async findByCatalogo(cat) { return reqP((await store('produtos')).index('catalogo').get(norm(cat))); },

    async salvarProduto(p) {
      p.catalogo = norm(p.catalogo);
      p.catalogoNorm = p.catalogo;
      if (!p.catalogo) throw new Error('Informe o número de catálogo.');
      p.codigos = [...new Set((p.codigos || []).filter(Boolean))];
      p.atualizadoEm = new Date().toISOString();
      if (!p.id) { p.criadoEm = p.atualizadoEm; p.saldo = 0; delete p.id; }
      const s = await store('produtos', 'readwrite');
      try { return await reqP(s.put(p)); }
      catch (e) {
        if (e && e.name === 'ConstraintError') throw new Error(`Já existe produto com catálogo ${p.catalogo}.`);
        throw e;
      }
    },

    // Lança movimentação e atualiza saldo de forma atômica.
    async movimentar(produtoId, tipo, qtd, obs = '', codigoLido = '') {
      qtd = Number(qtd);
      if (!Number.isFinite(qtd)) throw new Error('Quantidade inválida.');
      if (tipo !== 'A' && (!Number.isInteger(qtd) || qtd <= 0)) throw new Error('Quantidade deve ser inteira e maior que zero.');
      if (tipo === 'A' && (!Number.isInteger(qtd) || qtd < 0)) throw new Error('Saldo contado deve ser inteiro e ≥ 0.');
      const db = await open();
      const tx = db.transaction(['produtos', 'movimentacoes'], 'readwrite');
      const ps = tx.objectStore('produtos');
      const p = await reqP(ps.get(produtoId));
      if (!p) { tx.abort(); throw new Error('Produto não encontrado.'); }
      const antes = p.saldo || 0;
      let delta;
      if (tipo === 'E') delta = qtd;
      else if (tipo === 'S') {
        if (qtd > antes) { tx.abort(); throw new Error(`Saída maior que o saldo (${antes}).`); }
        delta = -qtd;
      } else delta = qtd - antes; // ajuste: qtd é o saldo contado
      p.saldo = antes + delta;
      ps.put(p);
      tx.objectStore('movimentacoes').add({ produtoId, tipo, qtd: delta, saldoApos: p.saldo, data: new Date().toISOString(), obs, codigoLido });
      await done(tx);
      return p.saldo;
    },

    async listMovimentacoes(produtoId) {
      const s = await store('movimentacoes');
      const list = produtoId ? await reqP(s.index('produtoId').getAll(produtoId)) : await reqP(s.getAll());
      return list.sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
    },

    // Recalcula todos os saldos a partir do histórico (verificação de consistência).
    async conferirSaldos() {
      const [prods, movs] = await Promise.all([this.listProdutos(), this.listMovimentacoes()]);
      const soma = {};
      for (const m of movs) soma[m.produtoId] = (soma[m.produtoId] || 0) + m.qtd;
      return prods.filter(p => (p.saldo || 0) !== (soma[p.id] || 0)).map(p => ({ catalogo: p.catalogo, saldo: p.saldo, historico: soma[p.id] || 0 }));
    },

    async exportarTudo() {
      return { app: 'estoque', versao: 1, exportadoEm: new Date().toISOString(), produtos: await this.listProdutos(), movimentacoes: await this.listMovimentacoes() };
    },
    async importarTudo(data) {
      if (!data || data.app !== 'estoque' || !Array.isArray(data.produtos) || !Array.isArray(data.movimentacoes)) throw new Error('Arquivo de backup inválido.');
      const db = await open();
      const tx = db.transaction(['produtos', 'movimentacoes'], 'readwrite');
      tx.objectStore('produtos').clear();
      tx.objectStore('movimentacoes').clear();
      for (const p of data.produtos) tx.objectStore('produtos').put(p);
      for (const m of data.movimentacoes) tx.objectStore('movimentacoes').put(m);
      await done(tx);
    },
  };
})();
