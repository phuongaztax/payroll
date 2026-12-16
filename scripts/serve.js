/*
 * Máy chủ tĩnh cho phát triển (không cần cài gì thêm).
 * Chạy: node scripts/serve.js [cổng]   → http://localhost:5173/src/index.html
 */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const PORT = +process.argv[2] || 5173;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json' };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if(p === '/') { res.writeHead(302, { Location: '/src/index.html' }); return res.end(); }
  const f = path.join(ROOT, p);
  if(!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log(`Bảng Lương AZ: http://localhost:${PORT}/src/index.html  |  bản build: http://localhost:${PORT}/dist/Bang_luong_AZ.html`));
