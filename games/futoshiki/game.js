/* Futoshiki — arayüz ve oyun döngüsü. */
(function () {
  'use strict';

  var P = window.Pazuru;
  var Core = window.FutoshikiCore;
  var el = P.el;

  var STATE_KEY = 'futoshiki.state';
  var BEST_KEY = 'futoshiki.best';
  var DIFF_LABEL = { kolay: 'Kolay', orta: 'Orta', zor: 'Zor' };

  var els = {
    board: el('board'), pad: el('pad'), overlay: el('overlay'), overlayBox: el('overlay-box'),
    size: el('size'), difficulty: el('difficulty'),
    timer: el('timer'), left: el('left'), hints: el('hints'), best: el('best'),
    noteMode: el('note-mode'), undo: el('undo'), redo: el('redo'),
    check: el('check'), hint: el('hint'), pause: el('pause'), solve: el('solve'),
    newGame: el('new-game'), restart: el('restart')
  };

  /** Oyun durumu. values/notes kullanıcı girdisi, diğerleri bulmacadan gelir. */
  var S = null;
  var cellEls = [];
  var signEls = [];
  var clock = new P.Stopwatch(function (sec) {
    els.timer.textContent = P.formatTime(sec);
  });

  /* ------------------------------------------------------------------ durum */

  function makeState(puzzle) {
    var size = puzzle.n * puzzle.n;
    return {
      n: puzzle.n,
      difficulty: puzzle.difficulty,
      givens: puzzle.givens.slice(),
      solution: puzzle.solution.slice(),
      cons: puzzle.cons.map(function (c) { return [c[0], c[1]]; }),
      values: new Array(size).fill(0),
      notes: new Array(size).fill(0),      // bit maskesi
      revealed: new Array(size).fill(false), // ipucuyla açılan hücreler
      selected: -1,
      noteMode: false,
      hintsUsed: 0,
      elapsed: 0,
      solved: false,
      gaveUp: false,
      history: [],
      future: []
    };
  }

  function valueAt(i) { return S.givens[i] || S.values[i]; }

  function saveState() {
    if (!S) return;
    P.store.set(STATE_KEY, {
      n: S.n, difficulty: S.difficulty, givens: S.givens, solution: S.solution, cons: S.cons,
      values: S.values, notes: S.notes, revealed: S.revealed,
      hintsUsed: S.hintsUsed, elapsed: clock.elapsed, solved: S.solved, gaveUp: S.gaveUp
    });
  }

  function restoreState() {
    var d = P.store.get(STATE_KEY, null);
    if (!d || !d.n || !d.solution || d.solution.length !== d.n * d.n) return false;
    S = makeState({ n: d.n, difficulty: d.difficulty, givens: d.givens, solution: d.solution, cons: d.cons });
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

  function bestTime() {
    var all = P.store.get(BEST_KEY, {});
    return all[bestKey()] || null;
  }

  function recordBest(sec) {
    var all = P.store.get(BEST_KEY, {});
    var k = bestKey();
    var isNew = !all[k] || sec < all[k];
    if (isNew) { all[k] = sec; P.store.set(BEST_KEY, all); }
    return isNew;
  }

  /* --------------------------------------------------------------- tahta kurma */

  function signChar(con, vertical) {
    // con = [küçükDeğerliHücre, büyükDeğerliHücre]; indeksçe önce gelen solda/üstte durur.
    var earlierIsSmaller = con[0] < con[1];
    var ch = earlierIsSmaller ? '<' : '>';
    return { ch: ch, vertical: vertical };
  }

  function buildBoard() {
    var n = S.n;
    els.board.innerHTML = '';
    cellEls = new Array(n * n);
    signEls = [];

    var cols = [];
    for (var c = 0; c < n; c++) {
      cols.push('var(--cell)');
      if (c < n - 1) cols.push('var(--sign)');
    }
    els.board.style.gridTemplateColumns = cols.join(' ');
    els.board.style.gridTemplateRows = cols.join(' ');

    var noteCols = Math.ceil(Math.sqrt(n));

    for (var i = 0; i < n * n; i++) {
      var r = (i / n) | 0, cc = i % n;
      var d = document.createElement('div');
      d.className = 'cell';
      d.style.gridRow = (2 * r + 1);
      d.style.gridColumn = (2 * cc + 1);
      d.dataset.index = i;

      var num = document.createElement('span');
      num.className = 'num';
      d.appendChild(num);

      var notes = document.createElement('div');
      notes.className = 'notes';
      notes.style.gridTemplateColumns = 'repeat(' + noteCols + ', 1fr)';
      for (var v = 1; v <= n; v++) notes.appendChild(document.createElement('span'));
      d.appendChild(notes);

      els.board.appendChild(d);
      cellEls[i] = { root: d, num: num, notes: notes };
    }

    S.cons.forEach(function (con, k) {
      var a = Math.min(con[0], con[1]);
      var b = Math.max(con[0], con[1]);
      var vertical = (b - a) === n;
      var r = (a / n) | 0, c = a % n;
      var s = document.createElement('div');
      var info = signChar(con, vertical);
      s.className = 'sign' + (vertical ? ' v' : '');
      s.textContent = info.ch;
      if (vertical) { s.style.gridRow = 2 * r + 2; s.style.gridColumn = 2 * c + 1; }
      else { s.style.gridRow = 2 * r + 1; s.style.gridColumn = 2 * c + 2; }
      els.board.appendChild(s);
      signEls[k] = s;
    });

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
    var n = S.n;
    var wrap = els.board.parentElement;
    var avail = Math.min(wrap.clientWidth - 44, 560);
    if (avail <= 0) avail = 320;
    var cell = avail / (n + (n - 1) * 0.42);
    cell = Math.max(34, Math.min(68, cell));
    els.board.style.setProperty('--cell', cell.toFixed(1) + 'px');
    els.board.style.setProperty('--sign', (cell * 0.42).toFixed(1) + 'px');
  }

  /* ------------------------------------------------------------------- çizim */

  function conflicts() {
    var n = S.n;
    var badCells = {}, badSigns = {};
    var r, c, i, v;

    for (r = 0; r < n; r++) {
      var seenR = {};
      for (c = 0; c < n; c++) {
        i = r * n + c; v = valueAt(i);
        if (!v) continue;
        if (seenR[v] !== undefined) { badCells[i] = true; badCells[seenR[v]] = true; }
        else seenR[v] = i;
      }
    }
    for (c = 0; c < n; c++) {
      var seenC = {};
      for (r = 0; r < n; r++) {
        i = r * n + c; v = valueAt(i);
        if (!v) continue;
        if (seenC[v] !== undefined) { badCells[i] = true; badCells[seenC[v]] = true; }
        else seenC[v] = i;
      }
    }
    S.cons.forEach(function (con, k) {
      var a = valueAt(con[0]), b = valueAt(con[1]);
      if (a && b && !(a < b)) {
        badSigns[k] = true;
        badCells[con[0]] = true;
        badCells[con[1]] = true;
      }
    });
    return { cells: badCells, signs: badSigns };
  }

  function render() {
    var n = S.n;
    var bad = conflicts();
    var selVal = S.selected >= 0 ? valueAt(S.selected) : 0;
    var selR = S.selected >= 0 ? (S.selected / n) | 0 : -1;
    var selC = S.selected >= 0 ? S.selected % n : -1;
    var filled = 0;
    var counts = new Array(n + 1).fill(0);

    for (var i = 0; i < n * n; i++) {
      var ce = cellEls[i];
      var v = valueAt(i);
      var cls = 'cell';

      if (S.givens[i]) cls += ' given';
      if (S.revealed[i]) cls += ' revealed locked';
      if (i === S.selected) cls += ' selected';
      else if (S.selected >= 0 && (((i / n) | 0) === selR || i % n === selC)) cls += ' peer';
      if (selVal && v === selVal && i !== S.selected) cls += ' match';
      if (bad.cells[i]) cls += ' conflict';
      if (ce.root.classList.contains('wrong')) cls += ' wrong';
      ce.root.className = cls;

      ce.num.textContent = v ? String(v) : '';
      if (v) { filled++; counts[v]++; }

      var marks = ce.notes.children;
      var showNotes = !v && S.notes[i];
      for (var k = 0; k < n; k++) {
        marks[k].textContent = (showNotes && (S.notes[i] & (1 << k))) ? String(k + 1) : '';
      }
      ce.notes.style.display = showNotes ? 'grid' : 'none';
    }

    S.cons.forEach(function (con, k) {
      signEls[k].className = 'sign' + ((Math.abs(con[0] - con[1]) === n) ? ' v' : '') + (bad.signs[k] ? ' bad' : '');
    });

    Array.prototype.forEach.call(els.pad.children, function (b) {
      var v = Number(b.dataset.value);
      if (v >= 1) b.classList.toggle('done', counts[v] === n);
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

    if (!lock && filled === n * n && Object.keys(bad.cells).length === 0) win();
  }

  /* ----------------------------------------------------------------- eylemler */

  function pushHistory() {
    S.history.push({ values: S.values.slice(), notes: S.notes.slice() });
    if (S.history.length > 200) S.history.shift();
    S.future.length = 0;
  }

  function editable(i) {
    return i >= 0 && !S.givens[i] && !S.revealed[i] && !S.solved && !S.gaveUp;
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
      // Aynı satır/sütundaki notlardan bu rakamı düş.
      if (S.values[i]) {
        var r = (i / n) | 0, c = i % n, bitv = 1 << (v - 1);
        for (var k = 0; k < n; k++) {
          S.notes[r * n + k] &= ~bitv;
          S.notes[k * n + c] &= ~bitv;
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
    var wrongCount = 0;
    for (var i = 0; i < S.n * S.n; i++) {
      if (S.values[i] && S.values[i] !== S.solution[i]) {
        wrongCount++;
        (function (node) {
          node.classList.add('wrong');
          setTimeout(function () { node.classList.remove('wrong'); }, 900);
        })(cellEls[i].root);
      }
    }
    flash(wrongCount === 0 ? 'Şu ana kadar her şey doğru.' : wrongCount + ' hücre hatalı.');
  }

  function giveHint() {
    var empty = [];
    for (var i = 0; i < S.n * S.n; i++) {
      if (!S.givens[i] && !S.revealed[i] && S.values[i] !== S.solution[i]) empty.push(i);
    }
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
    for (var i = 0; i < S.n * S.n; i++) {
      if (!S.givens[i]) { S.values[i] = S.solution[i]; S.revealed[i] = true; }
      S.notes[i] = 0;
    }
    S.history.length = 0; S.future.length = 0;
    render();
    saveState();
    showOverlay(
      '<h2>Çözüm</h2><p>Bu bulmaca ipuçsuz bitirilmedi, süre kaydedilmedi.</p>' +
      '<div class="row"><button class="btn primary" data-act="new">Yeni oyun</button></div>'
    );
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
      '</p>' +
      '<div class="row">' +
      '<button class="btn primary" data-act="new">Yeni oyun</button>' +
      '<button class="btn" data-act="close">Tahtayı gör</button>' +
      '</div>'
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
    if (S.solved || S.gaveUp) return;
    if (clock.running) {
      clock.pause();
      showOverlay('<h2>Duraklatıldı</h2><p>Süre durdu.</p><div class="row"><button class="btn primary" data-act="resume">Devam et</button></div>');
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
    showOverlay('<div class="spinner"></div><p>Bulmaca hazırlanıyor…</p>');
    clock.reset(0);
    els.pause.textContent = '⏸ Duraklat';
    // Üretim senkron; arayüzün "hazırlanıyor" halini çizebilmesi için bir tur bekletiyoruz.
    setTimeout(function () {
      var puzzle = Core.generate(n, difficulty);
      S = makeState(puzzle);
      buildBoard();
      hideOverlay();
      render();
      saveState();
    }, 30);
  }

  function restart() {
    if (!S) return;
    S.values = new Array(S.n * S.n).fill(0);
    S.notes = new Array(S.n * S.n).fill(0);
    S.revealed = new Array(S.n * S.n).fill(false);
    S.hintsUsed = 0;
    S.solved = false;
    S.gaveUp = false;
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
    // Boşluk: not modu. Odak bir düğmedeyse düğmenin kendi davranışına dokunma.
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
    if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') { e.preventDefault(); place(S.selected, 0); return; }
    var d = Number(e.key);
    if (d >= 1 && d <= n) { e.preventDefault(); place(S.selected, d); }
  });

  window.addEventListener('resize', sizeBoard);

  /* --------------------------------------------------------------------- açılış */

  if (restoreState()) {
    buildBoard();
    render();
    if (!S.solved && !S.gaveUp && clock.elapsed > 0) {
      showOverlay('<h2>Kaldığın yerden</h2><p>' + S.n + '×' + S.n + ' · ' + DIFF_LABEL[S.difficulty] +
        ' bulmacası açık.</p><div class="row">' +
        '<button class="btn primary" data-act="resume">Devam et</button>' +
        '<button class="btn" data-act="new">Yeni oyun</button></div>');
      els.pause.textContent = '▶ Devam';
    }
  } else {
    startNew(Number(els.size.value), els.difficulty.value);
  }
})();
