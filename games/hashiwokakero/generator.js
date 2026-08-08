/* Hashiwokakero (Köprüler) — bulmaca üreteci ve çözücü. Arayüzden bağımsız, saf mantık.
 *
 * IZGARA
 *   n × n hücre. Bazı hücrelerde ada var; adanın sayısı ondan çıkan toplam köprü sayısıdır.
 *
 * KURALLAR
 *   - Köprüler yalnızca yatay/dikey, iki ada arasında en fazla 2 tane.
 *   - Köprüler birbirini kesemez, ada üzerinden geçemez.
 *   - Tüm adalar tek bir bağlantılı ağ oluşturur.
 *
 * MODEL
 *   Kenar = aralarında ada bulunmayan, aynı satır/sütundaki iki ada. Her kenarın değeri
 *   0, 1 ya da 2. Çözücü kenar değerlerini [lo, hi] aralıklarıyla daraltır:
 *   ada dereceleri toplam kısıtı, kesişen kenar çiftleri ve bağlanabilirlik.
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
  function randInt(k) { return Math.floor(rand() * k); }

  var DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];

  /* ------------------------------------------------------------------- topoloji */

  /**
   * Ada listesinden kenarları, kesişen kenar çiftlerini ve ada→kenar tablosunu kurar.
   * @param {number} n
   * @param {Array} islands [{r, c, deg}]
   */
  function buildTopology(n, islands) {
    var at = {};                              // "r,c" → ada indeksi
    islands.forEach(function (isl, i) { at[isl.r + ',' + isl.c] = i; });

    var edges = [];
    islands.forEach(function (isl, i) {
      [[0, 1], [1, 0]].forEach(function (d) {  // yalnızca sağa ve aşağı — her çift bir kez
        var r = isl.r + d[0], c = isl.c + d[1];
        var span = [];
        while (r >= 0 && r < n && c >= 0 && c < n) {
          var j = at[r + ',' + c];
          if (j !== undefined) {
            edges.push({ a: i, b: j, horizontal: d[1] === 1, cells: span.slice() });
            break;
          }
          span.push(r * n + c);
          r += d[0]; c += d[1];
        }
      });
    });

    var islandEdges = islands.map(function () { return []; });
    edges.forEach(function (e, ei) { islandEdges[e.a].push(ei); islandEdges[e.b].push(ei); });

    // Kesişen çiftler: bir yatay ve bir dikey kenar aynı hücreden geçiyorsa.
    var cellUsers = {};
    edges.forEach(function (e, ei) {
      e.cells.forEach(function (cell) {
        (cellUsers[cell] || (cellUsers[cell] = [])).push(ei);
      });
    });
    var crossSet = {}, crossings = [];
    Object.keys(cellUsers).forEach(function (cell) {
      var list = cellUsers[cell];
      for (var x = 0; x < list.length; x++) {
        for (var y = x + 1; y < list.length; y++) {
          if (edges[list[x]].horizontal === edges[list[y]].horizontal) continue;
          var key = Math.min(list[x], list[y]) + ':' + Math.max(list[x], list[y]);
          if (crossSet[key]) continue;
          crossSet[key] = 1;
          crossings.push([list[x], list[y]]);
        }
      }
    });

    var edgeCrossings = edges.map(function () { return []; });
    crossings.forEach(function (pr) {
      edgeCrossings[pr[0]].push(pr[1]);
      edgeCrossings[pr[1]].push(pr[0]);
    });

    return {
      n: n, islands: islands, edges: edges,
      islandEdges: islandEdges, edgeCrossings: edgeCrossings
    };
  }

  /* ------------------------------------------------------------ kısıt yayılımı */

  /**
   * Kenar aralıklarını sabit noktaya kadar daraltır.
   * state: Int8Array, her kenar için [lo, hi] ikilisi (2*ei, 2*ei+1).
   */
  function propagate(state, topo) {
    var islands = topo.islands, edges = topo.edges;
    var changed = true;

    while (changed) {
      changed = false;

      // 1) Derece toplamı: her kenarın alt/üst sınırı diğerlerinin payına göre daralır.
      for (var i = 0; i < islands.length; i++) {
        var list = topo.islandEdges[i], deg = islands[i].deg;
        var sumLo = 0, sumHi = 0, k;
        for (k = 0; k < list.length; k++) { sumLo += state[2 * list[k]]; sumHi += state[2 * list[k] + 1]; }
        if (sumLo > deg || sumHi < deg) return false;
        for (k = 0; k < list.length; k++) {
          var ei = list[k], lo = state[2 * ei], hi = state[2 * ei + 1];
          var newLo = Math.max(lo, deg - (sumHi - hi));
          var newHi = Math.min(hi, deg - (sumLo - lo));
          if (newLo > newHi) return false;
          if (newLo !== lo) { state[2 * ei] = newLo; sumLo += newLo - lo; changed = true; }
          if (newHi !== hi) { state[2 * ei + 1] = newHi; sumHi += newHi - hi; changed = true; }
        }
      }

      // 2) Kesişme: bir kenar kullanılıyorsa kesiştiği kenarlar kapalı olmalı.
      for (var ei2 = 0; ei2 < edges.length; ei2++) {
        if (state[2 * ei2] === 0) continue;
        var others = topo.edgeCrossings[ei2];
        for (var o = 0; o < others.length; o++) {
          var oe = others[o];
          if (state[2 * oe] > 0) return false;
          if (state[2 * oe + 1] !== 0) { state[2 * oe + 1] = 0; changed = true; }
        }
      }

      // 3) Bağlanabilirlik: hi > 0 olan kenarlarla bile tüm adalar birbirine ulaşamıyorsa çıkmaz.
      if (!reachableAsOne(state, topo)) return false;
    }
    return true;
  }

  /** hi > 0 kenarlar üzerinden tüm adalar tek bileşende mi? */
  function reachableAsOne(state, topo) {
    var count = topo.islands.length;
    if (count <= 1) return true;
    var seen = new Uint8Array(count);
    var stack = [0], visited = 0;
    seen[0] = 1;
    while (stack.length) {
      var i = stack.pop();
      visited++;
      var list = topo.islandEdges[i];
      for (var k = 0; k < list.length; k++) {
        var e = topo.edges[list[k]];
        if (state[2 * list[k] + 1] === 0) continue;
        var j = e.a === i ? e.b : e.a;
        if (!seen[j]) { seen[j] = 1; stack.push(j); }
      }
    }
    return visited === count;
  }

  /** Tüm kenarlar kesinleşmişken gerçek bağlantı denetimi. */
  function connectedSolution(state, topo) {
    var count = topo.islands.length;
    if (count <= 1) return true;
    var seen = new Uint8Array(count);
    var stack = [0], visited = 0;
    seen[0] = 1;
    while (stack.length) {
      var i = stack.pop();
      visited++;
      var list = topo.islandEdges[i];
      for (var k = 0; k < list.length; k++) {
        if (state[2 * list[k]] === 0) continue;
        var e = topo.edges[list[k]];
        var j = e.a === i ? e.b : e.a;
        if (!seen[j]) { seen[j] = 1; stack.push(j); }
      }
    }
    return visited === count;
  }

  function initialState(topo) {
    var st = new Int8Array(topo.edges.length * 2);
    for (var ei = 0; ei < topo.edges.length; ei++) { st[2 * ei] = 0; st[2 * ei + 1] = 2; }
    return st;
  }

  /** Dallanma için en kısıtlı adanın ilk belirsiz kenarı. */
  function pickEdge(state, topo) {
    var best = -1, bestScore = Infinity;
    for (var i = 0; i < topo.islands.length; i++) {
      var list = topo.islandEdges[i], open = 0, cand = -1;
      for (var k = 0; k < list.length; k++) {
        var ei = list[k];
        if (state[2 * ei] !== state[2 * ei + 1]) { open++; if (cand < 0) cand = ei; }
      }
      if (open > 0 && open < bestScore) { bestScore = open; best = cand; }
    }
    return best;
  }

  function countSolutions(topo, limit) {
    var base = initialState(topo);
    if (!propagate(base, topo)) return 0;
    var count = 0;

    function search(state) {
      if (count >= limit) return;
      var ei = pickEdge(state, topo);
      if (ei < 0) {
        if (connectedSolution(state, topo)) count++;
        return;
      }
      for (var v = state[2 * ei + 1]; v >= state[2 * ei] && count < limit; v--) {
        var next = Int8Array.from(state);
        next[2 * ei] = v; next[2 * ei + 1] = v;
        if (propagate(next, topo)) search(next);
      }
    }

    search(base);
    return count;
  }

  /** Çözümü kenar değerleri dizisi olarak döner. */
  function solve(topo) {
    var base = initialState(topo);
    if (!propagate(base, topo)) return null;

    function search(state) {
      var ei = pickEdge(state, topo);
      if (ei < 0) {
        if (!connectedSolution(state, topo)) return null;
        var out = new Array(topo.edges.length);
        for (var k = 0; k < out.length; k++) out[k] = state[2 * k];
        return out;
      }
      for (var v = state[2 * ei + 1]; v >= state[2 * ei]; v--) {
        var next = Int8Array.from(state);
        next[2 * ei] = v; next[2 * ei + 1] = v;
        if (propagate(next, topo)) {
          var res = search(next);
          if (res) return res;
        }
      }
      return null;
    }

    return search(base);
  }

  /** Tahminsiz, yalnızca yayılımla çözülüyor mu? */
  function solvableByLogic(topo) {
    var state = initialState(topo);
    if (!propagate(state, topo)) return false;
    for (var ei = 0; ei < topo.edges.length; ei++) {
      if (state[2 * ei] !== state[2 * ei + 1]) return false;
    }
    return connectedSolution(state, topo);
  }

  /* ------------------------------------------------------------------ ağ kurma */

  /**
   * Bağlantılı bir ada+köprü ağı büyütür: her adımda mevcut bir adadan boş bir
   * doğrultuda yeni ada açılır, aradaki koridor köprüyle işaretlenir.
   */
  function buildNetwork(n, targetIslands, doubleProb, extraProb) {
    var size = n * n;
    var islandAt = new Int32Array(size).fill(-1);
    var hBridge = new Uint8Array(size);        // koridordan yatay köprü geçiyor
    var vBridge = new Uint8Array(size);
    var islands = [];
    var bridges = [];                          // {a, b, count}

    function addIsland(r, c) {
      islands.push({ r: r, c: c, deg: 0 });
      islandAt[r * n + c] = islands.length - 1;
      return islands.length - 1;
    }

    addIsland(randInt(n), randInt(n));

    /** (r,c)'nin dört komşusunda ada var mı — bitişik adalar sıfır uzunlukta köprü doğurur. */
    function touchesIsland(r, c) {
      for (var k = 0; k < 4; k++) {
        var rr = r + DIRS[k][0], cc = c + DIRS[k][1];
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        if (islandAt[rr * n + cc] >= 0) return true;
      }
      return false;
    }

    var guard = 0;
    while (islands.length < targetIslands && guard++ < targetIslands * 80) {
      // Serbest yönü olan adalar arasından seç: ağ tohumun çevresine kümelenmesin.
      var order = shuffle(islands.map(function (_, i) { return i; }));
      var placed = false;

      for (var oi = 0; oi < order.length && !placed; oi++) {
        var from = order[oi];
        var src = islands[from];
        if (src.deg >= 8) continue;

        var count = (rand() < doubleProb ? 2 : 1);
        if (src.deg + count > 8) count = 1;

        var dirs = shuffle(DIRS.slice());
        for (var di = 0; di < dirs.length && !placed; di++) {
          var d = dirs[di];
          var spans = shuffle([2, 3, 4, 5]);            // en az 2: aralarında boşluk kalsın

          for (var si = 0; si < spans.length && !placed; si++) {
            var cells = [], ok = true, tr = src.r, tc = src.c;
            for (var s = 0; s < spans[si]; s++) {
              tr += d[0]; tc += d[1];
              if (tr < 0 || tr >= n || tc < 0 || tc >= n) { ok = false; break; }
              var idx = tr * n + tc;
              if (islandAt[idx] >= 0 || hBridge[idx] || vBridge[idx]) { ok = false; break; }
              cells.push(idx);
            }
            if (!ok) continue;
            if (touchesIsland(tr, tc)) continue;

            var target = cells.pop();                   // son hücre yeni adanın yeri
            var ni = addIsland(tr, tc);
            cells.forEach(function (cell) {
              if (d[0] === 0) hBridge[cell] = 1; else vBridge[cell] = 1;
            });
            islands[from].deg += count;
            islands[ni].deg += count;
            bridges.push({ a: from, b: ni, count: count });
            placed = true;
          }
        }
      }
      if (!placed) break;                               // hiçbir adadan uzatılamıyor
    }

    if (islands.length < 2) return null;

    // Ağa fazladan köprüler: görüş hattı temiz olan çiftlere, dereceler elverdiğince.
    var topo = buildTopology(n, islands);
    var used = {};
    bridges.forEach(function (br) { used[Math.min(br.a, br.b) + ':' + Math.max(br.a, br.b)] = br; });

    shuffle(topo.edges.map(function (e, ei) { return ei; })).forEach(function (ei) {
      if (rand() > extraProb) return;
      var e = topo.edges[ei];
      var key = Math.min(e.a, e.b) + ':' + Math.max(e.a, e.b);
      var existing = used[key];
      var add = 1;
      if (existing && existing.count >= 2) return;
      if (islands[e.a].deg + add > 8 || islands[e.b].deg + add > 8) return;
      // koridor temiz mi (mevcut köprüler kesmesin)
      var blocked = e.cells.some(function (cell) {
        return (e.horizontal ? vBridge[cell] : hBridge[cell]) || islandAt[cell] >= 0;
      });
      if (blocked) return;
      if (!existing && e.cells.some(function (cell) { return hBridge[cell] || vBridge[cell]; })) return;

      e.cells.forEach(function (cell) {
        if (e.horizontal) hBridge[cell] = 1; else vBridge[cell] = 1;
      });
      islands[e.a].deg += add;
      islands[e.b].deg += add;
      if (existing) existing.count += add;
      else { var br = { a: e.a, b: e.b, count: add }; bridges.push(br); used[key] = br; }
    });

    return { islands: islands, bridges: bridges };
  }

  /* -------------------------------------------------------------------- üretim */

  var DIFFICULTY = {
    // density  : ada sayısı / hücre sayısı
    // double   : yeni köprünün çift olma olasılığı
    // extra    : ağaca eklenen fazladan köprü olasılığı (döngü katar)
    // wantLogic: tahminsiz çözülebilsin mi
    kolay: { density: 0.20, double: 0.30, extra: 0.30, wantLogic: true },
    orta:  { density: 0.17, double: 0.45, extra: 0.24, wantLogic: true },
    zor:   { density: 0.14, double: 0.55, extra: 0.18, wantLogic: false }
  };

  var SIZES = [7, 9, 11];

  /**
   * Tek çözümlü bir Hashiwokakero üretir.
   * @param {number} n           ızgara boyu (7 / 9 / 11)
   * @param {string} difficulty  'kolay' | 'orta' | 'zor'
   * @param {number} [maxTries] en fazla kaç yerleşim denensin
   * Deneme sayısı SAATE değil SAYACA bağlıdır: aynı tohum yavaş bir bilgisayarda da
   * aynı bulmacayı vermek zorunda (kampanya/günlük içerik her cihazda aynı olmalı).
   */
  function generate(n, difficulty, maxTries) {
    var cfg = DIFFICULTY[difficulty] || DIFFICULTY.orta;
    var tries = maxTries || 3000;
    var target = Math.max(4, Math.round(n * n * cfg.density));
    var fallback = null;

    for (var attempt = 0; attempt < tries; attempt++) {
      var net = buildNetwork(n, target, cfg.double, cfg.extra);
      if (!net || net.islands.length < 4) continue;

      var topo = buildTopology(n, net.islands);
      var logic = solvableByLogic(topo);

      // Çözüm, arayüzün kullandığı kenar sırasıyla hesaplanır.
      function finish() {
        var sol = solve(topo);
        if (!sol) return null;
        return {
          n: n, difficulty: difficulty,
          islands: net.islands.map(function (isl) { return { r: isl.r, c: isl.c, deg: isl.deg }; }),
          solution: sol,
          islandCount: net.islands.length,
          bridgeCount: sol.reduce(function (a, b) { return a + b; }, 0)
        };
      }

      if (logic) {
        // Yayılım tek başına bitirdi → çözüm tek.
        var p = finish();
        if (!p) continue;
        if (cfg.wantLogic) return p;
        if (!fallback) fallback = p;
        continue;
      }
      if (cfg.wantLogic) continue;
      if (countSolutions(topo, 2) === 1) {                   // zor: tek ama tahminsiz değil
        var q = finish();
        if (q) return q;
      }
    }

    return fallback;
  }

  global.HashiCore = {
    buildTopology: buildTopology,
    generate: generate,
    solve: solve,
    countSolutions: countSolutions,
    solvableByLogic: solvableByLogic,
    connectedSolution: connectedSolution,
    DIFFICULTY: DIFFICULTY,
    SIZES: SIZES
  };
})(window);
