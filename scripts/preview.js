// Run with node scripts/preview.js. Only files under public/ are served.
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '../public');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
};
const port = Number(process.env.PORT || 4173);
const { readCity } = require('../functions/city');
let refreshAt = 0;
let agenda;
let lastGood;
function cachedAgenda() {
  if (Date.now() >= refreshAt) {
    refreshAt = Date.now() + 30 * 60 * 1000;
    agenda = readCity().then((data) => {
      lastGood = data;
      return data;
    }).catch(() => {
      refreshAt = Date.now() + 60 * 1000;
      return lastGood || null;
    });
  }
  return agenda;
}
const server = http.createServer((req, res) => {
  let name = req.url.split('?')[0];
  if (name === '/api/city') {
    cachedAgenda().then(data => res.writeHead(200, {
      'Content-Type': 'application/json', 'Cache-Control': 'no-store'
    }).end(JSON.stringify(data)));
    return;
  }
  if (name === '/') name = '/index.html';
  if (['/simulator', '/share'].includes(name)) name += '.html';
  if (name === '/favicon.ico') {
    res.writeHead(204).end();
    return;
  }
  if (!/^\/[\w./-]+$/.test(name) || name.includes('..')) {
    res.writeHead(400).end();
    return;
  }
  fs.readFile(path.join(root, name), (err, data) => {
    if (err) {
      res.writeHead(404).end('Page unavailable');
      return;
    }
    res
      .writeHead(200, { 'Content-Type': mime[path.extname(name)] || 'text/plain', 'Cache-Control': 'no-store' })
      .end(data);
  });
});
server.listen(port, '127.0.0.1', () => console.log('Heard San Ramon at http://127.0.0.1:' + port));
