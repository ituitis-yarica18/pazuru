/* Pazuru — kampanya seviyelerinin tek çözümlülük denetimi.
 *
 * assets/levels/<tür>.js içindeki HAZIR bulmacaları okur ve her birinin çözüm sayısını
 * (2'de keserek) sayar. Mağaza metni "every puzzle has exactly one solution" diyor; bu
 * betik o iddiayı seviye dosyalarının kendisi üzerinde sınar.
 *
 *   node tools/check-unique.js               → altı türün hepsi
 *   node tools/check-unique.js slitherlink   → yalnızca o tür (birden fazla ad verilebilir)
 *   node tools/check-unique.js --verbose     → her seviyenin süresi de yazılsın
 *
 * NEDEN ÜRETECİN ÇÖZÜCÜSÜ DEĞİL: generator.js'teki countSolutions, bulmacayı üreten
 * kodla aynı varsayımları paylaşıyor. Orada bir hata varsa (ör. bir kısıtı eksik
 * yayıyorsa) hem "tek çözüm" kararını hem de bu denetimi aynı biçimde yanıltır. Buradaki
 * çözücüler kuralları sıfırdan, oyunun kendi kazanma kontrolüne (game.js) bakılarak yazıldı
 * ve generator.js'e hiç dokunmuyor. Hashi kenar sırası yalnızca kayıtlı çözümle
 * karşılaştırabilmek için generator.js'teki buildTopology ile AYNI sırada kuruluyor.
 *
 * Her çözücü "say, 2'ye ulaşınca dur" kipinde: tekliği kanıtlamak için ikinci çözümün
 * OLMADIĞINI görmek gerekiyor, ama üçüncüyü aramanın anlamı yok.
 *
 * Sıfır bağımlılık (tools/ klasörünün kuralı, bkz. tools/devserver.js).
 */
'use strict';

var fs = require('fs');
var path = require('path');
var ROOT = path.join(__dirname, '..');

var GAMES = ['futoshiki', 'slitherlink', 'hashiwokakero', 'kakuro', 'kenken', 'nurikabe'];

/* Bir bulmacada bu kadar arama düğümünü aşan çözücü "belirsiz" der. Sonsuza kadar
   dönen bir denetim hiç denetim olmamasından kötü: hangi seviyede takıldığı görünmez. */
var NODE_LIMIT = 20000000;

/* ------------------------------------------------------------- seviye yükleme */

/**
 * Seviye dosyası bir <script>: window.PazuruLevelBank[tür] = {...}. Sahte bir window
 * ile çalıştırılıyor. Tipli diziler {__ta, d} olarak sarılı (bkz. build-levels.mjs);
 * leveldata.js'teki açma mantığının aynısı burada da gerekli, yoksa çözüm dizileri
 * .length'siz nesne olarak gelir.
 */
function loadBank(game) {
  var win = {};
  new Function('window', fs.readFileSync(path.join(ROOT, 'assets/levels/' + game + '.js'), 'utf8'))(win);
  var bank = win.PazuruLevelBank && win.PazuruLevelBank[game];
  if (!bank) throw new Error(game + ': PazuruLevelBank boş');
  return unwrap(bank);
}
function unwrap(v) {
  if (!v || typeof v !== 'object') return v;
  if (v.__ta) return Array.prototype.slice.call(v.d);   // denetimde düz dizi yeter
  if (Array.isArray(v)) return v.map(unwrap);
  var o = {};
  for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = unwrap(v[k]);
  return o;
}

function Budget() { this.nodes = 0; }
Budget.prototype.tick = function () {
  if (++this.nodes > NODE_LIMIT) throw new Error('BUTCE');
};

/* --------------------------------------------- bitmaske alanlı genel CSP motoru
 *
 * Futoshiki, KenKen ve Kakuro aynı kalıba oturuyor: hücre başına küçük bir rakam
 * kümesi (bitmaske; bit v = v rakamı mümkün) ve kümeleri daraltan kısıtlar. Kısıtlar
 * sabit noktaya kadar tekrar tekrar uygulanıyor, sonra en az seçenekli hücrede
 * dallanılıyor (MRV). Yayılım yalnızca budar; kesin karar her zaman tam atamada
 * kısıtların tekrar kontrolüyle veriliyor (prune=false dönmeyen tam atama = çözüm).
 */
function popcount(x) { var c = 0; while (x) { x &= x - 1; c++; } return c; }
function lowBit(x) { return 31 - Math.clz32(x & -x); }
function highBit(x) { return 31 - Math.clz32(x); }

function cspCount(nVars, initDom, constraints, limit, budget) {
  var sols = [];
  function propagate(dom) {
    var changed = true;
    while (changed) {
      changed = false;
      for (var k = 0; k < constraints.length; k++) {
        var r = constraints[k](dom);
        if (r === false) return false;
        if (r === true) changed = true;
      }
    }
    return true;
  }
  function rec(dom) {
    budget.tick();
    if (!propagate(dom)) return;
    var best = -1, bestC = 99;
    for (var i = 0; i < nVars; i++) {
      var c = popcount(dom[i]);
      if (c === 0) return;
      if (c > 1 && c < bestC) { bestC = c; best = i; }
    }
    if (best < 0) {
      sols.push(Array.prototype.map.call(dom, lowBit));
      return;
    }
    var m = dom[best];
    while (m && sols.length < limit) {
      var v = lowBit(m); m &= m - 1;
      var next = Int32Array.from(dom);
      next[best] = 1 << v;
      rec(next);
    }
  }
  rec(Int32Array.from(initDom));
  return sols;
}

/**
 * Hepsi-farklı kısıtı. full=true ise (Latin satırı/sütunu) değer sayısı hücre sayısına
 * eşittir; o zaman "bu değer yalnız bir hücreye sığıyor" (gizli tekli) çıkarımı da
 * geçerli ve hiçbir hücreye sığmayan değer çelişkidir.
 */
function allDiff(cells, full, allMask) {
  return function (dom) {
    var changed = false, seen = 0, i, k;
    for (k = 0; k < cells.length; k++) {
      var d = dom[cells[k]];
      if (d && !(d & (d - 1))) {
        if (seen & d) return false;
        seen |= d;
      }
    }
    for (k = 0; k < cells.length; k++) {
      i = cells[k];
      var d2 = dom[i];
      if (d2 & (d2 - 1)) {
        var nd = d2 & ~seen;
        if (!nd) return false;
        if (nd !== d2) { dom[i] = nd; changed = true; }
      }
    }
    if (full) {
      var union = 0;
      for (k = 0; k < cells.length; k++) union |= dom[cells[k]];
      if ((union & allMask) !== allMask) return false;
      for (var m = allMask; m; m &= m - 1) {
        var bit = m & -m, only = -1, cnt = 0;
        for (k = 0; k < cells.length; k++) if (dom[cells[k]] & bit) { cnt++; only = cells[k]; }
        if (cnt === 1 && dom[only] !== bit) { dom[only] = bit; changed = true; }
      }
    }
    return changed || null;
  };
}

/* ------------------------------------------------------------------ Futoshiki */

/* cons: [a, b] → değer(a) < değer(b). game.js conflicts() ile aynı okuma. */
function solveFutoshiki(p, limit, budget) {
  var n = p.n, N = n * n, all = 0, v, i;
  for (v = 1; v <= n; v++) all |= 1 << v;
  var init = new Int32Array(N);
  for (i = 0; i < N; i++) init[i] = p.givens[i] ? (1 << p.givens[i]) : all;
  var cs = latinConstraints(n, all);
  p.cons.forEach(function (c) {
    var a = c[0], b = c[1];
    cs.push(function (dom) {
      // a < b: a, b'nin en büyüğünden küçük olmalı; b, a'nın en küçüğünden büyük.
      var na = dom[a] & ((1 << highBit(dom[b])) - 1);
      var nb = dom[b] & ~((2 << lowBit(dom[a])) - 1);
      if (!na || !nb) return false;
      var ch = na !== dom[a] || nb !== dom[b];
      dom[a] = na; dom[b] = nb;
      return ch || null;
    });
  });
  return cspCount(N, init, cs, limit, budget);
}
function latinConstraints(n, all) {
  var cs = [];
  for (var a = 0; a < n; a++) {
    var row = [], col = [];
    for (var b = 0; b < n; b++) { row.push(a * n + b); col.push(b * n + a); }
    cs.push(allDiff(row, true, all), allDiff(col, true, all));
  }
  return cs;
}

/* --------------------------------------------------------------------- KenKen */

/* İşlem anlamları games/kenken/generator.js applyOp ile aynı (game.js onu kullanıyor):
   '-' mutlak fark, '/' büyük/küçük ve tam bölünmeli, ikisi de iki hücreli kafeste. */
function kenkenOp(op, vals) {
  var i, acc;
  if (op === '=') return vals[0];
  if (op === '+') { acc = 0; for (i = 0; i < vals.length; i++) acc += vals[i]; return acc; }
  if (op === '*') { acc = 1; for (i = 0; i < vals.length; i++) acc *= vals[i]; return acc; }
  var a = vals[0], b = vals[1];
  if (op === '-') return Math.abs(a - b);
  if (op === '/') { var hi = Math.max(a, b), lo = Math.min(a, b); return hi % lo === 0 ? hi / lo : null; }
  return null;
}

function solveKenKen(p, limit, budget) {
  var n = p.n, N = n * n, all = 0, v, i;
  for (v = 1; v <= n; v++) all |= 1 << v;
  var init = new Int32Array(N);
  for (i = 0; i < N; i++) init[i] = all;
  var cs = latinConstraints(n, all);

  p.cages.forEach(function (cage) {
    var cells = cage.cells, L = cells.length;
    /* Kafese yazılabilecek bütün diziler baştan sayılıyor (en büyük kafes 5 hücre,
       8^5 = 32 768 aday — ucuz). Aynı satır/sütundaki iki kafes hücresi eşit olamaz;
       bu eleme burada yapılırsa yayılım daha güçlü olur. */
    var tuples = [], cur = new Array(L);
    (function gen(k) {
      if (k === L) {
        if (kenkenOp(cage.op, cur) === cage.target) tuples.push(cur.slice());
        return;
      }
      for (var x = 1; x <= n; x++) {
        var ok = true;
        for (var j = 0; j < k && ok; j++) {
          var a = cells[j], b = cells[k];
          if (cur[j] === x && ((a / n | 0) === (b / n | 0) || a % n === b % n)) ok = false;
        }
        if (ok) { cur[k] = x; gen(k + 1); }
      }
    })(0);
    cs.push(function (dom) {
      // Alanlarla uyumlu dizilerin birleşimi her hücrenin yeni alanı olur.
      var uni = new Int32Array(L), any = false, k, t;
      for (t = 0; t < tuples.length; t++) {
        var tu = tuples[t], ok = true;
        for (k = 0; k < L && ok; k++) if (!(dom[cells[k]] & (1 << tu[k]))) ok = false;
        if (!ok) continue;
        any = true;
        for (k = 0; k < L; k++) uni[k] |= 1 << tu[k];
      }
      if (!any) return false;
      var ch = false;
      for (k = 0; k < L; k++) {
        var nd = dom[cells[k]] & uni[k];
        if (nd !== dom[cells[k]]) { dom[cells[k]] = nd; ch = true; }
      }
      return ch || null;
    });
  });
  return cspCount(N, init, cs, limit, budget);
}

/* --------------------------------------------------------------------- Kakuro */

/* UNION[(kalanMaske * 10 + k) * 46 + s] = kalan rakamlardan k tanesiyle s toplamını
   veren bütün alt kümelerin birleşimi. Bir koşunun boş hücresine yazılabilecek her
   rakam bu kümenin içindedir; boşsa koşu tamamlanamaz. Bir kez hesaplanıyor. */
var KAKURO_UNION = null;
function kakuroUnion() {
  if (KAKURO_UNION) return KAKURO_UNION;
  var U = new Int16Array(512 * 10 * 46);
  for (var sub = 0; sub < 512; sub++) {
    var k = 0, s = 0;
    for (var d = 0; d < 9; d++) if (sub & (1 << d)) { k++; s += d + 1; }
    // sub'u içeren her kalan-maske için (sub ⊆ avail)
    var free = 511 & ~sub;
    for (var extra = free; ; extra = (extra - 1) & free) {
      U[((sub | extra) * 10 + k) * 46 + s] |= sub;
      if (extra === 0) break;
    }
  }
  return (KAKURO_UNION = U);
}

function solveKakuro(p, limit, budget) {
  var U = kakuroUnion();
  /* Değişkenler yalnızca beyaz hücreler. Alan bitmaskesi bit (v) = rakam v; Kakuro
     tablosu 0 tabanlı (bit d = rakam d+1) olduğundan aradaki kaydırma >> 1 / << 1. */
  var whites = [], idx = {};
  p.runs.forEach(function (r) {
    r.cells.forEach(function (c) { if (idx[c] === undefined) { idx[c] = whites.length; whites.push(c); } });
  });
  var init = new Int32Array(whites.length);
  for (var i = 0; i < whites.length; i++) init[i] = 0x3FE;  // 1..9
  var cs = p.runs.map(function (run) {
    var vars = run.cells.map(function (c) { return idx[c]; });
    return function (dom) {
      var used = 0, sum = 0, open = 0, k;
      for (k = 0; k < vars.length; k++) {
        var d = dom[vars[k]];
        if (d && !(d & (d - 1))) {
          if (used & d) return false;
          used |= d; sum += lowBit(d);
        } else open++;
      }
      var rest = run.sum - sum;
      if (open === 0) return rest === 0 ? null : false;
      if (rest < 1 || rest > 45) return false;
      var uni = U[(((511 & ~(used >> 1)) * 10) + open) * 46 + rest] << 1;
      if (!uni) return false;
      var ch = false;
      for (k = 0; k < vars.length; k++) {
        var d2 = dom[vars[k]];
        if (!(d2 & (d2 - 1))) continue;
        var nd = d2 & uni;
        if (!nd) return false;
        if (nd !== d2) { dom[vars[k]] = nd; ch = true; }
      }
      return ch || null;
    };
  });
  var sols = cspCount(whites.length, init, cs, limit, budget);
  /* Kayıtlı çözümle karşılaştırılabilsin diye tam tahta dizisine geri yay. */
  var size = p.rows * p.cols;
  return sols.map(function (s) {
    var full = new Array(size).fill(0);
    whites.forEach(function (c, k) { full[c] = s[k]; });
    return full;
  });
}

/* ---------------------------------------------------------------- Slitherlink
 *
 * Kenar numaralaması generator.js buildTopology ile aynı (yatay kenarlar önce, sonra
 * dikey) ki ikinci çözüm kayıtlı çözüm dizisiyle (1 = çizgi, 2 = çarpı) karşılaştırılabilsin.
 * Kurallar game.js'in kullandığı isSolution ile aynı: ipucu sayıları tutsun, her noktanın
 * derecesi 0 ya da 2 olsun, bütün çizgiler TEK bir döngüde olsun.
 */
function slitherTopo(rows, cols) {
  var nH = (rows + 1) * cols, nV = rows * (cols + 1), nE = nH + nV, nD = (rows + 1) * (cols + 1);
  var edgeDots = [], dotEdges = [], cellEdges = [], r, c, e;
  var h = function (r, c) { return r * cols + c; };
  var v = function (r, c) { return nH + r * (cols + 1) + c; };
  var d = function (r, c) { return r * (cols + 1) + c; };
  for (r = 0; r <= rows; r++) for (c = 0; c < cols; c++) edgeDots[h(r, c)] = [d(r, c), d(r, c + 1)];
  for (r = 0; r < rows; r++) for (c = 0; c <= cols; c++) edgeDots[v(r, c)] = [d(r, c), d(r + 1, c)];
  for (e = 0; e < nD; e++) dotEdges.push([]);
  for (e = 0; e < nE; e++) { dotEdges[edgeDots[e][0]].push(e); dotEdges[edgeDots[e][1]].push(e); }
  for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) cellEdges.push([h(r, c), h(r + 1, c), v(r, c), v(r, c + 1)]);
  var edgeCells = [];
  for (e = 0; e < nE; e++) edgeCells.push([]);
  cellEdges.forEach(function (es, ci) { es.forEach(function (e2) { edgeCells[e2].push(ci); }); });
  return { rows: rows, cols: cols, nE: nE, nD: nD, nH: nH, edgeDots: edgeDots, dotEdges: dotEdges,
    cellEdges: cellEdges, edgeCells: edgeCells };
}

/** Tam bir kenar atamasının (1 = çizgi) bağımsız doğrulaması. */
function slitherValid(on, T, clues) {
  var i, k, e;
  for (i = 0; i < clues.length; i++) {
    if (clues[i] < 0) continue;
    var cnt = 0;
    for (k = 0; k < 4; k++) if (on[T.cellEdges[i][k]] === 1) cnt++;
    if (cnt !== clues[i]) return false;
  }
  var deg = new Int8Array(T.nD), total = 0, start = -1;
  for (e = 0; e < T.nE; e++) if (on[e] === 1) { total++; deg[T.edgeDots[e][0]]++; deg[T.edgeDots[e][1]]++; start = e; }
  if (!total) return false;
  for (i = 0; i < T.nD; i++) if (deg[i] !== 0 && deg[i] !== 2) return false;
  // Tek döngü: bir çizgiden başlayıp yürüyerek bütün çizgileri gezebilmeliyiz.
  var seen = new Uint8Array(T.nE), stack = [start], visited = 0;
  seen[start] = 1;
  while (stack.length) {
    e = stack.pop(); visited++;
    for (k = 0; k < 2; k++) {
      var dt = T.edgeDots[e][k];
      T.dotEdges[dt].forEach(function (f) { if (on[f] === 1 && !seen[f]) { seen[f] = 1; stack.push(f); } });
    }
  }
  return visited === total;
}

function solveSlitherlink(p, limit, budget) {
  var T = slitherTopo(p.rows, p.cols), clues = p.clues, sols = [];
  /* Durum: kenar başına -1 bilinmiyor / 0 yok / 1 çizgi. Ek olarak açık yolların uçları:
     end[d] = derecesi 1 olan d noktasının yolunun öbür ucu. Bununla erken kapanan
     (bütün çizgileri içermeyen) alt döngü anında yakalanıyor; tek-döngü kuralı olmadan
     Slitherlink çözücüsü birden çok küçük halkayı da "çözüm" sayardı. */
  function setOn(S, e) {
    var a = T.edgeDots[e][0], b = T.edgeDots[e][1];
    S.edge[e] = 1; S.onCount++;
    var ea = S.deg[a] === 1 ? S.end[a] : a;
    var eb = S.deg[b] === 1 ? S.end[b] : b;
    S.deg[a]++; S.deg[b]++;
    if (S.deg[a] > 2 || S.deg[b] > 2) return false;
    if (ea === b) {
      // Döngü kapandı: bütün çizgiler bu yolda değilse tek döngü olamaz.
      S.closed = true;
      return S.onCount === S.pathLen[a] + 1;
    }
    var len = (S.deg[a] === 2 ? S.pathLen[a] : 0) + (S.deg[b] === 2 ? S.pathLen[b] : 0) + 1;
    S.end[ea] = eb; S.end[eb] = ea;
    S.pathLen[ea] = len; S.pathLen[eb] = len;
    return true;
  }
  function propagate(S) {
    var changed = true, i, k, e;
    while (changed) {
      changed = false;
      if (S.closed) {
        // Döngü kapandıysa geri kalan her şey boş olmak zorunda.
        for (e = 0; e < T.nE; e++) if (S.edge[e] === -1) S.edge[e] = 0;
        return true;
      }
      for (i = 0; i < T.nD; i++) {
        var es = T.dotEdges[i], on = 0, unk = 0, last = -1;
        for (k = 0; k < es.length; k++) {
          if (S.edge[es[k]] === 1) on++;
          else if (S.edge[es[k]] === -1) { unk++; last = es[k]; }
        }
        if (on > 2 || (on === 1 && unk === 0)) return false;
        if (!unk) continue;
        if (on === 2 || (on === 0 && unk === 1)) {
          for (k = 0; k < es.length; k++) if (S.edge[es[k]] === -1) S.edge[es[k]] = 0;
          changed = true;
        } else if (on === 1 && unk === 1) {
          if (!setOn(S, last)) return false;
          changed = true;
          if (S.closed) break;
        }
      }
      if (S.closed) continue;
      for (i = 0; i < clues.length; i++) {
        if (clues[i] < 0) continue;
        var ce = T.cellEdges[i], con = 0, cunk = 0;
        for (k = 0; k < 4; k++) {
          if (S.edge[ce[k]] === 1) con++;
          else if (S.edge[ce[k]] === -1) cunk++;
        }
        if (con > clues[i] || con + cunk < clues[i]) return false;
        if (!cunk) continue;
        if (con === clues[i]) {
          for (k = 0; k < 4; k++) if (S.edge[ce[k]] === -1) S.edge[ce[k]] = 0;
          changed = true;
        } else if (con + cunk === clues[i]) {
          for (k = 0; k < 4 && !S.closed; k++) if (S.edge[ce[k]] === -1) { if (!setOn(S, ce[k])) return false; }
          changed = true;
          if (S.closed) break;
        }
      }
      if (S.closed) continue;
      // Erken kapanma: bir yolun iki ucunu birleştiren bilinmeyen kenar, bütün çizgiler
      // o yolda değilse çizilemez.
      for (e = 0; e < T.nE; e++) {
        if (S.edge[e] !== -1) continue;
        var a = T.edgeDots[e][0], b = T.edgeDots[e][1];
        if (S.deg[a] === 1 && S.end[a] === b && S.onCount !== S.pathLen[a]) { S.edge[e] = 0; changed = true; }
      }
    }
    return true;
  }
  function clone(S) {
    return { edge: Int8Array.from(S.edge), deg: Int8Array.from(S.deg), end: Int32Array.from(S.end),
      pathLen: Int32Array.from(S.pathLen), onCount: S.onCount, closed: S.closed };
  }
  function pick(S) {
    // Önce açık bir yolun ucundaki kenar: yolu uzatmak en çok çıkarımı tetikliyor.
    var e, k;
    for (var d = 0; d < T.nD; d++) {
      if (S.deg[d] !== 1) continue;
      var es = T.dotEdges[d];
      for (k = 0; k < es.length; k++) if (S.edge[es[k]] === -1) return es[k];
    }
    for (e = 0; e < T.nE; e++) if (S.edge[e] === -1) return e;
    return -1;
  }
  function rec(S) {
    budget.tick();
    if (!propagate(S)) return;
    var e = pick(S);
    if (e < 0) {
      var on = Array.prototype.slice.call(S.edge);
      if (slitherValid(on, T, clues)) sols.push(on.map(function (x) { return x === 1 ? 1 : 2; }));
      return;
    }
    var A = clone(S);
    if (setOn(A, e)) rec(A);
    if (sols.length >= limit) return;
    var B = clone(S);
    B.edge[e] = 0;
    rec(B);
  }
  rec({ edge: new Int8Array(T.nE).fill(-1), deg: new Int8Array(T.nD), end: new Int32Array(T.nD),
    pathLen: new Int32Array(T.nD), onCount: 0, closed: false });
  return sols;
}

/* -------------------------------------------------------------- Hashiwokakero
 *
 * Kenar listesi generator.js buildTopology ile aynı sırada (her ada için önce sağ, sonra
 * aşağı komşu) — kayıtlı çözüm dizisi bu sıraya göre. Kurallar game.js isWin ile aynı:
 * ada dereceleri tutsun, kesişen iki kenar aynı anda dolu olmasın, bütün adalar bağlı.
 */
function hashiTopo(n, islands) {
  var at = {}, edges = [];
  islands.forEach(function (isl, i) { at[isl.r + ',' + isl.c] = i; });
  islands.forEach(function (isl, i) {
    [[0, 1], [1, 0]].forEach(function (d) {
      var r = isl.r + d[0], c = isl.c + d[1], span = [];
      while (r >= 0 && r < n && c >= 0 && c < n) {
        var j = at[r + ',' + c];
        if (j !== undefined) { edges.push({ a: i, b: j, horiz: d[1] === 1, cells: span }); break; }
        span.push(r * n + c);
        r += d[0]; c += d[1];
      }
    });
  });
  var inc = islands.map(function () { return []; });
  edges.forEach(function (e, k) { inc[e.a].push(k); inc[e.b].push(k); });
  var cross = edges.map(function () { return []; });
  for (var x = 0; x < edges.length; x++) {
    for (var y = x + 1; y < edges.length; y++) {
      if (edges[x].horiz === edges[y].horiz) continue;
      var hit = edges[x].cells.some(function (c) { return edges[y].cells.indexOf(c) >= 0; });
      if (hit) { cross[x].push(y); cross[y].push(x); }
    }
  }
  return { edges: edges, inc: inc, cross: cross, nI: islands.length };
}

function hashiConnected(T, vals, useHi) {
  // useHi: arama sırasında "hâlâ köprü konabilecek" kenarlarla (hi > 0) bağlılık.
  var seen = new Uint8Array(T.nI), stack = [0], cnt = 0;
  seen[0] = 1;
  while (stack.length) {
    var i = stack.pop(); cnt++;
    T.inc[i].forEach(function (k) {
      if (!(useHi ? vals[2 * k + 1] > 0 : vals[k] > 0)) return;
      var e = T.edges[k], j = e.a === i ? e.b : e.a;
      if (!seen[j]) { seen[j] = 1; stack.push(j); }
    });
  }
  return cnt === T.nI;
}

function solveHashi(p, limit, budget) {
  var T = hashiTopo(p.n, p.islands), E = T.edges.length, sols = [];
  var deg = p.islands.map(function (i) { return i.deg; });
  function propagate(st) {
    var changed = true, i, k;
    while (changed) {
      changed = false;
      for (i = 0; i < T.nI; i++) {
        var list = T.inc[i], sLo = 0, sHi = 0;
        for (k = 0; k < list.length; k++) { sLo += st[2 * list[k]]; sHi += st[2 * list[k] + 1]; }
        if (sLo > deg[i] || sHi < deg[i]) return false;
        for (k = 0; k < list.length; k++) {
          var e = list[k], lo = st[2 * e], hi = st[2 * e + 1];
          var nlo = Math.max(lo, deg[i] - (sHi - hi)), nhi = Math.min(hi, deg[i] - (sLo - lo));
          if (nlo > nhi) return false;
          if (nlo !== lo || nhi !== hi) { st[2 * e] = nlo; st[2 * e + 1] = nhi; changed = true; }
        }
      }
      for (k = 0; k < E; k++) {
        if (st[2 * k] === 0) continue;
        // Köprüsü kesin olan kenarın kestiği kenarlar boş kalmak zorunda.
        for (var q = 0; q < T.cross[k].length; q++) {
          var x = T.cross[k][q];
          if (st[2 * x] > 0) return false;
          if (st[2 * x + 1] > 0) { st[2 * x + 1] = 0; changed = true; }
        }
      }
    }
    // Hâlâ mümkün olan köprülerle bile adalar birleşemiyorsa bu dal ölü.
    return hashiConnected(T, st, true);
  }
  function rec(st) {
    budget.tick();
    if (!propagate(st)) return;
    var best = -1, bestW = 9;
    for (var k = 0; k < E; k++) {
      var w = st[2 * k + 1] - st[2 * k];
      if (w > 0 && w < bestW) { bestW = w; best = k; }
    }
    if (best < 0) {
      var vals = [];
      for (k = 0; k < E; k++) vals.push(st[2 * k]);
      if (hashiValid(T, deg, vals)) sols.push(vals);
      return;
    }
    for (var v = st[2 * best]; v <= st[2 * best + 1] && sols.length < limit; v++) {
      var nx = Int8Array.from(st);
      nx[2 * best] = v; nx[2 * best + 1] = v;
      rec(nx);
    }
  }
  var st0 = new Int8Array(2 * E);
  for (var k = 0; k < E; k++) st0[2 * k + 1] = 2;
  rec(st0);
  return sols;
}
function hashiValid(T, deg, vals) {
  var got = new Array(T.nI).fill(0);
  for (var k = 0; k < vals.length; k++) {
    if (vals[k] < 0 || vals[k] > 2) return false;
    got[T.edges[k].a] += vals[k]; got[T.edges[k].b] += vals[k];
    if (vals[k]) for (var q = 0; q < T.cross[k].length; q++) if (vals[T.cross[k][q]]) return false;
  }
  for (var i = 0; i < T.nI; i++) if (got[i] !== deg[i]) return false;
  return hashiConnected(T, vals, false);
}

/* ------------------------------------------------------------------- Nurikabe
 *
 * Adalar küçük (en büyük ipucu 4), bu yüzden her ipucu için olası bütün ada şekilleri
 * önceden sayılıyor: ipucu hücresini içeren, k hücreli, bağlı, başka ipucu içermeyen ve
 * başka ipucuna değmeyen kümeler. Arama her ipucuna bir şekil seçer; şekiller birbirine
 * değmemeli (değerse iki ada birleşir). Geri kalan her hücre deniz: deniz bağlı olmalı ve
 * 2×2 havuz içermemeli. game.js isWin aynı kuralları denetliyor.
 * Kayıtlı çözümde 1 = ada (beyaz), 0 = deniz.
 */
function solveNurikabe(p, limit, budget) {
  var n = p.n, N = n * n, clues = p.clues, sols = [];
  var nb = [];
  for (var i = 0; i < N; i++) {
    var r = i / n | 0, c = i % n, l = [];
    if (r > 0) l.push(i - n);
    if (r < n - 1) l.push(i + n);
    if (c > 0) l.push(i - 1);
    if (c < n - 1) l.push(i + 1);
    nb.push(l);
  }
  var clueCells = [];
  for (i = 0; i < N; i++) if (clues[i] > 0) clueCells.push(i);
  var isClue = new Uint8Array(N);
  clueCells.forEach(function (x) { isClue[x] = 1; });

  var shapes = clueCells.map(function (cc) {
    var k = clues[cc], out = {}, list = [];
    var forbidden = function (x) {
      if (x !== cc && isClue[x]) return true;
      return nb[x].some(function (y) { return y !== cc && isClue[y]; });
    };
    (function grow(set) {
      if (set.length === k) {
        var key = set.slice().sort(function (a, b) { return a - b; }).join(',');
        if (!out[key]) { out[key] = 1; list.push(set.slice()); }
        return;
      }
      var cand = {};
      set.forEach(function (x) { nb[x].forEach(function (y) { if (set.indexOf(y) < 0 && !forbidden(y)) cand[y] = 1; }); });
      Object.keys(cand).forEach(function (y) { set.push(+y); grow(set); set.pop(); });
    })([cc]);
    return list;
  });

  function seaOk(owner, coverable, final) {
    // 2×2 havuz: dördü de kesin deniz olan blok hiçbir zaman düzelmez.
    for (var r = 0; r < n - 1; r++) {
      for (var c = 0; c < n - 1; c++) {
        var a = r * n + c;
        if (!coverable[a] && !coverable[a + 1] && !coverable[a + n] && !coverable[a + n + 1]) return false;
      }
    }
    // Deniz bağlılığı: kesin deniz hücreleri, adası belli olmayan hücreler üzerinden
    // birbirine ulaşabilmeli (son durumda yalnızca deniz hücreleri üzerinden).
    var start = -1, need = 0, x;
    for (x = 0; x < N; x++) if (!coverable[x]) { need++; if (start < 0) start = x; }
    if (start < 0) return !final;
    var seen = new Uint8Array(N), stack = [start], got = 0;
    seen[start] = 1;
    while (stack.length) {
      x = stack.pop();
      if (!coverable[x]) got++;
      for (var q = 0; q < nb[x].length; q++) {
        var y = nb[x][q];
        if (!seen[y] && owner[y] < 0) { seen[y] = 1; stack.push(y); }
      }
    }
    return got === need;
  }

  var owner = new Int16Array(N).fill(-1);
  var placed = new Uint8Array(clueCells.length);
  function compatible(sh, ci) {
    for (var q = 0; q < sh.length; q++) {
      var x = sh[q];
      if (owner[x] >= 0) return false;
      for (var t = 0; t < nb[x].length; t++) { var o = owner[nb[x][t]]; if (o >= 0 && o !== ci) return false; }
    }
    return true;
  }
  function rec() {
    budget.tick();
    var coverable = new Uint8Array(N), best = -1, bestList = null, q;
    for (q = 0; q < N; q++) if (owner[q] >= 0) coverable[q] = 1;
    for (var ci = 0; ci < clueCells.length; ci++) {
      if (placed[ci]) continue;
      var ok = shapes[ci].filter(function (sh) { return compatible(sh, ci); });
      if (!ok.length) return;
      ok.forEach(function (sh) { sh.forEach(function (x) { coverable[x] = 1; }); });
      if (!bestList || ok.length < bestList.length) { best = ci; bestList = ok; }
    }
    if (!seaOk(owner, coverable, best < 0)) return;
    if (best < 0) {
      sols.push(Array.prototype.map.call(owner, function (o) { return o >= 0 ? 1 : 0; }));
      return;
    }
    placed[best] = 1;
    for (q = 0; q < bestList.length && sols.length < limit; q++) {
      bestList[q].forEach(function (x) { owner[x] = best; });
      rec();
      bestList[q].forEach(function (x) { owner[x] = -1; });
    }
    placed[best] = 0;
  }
  rec();
  return sols;
}

/* --------------------------------------------------------------- gösterim */

function gridText(vals, rows, cols, other) {
  // İkinci çözüm ızgarası; kayıtlıdan farklı hücreler köşeli parantezle işaretli.
  var lines = [];
  for (var r = 0; r < rows; r++) {
    var s = '';
    for (var c = 0; c < cols; c++) {
      var i = r * cols + c, v = String(vals[i]);
      s += (other && other[i] !== vals[i]) ? '[' + v + ']' : ' ' + v + ' ';
    }
    lines.push('      ' + s);
  }
  return lines.join('\n');
}

function slitherText(p, on) {
  // Noktalar '+', çizgiler '-' / '|', ipuçları hücre ortasında.
  var T = slitherTopo(p.rows, p.cols), out = [];
  for (var r = 0; r <= p.rows; r++) {
    var s = '      +';
    for (var c = 0; c < p.cols; c++) s += (on[r * p.cols + c] === 1 ? '---' : '   ') + '+';
    out.push(s);
    if (r === p.rows) break;
    s = '      ';
    for (c = 0; c <= p.cols; c++) {
      s += on[T.nH + r * (p.cols + 1) + c] === 1 ? '|' : ' ';
      if (c < p.cols) { var k = p.clues[r * p.cols + c]; s += ' ' + (k >= 0 ? k : ' ') + ' '; }
    }
    out.push(s);
  }
  return out.join('\n');
}

function describe(game, p, alt) {
  var sol = p.solution;
  if (game === 'futoshiki' || game === 'kenken') return gridText(alt, p.n, p.n, sol);
  if (game === 'nurikabe') return gridText(alt, p.n, p.n, sol) + '\n      (1 = ada, 0 = deniz)';
  if (game === 'kakuro') return gridText(alt.map(function (v) { return v || '.'; }), p.rows, p.cols,
    sol.map(function (v) { return v || '.'; }));
  if (game === 'slitherlink') return slitherText(p, alt);
  if (game === 'hashiwokakero') {
    var T = hashiTopo(p.n, p.islands);
    return alt.map(function (v, k) {
      if (v === sol[k]) return null;
      var e = T.edges[k], a = p.islands[e.a], b = p.islands[e.b];
      return '      (' + a.r + ',' + a.c + ')–(' + b.r + ',' + b.c + '): kayıtlı ' + sol[k] + ', alternatif ' + v;
    }).filter(Boolean).join('\n');
  }
  return JSON.stringify(alt);
}

var SOLVERS = {
  futoshiki: solveFutoshiki, kenken: solveKenKen, kakuro: solveKakuro,
  slitherlink: solveSlitherlink, hashiwokakero: solveHashi, nurikabe: solveNurikabe
};

function same(a, b) {
  if (a.length !== b.length) return false;
  for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/* ------------------------------------------------------------------ ana akış */

/* require() ile yüklenince yalnızca çözücüler dışa verilir — çözücülerin kendisini
   (ör. ipucu silinmiş bir bulmacada gerçekten 2 çözüm bulduklarını) sınamak için. */
if (require.main !== module) {
  module.exports = { SOLVERS: SOLVERS, loadBank: loadBank, Budget: Budget };
  return;
}

var args = process.argv.slice(2);
var verbose = args.indexOf('--verbose') >= 0;
var wanted = args.filter(function (a) { return a[0] !== '-'; });
wanted.forEach(function (g) {
  if (GAMES.indexOf(g) < 0) { console.error('Bilinmeyen tür: ' + g + ' (seçenekler: ' + GAMES.join(', ') + ')'); process.exit(2); }
});
var list = wanted.length ? wanted : GAMES;
var anyBad = false, tAll = Date.now();

list.forEach(function (game) {
  var bank = loadBank(game), t0 = Date.now();
  var levels = Object.keys(bank).sort(function (a, b) { return a - b; });
  var unique = 0, multi = [], none = [], unknown = [], mismatch = [], details = [];
  levels.forEach(function (lv) {
    var p = bank[lv], budget = new Budget(), t1 = Date.now(), sols;
    try {
      sols = SOLVERS[game](p, 2, budget);
    } catch (e) {
      if (e.message !== 'BUTCE') throw e;
      unknown.push(lv);
      details.push('  seviye ' + lv + ': BELİRSİZ — ' + NODE_LIMIT + ' düğümde karar verilemedi');
      return;
    }
    if (verbose) console.log('  ' + game + ' ' + lv + ': ' + sols.length + ' çözüm, ' + budget.nodes + ' düğüm, ' + (Date.now() - t1) + ' ms');
    if (sols.length === 0) {
      none.push(lv);
      details.push('  seviye ' + lv + ': ÇÖZÜMSÜZ (kayıtlı çözüm kuralları sağlamıyor)');
    } else if (sols.length === 1) {
      /* Tek çözüm bulundu ama kayıtlıdan farklıysa kayıtlı çözüm yanlış demektir:
         ipucu/işaret düğmesi oyuncuya kurallara aykırı bir değer gösterir. */
      if (same(sols[0], p.solution)) unique++;
      else {
        mismatch.push(lv);
        details.push('  seviye ' + lv + ': tek çözümlü ama kayıtlı çözüm FARKLI\n' + describe(game, p, sols[0]));
      }
    } else {
      multi.push(lv);
      var alt = same(sols[0], p.solution) ? sols[1] : sols[0];
      details.push('  seviye ' + lv + ' (' + (p.n || p.rows + '×' + p.cols) + ', ' + p.difficulty +
        '): ÇOKLU — kayıtlıdan farklı bir çözüm:\n' + describe(game, p, alt));
    }
  });
  var bad = multi.length + none.length + unknown.length + mismatch.length;
  if (bad) anyBad = true;
  console.log(game + ': ' + unique + '/' + levels.length + ' tek çözümlü' +
    (multi.length ? ' · çoklu: ' + multi.join(', ') : '') +
    (none.length ? ' · çözümsüz: ' + none.join(', ') : '') +
    (mismatch.length ? ' · kayıtlı çözüm hatalı: ' + mismatch.join(', ') : '') +
    (unknown.length ? ' · belirsiz: ' + unknown.join(', ') : '') +
    '  (' + ((Date.now() - t0) / 1000).toFixed(1) + ' sn)');
  details.forEach(function (d) { console.log(d); });
});
console.log('Toplam süre: ' + ((Date.now() - tAll) / 1000).toFixed(1) + ' sn');
process.exit(anyBad ? 1 : 0);
