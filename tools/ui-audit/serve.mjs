// Serves the built app with the write guard injected ahead of all app code.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? 'dist');
const guard = fs.readFileSync(new URL('./guard.js', import.meta.url), 'utf8');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json' };

http.createServer((req, res) => {
  let file = path.join(root, path.normalize(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    // A missing script must be a 404. Answering with the page causes false syntax errors.
    if (path.extname(file)) return res.writeHead(404).end();
    file = path.join(root, 'index.html');
  }
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
  if (file.endsWith('.html')) {
    // A function replacement keeps any "$" in the guard from being interpreted.
    res.end(fs.readFileSync(file, 'utf8').replace(/<head[^>]*>/i, (head) => `${head}<script>${guard}</script>`));
  } else {
    fs.createReadStream(file).pipe(res);
  }
}).listen(Number(process.env.PORT ?? 4173));
