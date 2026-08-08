/* KenKen (Calcudoku) — bulmaca üreteci ve çözücü. Arayüzden bağımsız, saf mantık.
 *
 * IZGARA
 *   n × n hücre, indeks i = satır * n + sütun. Her satır ve sütun 1..n rakamlarını
 *   birer kez içerir (Latin kare).
 *
 * KAFESLER
 *   cage = { cells: [idx...], op: '=' | '+' | '-' | '*' | '/', target, tuples }
 *   Kafes içinde aynı rakam, farklı satır ve sütunlarda kaldığı sürece tekrarlanabilir.
 *   `tuples` o kafese yazılabilecek tüm geçerli değer dizilerinin listesidir; bir kez
 *   üretilip hem yayılımda hem aramada kullanılır.
 *
 * ÜRETİM
 *   Rastgele Latin kare → rastgele kafes bölüntüsü → her kafese, çözümdeki değerlerle
 *   tutarlı bir işlem seçimi. İşlem seçimi kısıtlayıcılığa göre yanlıdır: az seçenekli
 *   (ör. asal çarpımlı) kafesler bulmacayı tek çözüme yaklaştırır.
 *   Yayılım tüm hücreleri tek adaya indirebiliyorsa çözüm zaten tektir — yayılım hiçbir
 *   zaman bir çözümde geçen değeri elemediği için ayrıca sayım yapmaya gerek kalmaz.
 */
(function (global) {
  'use strict';

  // Tohumlanabilir kaynak: kampanya/günlük görev aynı bulmacayı üretebilsin diye.
  // rng.js yoksa (ör. Node testleri) Math.random'a düşer.
  var rand = (global.Pazuru && global.Pazuru.random) ? global.Pazuru.random : Math.random;


  function bitOf(v) { return 1 << (v - 1); }
  function digitOf(b) { return 32 - Math.clz32(b); }
  function popcount(m) { var c = 0; while (m) { m &= m - 1; c++; } return c; }
  function randInt(k) { return Math.floor(rand() * k); }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = randInt(i + 1);
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  var OPS = { EQ: '=', ADD: '+', SUB: '-', MUL: '*', DIV: '/' };

  /* --------------------------------------------------------------- Latin kare */

  function randomLatinSquare(n) {
    var size = n * n, full = (1 << n) - 1;
    var grid = new Array(size).fill(0);
    var rows = new Int32Array(n), cols = new Int32Array(n);

    function place(i) {
      if (i === size) return true;
      var r = (i / n) | 0, c = i % n;
      var avail = full & ~rows[r] & ~cols[c];
      var vals = [];
      while (avail) { var b = avail & -avail; vals.push(digitOf(b)); avail ^= b; }
      shuffle(vals);
      for (var k = 0; k < vals.length; k++) {
        var bv = bitOf(vals[k]);
        rows[r] |= bv; cols[c] |= bv; grid[i] = vals[k];
        if (place(i + 1)) return true;
        rows[r] ^= bv; cols[c] ^= bv; grid[i] = 0;
      }
      return false;
    }

    place(0);
    return grid;
  }

  /* ------------------------------------------------------------- kafes kurma */

  /** Izgarayı bitişik hücrelerden oluşan kafeslere böler. */
  function makeCages(n, maxSize, singleRatio) {
    var size = n * n;
    var owner = new Int32Array(size).fill(-1);
    var cages = [];
    var order = shuffle(Array.from({ length: size }, function (_, i) { return i; }));

    function neighbors(i) {
      var r = (i / n) | 0, c = i % n, out = [];
      if (r > 0) out.push(i - n);
      if (r < n - 1) out.push(i + n);
      if (c > 0) out.push(i - 1);
      if (c < n - 1) out.push(i + 1);
      return out;
    }

    for (var k = 0; k < order.length; k++) {
      var seed = order[k];
      if (owner[seed] !== -1) continue;

      var wantSingle = rand() < singleRatio;
      var want = wantSingle ? 1 : 2 + randInt(maxSize - 1);
      var cells = [seed];
      owner[seed] = cages.length;

      while (cells.length < want) {
        var options = [];
        for (var c2 = 0; c2 < cells.length; c2++) {
          neighbors(cells[c2]).forEach(function (nb) {
            if (owner[nb] === -1 && options.indexOf(nb) < 0) options.push(nb);
          });
        }
        if (!options.length) break;
        var pick = options[randInt(options.length)];
        owner[pick] = cages.length;
        cells.push(pick);
      }

      cages.push({ cells: cells, wantSingle: wantSingle });
    }

    // Komşusu kalmadığı için istemeden tek hücreli kalan kafesleri yut:
    // aksi hâlde zor seviyede bile bedava rakamlar ortaya çıkıyor.
    for (var ci = cages.length - 1; ci >= 0; ci--) {
      var cage = cages[ci];
      if (cage.cells.length !== 1 || cage.wantSingle) continue;
      var lone = cage.cells[0];
      var hosts = neighbors(lone)
        .map(function (nb) { return owner[nb]; })
        .filter(function (oi) { return oi !== ci && cages[oi].cells.length < maxSize; });
      if (!hosts.length) continue;
      var host = hosts[randInt(hosts.length)];
      cages[host].cells.push(lone);
      cages.splice(ci, 1);
      for (var j = 0; j < size; j++) if (owner[j] > ci) owner[j]--;
      owner[lone] = host > ci ? host - 1 : host;
    }

    return { cages: cages, owner: owner };
  }

  /** Kafese yazılabilecek, satır/sütun tekrarına düşmeyen tüm değer dizileri. */
  function enumerateTuples(cells, n) {
    var k = cells.length;
    var rows = cells.map(function (i) { return (i / n) | 0; });
    var cols = cells.map(function (i) { return i % n; });
    var out = [];
    var cur = new Array(k);

    (function rec(p) {
      if (p === k) { out.push(cur.slice()); return; }
      for (var v = 1; v <= n; v++) {
        var ok = true;
        for (var q = 0; q < p; q++) {
          if (cur[q] === v && (rows[q] === rows[p] || cols[q] === cols[p])) { ok = false; break; }
        }
        if (!ok) continue;
        cur[p] = v;
        rec(p + 1);
      }
    })(0);

    return out;
  }

  function applyOp(op, values) {
    var i, acc;
    if (op === OPS.EQ) return values[0];
    if (op === OPS.ADD) { acc = 0; for (i = 0; i < values.length; i++) acc += values[i]; return acc; }
    if (op === OPS.MUL) { acc = 1; for (i = 0; i < values.length; i++) acc *= values[i]; return acc; }
    var a = values[0], b = values[1];
    if (op === OPS.SUB) return Math.abs(a - b);
    if (op === OPS.DIV) {
      var hi = Math.max(a, b), lo = Math.min(a, b);
      return hi % lo === 0 ? hi / lo : null;
    }
    return null;
  }

  /**
   * Kafese, çözümdeki değerlerle tutarlı bir işlem seçer.
   * tight=true ise az seçenekli (kısıtlayıcı) işlemler tercih edilir.
   */
  function chooseOp(cage, solution, n, tight) {
    var vals = cage.cells.map(function (i) { return solution[i]; });
    var all = enumerateTuples(cage.cells, n);

    if (cage.cells.length === 1) {
      cage.op = OPS.EQ;
      cage.target = vals[0];
      cage.tuples = all.filter(function (t) { return t[0] === vals[0]; });
      return;
    }

    var candidates = cage.cells.length === 2
      ? [OPS.ADD, OPS.SUB, OPS.MUL, OPS.DIV]
      : [OPS.ADD, OPS.MUL];

    var options = [];
    candidates.forEach(function (op) {
      var target = applyOp(op, vals);
      if (target === null || target === undefined) return;
      var tuples = all.filter(function (t) { return applyOp(op, t) === target; });
      if (!tuples.length) return;
      options.push({ op: op, target: target, tuples: tuples });
    });

    // Seçenek sayısına göre sırala; tight ise en kısıtlayıcı, değilse en gevşek öne gelir.
    // Eşitlik işlem simgesine göre kırılır ki sonuç motorun sort kararlılığına bağlı kalmasın.
    options.sort(function (x, y) {
      var d = tight ? x.tuples.length - y.tuples.length : y.tuples.length - x.tuples.length;
      if (d) return d;
      return x.op < y.op ? -1 : (x.op > y.op ? 1 : 0);
    });
    // İlk üç aday arasından rastgele seç ki bulmacalar birbirine benzemesin.
    var pool = options.slice(0, Math.min(3, options.length));
    var chosen = pool[randInt(pool.length)];

    cage.op = chosen.op;
    cage.target = chosen.target;
    cage.tuples = chosen.tuples;
  }

  /* ------------------------------------------------------------ kısıt yayılımı */

  function initialCandidates(puzzle, givens) {
    var n = puzzle.n, size = n * n, full = (1 << n) - 1;
    var cand = new Int32Array(size);
    for (var i = 0; i < size; i++) {
      cand[i] = (givens && givens[i]) ? bitOf(givens[i]) : full;
    }
    return cand;
  }

  /**
   * Latin kare kuralları + kafes kısıtlarını sabit noktaya kadar uygular.
   * @returns {boolean} çelişki yoksa true
   */
  function propagate(cand, puzzle) {
    var n = puzzle.n, size = n * n, cages = puzzle.cages;
    var changed = true;

    while (changed) {
      changed = false;

      // 1) Tek adayı kalan hücrenin değeri satır ve sütundan silinir.
      for (var i = 0; i < size; i++) {
        var m = cand[i];
        if (m === 0) return false;
        if (m & (m - 1)) continue;
        var r = (i / n) | 0, c = i % n;
        for (var k = 0; k < n; k++) {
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

      // 2) Kafes: yalnızca hâlâ mümkün olan değer dizilerinin birleşimi bırakılır.
      for (var ci = 0; ci < cages.length; ci++) {
        var cage = cages[ci], cells = cage.cells, len = cells.length;
        var allowed = new Array(len).fill(0);
        var tuples = cage.tuples, any = false;

        for (var t = 0; t < tuples.length; t++) {
          var tup = tuples[t], ok = true;
          for (var p = 0; p < len; p++) {
            if (!(cand[cells[p]] & bitOf(tup[p]))) { ok = false; break; }
          }
          if (!ok) continue;
          any = true;
          for (p = 0; p < len; p++) allowed[p] |= bitOf(tup[p]);
        }
        if (!any) return false;

        for (p = 0; p < len; p++) {
          var idx = cells[p], nm = cand[idx] & allowed[p];
          if (!nm) return false;
          if (nm !== cand[idx]) { cand[idx] = nm; changed = true; }
        }
      }

      // 3) Gizli tekler: bir değere satır/sütunda tek hücre yer verebiliyorsa oraya yazılır.
      for (r = 0; r < n; r++) {
        for (var v = 1; v <= n; v++) {
          var bv = bitOf(v), cnt = 0, pos = -1;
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
          var bv2 = bitOf(v), cnt2 = 0, pos2 = -1;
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

  function countSolutions(puzzle, limit, givens) {
    var size = puzzle.n * puzzle.n;
    var cand = initialCandidates(puzzle, givens);
    if (!propagate(cand, puzzle)) return 0;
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
        if (propagate(next, puzzle)) search(next);
      }
    }

    search(cand);
    return count;
  }

  function solve(puzzle, givens) {
    var size = puzzle.n * puzzle.n;
    var cand = initialCandidates(puzzle, givens);
    if (!propagate(cand, puzzle)) return null;

    function search(c) {
      var best = -1, bestCount = 99;
      for (var i = 0; i < size; i++) {
        var p = popcount(c[i]);
        if (p > 1 && p < bestCount) { bestCount = p; best = i; if (p === 2) break; }
      }
      if (best < 0) {
        var out = new Array(size);
        for (var k = 0; k < size; k++) out[k] = digitOf(c[k]);
        return out;
      }
      var m = c[best];
      while (m) {
        var b = m & -m; m ^= b;
        var next = Int32Array.from(c);
        next[best] = b;
        if (propagate(next, puzzle)) {
          var res = search(next);
          if (res) return res;
        }
      }
      return null;
    }

    return search(cand);
  }

  /** Tahminsiz, yalnızca yayılımla çözülüyor mu? */
  function solvableByLogic(puzzle) {
    var cand = initialCandidates(puzzle, null);
    if (!propagate(cand, puzzle)) return false;
    for (var i = 0; i < puzzle.n * puzzle.n; i++) {
      if (cand[i] & (cand[i] - 1)) return false;
    }
    return true;
  }

  /* -------------------------------------------------------------------- üretim */

  var DIFFICULTY = {
    // maxCage    : en büyük kafes
    // singleRatio: tek hücreli (doğrudan verilmiş) kafes olasılığı
    // tightOps   : işlem seçimi kısıtlayıcı olsun mu
    // wantLogic  : tahminsiz çözülebilsin mi
    kolay: { maxCage: 3, singleRatio: 0.22, tightOps: true,  wantLogic: true },
    orta:  { maxCage: 4, singleRatio: 0.08, tightOps: true,  wantLogic: true },
    zor:   { maxCage: 5, singleRatio: 0.00, tightOps: false, wantLogic: false }
  };

  var SIZES = [4, 5, 6, 7];

  /**
   * Tek çözümlü bir KenKen üretir.
   * @param {number} n           ızgara boyu (4..7)
   * @param {string} difficulty  'kolay' | 'orta' | 'zor'
   * @param {number} [maxTries] en fazla kaç kafes bölüntüsü denensin
   * Deneme sayısı SAATE değil SAYACA bağlıdır: aynı tohum yavaş bir bilgisayarda da
   * aynı bulmacayı vermek zorunda (kampanya/günlük içerik her cihazda aynı olmalı).
   */
  function generate(n, difficulty, maxTries) {
    var cfg = DIFFICULTY[difficulty] || DIFFICULTY.orta;
    var tries = maxTries || 3000;
    var fallback = null;

    for (var attempt = 0; attempt < tries; attempt++) {
      var solution = randomLatinSquare(n);
      var built = makeCages(n, cfg.maxCage, cfg.singleRatio);
      var cages = built.cages;

      for (var i = 0; i < cages.length; i++) chooseOp(cages[i], solution, n, cfg.tightOps);

      var puzzle = {
        n: n, difficulty: difficulty,
        cages: cages, owner: built.owner, solution: solution
      };

      var logic = solvableByLogic(puzzle);
      if (logic) {
        // Yayılım tek başına bitirdi → çözüm tek. Profil kolay/orta ise hazır.
        if (cfg.wantLogic) return puzzle;
        if (!fallback) fallback = puzzle;
        continue;
      }
      if (cfg.wantLogic) continue;               // kolay/orta için yeterince belirgin değil

      if (countSolutions(puzzle, 2) === 1) return puzzle;   // zor: tek ama tahminsiz değil
    }

    return fallback || generate(n > 4 ? n - 1 : 4, 'kolay', 4000);
  }

  /**
   * Bir kafese yazılabilecek farklı rakam kümeleri (sıralı, yinelenenler ayıklanmış).
   * Arayüzdeki "olası diziler" yardımcısı için.
   */
  function cageOptions(cells, op, target, n) {
    var seen = {}, out = [];
    enumerateTuples(cells, n).forEach(function (t) {
      if (applyOp(op, t) !== target) return;
      var key = t.slice().sort(function (a, b) { return a - b; }).join(',');
      if (seen[key]) return;
      seen[key] = 1;
      out.push(key.split(',').map(Number));
    });
    return out;
  }

  global.KenKenCore = {
    generate: generate,
    cageOptions: cageOptions,
    enumerateTuples: enumerateTuples,
    solve: solve,
    countSolutions: countSolutions,
    solvableByLogic: solvableByLogic,
    applyOp: applyOp,
    OPS: OPS,
    DIFFICULTY: DIFFICULTY,
    SIZES: SIZES
  };
})(window);
