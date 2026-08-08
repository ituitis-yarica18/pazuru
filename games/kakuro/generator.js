/* Kakuro — bulmaca üreteci ve çözücü. Arayüzden bağımsız, saf mantık.
 *
 * Izgara rows × cols; 0. satır ve 0. sütun daima blok (ipucu taşıyıcı).
 * cells[i]: 1 = beyaz (doldurulacak), 0 = blok.
 * runs[]: kesintisiz beyaz dizileri — { cells: [idx...], sum, dir: 'h' | 'v' }.
 * Rakamlar 1..9, bit maskesi olarak tutulur: d için 1 << (d-1).
 *
 * ÜRETİM YAKLAŞIMI
 * Rastgele bir dolgudan toplamları okuyup "tek çözümlü mü" diye bakmak işe yaramıyor:
 * ölçümde ~26.000 dolgudan biri tek çözümlüydü. Bunun yerine iki kaldıraç kullanılıyor:
 *   1) Dolgu, blokları uç toplamlara (çok düşük ya da çok yüksek) itecek şekilde
 *      yanlı yapılır — az kombinasyonlu, dolayısıyla bağlayıcı ipuçları çıkar.
 *   2) Ardından tepe-tırmanma: bir blok içindeki iki rakam takas edilir (o bloğun
 *      toplamı sabit kalır, kesişen blokların toplamları değişir) ve yayılımın
 *      eleyebildiği aday sayısı artıyorsa hamle kabul edilir.
 * Yayılım tüm hücreleri tek adaya indirdiğinde çözüm hem tek hem de tahminsiz
 * bulunabilir demektir (yayılım hiçbir zaman bir çözümde geçen değeri elemez).
 */
(function (global) {
  'use strict';

  // Tohumlanabilir kaynak: kampanya/günlük görev aynı bulmacayı üretebilsin diye.
  // rng.js yoksa (ör. Node testleri) Math.random'a düşer.
  var rand = (global.Pazuru && global.Pazuru.random) ? global.Pazuru.random : Math.random;


  var ALL = 0x1FF; // 1..9

  function bitOf(d) { return 1 << (d - 1); }
  function digitOf(b) { return 32 - Math.clz32(b); }
  function popcount(m) { var c = 0; while (m) { m &= m - 1; c++; } return c; }
  function randInt(n) { return Math.floor(rand() * n); }

  /* --------------------------------------------------- toplam kombinasyonları */

  var comboCache = {};
  /** len hücreye dağıtılan, toplamı sum eden tekrarsız rakam kümeleri (bit maskesi). */
  function combos(len, sum) {
    var key = len * 64 + sum;
    if (comboCache[key]) return comboCache[key];
    var out = [];
    (function rec(start, count, total, mask) {
      if (count === len) { if (total === sum) out.push(mask); return; }
      var rest = len - count - 1, maxRest = 0;
      for (var k = 0; k < rest; k++) maxRest += 9 - k;
      for (var d = start; d <= 9; d++) {
        if (total + d > sum) break;
        if (total + d + maxRest < sum) continue;
        rec(d + 1, count + 1, total + d, mask | bitOf(d));
      }
    })(1, 0, 0, 0);
    comboCache[key] = out;
    return out;
  }

  /* Eşleme için yeniden kullanılan tamponlar (blok uzunluğu en fazla 9). */
  var mDigits = new Int32Array(9);
  var mMatch = new Int8Array(9);
  var mSeen = new Uint8Array(9);
  var mCand = new Int32Array(9);

  /** mCand[0..len-1] ile combo rakamları arasında birebir eşleme var mı (Kuhn). */
  function hasMatching(comboMask, len) {
    var m = comboMask, k = 0;
    while (m) { var b = m & -m; mDigits[k++] = b; m ^= b; }
    if (k !== len) return false;
    for (var i = 0; i < len; i++) mMatch[i] = -1;

    function tryCell(ci) {
      for (var d = 0; d < len; d++) {
        if (mSeen[d] || !(mCand[ci] & mDigits[d])) continue;
        mSeen[d] = 1;
        if (mMatch[d] === -1 || tryCell(mMatch[d])) { mMatch[d] = ci; return true; }
      }
      return false;
    }

    for (var c = 0; c < len; c++) {
      for (var s = 0; s < len; s++) mSeen[s] = 0;
      if (!tryCell(c)) return false;
    }
    return true;
  }

  /* ------------------------------------------------------------ kısıt yayılımı */

  /**
   * Tek bir bloğu daraltır; değişen hücreleri `touched`e ekler.
   * strong=false: yalnızca kombinasyon tabloları + tekrar yasağı (kalem-kağıt seviyesi).
   * strong=true : ayrıca eşleme kontrolü ve "her kombinasyonda geçen rakam" kuralı.
   */
  function reduceRun(cand, run, touched, strong) {
    var cells = run.cells, len = cells.length, i, idx, m;

    var fixedMask = 0;
    for (i = 0; i < len; i++) {
      m = cand[cells[i]];
      if (m === 0) return false;
      if (!(m & (m - 1))) fixedMask |= m;
    }

    var unionMask = 0;
    for (i = 0; i < len; i++) {
      idx = cells[i]; m = cand[idx];
      if (m & (m - 1)) {                       // blok içinde tekrar yok
        var nm = m & ~fixedMask;
        if (nm === 0) return false;
        if (nm !== m) { cand[idx] = nm; m = nm; touched.push(idx); }
      }
      unionMask |= m;
      mCand[i] = m;
    }

    var list = run.combos || (run.combos = combos(len, run.sum));
    var allowed = 0, required = ALL, any = false;
    for (var k = 0; k < list.length; k++) {
      var cm = list[k];
      if ((cm & fixedMask) !== fixedMask) continue;   // kesinleşenleri içermeli
      if ((cm & unionMask) !== cm) continue;          // hiç yazılamayan rakam olmamalı
      if (strong && !hasMatching(cm, len)) continue;
      allowed |= cm; required &= cm; any = true;
    }
    if (!any) return false;

    for (i = 0; i < len; i++) {
      idx = cells[i];
      var m2 = cand[idx] & allowed;
      if (!m2) return false;
      if (m2 !== cand[idx]) { cand[idx] = m2; touched.push(idx); }
    }

    if (strong) {
      var rq = required;
      while (rq) {                              // tek hücreye sığan zorunlu rakam
        var b = rq & -rq; rq ^= b;
        var cnt = 0, pos = -1;
        for (i = 0; i < len; i++) if (cand[cells[i]] & b) { cnt++; pos = cells[i]; }
        if (cnt === 0) return false;
        if (cnt === 1 && cand[pos] !== b) { cand[pos] = b; touched.push(pos); }
      }
    }
    return true;
  }

  /**
   * Sabit noktaya kadar daraltır. seedRuns verilirse kuyruk oradan başlar
   * (dallanma sonrası bütün ızgarayı yeniden taramamak için).
   */
  function propagate(cand, puzzle, seedRuns, strong) {
    var runs = puzzle.runs, cellRuns = puzzle.cellRuns;
    var inQ = new Uint8Array(runs.length);
    var queue = [];
    var i;

    if (seedRuns) {
      for (i = 0; i < seedRuns.length; i++) { queue.push(seedRuns[i]); inQ[seedRuns[i]] = 1; }
    } else {
      for (i = 0; i < runs.length; i++) { queue.push(i); inQ[i] = 1; }
    }

    var touched = [];
    while (queue.length) {
      var ri = queue.pop();
      inQ[ri] = 0;
      touched.length = 0;
      if (!reduceRun(cand, runs[ri], touched, strong !== false)) return false;
      for (i = 0; i < touched.length; i++) {
        var pair = cellRuns[touched[i]];
        for (var p = 0; p < pair.length; p++) {
          var rj = pair[p];
          if (!inQ[rj]) { inQ[rj] = 1; queue.push(rj); }
        }
      }
    }
    return true;
  }

  function initialCandidates(puzzle, givens) {
    var cand = new Int32Array(puzzle.cells.length);
    for (var i = 0; i < cand.length; i++) {
      if (!puzzle.cells[i]) { cand[i] = 0; continue; }
      cand[i] = (givens && givens[i]) ? bitOf(givens[i]) : ALL;
    }
    return cand;
  }

  function pickBranchCell(c, whites) {
    var best = -1, bestCount = 99;
    for (var w = 0; w < whites.length; w++) {
      var p = popcount(c[whites[w]]);
      if (p > 1 && p < bestCount) { bestCount = p; best = whites[w]; if (p === 2) break; }
    }
    return best;
  }

  function countSolutions(puzzle, limit, givens) {
    var whites = puzzle.whites, cellRuns = puzzle.cellRuns;
    var cand = initialCandidates(puzzle, givens);
    if (!propagate(cand, puzzle)) return 0;
    var count = 0;

    function search(c) {
      if (count >= limit) return;
      var best = pickBranchCell(c, whites);
      if (best < 0) { count++; return; }
      var m = c[best];
      while (m && count < limit) {
        var b = m & -m; m ^= b;
        var next = Int32Array.from(c);
        next[best] = b;
        if (propagate(next, puzzle, cellRuns[best])) search(next);
      }
    }

    search(cand);
    return count;
  }

  function solve(puzzle, givens) {
    var whites = puzzle.whites, cellRuns = puzzle.cellRuns;
    var cand = initialCandidates(puzzle, givens);
    if (!propagate(cand, puzzle)) return null;

    function search(c) {
      var best = pickBranchCell(c, whites);
      if (best < 0) {
        var out = new Array(c.length).fill(0);
        for (var i = 0; i < whites.length; i++) out[whites[i]] = digitOf(c[whites[i]]);
        return out;
      }
      var m = c[best];
      while (m) {
        var b = m & -m; m ^= b;
        var next = Int32Array.from(c);
        next[best] = b;
        if (propagate(next, puzzle, cellRuns[best])) {
          var res = search(next);
          if (res) return res;
        }
      }
      return null;
    }

    return search(cand);
  }

  /** Yayılımın ne kadar ilerlediği: elenen aday oranı + hepsi tek adaya indi mi. */
  function diagnose(puzzle, strong) {
    var cand = initialCandidates(puzzle, null);
    if (!propagate(cand, puzzle, null, strong)) return null;
    var whites = puzzle.whites, elim = 0, fixed = 0;
    for (var i = 0; i < whites.length; i++) {
      var m = cand[whites[i]];
      elim += 9 - popcount(m);
      if (!(m & (m - 1))) fixed++;
    }
    return { score: elim / (8 * whites.length), full: fixed === whites.length };
  }

  /** Tahminsiz, yalnızca yayılımla çözülüyor mu? */
  function solvableByLogic(puzzle, strong) {
    var d = diagnose(puzzle, strong);
    return !!d && d.full;
  }

  /* ---------------------------------------------------------------- desen kurma */

  /** Beyaz hücrelerden yatay/dikey kesintisiz dizileri çıkarır. */
  function extractRuns(cells, rows, cols) {
    var runs = [], r, c, start;

    for (r = 1; r < rows; r++) {
      c = 1;
      while (c < cols) {
        if (!cells[r * cols + c]) { c++; continue; }
        start = c;
        var hCells = [];
        while (c < cols && cells[r * cols + c]) { hCells.push(r * cols + c); c++; }
        runs.push({ cells: hCells, dir: 'h', head: r * cols + (start - 1), sum: 0, combos: null });
      }
    }
    for (c = 1; c < cols; c++) {
      r = 1;
      while (r < rows) {
        if (!cells[r * cols + c]) { r++; continue; }
        start = r;
        var vCells = [];
        while (r < rows && cells[r * cols + c]) { vCells.push(r * cols + c); r++; }
        runs.push({ cells: vCells, dir: 'v', head: (start - 1) * cols + c, sum: 0, combos: null });
      }
    }
    return runs;
  }

  /**
   * Rastgele blok deseni üretir ve onarır: her beyaz hücre hem yatay hem dikey
   * olarak en az 2, en fazla 9 hücrelik bir bloğun parçası olur.
   */
  function makePattern(rows, cols, density, maxRun) {
    var cells = new Int8Array(rows * cols);
    var r, c, i;
    for (r = 1; r < rows; r++) {
      for (c = 1; c < cols; c++) cells[r * cols + c] = rand() < density ? 0 : 1;
    }

    for (var guard = 0; guard < 80; guard++) {
      var runs = extractRuns(cells, rows, cols);
      var changed = false;

      for (i = 0; i < runs.length; i++) {              // uzun dizileri böl
        var rc = runs[i].cells;
        if (rc.length > maxRun) {
          // kesim her iki yanda en az 2 hücre bırakacak şekilde seçilir
          cells[rc[2 + randInt(rc.length - 4)]] = 0;
          changed = true;
        }
      }
      if (changed) continue;

      for (i = 0; i < runs.length; i++) {              // tek hücrelik dizileri kapat
        if (runs[i].cells.length === 1) { cells[runs[i].cells[0]] = 0; changed = true; }
      }
      if (!changed) break;
    }

    return cells;
  }

  function runMaps(runs, total) {
    var hOf = new Int32Array(total).fill(-1);
    var vOf = new Int32Array(total).fill(-1);
    runs.forEach(function (run, ri) {
      var map = run.dir === 'h' ? hOf : vOf;
      run.cells.forEach(function (idx) { map[idx] = ri; });
    });
    return { hOf: hOf, vOf: vOf };
  }

  /**
   * Uç toplam eğilimli dolgu: her bloğa bir kutup atanır, hücrelerde o kutbun
   * ittiği rakamlar önce denenir. Böylece az kombinasyonlu toplamlar oluşur.
   */
  function biasedFill(cells, runs, total, hOf, vOf, jitter) {
    var pol = runs.map(function () { return rand() < 0.5 ? -1 : 1; });
    var whites = [];
    for (var i = 0; i < total; i++) if (cells[i]) whites.push(i);
    var used = new Int32Array(runs.length);
    var val = new Array(total).fill(0);

    function rec(k) {
      if (k === whites.length) return true;
      var idx = whites[k], hr = hOf[idx], vr = vOf[idx];
      var avail = ALL & ~used[hr] & ~used[vr];
      var opts = [];
      while (avail) { var b = avail & -avail; opts.push(b); avail ^= b; }
      var p = pol[hr] + pol[vr];
      var scored = opts.map(function (b) {
        return { b: b, s: -p * digitOf(b) + jitter * (rand() - 0.5) * 9 };
      });
      // Eşitlikte rakama göre kırılır: sonuç motorun sort kararlılığına bağlı kalmasın.
      scored.sort(function (x, y) { return (x.s - y.s) || (digitOf(x.b) - digitOf(y.b)); });
      for (var o = 0; o < scored.length; o++) {
        var b2 = scored[o].b;
        used[hr] |= b2; used[vr] |= b2; val[idx] = digitOf(b2);
        if (rec(k + 1)) return true;
        used[hr] ^= b2; used[vr] ^= b2; val[idx] = 0;
      }
      return false;
    }

    return rec(0) ? { values: val, whites: whites } : null;
  }

  function makePuzzle(rows, cols, cells, runs, values, whites, difficulty) {
    var total = rows * cols;
    var cellRuns = new Array(total);
    runs.forEach(function (run, ri) {
      run.cells.forEach(function (idx) { (cellRuns[idx] || (cellRuns[idx] = [])).push(ri); });
    });
    var puzzle = {
      rows: rows, cols: cols, difficulty: difficulty,
      cells: cells, runs: runs, cellRuns: cellRuns, whites: whites,
      rightSum: new Int32Array(total), downSum: new Int32Array(total),
      solution: values
    };
    refreshSums(puzzle);
    return puzzle;
  }

  function refreshSums(puzzle) {
    puzzle.rightSum.fill(0);
    puzzle.downSum.fill(0);
    puzzle.runs.forEach(function (run) {
      var s = 0;
      for (var i = 0; i < run.cells.length; i++) s += puzzle.solution[run.cells[i]];
      run.sum = s;
      run.combos = null;
      if (run.dir === 'h') puzzle.rightSum[run.head] = s;
      else puzzle.downSum[run.head] = s;
    });
  }

  /** Blok içi geçerli bir takas seçer: kesişen bloklarda çakışma yaratmamalı. */
  function pickSwap(puzzle, hOf, vOf) {
    var runs = puzzle.runs, values = puzzle.solution;
    var ri = randInt(runs.length);
    var run = runs[ri], cs = run.cells;
    if (cs.length < 2) return null;
    var a = cs[randInt(cs.length)], b = cs[randInt(cs.length)];
    if (a === b) return null;

    var cross = run.dir === 'h' ? vOf : hOf;
    var pairs = [[a, values[b]], [b, values[a]]];
    for (var k = 0; k < 2; k++) {
      var cell = pairs[k][0], nv = pairs[k][1];
      var other = runs[cross[cell]].cells;
      for (var i = 0; i < other.length; i++) {
        if (other[i] !== cell && values[other[i]] === nv) return null;
      }
    }
    return { a: a, b: b, runs: [cross[a], cross[b]] };
  }

  function applySwap(puzzle, sw) {
    var v = puzzle.solution;
    var t = v[sw.a]; v[sw.a] = v[sw.b]; v[sw.b] = t;
    sw.runs.forEach(function (ri) {
      var run = puzzle.runs[ri], s = 0;
      for (var i = 0; i < run.cells.length; i++) s += v[run.cells[i]];
      run.sum = s;
      run.combos = null;
    });
  }

  var DIFFICULTY = {
    // density    : blok yoğunluğu (yüksek = daha çok siyah hücre)
    // maxRun     : en uzun sayı bloğu — kısa bloklar kombinasyon tablosundan okunur
    // needsStrong: temel kombinasyon tablosu yetmesin; eşleme / zorunlu-rakam gereksin
    kolay: { density: 0.40, maxRun: 4, needsStrong: false },
    orta:  { density: 0.32, maxRun: 6, needsStrong: false },
    zor:   { density: 0.26, maxRun: 9, needsStrong: true }
  };

  var SIZES = [8, 10, 12];

  /* -------------------------------------------------------------------- üretim
   * Büyük ızgaralarda arama saniyeler sürebildiği için üretim dilimlenebilir:
   * createJob() bir iş açar, tick(job, ms) o iş üzerinde verilen süre kadar
   * çalışır. Arayüz bunu setTimeout döngüsüyle çağırıp sekmeyi dondurmaz.
   */

  /** Yeni bir desen + yanlı dolgu dener; elverişsizse null döner. */
  function newAttempt(job) {
    var rows = job.rows, cols = job.cols, cfg = job.cfg, total = rows * cols;
    // Büyük ızgaralarda tek çözümlülük hızla seyreliyor; blok payını biraz artırıyoruz.
    var density = cfg.density + Math.max(0, rows - 10) * 0.02;

    var cells = makePattern(rows, cols, density, cfg.maxRun);
    var whiteCount = 0;
    for (var i = 0; i < total; i++) if (cells[i]) whiteCount++;
    if (whiteCount < job.minWhite) return null;

    var runs = extractRuns(cells, rows, cols);
    if (runs.length < 2) return null;

    var maps = runMaps(runs, total);
    var fill = biasedFill(cells, runs, total, maps.hOf, maps.vOf, 0.5);
    if (!fill) return null;

    var puzzle = makePuzzle(rows, cols, cells, runs, fill.values, fill.whites, job.difficulty);
    var cur = diagnose(puzzle, true);
    if (!cur) return null;

    return { puzzle: puzzle, maps: maps, cur: cur, stuck: 0 };
  }

  /** Tek bir tırmanma hamlesi. Hedefe ulaşıldıysa bulmacayı döner. */
  function stepAttempt(job, ctx) {
    if (ctx.cur.full) {
      // Yayılım her hücreyi tek adaya indirdi: çözüm tek ve tahminsiz bulunabilir.
      var weakSolves = solvableByLogic(ctx.puzzle, false);
      if (job.cfg.needsStrong !== weakSolves) return ctx.puzzle;
      if (!job.fallback) job.fallback = snapshot(ctx.puzzle);
    }

    var sw = pickSwap(ctx.puzzle, ctx.maps.hOf, ctx.maps.vOf);
    if (!sw) { ctx.stuck++; return null; }

    applySwap(ctx.puzzle, sw);
    var next = diagnose(ctx.puzzle, true);

    if (!next || next.score < ctx.cur.score) {
      applySwap(ctx.puzzle, sw);                       // kötüleşti → takas kendi tersi
      ctx.stuck++;
    } else {
      ctx.stuck = next.score > ctx.cur.score ? 0 : ctx.stuck + 1;
      ctx.cur = next;
    }
    return null;
  }

  /**
   * @param {number} [maxSteps] işin toplam tırmanma hamlesi üst sınırı.
   *   Saat yerine SAYAÇ kullanılır: aynı tohum yavaş bir bilgisayarda da aynı
   *   bulmacayı vermek zorunda (kampanya/günlük içerik her cihazda aynı olmalı).
   *   Dilimleme yalnızca ne zaman ara verileceğini belirler, hamle sırasını değil.
   */
  function createJob(rows, difficulty, maxSteps) {
    return {
      rows: rows, cols: rows, difficulty: difficulty,
      cfg: DIFFICULTY[difficulty] || DIFFICULTY.orta,
      minWhite: Math.round((rows - 1) * (rows - 1) * 0.40),
      ctx: null, fallback: null,
      steps: 0, maxSteps: maxSteps || 400000,
      done: false
    };
  }

  function jobExhausted(job) { return job.done || job.steps >= job.maxSteps; }

  /**
   * İş üzerinde en fazla sliceMs kadar çalışır; hazırsa bulmacayı döner.
   * Hamle bütçesi bitmişse eldeki en iyi tek çözümlü bulmacayı verir.
   */
  function tick(job, sliceMs) {
    var slice = sliceMs || 60;
    var deadline = Date.now() + slice;

    while (Date.now() < deadline) {
      if (jobExhausted(job)) {
        job.done = true;
        return settle(job);
      }
      if (!job.ctx) {
        job.ctx = newAttempt(job);
        job.steps++;
        if (!job.ctx) continue;
      }
      job.steps++;
      var res = stepAttempt(job, job.ctx);
      if (res) { job.done = true; return finish(res); }
      if (job.ctx.stuck >= 400) job.ctx = null;         // platoda takıldı → baştan
    }
    return null;
  }

  /** Zorluk profili tutmasa bile eldeki en iyi tek çözümlü bulmacayı verir. */
  function settle(job) { return job.fallback || null; }

  /**
   * Tek çözümlü bir Kakuro üretir (senkron sarmalayıcı; testler ve küçük ızgaralar için).
   * Dönen bulmaca daima tahminsiz çözülebilir.
   * @param {number} rows        ipucu satırı dahil toplam satır/sütun (8 / 10 / 12)
   * @param {string} difficulty  'kolay' | 'orta' | 'zor'
   * @param {number} [maxSteps]  hamle üst sınırı
   */
  function generate(rows, difficulty, maxSteps) {
    var job = createJob(rows, difficulty, maxSteps);
    while (!jobExhausted(job)) {
      if (!job.ctx) {
        job.ctx = newAttempt(job);
        job.steps++;
        if (!job.ctx) continue;
      }
      job.steps++;
      var res = stepAttempt(job, job.ctx);
      if (res) return finish(res);
      if (job.ctx.stuck >= 400) job.ctx = null;
    }
    return settle(job);
  }

  function snapshot(puzzle) {
    var copy = makePuzzle(
      puzzle.rows, puzzle.cols, puzzle.cells,
      puzzle.runs.map(function (r) { return { cells: r.cells, dir: r.dir, head: r.head, sum: 0, combos: null }; }),
      puzzle.solution.slice(), puzzle.whites, puzzle.difficulty
    );
    return finish(copy);
  }

  function finish(puzzle) {
    refreshSums(puzzle);
    return puzzle;
  }

  global.KakuroCore = {
    generate: generate,
    createJob: createJob,
    tick: tick,
    settle: settle,
    solve: solve,
    countSolutions: countSolutions,
    solvableByLogic: solvableByLogic,
    diagnose: diagnose,
    combos: combos,
    DIFFICULTY: DIFFICULTY,
    SIZES: SIZES
  };
})(window);
