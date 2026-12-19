/* Nurikabe — bulmaca üreteci ve çözücü. Arayüzden bağımsız, saf mantık.
 *
 * IZGARA
 *   n × n hücre, indeks i = satır * n + sütun. Her hücre ya ada (beyaz) ya deniz (siyah).
 *
 * KURALLAR
 *   - Her ada tam olarak bir sayı barındırır; ada büyüklüğü o sayıya eşittir.
 *   - Farklı adalar yatay/dikey temas edemez.
 *   - Deniz tek parçadır ve hiçbir yerde 2×2 blok oluşturamaz.
 *
 * ÇÖZÜCÜ
 *   Hücre hücre boyamak yerine ada şekilleri üzerinden arama yapılır: her ipucu için
 *   o büyüklükteki tüm bağlantılı şekiller bir kez üretilir, sonra "hiçbiri çakışmasın
 *   ve temas etmesin" kısıtıyla bir şekil seçimi aranır. Hücre kümeleri bit maskesi
 *   olduğundan çakışma/temas denetimi birkaç işlemle biter.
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

  /* ------------------------------------------------------------------- bit küme */

  function words(size) { return Math.ceil(size / 32); }
  function bsNew(w) { return new Int32Array(w); }
  function bsSet(b, i) { b[i >> 5] |= (1 << (i & 31)); }
  function bsHas(b, i) { return (b[i >> 5] & (1 << (i & 31))) !== 0; }
  function bsOrInto(dst, src) { for (var k = 0; k < dst.length; k++) dst[k] |= src[k]; }
  function bsIntersects(a, b) {
    for (var k = 0; k < a.length; k++) if (a[k] & b[k]) return true;
    return false;
  }
  function bsSubset(a, b) {           // a ⊆ b ?
    for (var k = 0; k < a.length; k++) if (a[k] & ~b[k]) return false;
    return true;
  }

  /* ---------------------------------------------------------------- yardımcılar */

  function neighbors(i, n) {
    var r = (i / n) | 0, c = i % n, out = [];
    if (r > 0) out.push(i - n);
    if (r < n - 1) out.push(i + n);
    if (c > 0) out.push(i - 1);
    if (c < n - 1) out.push(i + 1);
    return out;
  }

  /** Verilen hücre kümesi tek parça mı (boşsa false). */
  function connected(n, member) {
    var start = -1;
    for (var i = 0; i < n * n; i++) if (member(i)) { start = i; break; }
    if (start < 0) return false;
    var seen = new Uint8Array(n * n);
    var stack = [start], count = 0;
    seen[start] = 1;
    while (stack.length) {
      var cur = stack.pop();
      count++;
      var nb = neighbors(cur, n);
      for (var k = 0; k < nb.length; k++) {
        if (member(nb[k]) && !seen[nb[k]]) { seen[nb[k]] = 1; stack.push(nb[k]); }
      }
    }
    var total = 0;
    for (i = 0; i < n * n; i++) if (member(i)) total++;
    return count === total;
  }

  /** Denizde 2×2 blok var mı; varsa blok hücrelerini döner. */
  function findSeaSquare(n, isSea) {
    var blocks = [];
    for (var r = 0; r < n - 1; r++) {
      for (var c = 0; c < n - 1; c++) {
        var a = r * n + c, b = a + 1, d = a + n, e = d + 1;
        if (isSea(a) && isSea(b) && isSea(d) && isSea(e)) blocks.push([a, b, d, e]);
      }
    }
    return blocks.length ? blocks[randInt(blocks.length)] : null;
  }

  /* --------------------------------------------------------------- çözüm üretme */

  /**
   * Geçerli bir ada/deniz yerleşimi kurar.
   * Önce rastgele birkaç ada serpilir, sonra denizde kalan her 2×2 blok
   * bir hücresi adaya çevrilerek kırılır. Her adımda denizin tek parça kalması denetlenir.
   */
  function buildSolution(n, maxIsland, seedRatio) {
    var size = n * n;
    var owner = new Int32Array(size).fill(-1);   // ada indeksi, -1 = deniz
    var islands = [];

    function isSea(i) { return owner[i] === -1; }

    function seaStaysValid(cell) {
      owner[cell] = -2;                          // geçici olarak denizden çıkar
      var ok = false;
      var any = false;
      for (var i = 0; i < size; i++) if (owner[i] === -1) { any = true; break; }
      if (any) ok = connected(n, function (i) { return owner[i] === -1; });
      owner[cell] = -1;
      return ok;
    }

    function adjacentIslands(cell) {
      var nb = neighbors(cell, n), out = [];
      for (var k = 0; k < nb.length; k++) {
        var o = owner[nb[k]];
        if (o >= 0 && out.indexOf(o) < 0) out.push(o);
      }
      return out;
    }

    /** Hücreyi adaya çevirir: tek komşu adaya eklenir ya da yeni ada açılır. */
    function claim(cell, preferGrow) {
      if (!isSea(cell)) return false;
      var adj = adjacentIslands(cell);
      if (adj.length > 1) return false;                       // iki adayı birleştirir
      if (adj.length === 1 && islands[adj[0]].length >= maxIsland) return false;
      if (!seaStaysValid(cell)) return false;

      if (adj.length === 1) {
        owner[cell] = adj[0];
        islands[adj[0]].push(cell);
      } else {
        if (preferGrow === true) return false;                // yalnızca büyütme isteniyordu
        owner[cell] = islands.length;
        islands.push([cell]);
      }
      return true;
    }

    // 1) rastgele tohumlama — ada boyutlarına çeşitlilik katar
    var seedCount = Math.max(1, Math.round(size * seedRatio));
    var order = shuffle(Array.from({ length: size }, function (_, i) { return i; }));
    for (var s = 0; s < order.length && islands.length < seedCount; s++) {
      var seed = order[s];
      if (!isSea(seed) || adjacentIslands(seed).length) continue;
      if (!claim(seed)) continue;
      var id = owner[seed];
      var want = 1 + randInt(maxIsland);
      var guard = 0;
      while (islands[id].length < want && guard++ < 40) {
        var opts = [];
        islands[id].forEach(function (c) {
          neighbors(c, n).forEach(function (nb) { if (isSea(nb) && opts.indexOf(nb) < 0) opts.push(nb); });
        });
        if (!opts.length) break;
        shuffle(opts);
        var grew = false;
        for (var o = 0; o < opts.length; o++) if (claim(opts[o], true)) { grew = true; break; }
        if (!grew) break;
      }
    }

    // 2) denizdeki 2×2 blokları kır
    var repairs = 0;
    while (repairs++ < size * 4) {
      var block = findSeaSquare(n, isSea);
      if (!block) break;
      shuffle(block);
      var fixed = false;
      for (var b = 0; b < block.length && !fixed; b++) fixed = claim(block[b], true);   // önce büyüt
      for (b = 0; b < block.length && !fixed; b++) fixed = claim(block[b]);             // olmazsa yeni ada
      if (!fixed) return null;
    }
    if (findSeaSquare(n, isSea)) return null;

    var seaCount = 0;
    for (var i = 0; i < size; i++) if (isSea(i)) seaCount++;
    if (seaCount === 0 || !islands.length) return null;

    return { owner: owner, islands: islands };
  }

  /* ------------------------------------------------------- ada şekilleri (çözücü) */

  /**
   * root hücresini içeren, allowed içinde kalan, k büyüklüğündeki tüm bağlantılı
   * hücre kümeleri. Her küme tam olarak bir kez üretilir.
   */
  function enumerateShapes(n, root, k, allowed) {
    var out = [];
    var cur = [root];
    var inCur = new Uint8Array(n * n);
    inCur[root] = 1;
    var banned = new Uint8Array(n * n);

    /* Budama: şekli k'ya tamamlayacak kadar hücre hâlâ ulaşılabilir mi? Eskiden
       yalnızca o anki uzantı listesi sayılıyordu (cur + ext < k); ama liste ada
       büyüdükçe genişliyor, yani bu sınır geçerli şekilleri de atıyordu (ör. kökün
       2 komşusu olan bir 4'lük ada hiç şekil vermiyordu). Çözücü bazı geçerli
       bulmacalara "0 çözüm" diyor, ikinci bir çözümü de kaçırabiliyordu — günlük
       görevlerde tek-çözüm güvencesi delikti (2026-12-19, tools/check-unique.js
       denetiminin yan bulgusu). Doğru sınır: mevcut şekilden, yasaklı olmayan
       izinli hücreler üzerinden ulaşılabilen hücre sayısı. */
    function reachable(need) {
      var seen = new Uint8Array(n * n), queue = cur.slice(), count = 0;
      for (var q = 0; q < queue.length; q++) seen[queue[q]] = 1;
      for (q = 0; q < queue.length && count < need; q++) {
        var nb = neighbors(queue[q], n);
        for (var j = 0; j < nb.length; j++) {
          var w = nb[j];
          if (seen[w] || !allowed[w] || banned[w]) continue;
          seen[w] = 1; queue.push(w);
          if (++count >= need) break;
        }
      }
      return count >= need;
    }

    function grow(ext) {
      if (cur.length === k) { out.push(cur.slice()); return; }
      if (!reachable(k - cur.length)) return;                 // yeterli hücre kalmadı
      var addedBans = [];
      for (var i = 0; i < ext.length; i++) {
        var v = ext[i];
        if (banned[v] || inCur[v]) continue;
        cur.push(v); inCur[v] = 1;
        var nextExt = ext.slice();
        var nb = neighbors(v, n);
        for (var j = 0; j < nb.length; j++) {
          var w = nb[j];
          if (allowed[w] && !inCur[w] && !banned[w] && nextExt.indexOf(w) < 0) nextExt.push(w);
        }
        grow(nextExt);
        cur.pop(); inCur[v] = 0;
        banned[v] = 1; addedBans.push(v);
      }
      for (i = 0; i < addedBans.length; i++) banned[addedBans[i]] = 0;
    }

    var start = neighbors(root, n).filter(function (x) { return allowed[x]; });
    grow(start);
    return out;
  }

  /** Bulmacayı çözmeye hazır hale getirir: her ipucu için olası şekiller. */
  function prepare(puzzle) {
    var n = puzzle.n, size = n * n, W = words(size);
    var clues = puzzle.clues;                    // hücre indeksi → ada büyüklüğü ya da 0
    var clueCells = [];
    for (var i = 0; i < size; i++) if (clues[i] > 0) clueCells.push(i);

    // Bir şekil ne başka bir ipucunu içerebilir ne de ona komşu olabilir.
    var blockedByOtherClue = clueCells.map(function (cc) {
      var mask = new Uint8Array(size).fill(1);
      clueCells.forEach(function (other) {
        if (other === cc) return;
        mask[other] = 0;
        neighbors(other, n).forEach(function (nb) { mask[nb] = 0; });
      });
      mask[cc] = 1;
      return mask;
    });

    var groups = clueCells.map(function (cc, gi) {
      var shapes = enumerateShapes(n, cc, clues[cc], blockedByOtherClue[gi]);
      var reach = bsNew(W);
      var entries = shapes.map(function (cells) {
        var body = bsNew(W), halo = bsNew(W);
        cells.forEach(function (c) {
          bsSet(body, c); bsSet(halo, c); bsSet(reach, c);
          neighbors(c, n).forEach(function (nb) { bsSet(halo, nb); });
        });
        return { cells: cells, body: body, halo: halo };
      });
      return { clue: cc, size: clues[cc], shapes: entries, reach: reach };
    });

    // 2×2 blokların bit maskeleri — "zorunlu deniz" budaması için
    var squares = [];
    for (var r = 0; r < n - 1; r++) {
      for (var c = 0; c < n - 1; c++) {
        var a = r * n + c;
        var sq = bsNew(W);
        [a, a + 1, a + n, a + n + 1].forEach(function (x) { bsSet(sq, x); });
        squares.push(sq);
      }
    }

    return { n: n, size: size, W: W, clues: clues, groups: groups, squares: squares };
  }

  /** Tüm adalar yerleştikten sonra deniz kurallarını denetler. */
  function seaValid(ctx, white) {
    var n = ctx.n, size = ctx.size;
    function isSea(i) { return !bsHas(white, i); }
    var seaCount = 0;
    for (var i = 0; i < size; i++) if (isSea(i)) seaCount++;
    if (seaCount === 0) return false;
    for (var s = 0; s < ctx.squares.length; s++) {
      if (!bsIntersects(ctx.squares[s], white)) return false;      // tamamı deniz → 2×2 göl
    }
    return connected(n, isSea);
  }

  /**
   * Şekil seçimi araması. Her ipucuna bir şekil atanır; çakışma ve temas
   * bit maskeleriyle elenir, kalan boşluklar 2×2 göl oluşturuyorsa dal budanır.
   */
  function searchSolutions(ctx, limit) {
    var groups = ctx.groups, G = groups.length, W = ctx.W;
    var solutions = [];

    /**
     * opts[gi]: o ipucu için hâlâ mümkün şekiller (yerleşmişse null).
     * Liste her adımda yalnızca yeni eklenen halo'ya karşı süzülür, baştan değil.
     */
    function rec(depth, white, opts) {
      if (solutions.length >= limit) return;
      if (depth === G) {
        if (seaValid(ctx, white)) solutions.push(white.slice());
        return;
      }

      // Kalan ipuçlarının erişebileceği hücrelerin dışı kesin deniz;
      // tamamı böyle olan bir 2×2 kare artık kırılamaz.
      var maybeWhite = white.slice();
      for (var gi = 0; gi < G; gi++) {
        if (!opts[gi]) continue;
        for (var o = 0; o < opts[gi].length; o++) bsOrInto(maybeWhite, opts[gi][o].body);
      }
      for (var s = 0; s < ctx.squares.length; s++) {
        if (!bsIntersects(ctx.squares[s], maybeWhite)) return;
      }

      // En az seçeneği kalan ipucundan devam et (MRV).
      var best = -1, bestLen = Infinity;
      for (gi = 0; gi < G; gi++) {
        if (!opts[gi]) continue;
        if (!opts[gi].length) return;
        if (opts[gi].length < bestLen) { bestLen = opts[gi].length; best = gi; }
        if (bestLen === 1) break;
      }

      var choices = opts[best];
      for (var ci = 0; ci < choices.length && solutions.length < limit; ci++) {
        var sh = choices[ci];
        var nw = white.slice();
        bsOrInto(nw, sh.body);

        var nextOpts = new Array(G), dead = false;
        for (gi = 0; gi < G && !dead; gi++) {
          if (gi === best || !opts[gi]) { nextOpts[gi] = null; continue; }
          var kept = [];
          for (o = 0; o < opts[gi].length; o++) {
            if (!bsIntersects(opts[gi][o].body, sh.halo)) kept.push(opts[gi][o]);
          }
          if (!kept.length) dead = true;
          nextOpts[gi] = kept;
        }
        if (!dead) rec(depth + 1, nw, nextOpts);
      }
    }

    var start = groups.map(function (grp) { return grp.shapes.slice(); });
    for (var gi = 0; gi < G; gi++) if (!start[gi].length) return solutions;
    rec(0, bsNew(W), start);
    return solutions;
  }

  function countSolutions(puzzle, limit) {
    return searchSolutions(prepare(puzzle), limit || 2).length;
  }

  /** Çözümü hücre dizisi olarak döner: 1 = ada, 0 = deniz. */
  function solve(puzzle) {
    var ctx = prepare(puzzle);
    var sols = searchSolutions(ctx, 1);
    if (!sols.length) return null;
    var out = new Array(ctx.size);
    for (var i = 0; i < ctx.size; i++) out[i] = bsHas(sols[0], i) ? 1 : 0;
    return out;
  }

  /* -------------------------------------------------------------------- üretim */

  /*
   * ZORLUK
   * Ölçüm: tek çözümlülük ada boyuyla hızla çöküyor — 7×7'de en büyük ada 3 iken
   * rastgele yerleşimlerin %12'si tek çözümlü, ada 5 iken %0,7, ada 6 iken %0.
   * 9×9'da ada boyu 4 hiç tek çözüm vermiyor. Bu yüzden zorluk ada *boyutuyla* değil,
   * ada (= ipucu) *sayısıyla* ayarlanıyor: az ipucu = zor.
   *   maxIsland : en büyük ada
   *   seedRatio : onarım öncesi serpilen ada tohumu oranı (yüksek = çok, küçük ada)
   *   prefer    : aday havuzundan hangisi seçilsin — 'many' bol ipuçlu, 'few' seyrek
   *   pool      : bütçe içinde toplanacak tek çözümlü aday sayısı
   */
  var DIFFICULTY = {
    kolay: { maxIsland: 3, seedRatio: 0.14, prefer: 'many', pool: 5 },
    orta:  { maxIsland: 4, seedRatio: 0.06, prefer: 'any',  pool: 1 },
    zor:   { maxIsland: 4, seedRatio: 0.04, prefer: 'few',  pool: 8 }
  };

  var SIZES = [5, 7, 9];

  /**
   * Tek çözümlü bir Nurikabe üretir.
   * @param {number} n           ızgara boyu (5 / 7 / 9)
   * @param {string} difficulty  'kolay' | 'orta' | 'zor'
   * @param {number} [maxTries] en fazla kaç yerleşim denensin
   * Deneme sayısı SAATE değil SAYACA bağlıdır: aynı tohum yavaş bir bilgisayarda da
   * aynı bulmacayı vermek zorunda (kampanya/günlük içerik her cihazda aynı olmalı).
   */
  function generate(n, difficulty, maxTries) {
    var cfg = DIFFICULTY[difficulty] || DIFFICULTY.orta;
    var tries = maxTries || 1500;
    var size = n * n;
    // 9×9'da 4 hücrelik ada tek çözüm vermiyor (ölçüldü) — orada tavan 3.
    var maxIsland = Math.min(cfg.maxIsland, n >= 9 ? 3 : cfg.maxIsland);
    var seedRatio = cfg.seedRatio;

    /** Bir yerleşimden ipuçlarını okuyup tek çözümlüyse bulmacayı döner. */
    function attempt(maxI, seedR) {
      var built = buildSolution(n, maxI, seedR);
      if (!built) return null;

      var clues = new Array(size).fill(0);
      built.islands.forEach(function (cells) {
        clues[cells[randInt(cells.length)]] = cells.length;      // ipucu adanın rastgele hücresinde
      });

      var solution = new Array(size);
      for (var i = 0; i < size; i++) solution[i] = built.owner[i] >= 0 ? 1 : 0;

      var puzzle = {
        n: n, difficulty: difficulty, clues: clues, solution: solution,
        islandCount: built.islands.length,
        maxIsland: Math.max.apply(null, clues)
      };
      return countSolutions(puzzle, 2) === 1 ? puzzle : null;
    }

    // Sabit sayıda deneme içinde tek çözümlü adaylar toplanır, sonra zorluk
    // tercihine göre seçilir. Sayaç sınırı saat yerine kullanılır ki havuz her
    // cihazda AYNI adaylardan oluşsun.
    var pool = [];
    for (var t = 0; t < tries && pool.length < cfg.pool; t++) {
      var p = attempt(maxIsland, seedRatio);
      if (p) pool.push(p);
    }

    // Hiç bulunamadıysa: küçük adalarla teklik neredeyse kesin. Izgara boyu korunur.
    if (!pool.length) {
      for (var k = 0; k < 600 && !pool.length; k++) {
        var q = attempt(2, Math.max(seedRatio, 0.12));
        if (q) pool.push(q);
      }
    }
    if (!pool.length) return null;

    // Sıralama tam olmalı: eşitlikte ipucu dizisine göre kırılır, böylece sonuç
    // motorun sort kararlılığına bağlı kalmaz.
    pool.sort(function (a, b) {
      var d = cfg.prefer === 'few' ? a.islandCount - b.islandCount
            : cfg.prefer === 'many' ? b.islandCount - a.islandCount
            : 0;
      if (d) return d;
      var ka = a.clues.join(','), kb = b.clues.join(',');
      return ka < kb ? -1 : (ka > kb ? 1 : 0);
    });
    return pool[0];
  }

  global.NurikabeCore = {
    generate: generate,
    solve: solve,
    countSolutions: countSolutions,
    prepare: prepare,
    neighbors: neighbors,
    connected: connected,
    DIFFICULTY: DIFFICULTY,
    SIZES: SIZES
  };
})(window);
