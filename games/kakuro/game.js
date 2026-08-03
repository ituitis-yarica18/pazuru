/* Kakuro — arayüz ve oyun döngüsü. */
(function () {
  'use strict';

  var P = window.Pazuru;
  var Core = window.KakuroCore;
  var el = P.el;

  var STATE_KEY = 'kakuro.state';
  var BEST_KEY = 'kakuro.best';
  var DIFF_LABEL = { kolay: 'Kolay', orta: 'Orta', zor: 'Zor' };

  var els = {
    board: el('board'), pad: el('pad'), overlay: el('overlay'), overlayBox: el('overlay-box'),
    size: el('size'), difficulty: el('difficulty'), combo: el('combo'),
    timer: el('timer'), left: el('left'), hints: el('hints'), best: el('best'),
    noteMode: el('note-mode'), undo: el('undo'), redo: el('redo'),
    check: el('check'), hint: el('hint'), pause: el('pause'), solve: el('solve'),
    newGame: el('new-game'), restart: el('restart')
  };

  var S = null;          // oyun durumu
  var cellEls = [];      // hücre başına DOM referansları
  var clueEls = [];      // blok (run) başına ipucu <span>
  var genTimer = null;   // sürmekte olan üretim döngüsü

  var clock = new P.Stopwatch(function (sec) {
    els.timer.textContent = P.formatTime(sec);
  });

  /* ------------------------------------------------------------------ durum */

  /** Kaydedilebilir çekirdek veriden türetilmiş alanları yeniden kurar. */
  function hydrate(p) {
    var total = p.rows * p.cols;
    p.cellRuns = new Array(total);
    p.rightSum = new Array(total).fill(0);
    p.downSum = new Array(total).fill(0);
    p.whites = [];
    for (var i = 0; i < total; i++) if (p.cells[i]) p.whites.push(i);
    p.runs.forEach(function (run, ri) {
      if (run.dir === 'h') p.rightSum[run.head] = run.sum;
      else p.downSum[run.head] = run.sum;
      run.cells.forEach(function (idx) {
        (p.cellRuns[idx] || (p.cellRuns[idx] = [])).push(ri);
      });
    });
    return p;
  }

  function makeState(puzzle) {
    var total = puzzle.rows * puzzle.cols;
    return {
      rows: puzzle.rows, cols: puzzle.cols, difficulty: puzzle.difficulty,
      cells: Array.prototype.slice.call(puzzle.cells),
      runs: puzzle.runs.map(function (r) {
        return { cells: r.cells.slice(), dir: r.dir, head: r.head, sum: r.sum };
      }),
      solution: puzzle.solution.slice(),
      cellRuns: puzzle.cellRuns,
      whites: puzzle.whites.slice(),
      rightSum: Array.prototype.slice.call(puzzle.rightSum),
      downSum: Array.prototype.slice.call(puzzle.downSum),
      values: new Array(total).fill(0),
      notes: new Array(total).fill(0),
      revealed: new Array(total).fill(false),
      selected: -1, noteMode: false, hintsUsed: 0,
      solved: false, gaveUp: false,
      history: [], future: []
    };
  }

  function saveState() {
    if (!S) return;
    P.store.set(STATE_KEY, {
      rows: S.rows, cols: S.cols, difficulty: S.difficulty,
      cells: S.cells, runs: S.runs, solution: S.solution,
      values: S.values, notes: S.notes, revealed: S.revealed,
      hintsUsed: S.hintsUsed, elapsed: clock.elapsed,
      solved: S.solved, gaveUp: S.gaveUp
    });
  }

  function restoreState() {
    var d = P.store.get(STATE_KEY, null);
    if (!d || !d.rows || !d.runs || !d.runs.length) return false;
    var puzzle = hydrate({
      rows: d.rows, cols: d.cols, difficulty: d.difficulty,
      cells: d.cells, runs: d.runs, solution: d.solution
    });
    S = makeState(puzzle);
    S.values = d.values || S.values;
    S.notes = d.notes || S.notes;
    S.revealed = d.revealed || S.revealed;
    S.hintsUsed = d.hintsUsed || 0;
    S.solved = !!d.solved;
    S.gaveUp = !!d.gaveUp;
    clock.reset(d.elapsed || 0);
    els.size.value = String(S.rows);
    els.difficulty.value = S.difficulty;
    return true;
  }

  function bestKey() { return S.rows + '-' + S.difficulty; }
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
    var rows = S.rows, cols = S.cols;
    solutionCounts = null;
    els.board.innerHTML = '';
    els.board.style.gridTemplateColumns = 'repeat(' + cols + ', var(--cell))';
    cellEls = new Array(rows * cols);
    clueEls = new Array(S.runs.length);

    var headOf = {};   // head hücresi → { h: runIndex, v: runIndex }
    S.runs.forEach(function (run, ri) {
      var e = headOf[run.head] || (headOf[run.head] = {});
      e[run.dir] = ri;
    });

    for (var i = 0; i < rows * cols; i++) {
      var d = document.createElement('div');
      d.dataset.index = i;

      if (S.cells[i]) {
        d.className = 'cell white';
        var num = document.createElement('span');
        num.className = 'num';
        d.appendChild(num);
        var notes = document.createElement('div');
        notes.className = 'notes';
        for (var v = 1; v <= 9; v++) notes.appendChild(document.createElement('span'));
        d.appendChild(notes);
        cellEls[i] = { root: d, num: num, notes: notes };
      } else {
        var heads = headOf[i];
        d.className = 'cell block' + (heads ? ' clued' : '');
        if (heads && heads.h !== undefined) {
          var cr = document.createElement('span');
          cr.className = 'clue right';
          cr.textContent = S.runs[heads.h].sum;
          d.appendChild(cr);
          clueEls[heads.h] = cr;
        }
        if (heads && heads.v !== undefined) {
          var cd = document.createElement('span');
          cd.className = 'clue down';
          cd.textContent = S.runs[heads.v].sum;
          d.appendChild(cd);
          clueEls[heads.v] = cd;
        }
        cellEls[i] = { root: d, num: null, notes: null };
      }

      els.board.appendChild(d);
    }

    buildPad();
    sizeBoard();
  }

  function buildPad() {
    els.pad.innerHTML = '';
    for (var v = 1; v <= 9; v++) {
      var b = document.createElement('button');
      b.className = 'btn';
      b.textContent = String(v);
      b.dataset.value = v;
      els.pad.appendChild(b);
    }
    var e = document.createElement('button');
    e.className = 'btn erase';
    e.textContent = '⌫ Sil';
    e.dataset.value = '0';
    els.pad.appendChild(e);
  }

  function sizeBoard() {
    if (!S) return;
    var wrap = els.board.parentElement;
    var avail = Math.min(wrap.clientWidth - 44, 620);
    if (avail <= 0) avail = 320;
    var cell = Math.max(26, Math.min(54, (avail - S.cols) / S.cols));
    els.board.style.setProperty('--cell', cell.toFixed(1) + 'px');
  }

  /* ------------------------------------------------------------------- çizim */

  function valueAt(i) { return S.values[i]; }

  /** Kural ihlalleri: blok içi tekrar, aşılan toplam, yanlış kapanan blok. */
  function conflicts() {
    var badCells = {}, badRuns = {};

    S.runs.forEach(function (run, ri) {
      var seen = {}, sum = 0, filled = 0;
      run.cells.forEach(function (idx) {
        var v = valueAt(idx);
        if (!v) return;
        filled++; sum += v;
        if (seen[v] !== undefined) { badCells[idx] = true; badCells[seen[v]] = true; }
        else seen[v] = idx;
      });
      var over = sum > run.sum;
      var wrongClose = filled === run.cells.length && sum !== run.sum;
      if (over || wrongClose) {
        badRuns[ri] = true;
        run.cells.forEach(function (idx) { if (valueAt(idx)) badCells[idx] = true; });
      }
    });

    return { cells: badCells, runs: badRuns };
  }

  function render() {
    var bad = conflicts();
    var selVal = S.selected >= 0 ? valueAt(S.selected) : 0;
    var peers = {};
    if (S.selected >= 0 && S.cellRuns[S.selected]) {
      S.cellRuns[S.selected].forEach(function (ri) {
        S.runs[ri].cells.forEach(function (idx) { peers[idx] = true; });
      });
    }

    var filled = 0;
    var counts = new Array(10).fill(0);

    for (var w = 0; w < S.whites.length; w++) {
      var i = S.whites[w];
      var ce = cellEls[i];
      var v = valueAt(i);
      var cls = 'cell white';

      if (S.revealed[i]) cls += ' revealed';
      if (i === S.selected) cls += ' selected';
      else if (peers[i]) cls += ' peer';
      if (selVal && v === selVal && i !== S.selected) cls += ' match';
      if (bad.cells[i]) cls += ' conflict';
      if (ce.root.classList.contains('wrong')) cls += ' wrong';
      ce.root.className = cls;

      ce.num.textContent = v ? String(v) : '';
      if (v) { filled++; counts[v]++; }

      var showNotes = !v && S.notes[i];
      var marks = ce.notes.children;
      for (var k = 0; k < 9; k++) {
        marks[k].textContent = (showNotes && (S.notes[i] & (1 << k))) ? String(k + 1) : '';
      }
      ce.notes.style.display = showNotes ? 'grid' : 'none';
    }

    S.runs.forEach(function (run, ri) {
      var span = clueEls[ri];
      if (!span) return;
      var lit = S.selected >= 0 && S.cellRuns[S.selected] && S.cellRuns[S.selected].indexOf(ri) >= 0;
      span.className = 'clue ' + (run.dir === 'h' ? 'right' : 'down') +
        (bad.runs[ri] ? ' bad' : (lit ? ' lit' : ''));
    });

    Array.prototype.forEach.call(els.pad.children, function (b) {
      var v = Number(b.dataset.value);
      if (v >= 1) b.classList.toggle('done', counts[v] > 0 && counts[v] === countInSolution(v));
    });

    els.left.textContent = String(S.whites.length - filled);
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

    renderCombos();

    if (!lock && filled === S.whites.length && Object.keys(bad.cells).length === 0) win();
  }

  var solutionCounts = null;
  function countInSolution(v) {
    if (!solutionCounts) {
      solutionCounts = new Array(10).fill(0);
      S.whites.forEach(function (i) { solutionCounts[S.solution[i]]++; });
    }
    return solutionCounts[v];
  }

  /** Seçili hücrenin iki bloğu için olası rakam kombinasyonlarını listeler. */
  function renderCombos() {
    if (S.selected < 0 || !S.cellRuns[S.selected]) {
      els.combo.innerHTML = '<p class="none">Bir hücre seç — bulunduğu blokların olası rakam kombinasyonları burada listelenir.</p>';
      return;
    }
    var html = S.cellRuns[S.selected].map(function (ri) {
      var run = S.runs[ri];
      var list = Core.combos(run.cells.length, run.sum);
      var shown = list.slice(0, 12).map(function (mask) {
        var digits = [];
        for (var d = 1; d <= 9; d++) if (mask & (1 << (d - 1))) digits.push(d);
        return '<span class="combo' + (list.length === 1 ? ' only' : '') + '">' + digits.join(' ') + '</span>';
      }).join('');
      var more = list.length > 12 ? '<span class="combo-more">+' + (list.length - 12) + '</span>' : '';
      return '<div class="combo-block">' +
        '<div class="combo-head">' + (run.dir === 'h' ? 'Yatay' : 'Dikey') +
        ' <b>' + run.sum + '</b> · ' + run.cells.length + ' hücre · ' + list.length + ' seçenek</div>' +
        '<div class="combo-list">' + shown + more + '</div></div>';
    }).join('');
    els.combo.innerHTML = html;
  }

  /* ----------------------------------------------------------------- eylemler */

  function pushHistory() {
    S.history.push({ values: S.values.slice(), notes: S.notes.slice() });
    if (S.history.length > 200) S.history.shift();
    S.future.length = 0;
  }

  function editable(i) {
    return i >= 0 && S.cells[i] && !S.revealed[i] && !S.solved && !S.gaveUp;
  }

  function place(i, v) {
    if (!editable(i)) return;
    pushHistory();

    if (v === 0) {
      S.values[i] = 0;
      S.notes[i] = 0;
    } else if (S.noteMode) {
      S.values[i] = 0;
      S.notes[i] ^= (1 << (v - 1));
    } else {
      S.values[i] = (S.values[i] === v) ? 0 : v;
      S.notes[i] = 0;
      if (S.values[i] && S.cellRuns[i]) {           // aynı bloktaki notlardan bu rakamı düş
        var bit = 1 << (v - 1);
        S.cellRuns[i].forEach(function (ri) {
          S.runs[ri].cells.forEach(function (idx) { S.notes[idx] &= ~bit; });
        });
      }
    }
    if (!clock.running && !S.solved && !S.gaveUp) clock.start();
    render();
    saveState();
  }

  function undo() {
    if (!S.history.length) return;
    S.future.push({ values: S.values.slice(), notes: S.notes.slice() });
    var prev = S.history.pop();
    S.values = prev.values; S.notes = prev.notes;
    render(); saveState();
  }

  function redo() {
    if (!S.future.length) return;
    S.history.push({ values: S.values.slice(), notes: S.notes.slice() });
    var next = S.future.pop();
    S.values = next.values; S.notes = next.notes;
    render(); saveState();
  }

  function checkBoard() {
    var wrong = 0;
    S.whites.forEach(function (i) {
      if (S.values[i] && S.values[i] !== S.solution[i]) {
        wrong++;
        var node = cellEls[i].root;
        node.classList.add('wrong');
        setTimeout(function () { node.classList.remove('wrong'); }, 900);
      }
    });
    flash(wrong === 0 ? 'Şu ana kadar her şey doğru.' : wrong + ' hücre hatalı.');
  }

  function giveHint() {
    var empty = S.whites.filter(function (i) {
      return !S.revealed[i] && S.values[i] !== S.solution[i];
    });
    if (!empty.length) return;
    var pick = empty[Math.floor(Math.random() * empty.length)];
    pushHistory();
    S.values[pick] = S.solution[pick];
    S.notes[pick] = 0;
    S.revealed[pick] = true;
    S.hintsUsed++;
    S.selected = pick;
    if (!clock.running) clock.start();
    render();
    saveState();
  }

  function revealAll() {
    S.gaveUp = true;
    clock.pause();
    S.whites.forEach(function (i) {
      S.values[i] = S.solution[i];
      S.revealed[i] = true;
      S.notes[i] = 0;
    });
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
    showOverlay(
      '<h2>Çözüldü 🎉</h2>' +
      '<div class="big">' + P.formatTime(sec) + '</div>' +
      '<p>' + S.rows + '×' + S.cols + ' · ' + DIFF_LABEL[S.difficulty] +
      (clean ? (isBest ? ' · yeni rekor!' : '') : ' · ' + S.hintsUsed + ' ipucu kullanıldı (rekora sayılmaz)') +
      '</p>' +
      '<div class="row">' +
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
    flashTimer = setTimeout(hideOverlay, 1100);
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

  /**
   * Üretim büyük ızgaralarda saniyeler sürebiliyor; sekmeyi dondurmamak için
   * çekirdeğin dilimli API'siyle 40 ms'lik parçalar hâlinde çalıştırılır.
   */
  function startNew(rows, difficulty) {
    if (genTimer) { clearTimeout(genTimer); genTimer = null; }
    clock.reset(0);
    els.pause.textContent = '⏸ Duraklat';
    solutionCounts = null;

    var job = Core.createJob(rows, difficulty);
    var started = Date.now();
    showOverlay('<div class="spinner"></div><p>Bulmaca hazırlanıyor…' +
      '<br><span id="gen-elapsed" style="font-size:12px"></span></p>');
    var elapsedEl = el('gen-elapsed');

    function step() {
      var puzzle = Core.tick(job, 40);
      var waited = Date.now() - started;

      if (!puzzle && waited > 12000) {
        // Zorluk profiline uyan bulunamadı: tek çözümlü eldekiyle, o da yoksa küçük ızgarayla devam.
        puzzle = Core.settle(job) || Core.generate(8, 'kolay', 3000);
      }
      if (!puzzle) {
        if (elapsedEl && waited > 1200) elapsedEl.textContent = (waited / 1000).toFixed(1) + ' sn';
        genTimer = setTimeout(step, 0);
        return;
      }

      genTimer = null;
      puzzle.difficulty = difficulty;
      S = makeState(puzzle);
      buildBoard();
      hideOverlay();
      render();
      saveState();
    }

    genTimer = setTimeout(step, 30);
  }

  function restart() {
    if (!S) return;
    var total = S.rows * S.cols;
    S.values = new Array(total).fill(0);
    S.notes = new Array(total).fill(0);
    S.revealed = new Array(total).fill(false);
    S.hintsUsed = 0;
    S.solved = false; S.gaveUp = false;
    S.history.length = 0; S.future.length = 0;
    S.selected = -1;
    clock.reset(0);
    els.pause.textContent = '⏸ Duraklat';
    hideOverlay();
    render();
    saveState();
  }

  /* -------------------------------------------------------------------- olaylar */

  els.board.addEventListener('click', function (e) {
    var cell = e.target.closest('.cell.white');
    if (!cell || !S) return;
    S.selected = Number(cell.dataset.index);
    render();
  });

  els.pad.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || !S || S.selected < 0) return;
    place(S.selected, Number(b.dataset.value));
  });

  els.overlay.addEventListener('click', function (e) {
    var b = e.target.closest('button');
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
  els.check.addEventListener('click', checkBoard);
  els.hint.addEventListener('click', giveHint);
  els.pause.addEventListener('click', togglePause);
  els.solve.addEventListener('click', revealAll);

  els.noteMode.addEventListener('click', function () {
    if (!S) return;
    S.noteMode = !S.noteMode;
    els.noteMode.classList.toggle('on', S.noteMode);
    els.noteMode.setAttribute('aria-pressed', String(S.noteMode));
  });

  /** Ok tuşları: siyah hücreleri atlayarak ilerler. */
  function moveSelection(dr, dc) {
    var cols = S.cols, rows = S.rows;
    var cur = S.selected >= 0 ? S.selected : S.whites[0];
    var r = Math.floor(cur / cols), c = cur % cols;
    for (var step = 0; step < Math.max(rows, cols); step++) {
      r += dr; c += dc;
      if (r < 0 || r >= rows || c < 0 || c >= cols) return;
      var idx = r * cols + c;
      if (S.cells[idx]) { S.selected = idx; render(); return; }
    }
  }

  document.addEventListener('keydown', function (e) {
    if (!S) return;
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.key === ' ') {
      if (e.target.tagName === 'BUTTON') return;
      e.preventDefault();
      els.noteMode.click();
      return;
    }

    if (e.key.indexOf('Arrow') === 0) {
      e.preventDefault();
      if (S.selected < 0) { S.selected = S.whites[0]; render(); return; }
      if (e.key === 'ArrowUp') moveSelection(-1, 0);
      if (e.key === 'ArrowDown') moveSelection(1, 0);
      if (e.key === 'ArrowLeft') moveSelection(0, -1);
      if (e.key === 'ArrowRight') moveSelection(0, 1);
      return;
    }

    if (S.selected < 0) return;
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
      e.preventDefault(); place(S.selected, 0); return;
    }
    var d = Number(e.key);
    if (d >= 1 && d <= 9) { e.preventDefault(); place(S.selected, d); }
  });

  window.addEventListener('resize', sizeBoard);

  /* --------------------------------------------------------------------- açılış */

  if (restoreState()) {
    buildBoard();
    render();
    if (!S.solved && !S.gaveUp && clock.elapsed > 0) {
      showOverlay('<h2>Kaldığın yerden</h2><p>' + S.rows + '×' + S.cols + ' · ' +
        DIFF_LABEL[S.difficulty] + ' bulmacası açık.</p><div class="row">' +
        '<button class="btn primary" data-act="resume">Devam et</button>' +
        '<button class="btn" data-act="new">Yeni oyun</button></div>');
      els.pause.textContent = '▶ Devam';
    }
  } else {
    startNew(Number(els.size.value), els.difficulty.value);
  }
})();
