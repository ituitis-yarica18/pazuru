/* Nurikabe — arayüz ve oyun döngüsü.
 *
 * Hücre durumu: 0 = boş (ada sayılır), 1 = deniz, 2 = ada işareti (yalnızca not).
 * Kazanma ölçütü denizin doğru boyanmasıdır; boyanmamış her hücre ada kabul edilir.
 */
(function () {
  'use strict';

  var P = window.Pazuru;
  var Core = window.NurikabeCore;
  var el = P.el;

  var STATE_KEY = 'nurikabe.state';
  var BEST_KEY = 'nurikabe.best';
  var DIFF_LABEL = { kolay: 'Kolay', orta: 'Orta', zor: 'Zor' };

  var els = {
    board: el('board'), overlay: el('overlay'), overlayBox: el('overlay-box'),
    size: el('size'), difficulty: el('difficulty'),
    timer: el('timer'), sea: el('sea'), hints: el('hints'), best: el('best'),
    undo: el('undo'), redo: el('redo'), clearMarks: el('clear-marks'),
    check: el('check'), hint: el('hint'), pause: el('pause'), solve: el('solve'),
    newGame: el('new-game'), restart: el('restart')
  };

  var S = null;
  var cellEls = [];
  var genTimer = null;
  var drag = null;      // sürükleyerek boyama: uygulanacak durum

  var clock = new P.Stopwatch(function (sec) {
    els.timer.textContent = P.formatTime(sec);
  });

  /* ------------------------------------------------------------------ durum */

  function makeState(puzzle) {
    var size = puzzle.n * puzzle.n;
    return {
      n: puzzle.n, difficulty: puzzle.difficulty,
      clues: puzzle.clues.slice(),
      solution: puzzle.solution.slice(),       // 1 = ada, 0 = deniz
      marks: new Int8Array(size),
      locked: new Uint8Array(size),
      hintsUsed: 0, solved: false, gaveUp: false,
      history: [], future: []
    };
  }

  function saveState() {
    if (!S) return;
    P.store.set(STATE_KEY, {
      n: S.n, difficulty: S.difficulty,
      clues: S.clues, solution: S.solution,
      marks: Array.prototype.slice.call(S.marks),
      locked: Array.prototype.slice.call(S.locked),
      hintsUsed: S.hintsUsed, elapsed: clock.elapsed,
      solved: S.solved, gaveUp: S.gaveUp
    });
  }

  function restoreState() {
    var d = P.store.get(STATE_KEY, null);
    if (!d || !d.n || !d.clues || !d.solution) return false;
    S = makeState({ n: d.n, difficulty: d.difficulty, clues: d.clues, solution: d.solution });
    var size = S.n * S.n;
    if (d.marks && d.marks.length === size) S.marks = Int8Array.from(d.marks);
    if (d.locked && d.locked.length === size) S.locked = Uint8Array.from(d.locked);
    S.hintsUsed = d.hintsUsed || 0;
    S.solved = !!d.solved;
    S.gaveUp = !!d.gaveUp;
    clock.reset(d.elapsed || 0);
    els.size.value = String(S.n);
    els.difficulty.value = S.difficulty;
    return true;
  }

  function bestKey() { return S.n + '-' + S.difficulty; }
  function bestTime() { return P.store.get(BEST_KEY, {})[bestKey()] || null; }
  function recordBest(sec) {
    var all = P.store.get(BEST_KEY, {});
    var k = bestKey();
    var isNew = !all[k] || sec < all[k];
    if (isNew) { all[k] = sec; P.store.set(BEST_KEY, all); }
    return isNew;
  }

  /* --------------------------------------------------------------- tahta kurma */

  function buildBoard() {
    var n = S.n;
    els.board.innerHTML = '';
    els.board.style.gridTemplateColumns = 'repeat(' + n + ', var(--cell))';
    els.board.classList.remove('solved');
    cellEls = new Array(n * n);

    for (var i = 0; i < n * n; i++) {
      var d = document.createElement('div');
      d.className = 'cell';
      d.dataset.index = i;
      if (S.clues[i] > 0) d.textContent = String(S.clues[i]);
      els.board.appendChild(d);
      cellEls[i] = d;
    }
    sizeBoard();
  }

  function sizeBoard() {
    if (!S) return;
    var wrap = els.board.parentElement;
    var avail = Math.min(wrap.clientWidth - 44, 520);
    if (avail <= 0) avail = 320;
    var cell = Math.max(28, Math.min(60, (avail - S.n) / S.n));
    els.board.style.setProperty('--cell', cell.toFixed(1) + 'px');
  }

  /* -------------------------------------------------------------- kural denetimi */

  function isSea(i) { return S.marks[i] === 1; }

  /** Denizle çevrelenmiş her beyaz bölge bir ada adayıdır. */
  function whiteRegions() {
    var n = S.n, size = n * n;
    var seen = new Uint8Array(size), regions = [];
    for (var i = 0; i < size; i++) {
      if (isSea(i) || seen[i]) continue;
      var stack = [i], cells = [];
      seen[i] = 1;
      while (stack.length) {
        var cur = stack.pop();
        cells.push(cur);
        var nb = Core.neighbors(cur, n);
        for (var k = 0; k < nb.length; k++) {
          if (!isSea(nb[k]) && !seen[nb[k]]) { seen[nb[k]] = 1; stack.push(nb[k]); }
        }
      }
      var clues = cells.filter(function (c) { return S.clues[c] > 0; });
      regions.push({ cells: cells, clues: clues });
    }
    return regions;
  }

  /** Denizde 2×2 blok oluşturan hücreler. */
  function seaSquares() {
    var n = S.n, bad = {};
    for (var r = 0; r < n - 1; r++) {
      for (var c = 0; c < n - 1; c++) {
        var a = r * n + c;
        if (isSea(a) && isSea(a + 1) && isSea(a + n) && isSea(a + n + 1)) {
          bad[a] = bad[a + 1] = bad[a + n] = bad[a + n + 1] = true;
        }
      }
    }
    return bad;
  }

  /**
   * Şu anki boyamanın kesin ihlalleri. Çözüm ilerledikçe değişen belirsizlikler
   * (henüz birleşmemiş bölgeler gibi) bilerek işaretlenmez — yoksa tahta baştan kırmızı olur.
   */
  function violations() {
    var badCells = seaSquares(), badClues = {}, doneClues = {};

    whiteRegions().forEach(function (reg) {
      if (reg.clues.length === 0) {
        reg.cells.forEach(function (c) { badCells[c] = true; });      // ipuçsuz beyaz bölge
      } else if (reg.clues.length === 1) {
        var clue = reg.clues[0], want = S.clues[clue];
        if (reg.cells.length === want) doneClues[clue] = true;
        else if (reg.cells.length < want) badClues[clue] = true;      // ada boğuldu
      }
      // 2+ ipuçlu bölge henüz ayrılmamış olabilir — sessiz geçilir
    });

    return { cells: badCells, clues: badClues, done: doneClues };
  }

  function isWin() {
    var n = S.n, size = n * n;
    var regions = whiteRegions();
    for (var i = 0; i < regions.length; i++) {
      if (regions[i].clues.length !== 1) return false;
      if (regions[i].cells.length !== S.clues[regions[i].clues[0]]) return false;
    }
    var sq = seaSquares();
    for (var k in sq) if (sq.hasOwnProperty(k)) return false;
    var seaCount = 0;
    for (i = 0; i < size; i++) if (isSea(i)) seaCount++;
    if (seaCount === 0) return false;
    return Core.connected(n, isSea);
  }

  /* ------------------------------------------------------------------- çizim */

  function render() {
    var v = violations();
    var seaCount = 0;

    for (var i = 0; i < S.n * S.n; i++) {
      var d = cellEls[i];
      var cls = 'cell';
      if (S.clues[i] > 0) {
        cls += ' clue';
        if (v.clues[i]) cls += ' bad';
        else if (v.done[i]) cls += ' done';
      } else if (S.marks[i] === 1) {
        cls += ' sea';
        seaCount++;
      } else if (S.marks[i] === 2) {
        cls += ' island';
      }
      if (v.cells[i] && S.clues[i] === 0) cls += ' err';
      if (S.locked[i]) cls += ' locked';
      if (d.classList.contains('wrong')) cls += ' wrong';
      d.className = cls;
    }

    els.sea.textContent = String(seaCount);
    els.hints.textContent = String(S.hintsUsed);
    var bt = bestTime();
    els.best.textContent = bt ? P.formatTime(bt) + ' · ' + DIFF_LABEL[S.difficulty] : '–';
    els.undo.disabled = S.history.length === 0;
    els.redo.disabled = S.future.length === 0;

    var lock = S.solved || S.gaveUp;
    els.hint.disabled = lock;
    els.check.disabled = lock;
    els.solve.disabled = lock;
    els.pause.disabled = lock;
    els.clearMarks.disabled = lock;
    els.board.classList.toggle('solved', lock);

    if (!lock && isWin()) win();
  }

  /* ----------------------------------------------------------------- eylemler */

  function pushHistory() {
    S.history.push(Int8Array.from(S.marks));
    if (S.history.length > 300) S.history.shift();
    S.future.length = 0;
  }

  function editable(i) {
    return S.clues[i] === 0 && !S.locked[i] && !S.solved && !S.gaveUp;
  }

  function setMark(i, value, isNewAction) {
    if (!editable(i) || S.marks[i] === value) return;
    if (isNewAction) pushHistory();
    S.marks[i] = value;
    if (!clock.running) clock.start();
    render();
    saveState();
  }

  function cycle(i, dir) {
    if (!editable(i)) return null;
    var next = (S.marks[i] + (dir > 0 ? 1 : 2)) % 3;
    setMark(i, next, true);
    return next;
  }

  function undo() {
    if (!S.history.length) return;
    S.future.push(Int8Array.from(S.marks));
    S.marks = S.history.pop();
    render(); saveState();
  }

  function redo() {
    if (!S.future.length) return;
    S.history.push(Int8Array.from(S.marks));
    S.marks = S.future.pop();
    render(); saveState();
  }

  function clearIslandMarks() {
    pushHistory();
    for (var i = 0; i < S.marks.length; i++) if (S.marks[i] === 2 && !S.locked[i]) S.marks[i] = 0;
    render(); saveState();
  }

  function checkBoard() {
    var wrong = [];
    for (var i = 0; i < S.n * S.n; i++) {
      if (S.marks[i] === 1 && S.solution[i] === 1) wrong.push(i);   // deniz demiş ama ada
      else if (S.marks[i] === 2 && S.solution[i] === 0) wrong.push(i);
    }
    if (!wrong.length) { flash('İşaretlerinin hepsi doğru.'); return; }
    wrong.forEach(function (i) {
      var d = cellEls[i];
      d.classList.add('wrong');
      setTimeout(function () { d.classList.remove('wrong'); if (S) render(); }, 900);
    });
    flash(wrong.length + ' hücre hatalı.');
  }

  function giveHint() {
    var pool = [];
    for (var i = 0; i < S.n * S.n; i++) {
      if (S.clues[i] > 0 || S.locked[i]) continue;
      var want = S.solution[i] === 0 ? 1 : 2;
      if (S.marks[i] !== want) pool.push(i);
    }
    if (!pool.length) return;
    var pick = pool[Math.floor(Math.random() * pool.length)];
    pushHistory();
    S.marks[pick] = S.solution[pick] === 0 ? 1 : 2;
    S.locked[pick] = 1;
    S.hintsUsed++;
    if (!clock.running) clock.start();
    render();
    saveState();
  }

  function revealAll() {
    S.gaveUp = true;
    clock.pause();
    for (var i = 0; i < S.n * S.n; i++) {
      if (S.clues[i] > 0) continue;
      S.marks[i] = S.solution[i] === 0 ? 1 : 2;
    }
    S.history.length = 0; S.future.length = 0;
    render();
    saveState();
    showOverlay('<h2>Çözüm</h2><p>Bu bulmaca ipuçsuz bitirilmedi, süre kaydedilmedi.</p>' +
      '<div class="row"><button class="btn primary" data-act="new">Yeni oyun</button></div>');
  }

  function win() {
    S.solved = true;
    clock.pause();
    var sec = clock.elapsed;
    var clean = S.hintsUsed === 0;
    var isBest = clean ? recordBest(sec) : false;
    saveState();
    els.board.classList.add('solved');
    showOverlay(
      '<h2>Deniz tamam 🎉</h2>' +
      '<div class="big">' + P.formatTime(sec) + '</div>' +
      '<p>' + S.n + '×' + S.n + ' · ' + DIFF_LABEL[S.difficulty] +
      (clean ? (isBest ? ' · yeni rekor!' : '') : ' · ' + S.hintsUsed + ' ipucu kullanıldı (rekora sayılmaz)') +
      '</p><div class="row">' +
      '<button class="btn primary" data-act="new">Yeni oyun</button>' +
      '<button class="btn" data-act="close">Tahtayı gör</button></div>'
    );
  }

  /* ------------------------------------------------------------------ kaplama */

  function showOverlay(html) {
    els.overlayBox.innerHTML = html;
    els.overlay.hidden = false;
  }
  function hideOverlay() { els.overlay.hidden = true; }

  var flashTimer = null;
  function flash(msg) {
    showOverlay('<p style="font-size:15px;color:var(--text)">' + msg + '</p>');
    clearTimeout(flashTimer);
    flashTimer = setTimeout(hideOverlay, 1200);
  }

  function togglePause() {
    if (!S || S.solved || S.gaveUp) return;
    if (clock.running) {
      clock.pause();
      showOverlay('<h2>Duraklatıldı</h2><p>Süre durdu.</p><div class="row">' +
        '<button class="btn primary" data-act="resume">Devam et</button></div>');
      els.pause.textContent = '▶ Devam';
    } else {
      clock.start();
      hideOverlay();
      els.pause.textContent = '⏸ Duraklat';
    }
    saveState();
  }

  /* ------------------------------------------------------------------ yeni oyun */

  function startNew(n, difficulty) {
    if (genTimer) { clearTimeout(genTimer); genTimer = null; }
    clock.reset(0);
    els.pause.textContent = '⏸ Duraklat';
    showOverlay('<div class="spinner"></div><p>Bulmaca hazırlanıyor…</p>');

    genTimer = setTimeout(function () {
      genTimer = null;
      var puzzle = Core.generate(n, difficulty, 6000);
      if (!puzzle) {
        showOverlay('<h2>Üretilemedi</h2><p>Bu ayarla bulmaca bulunamadı, tekrar dene.</p>' +
          '<div class="row"><button class="btn primary" data-act="new">Yeniden</button></div>');
        return;
      }
      puzzle.difficulty = difficulty;
      S = makeState(puzzle);
      buildBoard();
      hideOverlay();
      render();
      saveState();
    }, 30);
  }

  function restart() {
    if (!S) return;
    var size = S.n * S.n;
    S.marks = new Int8Array(size);
    S.locked = new Uint8Array(size);
    S.hintsUsed = 0;
    S.solved = false; S.gaveUp = false;
    S.history.length = 0; S.future.length = 0;
    clock.reset(0);
    els.pause.textContent = '⏸ Duraklat';
    hideOverlay();
    render();
    saveState();
  }

  /* -------------------------------------------------------------------- olaylar */

  function cellFrom(ev) {
    var t = ev.target.closest ? ev.target.closest('.cell') : null;
    return t ? Number(t.dataset.index) : -1;
  }

  els.board.addEventListener('mousedown', function (ev) {
    if (!S || ev.button === 2) return;
    var i = cellFrom(ev);
    if (i < 0) return;
    ev.preventDefault();
    var next = cycle(i, 1);
    if (next !== null) drag = next;          // sürüklerken aynı durumu uygula
  });

  els.board.addEventListener('mouseover', function (ev) {
    if (drag === null || !S) return;
    var i = cellFrom(ev);
    // Geçmişe tek kayıt: sürüklemenin tamamı tek "geri al" adımı olsun.
    if (i >= 0) setMark(i, drag, false);
  });

  document.addEventListener('mouseup', function () { drag = null; });

  els.board.addEventListener('contextmenu', function (ev) {
    if (!S) return;
    var i = cellFrom(ev);
    if (i < 0) return;
    ev.preventDefault();
    cycle(i, -1);
  });

  els.overlay.addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    var act = b.dataset.act;
    if (act === 'new') startNew(Number(els.size.value), els.difficulty.value);
    else if (act === 'close') hideOverlay();
    else if (act === 'resume') togglePause();
  });

  els.newGame.addEventListener('click', function () {
    startNew(Number(els.size.value), els.difficulty.value);
  });
  els.restart.addEventListener('click', restart);
  els.undo.addEventListener('click', undo);
  els.redo.addEventListener('click', redo);
  els.clearMarks.addEventListener('click', clearIslandMarks);
  els.check.addEventListener('click', checkBoard);
  els.hint.addEventListener('click', giveHint);
  els.pause.addEventListener('click', togglePause);
  els.solve.addEventListener('click', revealAll);

  document.addEventListener('keydown', function (ev) {
    if (!S) return;
    if (ev.target.tagName === 'SELECT' || ev.target.tagName === 'INPUT') return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); undo(); }
    else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'y') { ev.preventDefault(); redo(); }
  });

  window.addEventListener('resize', sizeBoard);

  /* --------------------------------------------------------------------- açılış */

  if (restoreState()) {
    buildBoard();
    render();
    if (!S.solved && !S.gaveUp && clock.elapsed > 0) {
      showOverlay('<h2>Kaldığın yerden</h2><p>' + S.n + '×' + S.n + ' · ' +
        DIFF_LABEL[S.difficulty] + ' bulmacası açık.</p><div class="row">' +
        '<button class="btn primary" data-act="resume">Devam et</button>' +
        '<button class="btn" data-act="new">Yeni oyun</button></div>');
      els.pause.textContent = '▶ Devam';
    }
  } else {
    startNew(Number(els.size.value), els.difficulty.value);
  }
})();
