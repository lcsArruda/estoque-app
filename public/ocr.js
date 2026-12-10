// Leitura do CAT impresso na etiqueta (OCR com Tesseract.js, roda no próprio celular, sem internet após o 1º uso).
// Lê continuamente a área do retângulo até achar um CAT confiável.
const Ocr = (() => {
  const abs = p => new URL(p, location.href).href;
  let workerP = null, stream = null, rodando = false, geracao = 0;

  function carregarScript(src) {
    return new Promise((res, rej) => {
      if (window.Tesseract) return res();
      const s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = () => rej(new Error('falha ao carregar OCR (precisa de internet no 1º uso)'));
      document.head.appendChild(s);
    });
  }
  async function worker() {
    if (!workerP) workerP = (async () => {
      await carregarScript(abs('vendor/tesseract/tesseract.min.js'));
      const w = await Tesseract.createWorker('eng', 1, {
        workerPath: abs('vendor/tesseract/worker.min.js'),
        corePath: abs('vendor/tesseract/'),
        langPath: abs('vendor/tesseract/lang'),
        gzip: true,
      });
      return w;
    })().catch(e => { workerP = null; throw e; });
    return workerP;
  }

  // Recorta a área do retângulo (mesmas proporções do CSS .ocr-frame), escala e converte para tons de cinza.
  function capturar(video) {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || !vh) return null;
    const fx = 0.05, fy = 0.30, fw = 0.90, fh = 0.40;
    const sx = vw * fx, sy = vh * fy, sw = vw * fw, sh = vh * fh;
    const escala = Math.min(2, 1400 / sw);
    const c = document.createElement('canvas');
    c.width = Math.round(sw * escala); c.height = Math.round(sh * escala);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.filter = 'grayscale(1) contrast(1.3)';
    g.drawImage(video, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c;
  }

  async function iniciar(video, cb) {
    parar();
    const minha = ++geracao;
    rodando = true;
    cb.status('Abrindo câmera…');
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
    if (minha !== geracao) { stream.getTracks().forEach(t => t.stop()); return; }
    video.srcObject = stream;
    await video.play();
    cb.status('Carregando leitor de texto…');
    const w = await worker();
    const contagem = new Map();
    cb.status('Lendo… aproxime até o CAT ficar grande e nítido dentro do retângulo.');
    while (rodando && minha === geracao) {
      const canvas = capturar(video);
      if (!canvas) { await new Promise(r => setTimeout(r, 200)); continue; }
      let cands = [];
      for (const psm of ['6', '11']) {                 // 2 modos de segmentação: bloco e texto esparso
        await w.setParameters({ tessedit_pageseg_mode: psm });
        const { data } = await w.recognize(canvas);
        if (!rodando || minha !== geracao) return;
        cands = Codes.catsDoTexto(data.text);
        if (cands.length) break;
      }
      for (const c of cands) contagem.set(c, (contagem.get(c) || 0) + 1);
      const ordenados = [...contagem.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]);
      if (ordenados.length) {
        cb.status('Encontrado: ' + ordenados[0] + ' — confirmando… (ou toque no CAT certo abaixo)');
        await cb.candidatos(ordenados);
        if (cands[0] && await cb.aceitar(cands[0], contagem.get(cands[0]))) { const cat = cands[0]; parar(); cb.lido(cat); return; }
      }
    }
  }

  function parar() {
    rodando = false; geracao++;
    if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  }
  return { iniciar, parar };
})();
