/* KenKen — arayüz ve oyun döngüsü. */
(function () {
  'use strict';

  var P = window.Pazuru;
  var Core = window.KenKenCore;
  var el = P.el;

  var STATE_KEY = 'kenken.state';
  var BEST_KEY = 'kenken.best';
  var DIFF_LABEL = { kolay: 'Kolay', orta: 'Orta', zor: 'Zor' };
  var OP_SYMBOL = { '=': '', '+': '+', '-': '−', '*': '×', '/': '÷' };

  var els = {
    board: el('board'), pad: el('pad'), overlay: el('overlay'), overlayBox: el('overlay-box'),
    size: el('size'), difficulty: el('difficulty'), cageInfo: el('cage-info'),
    timer: el('timer'), left: el('left'), hints: el('hints'), best: el('best'),
    noteMode: el('note-mode'), undo: el('undo'), redo: el('redo'),
    check: el('check'), hint: el('hint'), pause: el('pause'), solve: el('solve'),
    newGame: el('new-game'), restart: el('restart')
  };

  var S = null;
  var cellEls = [];
  var labelEls = [];      // kafes başına etiket <span>
  var optionCache = {};   // kafes indeksi → olası rakam kümeleri
  var genTimer = null;

  var clock = new P.Stopwatch(function (sec) {
    els.timer.textContent = P.formatTime(sec);
  });

  /* ------------------------------------------------------------------ durum */

  function makeState(puzzle) {
    var size = puzzle.n * puzzle.n;
    var owner = new Int32Array(size);
    puzzle.cages.forEach(function (cage, ci) {
      cage.cells.forEach(function (i) { owner[i] = ci; });
    });
    return {
      n: puzzle.n, difficulty: puzzle.difficulty,
      cages: puzzle.cages.map(function (c) {
        return { cells: c.cells.slice(), op: c.op, target: c.target };
      }),
      owner: owner,
      solution: puzzle.solution.slice(),
      values: new Array(size).fill(0),
      notes: new Array(size).fill(0),
      revealed: new Array(size).fill(false),
      selected: -1, noteMode: false, hintsUsed: 0,
      solved: false, gaveUp: false,
      history: [], future: []
    };
  }

  function saveState() {
    if (!S) return;
    P.store.set(STATE_KEY, {
      n: S.n, difficulty: S.difficulty,
      cages: S.cages, solution: S.solution,
      values: S.values, notes: S.notes, revealed: S.revealed,
      hintsUsed: S.hintsUsed, elapsed: clock.elapsed,
      solved: S.solved, gaveUp: S.gaveUp
    });
  }

  function restoreState() {
    var d = P.store.get(STATE_KEY, null);
    if (!d || !d.n || !d.cages || !d.cages.length) return false;
    S = makeState({
      n: d.n, difficulty: d.difficulty,
      cages: d.cages, solution: d.solution
    });
    S.values = d.values || S.values;
    S.notes = d.notes || S.notes;
    S.revealed = d.revealed || S.revealed;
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
    optionCache = {};
    els.board.innerHTML = '';
    els.board.style.gridTemplateColumns = 'repeat(' + n + ', var(--cell))';
    cellEls = new Array(n * n);
    labelEls = new Array(S.cages.length);

    // kafesin sol üst hücresi (en küçük indeks) etiketi taşır
    var headOf = {};
    S.cages.forEach(function (cage, ci) {
      headOf[Math.min.apply(null, cage.cells)] = ci;
    });

    for (var i = 0; i < n * n; i++) {
      var r = (i / n) | 0, c = i % n;
      var d = document.createElement('div');
      var cls = 'cell';
      if (c === n - 1) cls += ' last-col';
      if (r === n - 1) cls += ' last-row';
      // kafes sınırı: sağdaki / alttaki komşu başka kafesteyse kalın çizgi
      if (c < n - 1 && S.owner[i] !== S.owner[i + 1]) cls += ' cage-right';
      if (r < n - 1 && S.owner[i] !== S.owner[i + n]) cls += ' cage-bottom';
      d.className = cls;
      d.dataset.index = i;

      if (headOf[i] !== undefined) {
        var ci2 = headOf[i];
        var lab = document.createElement('span');
        lab.className = 'cage-label';
        lab.textContent = S.cages[ci2].target + OP_SYMBOL[S.cages[ci2].op];
        d.appendChild(lab);
        labelEls[ci2] = lab;
      }

      var num = document.createElement('span');
      num.className = 'num';
      d.appendChild(num);

      var notes = document.createElement('div');
      notes.className = 'notes';
      notes.style.gridTemplateColumns = 'repeat(' + Math.ceil(Math.sqrt(n)) + ', 1fr)';
      for (var v = 1; v <= n; v++) notes.appendChild(document.createElement('span'));
      d.appendChild(notes);

      els.board.appendChild(d);
      cellEls[i] = { root: d, num: num, notes: notes, base: cls };
    }

    buildPad();
    sizeBoard();
  }

  function buildPad() {
    els.pad.innerHTML = '';
    for (var v = 1; v <= S.n; v++) {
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
    var avail = Math.min(wrap.clientWidth - 44, 520);
    if (avail <= 0) avail = 320;
    var cell = Math.max(34, Math.min(72, avail / S.n));
    els.board.style.setProperty('--cell', cell.toFixed(1) + 'px');
  }

  /* ------------------------------------------------------------------- çizim */

  /** Kafes durumu: tamamlandı mı, ihlal edildi mi. */
  function cageStatus(cage) {
    var vals = [], filled = 0;
    for (var k = 0; k < cage.cells.length; k++) {
      var v = S.values[cage.cells[k]];
      if (v) { vals.push(v); filled++; }
    }
    if (filled === cage.cells.length) {
      var res = Core.applyOp(cage.op, vals);
      return res === cage.target ? 'done' : 'bad';
    }
    // Kısmi kontrol: toplam hedefi aştıysa ya da çarpım hedefi bölmüyorsa artık düzelmez.
    if (cage.op === '+') {
      var s = vals.reduce(function (a, b) { return a + b; }, 0);
      if (s >= cage.target && filled < cage.cells.length) return 'bad';
    } else if (cage.op === '*') {
      var pr = vals.reduce(function (a, b) { return a * b; }, 1);
      if (pr > cage.target || cage.target % pr !== 0) return 'bad';
    }
    return 'open';
  }

  function conflicts() {
    var n = S.n, bad = {}, badCages = {};
    var r, c, i, v;

    for (r = 0; r < n; r++) {
      var seenR = {};
      for (c = 0; c < n; c++) {
        i = r * n + c; v = S.values[i];
        if (!v) continue;
        if (seenR[v] !== undefined) { bad[i] = true; bad[seenR[v]] = true; }
        else seenR[v] = i;
      }
    }
    for (c = 0; c < n; c++) {
      var seenC = {};
      for (r = 0; r < n; r++) {
        i = r * n + c; v = S.values[i];
        if (!v) continue;
        if (seenC[v] !== undefined) { bad[i] = true; bad[seenC[v]] = true; }
        else seenC[v] = i;
      }
    }

    S.cages.forEach(function (cage, ci) {
      var st = cageStatus(cage);
      badCages[ci] = st;
      if (st === 'bad') cage.cells.forEach(function (idx) { if (S.values[idx]) bad[idx] = true; });
    });

    return { cells: bad, cages: badCages };
  }

  function render() {
    var n = S.n;
    var bad = conflicts();
    var selVal = S.selected >= 0 ? S.values[S.selected] : 0;
    var selR = S.selected >= 0 ? (S.selected / n) | 0 : -1;
    var selC = S.selected >= 0 ? S.selected % n : -1;
    var selCage = S.selected >= 0 ? S.owner[S.selected] : -1;
    var filled = 0;
    var counts = new Array(n + 1).fill(0);

    for (var i = 0; i < n * n; i++) {
      var ce = cellEls[i];
      var v = S.values[i];
      var cls = ce.base;

      if (S.revealed[i]) cls += ' revealed';
      if (i === S.selected) cls += ' selected';
      else if (selCage >= 0 && S.owner[i] === selCage) cls += ' same-cage';
      else if (S.selected >= 0 && (((i / n) | 0) === selR || i % n === selC)) cls += ' peer';
      if (selVal && v === selVal && i !== S.selected) cls += ' match';
      if (bad.cells[i]) cls += ' conflict';
      if (ce.root.classList.contains('wrong')) cls += ' wrong';
      ce.root.className = cls;

      ce.num.textContent = v ? String(v) : '';
      if (v) { filled++; counts[v]++; }

      var showNotes = !v && S.notes[i];
      var marks = ce.notes.children;
      for (var k = 0; k < n; k++) {
        marks[k].textContent = (showNotes && (S.notes[i] & (1 << k))) ? String(k + 1) : '';
      }
      ce.notes.style.display = showNotes ? 'grid' : 'none';
    }

    S.cages.forEach(function (cage, ci) {
      var lab = labelEls[ci];
      if (!lab) return;
      var st = bad.cages[ci];
      lab.className = 'cage-label' + (st === 'bad' ? ' bad' : (st === 'done' ? ' done' : ''));
    });

    Array.prototype.forEach.call(els.pad.children, function (b) {
      var val = Number(b.dataset.value);
      if (val >= 1) b.classList.toggle('done', counts[val] === n);
    });

    els.left.textContent = String(n * n - filled);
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

    renderCageInfo();

    if (!lock && filled === n * n && Object.keys(bad.cells).length === 0) win();
  }

  /** Seçili kafesin hedefi ve olası rakam kümeleri. */
  function renderCageInfo() {
    if (S.selected < 0) {
      els.cageInfo.innerHTML = '<p class="none">Bir hücre seç — kafesin hedefi ve olası rakam kümeleri burada listelenir.</p>';
      return;
    }
    var ci = S.owner[S.selected];
    var cage = S.cages[ci];
    // Kafes seçenekleri değişmez; her çizimde yeniden saymamak için önbelleklenir.
    var opts = optionCache[ci] || (optionCache[ci] = Core.cageOptions(cage.cells, cage.op, cage.target, S.n));
    var shown = opts.slice(0, 14).map(function (t) {
      return '<span class="opt' + (opts.length === 1 ? ' only' : '') + '">' + t.join(' ') + '</span>';
    }).join('');
    var more = opts.length > 14 ? '<span class="opt-more">+' + (opts.length - 14) + '</span>' : '';
    els.cageInfo.innerHTML =
      '<div class="cage-head"><b>' + cage.target + OP_SYMBOL[cage.op] + '</b>' +
      cage.cells.length + ' hücre · ' + opts.length + ' küme</div>' +
      '<div class="opt-list">' + shown + more + '</div>';
  }

  /* ----------------------------------------------------------------- eylemler */

  function pushHistory() {
    S.history.push({ values: S.values.slice(), notes: S.notes.slice() });
    if (S.history.length > 200) S.history.shift();
    S.future.length = 0;
  }

  function editable(i) {
    return i >= 0 && !S.revealed[i] && !S.solved && !S.gaveUp;
  }

  function place(i, v) {
    if (!editable(i)) return;
    var n = S.n;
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
      if (S.values[i]) {                       // aynı satır/sütundaki notlardan düş
        var r = (i / n) | 0, c = i % n, bit = 1 << (v - 1);
        for (var k = 0; k < n; k++) {
          S.notes[r * n + k] &= ~bit;
          S.notes[k * n + c] &= ~bit;
        }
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
    for (var i = 0; i < S.n * S.n; i++) {
      if (S.values[i] && S.values[i] !== S.solution[i]) {
        wrong++;
        (function (node) {
          node.classList.add('wrong');
          setTimeout(function () { node.classList.remove('wrong'); }, 900);
        })(cellEls[i].root);
      }
    }
    flash(wrong === 0 ? 'Şu ana kadar her şey doğru.' : wrong + ' hücre hatalı.');
  }

  function giveHint() {
    var pool = [];
    for (var i = 0; i < S.n * S.n; i++) {
      if (!S.revealed[i] && S.values[i] !== S.solution[i]) pool.push(i);
    }
    if (!pool.length) return;
    var pick = pool[Math.floor(Math.random() * pool.length)];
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
    for (var i = 0; i < S.n * S.n; i++) {
      S.values[i] = S.solution[i];
      S.revealed[i] = true;
      S.notes[i] = 0;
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
    showOverlay(
      '<h2>Çözüldü 🎉</h2>' +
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

  function startNew(n, difficulty) {
    if (genTimer) { clearTimeout(genTimer); genTimer = null; }
    clock.reset(0);
    els.pause.textContent = '⏸ Duraklat';
    showOverlay('<div class="spinner"></div><p>Bulmaca hazırlanıyor…</p>');

    genTimer = setTimeout(function () {
      genTimer = null;
      var puzzle = Core.generate(n, difficulty, 6000);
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
    S.values = new Array(size).fill(0);
    S.notes = new Array(size).fill(0);
    S.revealed = new Array(size).fill(false);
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
    var cell = e.target.closest('.cell');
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

  document.addEventListener('keydown', function (e) {
    if (!S) return;
    if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT') return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    var n = S.n;
    if (e.key === ' ') {
      if (e.target.tagName === 'BUTTON') return;
      e.preventDefault();
      els.noteMode.click();
      return;
    }

    if (e.key.indexOf('Arrow') === 0) {
      e.preventDefault();
      var cur = S.selected < 0 ? 0 : S.selected;
      var r = (cur / n) | 0, c = cur % n;
      if (e.key === 'ArrowUp') r = (r + n - 1) % n;
      if (e.key === 'ArrowDown') r = (r + 1) % n;
      if (e.key === 'ArrowLeft') c = (c + n - 1) % n;
      if (e.key === 'ArrowRight') c = (c + 1) % n;
      S.selected = S.selected < 0 ? 0 : r * n + c;
      render();
      return;
    }

    if (S.selected < 0) return;
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
      e.preventDefault(); place(S.selected, 0); return;
    }
    var d = Number(e.key);
    if (d >= 1 && d <= n) { e.preventDefault(); place(S.selected, d); }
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
