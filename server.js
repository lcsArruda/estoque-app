// Servidor HTTPS local para testar o app no celular (mesma rede Wi-Fi).
// Uso: node server.js   (porta 8443; HTTP simples em 8080)
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.join(__dirname, 'public');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml',
};

function handler(req, res) {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
}

const HTTPS_PORT = 8443, HTTP_PORT = 8080;
https.createServer({
  key: fs.readFileSync(path.join(__dirname, 'certs', 'key.pem')),
  cert: fs.readFileSync(path.join(__dirname, 'certs', 'cert.pem')),
}, handler).listen(HTTPS_PORT, '0.0.0.0');
http.createServer(handler).listen(HTTP_PORT, '0.0.0.0');

console.log('Estoque app rodando. Abra no celular (mesma rede):');
for (const list of Object.values(os.networkInterfaces()))
  for (const a of list || [])
    if (a.family === 'IPv4' && !a.internal) console.log(`  https://${a.address}:${HTTPS_PORT}   (http://${a.address}:${HTTP_PORT})`);
console.log(`No PC: https://localhost:${HTTPS_PORT}`);
