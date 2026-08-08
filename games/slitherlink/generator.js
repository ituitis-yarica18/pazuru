/* Slitherlink — bulmaca üreteci ve çözücü. Arayüzden bağımsız, saf mantık.
 *
 * IZGARA
 *   rows × cols hücre, (rows+1) × (cols+1) nokta.
 *   Yatay kenar H(r,c): nokta(r,c) — nokta(r,c+1),  r∈[0,rows], c∈[0,cols)
 *   Dikey  kenar V(r,c): nokta(r,c) — nokta(r+1,c), r∈[0,rows), c∈[0,cols]
 *   Kenar indeksi: yatayllar 0..nH-1, dikeyler nH..nH+nV-1.
 *
 * KENAR DURUMU
 *   0 = bilinmiyor, 1 = çizgi var, 2 = çizgi yok.
 *
 * ÇÖZÜM KOŞULLARI
 *   - İpuçlu hücrenin dört kenarından tam olarak ipucu kadarı çizgidir.
 *   - Her noktanın derecesi 0 ya da 2'dir (açık uç ve dallanma yok).
 *   - Çizgiler tek bir kapalı döngü oluşturur (ayrık ikinci halka olamaz).
 *
 * ÜRETİM
 *   Tek döngü, "basit bağlantılı ve sıkışma noktası olmayan" bir hücre bölgesinin
 *   sınırıdır. Rastgele böyle bir bölge büyütülüp sınırı döngü olarak alınır,
 *   ipuçları oradan okunur, sonra teklik bozulmadan olabildiğince çok ipucu silinir.
 */
(function (global) {
  'use strict';

  // Tohumlanabilir kaynak: kampanya/günlük görev aynı bulmacayı üretebilsin diye.
  // rng.js yoksa (ör. Node testleri) Math.random'a düşer.
  var rand = (global.Pazuru && global.Pazuru.random) ? global.Pazuru.random : Math.random;


  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ------------------------------------------------------------------ topoloji */

  /** Izgaranın kenar/nokta/hücre bağlantı tablolarını bir kez kurar. */
  function buildTopology(rows, cols) {
    var nH = (rows + 1) * cols;
    var nV = rows * (cols + 1);
    var nE = nH + nV;
    var nD = (rows + 1) * (cols + 1);

    function hIdx(r, c) { return r * cols + c; }
    function vIdx(r, c) { return nH + r * (cols + 1) + c; }
    function dIdx(r, c) { return r * (cols + 1) + c; }

    var edgeDots = new Array(nE);
    var r, c;
    for (r = 0; r <= rows; r++) {
      for (c = 0; c < cols; c++) edgeDots[hIdx(r, c)] = [dIdx(r, c), dIdx(r, c + 1)];
    }
    for (r = 0; r < rows; r++) {
      for (c = 0; c <= cols; c++) edgeDots[vIdx(r, c)] = [dIdx(r, c), dIdx(r + 1, c)];
    }

    var dotEdges = new Array(nD);
    for (var d = 0; d < nD; d++) dotEdges[d] = [];
    for (var e = 0; e < nE; e++) {
      dotEdges[edgeDots[e][0]].push(e);
      dotEdges[edgeDots[e][1]].push(e);
    }

    var cellEdges = new Array(rows * cols);
    for (r = 0; r < rows; r++) {
      for (c = 0; c < cols; c++) {
        cellEdges[r * cols + c] = [hIdx(r, c), hIdx(r + 1, c), vIdx(r, c), vIdx(r, c + 1)];
      }
    }

    var edgeCells = new Array(nE);
    for (e = 0; e < nE; e++) edgeCells[e] = [];
    for (var ci = 0; ci < cellEdges.length; ci++) {
      cellEdges[ci].forEach(function (e2) { edgeCells[e2].push(ci); });
    }

    return {
      rows: rows, cols: cols, nH: nH, nV: nV, nE: nE, nD: nD,
      hIdx: hIdx, vIdx: vIdx, dIdx: dIdx,
      edgeDots: edgeDots, dotEdges: dotEdges, cellEdges: cellEdges, edgeCells: edgeCells
    };
  }

  /* ------------------------------------------------------------ kısıt yayılımı */

  /**
   * Hücre ve nokta kurallarını sabit noktaya kadar uygular.
   * seed verilmezse tüm hücre/noktalar kuyruğa alınır.
   * @returns {boolean} çelişki yoksa true
   */
  function propagate(state, topo, clues, seedEdges) {
    var rows = topo.rows, cols = topo.cols;
    var cellQ = [], dotQ = [];
    var inCellQ = new Uint8Array(rows * cols);
    var inDotQ = new Uint8Array(topo.nD);
    var i;

    function pushEdge(e) {
      var cs = topo.edgeCells[e];
      for (var k = 0; k < cs.length; k++) if (!inCellQ[cs[k]]) { inCellQ[cs[k]] = 1; cellQ.push(cs[k]); }
      var ds = topo.edgeDots[e];
      for (k = 0; k < 2; k++) if (!inDotQ[ds[k]]) { inDotQ[ds[k]] = 1; dotQ.push(ds[k]); }
    }

    if (seedEdges) {
      for (i = 0; i < seedEdges.length; i++) pushEdge(seedEdges[i]);
    } else {
      for (i = 0; i < rows * cols; i++) { inCellQ[i] = 1; cellQ.push(i); }
      for (i = 0; i < topo.nD; i++) { inDotQ[i] = 1; dotQ.push(i); }
    }

    function setEdge(e, v) {
      if (state[e] === v) return true;
      if (state[e] !== 0) return false;
      state[e] = v;
      pushEdge(e);
      return true;
    }

    while (cellQ.length || dotQ.length) {
      while (cellQ.length) {
        var ci = cellQ.pop();
        inCellQ[ci] = 0;
        var clue = clues[ci];
        if (clue < 0) continue;
        var es = topo.cellEdges[ci];
        var on = 0, unk = 0, k;
        for (k = 0; k < 4; k++) {
          if (state[es[k]] === 1) on++;
          else if (state[es[k]] === 0) unk++;
        }
        if (on > clue || on + unk < clue) return false;
        if (unk > 0 && on === clue) {
          for (k = 0; k < 4; k++) if (state[es[k]] === 0 && !setEdge(es[k], 2)) return false;
        } else if (unk > 0 && on + unk === clue) {
          for (k = 0; k < 4; k++) if (state[es[k]] === 0 && !setEdge(es[k], 1)) return false;
        }
      }

      while (dotQ.length) {
        var di = dotQ.pop();
        inDotQ[di] = 0;
        var de = topo.dotEdges[di];
        var don = 0, dunk = 0, lastUnk = -1;
        for (var j = 0; j < de.length; j++) {
          if (state[de[j]] === 1) don++;
          else if (state[de[j]] === 0) { dunk++; lastUnk = de[j]; }
        }
        if (don > 2) return false;
        if (don === 1 && dunk === 0) return false;          // açık uç
        if (don === 2 && dunk > 0) {
          for (j = 0; j < de.length; j++) {
            if (state[de[j]] === 0 && !setEdge(de[j], 2)) return false;
          }
        } else if (don === 1 && dunk === 1) {
          if (!setEdge(lastUnk, 1)) return false;
        } else if (don === 0 && dunk === 1) {
          if (!setEdge(lastUnk, 2)) return false;
        }
        if (cellQ.length) break;    // hücre kuralları yeniden bilgi üretti
      }
    }
    return true;
  }

  /* --------------------------------------------------------------- birleştir-bul */

  function findRoot(parent, x) {
    while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
  }

  /** Açık kenarlardan halka kapanmış mı; kapandıysa hangi bileşende. */
  function loopStatus(state, topo) {
    var parent = new Int32Array(topo.nD);
    for (var i = 0; i < topo.nD; i++) parent[i] = i;
    var onCount = 0, closed = false;
    for (var e = 0; e < topo.nE; e++) {
      if (state[e] !== 1) continue;
      onCount++;
      var a = findRoot(parent, topo.edgeDots[e][0]);
      var b = findRoot(parent, topo.edgeDots[e][1]);
      if (a === b) closed = true;
      else parent[a] = b;
    }
    return { parent: parent, onCount: onCount, closed: closed };
  }

  /** Tam belirlenmiş bir durum geçerli bir çözüm mü? */
  function isSolution(state, topo, clues) {
    var i, k;
    for (i = 0; i < clues.length; i++) {
      if (clues[i] < 0) continue;
      var es = topo.cellEdges[i], on = 0;
      for (k = 0; k < 4; k++) if (state[es[k]] === 1) on++;
      if (on !== clues[i]) return false;
    }
    var deg = new Int8Array(topo.nD);
    var onCount = 0;
    for (var e = 0; e < topo.nE; e++) {
      if (state[e] !== 1) continue;
      onCount++;
      deg[topo.edgeDots[e][0]]++;
      deg[topo.edgeDots[e][1]]++;
    }
    if (onCount === 0) return false;
    for (i = 0; i < topo.nD; i++) if (deg[i] !== 0 && deg[i] !== 2) return false;

    // tek bileşen: tüm çizgiler aynı halkada olmalı
    var st = loopStatus(state, topo);
    var root = -1;
    for (e = 0; e < topo.nE; e++) {
      if (state[e] !== 1) continue;
      var r = findRoot(st.parent, topo.edgeDots[e][0]);
      if (root === -1) root = r;
      else if (r !== root) return false;
    }
    return true;
  }

  /** Dallanma için en kısıtlı bilinmeyen kenarı seç. */
  function pickEdge(state, topo, clues) {
    // 1) ucu zaten bir çizgiyle bağlı olan nokta — döngüyü takip etmek en verimlisi
    for (var d = 0; d < topo.nD; d++) {
      var de = topo.dotEdges[d], on = 0, unk = -1;
      for (var j = 0; j < de.length; j++) {
        if (state[de[j]] === 1) on++;
        else if (state[de[j]] === 0 && unk < 0) unk = de[j];
      }
      if (on === 1 && unk >= 0) return unk;
    }
    // 2) en az bilinmeyeni kalan ipuçlu hücre
    var best = -1, bestUnk = 9;
    for (var ci = 0; ci < clues.length; ci++) {
      if (clues[ci] < 0) continue;
      var es = topo.cellEdges[ci], u = 0, cand = -1;
      for (var k = 0; k < 4; k++) if (state[es[k]] === 0) { u++; cand = es[k]; }
      if (u > 0 && u < bestUnk) { bestUnk = u; best = cand; }
    }
    if (best >= 0) return best;
    // 3) kalan herhangi bir kenar
    for (var e = 0; e < topo.nE; e++) if (state[e] === 0) return e;
    return -1;
  }

  /**
   * Çözüm sayısını en fazla `limit` olacak şekilde sayar.
   * @param {Int8Array} [start] verilmişse o durumdan devam eder
   */
  function countSolutions(topo, clues, limit, start) {
    var base = start ? Int8Array.from(start) : new Int8Array(topo.nE);
    if (!propagate(base, topo, clues)) return 0;
    var count = 0;

    function search(state) {
      if (count >= limit) return;

      var st = loopStatus(state, topo);
      if (st.closed) {
        // Halka kapandı: başka çizgi eklenemez, kalan her kenar kapalı olmalı.
        var closedState = Int8Array.from(state);
        var seed = [];
        for (var e = 0; e < topo.nE; e++) if (closedState[e] === 0) { closedState[e] = 2; seed.push(e); }
        if (seed.length === 0 || propagate(closedState, topo, clues, seed)) {
          if (isSolution(closedState, topo, clues)) count++;
        }
        return;
      }

      var pick = pickEdge(state, topo, clues);
      if (pick < 0) {
        if (isSolution(state, topo, clues)) count++;
        return;
      }

      for (var v = 1; v <= 2 && count < limit; v++) {
        var next = Int8Array.from(state);
        next[pick] = v;
        if (propagate(next, topo, clues, [pick])) search(next);
      }
    }

    search(base);
    return count;
  }

  /** Tek çözümü döndürür (yoksa null). */
  function solve(topo, clues) {
    var base = new Int8Array(topo.nE);
    if (!propagate(base, topo, clues)) return null;

    function search(state) {
      var st = loopStatus(state, topo);
      if (st.closed) {
        var cs = Int8Array.from(state), seed = [];
        for (var e = 0; e < topo.nE; e++) if (cs[e] === 0) { cs[e] = 2; seed.push(e); }
        if (seed.length === 0 || propagate(cs, topo, clues, seed)) {
          if (isSolution(cs, topo, clues)) return cs;
        }
        return null;
      }
      var pick = pickEdge(state, topo, clues);
      if (pick < 0) return isSolution(state, topo, clues) ? state : null;
      for (var v = 1; v <= 2; v++) {
        var next = Int8Array.from(state);
        next[pick] = v;
        if (propagate(next, topo, clues, [pick])) {
          var res = search(next);
          if (res) return res;
        }
      }
      return null;
    }

    return search(base);
  }

  /** Yalnızca yayılımla (tahminsiz) çözülüyor mu? */
  function solvableByLogic(topo, clues) {
    var state = new Int8Array(topo.nE);
    if (!propagate(state, topo, clues)) return false;
    for (var e = 0; e < topo.nE; e++) if (state[e] === 0) return false;
    return isSolution(state, topo, clues);
  }

  /* ---------------------------------------------------------------- döngü üretme */

  /**
   * Rastgele "basit bağlantılı, sıkışmasız" hücre bölgesi büyütür.
   * Böyle bir bölgenin sınırı daima tek bir kapalı döngüdür.
   */
  function growRegion(rows, cols, targetRatio) {
    var n = rows * cols;
    var inside = new Uint8Array(n);
    var start = (Math.floor(rows / 2) * cols) + Math.floor(cols / 2);
    inside[start] = 1;
    var size = 1;
    var target = Math.max(2, Math.round(n * targetRatio));

    function at(r, c) { return (r < 0 || r >= rows || c < 0 || c >= cols) ? 0 : inside[r * cols + c]; }

    /** Köşede çapraz temas (nokta derecesi 4) oluşuyor mu? */
    function pinched() {
      for (var r = -1; r < rows; r++) {
        for (var c = -1; c < cols; c++) {
          var a = at(r, c), b = at(r, c + 1), d = at(r + 1, c), e = at(r + 1, c + 1);
          if ((a && e && !b && !d) || (b && d && !a && !e)) return true;
        }
      }
      return false;
    }

    /** Bölge dışındaki her hücre (ızgara dışıyla birlikte) tek parça mı — delik yok. */
    function complementConnected() {
      var seen = new Uint8Array(n);
      var stack = [], outsideCount = 0, i, r, c;
      for (i = 0; i < n; i++) if (!inside[i]) outsideCount++;
      if (outsideCount === 0) return false;
      // ızgara kenarındaki herhangi bir dış hücreden başla
      for (i = 0; i < n; i++) {
        r = (i / cols) | 0; c = i % cols;
        if (!inside[i] && (r === 0 || c === 0 || r === rows - 1 || c === cols - 1)) { stack.push(i); seen[i] = 1; break; }
      }
      if (!stack.length) return false;
      var reached = 0;
      while (stack.length) {
        var cur = stack.pop();
        reached++;
        r = (cur / cols) | 0; c = cur % cols;
        var nb = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
        for (var k = 0; k < 4; k++) {
          var nr = nb[k][0], nc = nb[k][1];
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
          var ni = nr * cols + nc;
          if (!inside[ni] && !seen[ni]) { seen[ni] = 1; stack.push(ni); }
        }
      }
      return reached === outsideCount;
    }

    var guard = 0;
    while (size < target && guard++ < n * 40) {
      // bölgeye komşu, henüz içeride olmayan hücreler
      var frontier = [];
      for (var i = 0; i < n; i++) {
        if (inside[i]) continue;
        var r = (i / cols) | 0, c = i % cols;
        if (at(r - 1, c) || at(r + 1, c) || at(r, c - 1) || at(r, c + 1)) frontier.push(i);
      }
      if (!frontier.length) break;
      shuffle(frontier);

      var added = false;
      for (var f = 0; f < frontier.length; f++) {
        var cand = frontier[f];
        inside[cand] = 1;
        if (!pinched() && complementConnected()) { size++; added = true; break; }
        inside[cand] = 0;
      }
      if (!added) break;
    }

    return size >= 2 ? inside : null;
  }

  /** Bölge sınırından kenar durumlarını ve hücre ipuçlarını üretir. */
  function loopFromRegion(topo, inside) {
    var rows = topo.rows, cols = topo.cols;
    var state = new Int8Array(topo.nE).fill(2);

    function at(r, c) { return (r < 0 || r >= rows || c < 0 || c >= cols) ? 0 : inside[r * cols + c]; }

    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        if (!inside[r * cols + c]) continue;
        if (!at(r - 1, c)) state[topo.hIdx(r, c)] = 1;
        if (!at(r + 1, c)) state[topo.hIdx(r + 1, c)] = 1;
        if (!at(r, c - 1)) state[topo.vIdx(r, c)] = 1;
        if (!at(r, c + 1)) state[topo.vIdx(r, c + 1)] = 1;
      }
    }

    var full = new Array(rows * cols);
    for (var ci = 0; ci < rows * cols; ci++) {
      var es = topo.cellEdges[ci], on = 0;
      for (var k = 0; k < 4; k++) if (state[es[k]] === 1) on++;
      full[ci] = on;
    }
    return { state: state, clues: full };
  }

  var DIFFICULTY = {
    // keepRatio : ipucu silme bu orana inince durur (yüksek = bol ipucu)
    // ratio     : döngünün kapsadığı hücre oranı
    // deepTrim  : mantıkla çözülebilirlik bırakılıp yalnızca teklik korunarak devam edilsin mi
    kolay: { keepRatio: 0.66, ratio: 0.42, deepTrim: false },
    orta:  { keepRatio: 0.00, ratio: 0.45, deepTrim: false },
    zor:   { keepRatio: 0.00, ratio: 0.48, deepTrim: true }
  };

  var SIZES = [5, 7, 10];

  /**
   * Tek çözümlü bir Slitherlink üretir.
   * @param {number} rows        hücre satırı (5 / 7 / 10)
   * @param {string} difficulty  'kolay' | 'orta' | 'zor'
   * @param {number} [maxTries] en fazla kaç döngü denensin
   * Deneme sayısı SAATE değil SAYACA bağlıdır: aynı tohum yavaş bir bilgisayarda da
   * aynı bulmacayı vermek zorunda (kampanya/günlük içerik her cihazda aynı olmalı).
   */
  function generate(rows, difficulty, maxTries) {
    var cols = rows;
    var cfg = DIFFICULTY[difficulty] || DIFFICULTY.orta;
    var topo = buildTopology(rows, cols);
    var tries = maxTries || 800;
    var fallback = null;

    for (var attempt = 0; attempt < tries; attempt++) {
      var inside = growRegion(rows, cols, cfg.ratio);
      if (!inside) continue;

      var loop = loopFromRegion(topo, inside);
      var clues = loop.clues.slice();
      var order = shuffle(clues.map(function (_, i) { return i; }));
      var remaining = clues.length;
      var target = Math.round(clues.length * cfg.keepRatio);
      var k, i, v;

      // 1. aşama — tahminsiz çözülebilirliği koruyarak sil.
      // Yayılım her kenarı belirleyebiliyorsa çözüm zaten tektir (yayılım bir
      // çözümde geçen değeri elemez), o yüzden burada pahalı sayıma gerek yok.
      for (k = 0; k < order.length; k++) {
        if (remaining <= target) break;
        i = order[k]; v = clues[i];
        clues[i] = -1;
        if (!solvableByLogic(topo, clues)) clues[i] = v;
        else remaining--;
      }

      // 2. aşama — zor seviyede yalnızca teklik korunarak daha da seyreltilir.
      // Buradaki her deneme tam bir teklik kanıtı gerektirdiğinden (seyrek büyük
      // ızgarada saniyeler sürebilir) deneme sayısı sınırlanır.
      if (cfg.deepTrim) {
        shuffle(order);
        var trimTries = Math.min(order.length, Math.round(400 / rows));
        for (k = 0; k < trimTries; k++) {
          i = order[k];
          if (clues[i] < 0) continue;
          v = clues[i];
          clues[i] = -1;
          if (countSolutions(topo, clues, 2) !== 1) clues[i] = v;
          else remaining--;
        }
      }

      if (countSolutions(topo, clues, 2) !== 1) continue;   // güvenlik ağı

      var puzzle = {
        rows: rows, cols: cols, difficulty: difficulty,
        clues: clues, solution: loop.state, inside: inside,
        clueCount: clues.filter(function (x) { return x >= 0; }).length
      };
      // Zor seviyede bulmaca hâlâ tahminsiz çözülüyorsa yeterince zor değildir.
      if (!cfg.deepTrim || !solvableByLogic(topo, clues)) return puzzle;
      if (!fallback) fallback = puzzle;
    }

    return fallback || generate(5, 'kolay', 4000);
  }

  global.SlitherCore = {
    buildTopology: buildTopology,
    generate: generate,
    solve: solve,
    countSolutions: countSolutions,
    solvableByLogic: solvableByLogic,
    propagate: propagate,
    isSolution: isSolution,
    loopStatus: loopStatus,
    DIFFICULTY: DIFFICULTY,
    SIZES: SIZES
  };
})(window);
