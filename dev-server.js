// Servidor local para testar sem a Vercel: npm run dev → http://localhost:3000
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carregarDados } from './lib/bcb.js';
import { carregarG20 } from './lib/g20.js';
import { carregarNoticias } from './lib/noticias.js';

const raiz = join(fileURLToPath(new URL('.', import.meta.url)), 'public');
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const cache = {};

http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  const rotas = { '/api/dados': carregarDados, '/api/g20': carregarG20, '/api/noticias': carregarNoticias };
  if (rotas[path]) {
    try {
      const c = cache[path];
      const ttl = path === '/api/noticias' ? 2 * 60 * 1000 : 30 * 60 * 1000;
      if (!c || Date.now() - c.t > ttl) cache[path] = { t: Date.now(), dados: await rotas[path]() };
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(cache[path].dados));
    } catch (e) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ erro: String(e.message || e) }));
    }
    return;
  }
  const arquivo = path === '/' ? 'index.html' : path.slice(1);
  if (arquivo.includes('..')) { res.writeHead(400); res.end(); return; }
  try {
    const buf = await readFile(join(raiz, arquivo));
    res.writeHead(200, { 'Content-Type': tipos[extname(arquivo)] || 'application/octet-stream' });
    res.end(buf);
  } catch {
    res.writeHead(404); res.end('Não encontrado');
  }
}).listen(process.env.PORT || 3000, () => console.log(`Monitor em http://localhost:${process.env.PORT || 3000}`));
