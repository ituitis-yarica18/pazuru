/* Futoshiki — bulmaca üreteci ve çözücü.
 *
 * Gösterim: hücreler 0..n*n-1 arası tek indeksle tutulur (i = satır*n + sütun).
 * Adaylar bit maskesi: v değeri için 1 << (v-1).
 * Eşitsizlik listesi cons: [küçükHücre, büyükHücre] çiftleri — değer(a) < değer(b).
 */
(function (global) {
  'use strict';

  // Tohumlanabilir kaynak: kampanya/günlük görev aynı bulmacayı üretebilsin diye.
  // rng.js yoksa (ör. Node testleri) Math.random'a düşer.
  var rand = (global.Pazuru && global.Pazuru.random) ? global.Pazuru.random : Math.random;


  function bit(v) { return 1 << (v - 1); }
  function popcount(m) { var c = 0; while (m) { m &= m - 1; c++; } return c; }
  function minVal(m) { return 32 - Math.clz32(m & -m); }   // en küçük aday değer
  function maxVal(m) { return 32 - Math.clz32(m); }        // en büyük aday değer

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* ---------------------------------------------------------------- kısıt yayılımı */

  /** cand üzerinde sabit noktaya kadar eleme yapar. Çelişki bulursa false döner. */
  function propagate(cand, n, cons) {
    var size = n * n, changed = true, i, k, r, c, v, m;

    while (changed) {
      changed = false;

      // 1) Tek adayı kalan hücrenin değeri, satır ve sütunundaki diğer hücrelerden silinir.
      for (i = 0; i < size; i++) {
        m = cand[i];
        if (m === 0) return false;
        if (m & (m - 1)) continue;
        r = (i / n) | 0; c = i % n;
        for (k = 0; k < n; k++) {
          var a = r * n + k;
          if (a !== i && (cand[a] & m)) {
            cand[a] &= ~m;
            if (!cand[a]) return false;
            changed = true;
          }
          var b = k * n + c;
          if (b !== i && (cand[b] & m)) {
            cand[b] &= ~m;
            if (!cand[b]) return false;
            changed = true;
          }
        }
      }

      // 2) Eşitsizlik sınırları: a < b ise a, b'nin en büyüğünden küçük;
      //    b de a'nın en küçüğünden büyük olmak zorunda.
      for (k = 0; k < cons.length; k++) {
        var lo = cons[k][0], hi = cons[k][1];
        var mlo = cand[lo], mhi = cand[hi];
        var nlo = mlo & ((1 << (maxVal(mhi) - 1)) - 1);
        if (!nlo) return false;
        var nhi = mhi & ~((1 << minVal(nlo)) - 1);
        if (!nhi) return false;
        if (nlo !== mlo) { cand[lo] = nlo; changed = true; }
        if (nhi !== mhi) { cand[hi] = nhi; changed = true; }
      }

      // 3) Gizli tekler: bir değere satır/sütunda tek bir hücre yer verebiliyorsa oraya yazılır.
      for (r = 0; r < n; r++) {
        for (v = 1; v <= n; v++) {
          var bv = bit(v), cnt = 0, pos = -1;
          for (c = 0; c < n; c++) {
            i = r * n + c;
            if (cand[i] & bv) { cnt++; pos = i; }
          }
          if (cnt === 0) return false;
          if (cnt === 1 && cand[pos] !== bv) { cand[pos] = bv; changed = true; }
        }
      }
      for (c = 0; c < n; c++) {
        for (v = 1; v <= n; v++) {
          var bv2 = bit(v), cnt2 = 0, pos2 = -1;
          for (r = 0; r < n; r++) {
            i = r * n + c;
            if (cand[i] & bv2) { cnt2++; pos2 = i; }
          }
          if (cnt2 === 0) return false;
          if (cnt2 === 1 && cand[pos2] !== bv2) { cand[pos2] = bv2; changed = true; }
        }
      }
    }
    return true;
  }

  function initialCandidates(n, givens) {
    var size = n * n, full = (1 << n) - 1;
    var cand = new Int32Array(size);
    for (var i = 0; i < size; i++) cand[i] = givens[i] ? bit(givens[i]) : full;
    return cand;
  }

  /** Çözüm sayısını en fazla `limit` olacak şekilde sayar (0, 1 veya limit). */
  function countSolutions(n, givens, cons, limit) {
    var size = n * n;
    var cand = initialCandidates(n, givens);
    if (!propagate(cand, n, cons)) return 0;

    var count = 0;

    function search(c) {
      if (count >= limit) return;
      var best = -1, bestCount = 99;
      for (var i = 0; i < size; i++) {
        var p = popcount(c[i]);
        if (p > 1 && p < bestCount) { bestCount = p; best = i; if (p === 2) break; }
      }
      if (best < 0) { count++; return; }
      var m = c[best];
      while (m && count < limit) {
        var b = m & -m; m ^= b;
        var next = Int32Array.from(c);
        next[best] = b;
        if (propagate(next, n, cons)) search(next);
      }
    }

    search(cand);
    return count;
  }

  /** Tahminsiz (sadece yayılım ile) çözülebiliyor mu? Zorluk ayarı için kullanılır. */
  function solvableByLogic(n, givens, cons) {
    var cand = initialCandidates(n, givens);
    if (!propagate(cand, n, cons)) return false;
    for (var i = 0; i < n * n; i++) if (cand[i] & (cand[i] - 1)) return false;
    return true;
  }

  /** Tam çözümü döndürür (yoksa null). */
  function solve(n, givens, cons) {
    var size = n * n;
    var cand = initialCandidates(n, givens);
    if (!propagate(cand, n, cons)) return null;

    function search(c) {
      var best = -1, bestCount = 99;
      for (var i = 0; i < size; i++) {
        var p = popcount(c[i]);
        if (p > 1 && p < bestCount) { bestCount = p; best = i; if (p === 2) break; }
      }
      if (best < 0) {
        var out = new Array(size);
        for (var k = 0; k < size; k++) out[k] = minVal(c[k]);
        return out;
      }
      var m = c[best];
      while (m) {
        var b = m & -m; m ^= b;
        var next = Int32Array.from(c);
        next[best] = b;
        if (propagate(next, n, cons)) {
          var res = search(next);
          if (res) return res;
        }
      }
      return null;
    }

    return search(cand);
  }

  /* ---------------------------------------------------------------------- üretim */

  function randomLatinSquare(n) {
    var size = n * n, full = (1 << n) - 1;
    var grid = new Array(size).fill(0);
    var rows = new Int32Array(n), cols = new Int32Array(n);

    function place(i) {
      if (i === size) return true;
      var r = (i / n) | 0, c = i % n;
      var avail = full & ~rows[r] & ~cols[c];
      var vals = [];
      while (avail) {
        var b = avail & -avail;
        vals.push(32 - Math.clz32(b));
        avail ^= b;
      }
      shuffle(vals);
      for (var k = 0; k < vals.length; k++) {
        var v = vals[k], bv = bit(v);
        rows[r] |= bv; cols[c] |= bv; grid[i] = v;
        if (place(i + 1)) return true;
        rows[r] ^= bv; cols[c] ^= bv; grid[i] = 0;
      }
      return false;
    }

    place(0);
    return grid;
  }

  // trimFraction: gereksiz işaretlerin ne kadarının ayıklanmaya çalışılacağı.
  // wantLogic: bulmaca yalnızca yayılımla (tahminsiz) çözülebilsin mi.
  var DIFFICULTY = {
    kolay: { ineqRatio: 0.60, minGivenRatio: 0.28, trimFraction: 0.00, wantLogic: true },
    orta:  { ineqRatio: 0.48, minGivenRatio: 0.16, trimFraction: 0.50, wantLogic: true },
    zor:   { ineqRatio: 0.34, minGivenRatio: 0.00, trimFraction: 1.00, wantLogic: false }
  };

  /**
   * Tek çözümü olan bir bulmaca üretir.
   * @returns {{n:number, difficulty:string, givens:number[], solution:number[], cons:number[][]}}
   */
  function generate(n, difficulty) {
    var cfg = DIFFICULTY[difficulty] || DIFFICULTY.orta;
    var attempts = cfg.wantLogic || difficulty === 'zor' ? 10 : 1;
    var fallback = null;

    for (var attempt = 0; attempt < attempts; attempt++) {
      var puzzle = buildOne(n, cfg);
      var logic = solvableByLogic(n, puzzle.givens, puzzle.cons);
      if (cfg.wantLogic === logic) return puzzle;   // istenen zorluk profiline uydu
      if (!fallback) fallback = puzzle;
    }
    return fallback;

    function buildOne(nn, conf) {
      var sol = randomLatinSquare(nn);

      // Komşu hücre çiftlerinden bir alt küme seçilir; yön çözümden okunur.
      var pairs = [];
      for (var r = 0; r < nn; r++) {
        for (var c = 0; c < nn; c++) {
          var i = r * nn + c;
          if (c + 1 < nn) pairs.push([i, i + 1]);
          if (r + 1 < nn) pairs.push([i, i + nn]);
        }
      }
      shuffle(pairs);
      var keep = Math.max(nn, Math.round(pairs.length * conf.ineqRatio));
      var cons = pairs.slice(0, keep).map(function (p) {
        return sol[p[0]] < sol[p[1]] ? [p[0], p[1]] : [p[1], p[0]];
      });

      // Dolu ızgaradan başlayıp, tekliği bozmadan olabildiğince çok hücre boşaltılır.
      var givens = sol.slice();
      var order = shuffle(sol.map(function (_, i) { return i; }));
      var remaining = nn * nn;
      var target = Math.round(nn * nn * conf.minGivenRatio);

      for (var k = 0; k < order.length; k++) {
        if (remaining <= target) break;
        var idx = order[k], v = givens[idx];
        givens[idx] = 0;
        if (countSolutions(nn, givens, cons, 2) !== 1) givens[idx] = v;
        else remaining--;
      }

      // Gereksiz eşitsizlikler ayıklanır (kolay seviyede fazlalıklar ipucu olarak kalır).
      if (conf.trimFraction > 0) {
        var alive = cons.map(function () { return true; });
        var sOrder = shuffle(cons.map(function (_, i) { return i; }));
        sOrder = sOrder.slice(0, Math.round(sOrder.length * conf.trimFraction));
        for (var s = 0; s < sOrder.length; s++) {
          var ci = sOrder[s];
          alive[ci] = false;
          var trial = cons.filter(function (_, x) { return alive[x]; });
          if (countSolutions(nn, givens, trial, 2) !== 1) alive[ci] = true;
        }
        cons = cons.filter(function (_, x) { return alive[x]; });
      }

      return { n: nn, difficulty: difficulty, givens: givens, solution: sol, cons: cons };
    }
  }

  global.FutoshikiCore = {
    generate: generate,
    solve: solve,
    countSolutions: countSolutions,
    solvableByLogic: solvableByLogic,
    DIFFICULTY: DIFFICULTY
  };
})(window);
