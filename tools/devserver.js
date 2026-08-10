/* Pazuru — geliştirme sunucusu (sıfır bağımlılık).
 *
 * Amaç: web sürümünü hiç değiştirmeden, telefonun tarayıcısından canlı test etmek.
 * Kaynak dosyalara dokunmaz; yalnızca SERVİS ederken .html çıktısına küçük bir
 * canlı-yenileme betiği ekler. Dosya diske nasıl duruyorsa öyle kalır.
 *
 *   node tools/devserver.js            → 0.0.0.0:5173
 *   node tools/devserver.js --port 8080
 *
 * Telefon aynı ağdaysa yazdırılan LAN adresini aç. Windows Güvenlik Duvarı ilk
 * çalıştırmada izin sorabilir — "Özel ağlar" için izin ver.
 */

'use strict';

var http = require('http');
var fs = require('fs');
var path = require('path');
var os = require('os');

var ROOT = path.resolve(__dirname, '..');
var PORT = 5173;

var argv = process.argv.slice(2);
for (var a = 0; a < argv.length; a++) {
  if ((argv[a] === '--port' || argv[a] === '-p') && argv[a + 1]) PORT = parseInt(argv[a + 1], 10);
}

var MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8'
};

/* --------------------------------------------------------------- canlı yenileme */

var clients = [];
var reloadTimer = null;

/** Servis edilen HTML'e eklenen istemci tarafı; kaynak dosyada yer almaz. */
var RELOAD_SNIPPET =
  '\n<script>(function(){' +
  'var s=new EventSource("/__pazuru_reload");' +
  's.onmessage=function(){location.reload();};' +
  's.onerror=function(){setTimeout(function(){location.reload();},1500);};' +
  '})();</script>\n';

function broadcastReload() {
  if (reloadTimer) return;                 // aynı kaydetmedeki çoklu olayları birleştir
  reloadTimer = setTimeout(function () {
    reloadTimer = null;
    for (var i = 0; i < clients.length; i++) {
      try { clients[i].write('data: reload\n\n'); } catch (e) { /* kopmuş bağlantı */ }
    }
    log('değişiklik → ' + clients.length + ' sekme yenileniyor');
  }, 120);
}

function watch(dir) {
  var entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  fs.watch(dir, function (ev, name) {
    if (!name) return broadcastReload();
    if (/^\./.test(name) || /node_modules/.test(name)) return;
    if (/\.(html|css|js|json|svg|webmanifest)$/i.test(name)) broadcastReload();
  });
  for (var i = 0; i < entries.length; i++) {
    var e = entries[i];
    if (!e.isDirectory()) continue;
    if (e.name === '.git' || e.name === 'node_modules' || e.name === 'android' || e.name === 'ios') continue;
    watch(path.join(dir, e.name));
  }
}

/* ------------------------------------------------------------------------ servis */

function send(res, code, type, body, extra) {
  var head = {
    'Content-Type': type,
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Access-Control-Allow-Origin': '*'
  };
  if (extra) for (var k in extra) head[k] = extra[k];
  res.writeHead(code, head);
  res.end(body);
}

var server = http.createServer(function (req, res) {
  var url = decodeURIComponent(req.url.split('?')[0]);

  if (url === '/__pazuru_reload') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive'
    });
    res.write('retry: 1000\n\n');
    clients.push(res);
    req.on('close', function () {
      var i = clients.indexOf(res);
      if (i >= 0) clients.splice(i, 1);
    });
    return;
  }

  if (url === '/') url = '/index.html';

  var file = path.join(ROOT, path.normalize(url).replace(/^([\\/])+/, ''));
  if (file.indexOf(ROOT) !== 0) return send(res, 403, 'text/plain', 'yasak');

  fs.stat(file, function (err, st) {
    if (err || st.isDirectory()) {
      if (!err && st.isDirectory()) {
        var idx = path.join(file, 'index.html');
        if (fs.existsSync(idx)) return serveFile(idx, res);
      }
      return send(res, 404, 'text/plain; charset=utf-8', 'bulunamadı: ' + url);
    }
    serveFile(file, res);
  });
});

function serveFile(file, res) {
  var ext = path.extname(file).toLowerCase();
  var type = MIME[ext] || 'application/octet-stream';

  if (ext === '.html') {
    fs.readFile(file, 'utf8', function (err, html) {
      if (err) return send(res, 500, 'text/plain', String(err));
      var out = html.replace(/<\/body>/i, RELOAD_SNIPPET + '</body>');
      if (out === html) out = html + RELOAD_SNIPPET;
      send(res, 200, type, out);
    });
    return;
  }

  fs.readFile(file, function (err, buf) {
    if (err) return send(res, 500, 'text/plain', String(err));
    send(res, 200, type, buf);
  });
}

/* ------------------------------------------------------------------------- açılış */

function lanAddresses() {
  var out = [];
  var ifaces = os.networkInterfaces();
  for (var name in ifaces) {
    var list = ifaces[name] || [];
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (a.family !== 'IPv4' || a.internal) continue;
      out.push({ name: name, address: a.address, virtual: /vEthernet|VirtualBox|VMware|WSL|Hyper-V|Loopback/i.test(name) });
    }
  }
  out.sort(function (x, y) { return (x.virtual ? 1 : 0) - (y.virtual ? 1 : 0); });
  return out;
}

function log(msg) { process.stdout.write('  ' + msg + '\n'); }

server.listen(PORT, '0.0.0.0', function () {
  process.stdout.write('\n  Pazuru geliştirme sunucusu\n');
  process.stdout.write('  ' + new Array(46).join('─') + '\n');
  log('bu bilgisayar   http://localhost:' + PORT);
  lanAddresses().forEach(function (a) {
    log((a.virtual ? 'sanal arayüz   ' : 'telefondan     ') + 'http://' + a.address + ':' + PORT +
        '   (' + a.name + ')');
  });
  process.stdout.write('  ' + new Array(46).join('─') + '\n');
  log('kaynak dosya değişince açık sekmeler kendiliğinden yenilenir');
  log('durdurmak için Ctrl+C\n');
  watch(ROOT);
});

server.on('error', function (e) {
  if (e.code === 'EADDRINUSE') {
    process.stderr.write('\n  ' + PORT + ' portu dolu. Başka port: node tools/devserver.js --port 5174\n\n');
    process.exit(1);
  }
  throw e;
});
