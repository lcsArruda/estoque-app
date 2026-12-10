# Estoque Automação (PWA)

App web instalável para controle de estoque com leitura de código de barras/QR/DataMatrix pela câmera.
Funciona offline; os dados ficam no celular (IndexedDB). Exporta CSV (abre no Excel) e backup JSON.

Publicado em: https://lcsarruda.github.io/estoque-app/

## Cadastro automático (CAT)
- **QR da etiqueta nova** (`https://rok.auto/<CAT>?SN=...`): CAT e série saem direto do código.
- **Etiqueta antiga** (código de barras ITF/UPC só com GTIN): o app abre a câmera em modo texto (OCR) e lê o "CAT ..." impresso.
  Depois do 1º cadastro o GTIN fica vinculado ao produto: na próxima leitura abre direto.
- **Descrição/família**: planilha de catálogo importada (aba Mais) > tabela interna `catalogo-ab.js` > família pelo prefixo.
  O site da Rockwell bloqueia consulta automática, por isso não há busca online. Link "Ver na Rockwell" para conferir.

## Arquitetura
- `public/` — app estático (HTML/CSS/JS puro, sem build)
  - `app.js` telas e fluxo · `db.js` banco local · `codes.js` interpreta o código lido (CAT, série, GTIN, GS1) e o texto do OCR
  - `catalogo-ab.js` tabela interna Allen-Bradley · `ocr.js` leitura do CAT impresso (Tesseract.js em `vendor/tesseract`)
  - `vendor/html5-qrcode.min.js` leitor de códigos (local, funciona offline)
  - `sw.js` + `manifest.webmanifest` para instalar e rodar offline
- `server.js` — servidor local HTTPS (8443) e HTTP (8080) só para testes
- `certs/` — certificado autoassinado (localhost + IPs da rede no momento da geração)

## Testar no celular
1. No PC: `node server.js` (na primeira vez o Windows pode pedir para liberar no firewall: permitir em rede privada).
2. Celular na mesma rede Wi-Fi. Abrir `https://<IP do PC>:8443` (o servidor mostra o IP).
3. Aceitar o aviso de certificado ("Avançado → continuar").
4. Permitir a câmera.

Observação: com certificado autoassinado o app funciona, mas instalação/offline (service worker) pode não ativar.
Para teste completo no Android, alternativa: em `chrome://flags` ativar
"Insecure origins treated as secure" com `http://<IP do PC>:8080`.
Para uso definitivo: hospedar `public/` em HTTPS real (GitHub Pages, Netlify etc.).

## Regenerar certificado (se o IP do PC mudar), no Git Bash
```
MSYS_NO_PATHCONV=1 openssl req -x509 -newkey rsa:2048 -nodes -keyout certs/key.pem -out certs/cert.pem -days 825 -subj "/CN=estoque-app" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1,IP:<NOVO_IP>"
```
