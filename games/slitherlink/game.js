/* Slitherlink — arayüz ve oyun döngüsü. Tahta SVG olarak çizilir. */
(function () {
  'use strict';

  var P = window.Pazuru;
  var Core = window.SlitherCore;
  var el = P.el;
  var SVGNS = 'http://www.w3.org/2000/svg';

  var STATE_KEY = 'slitherlink.state';
  var BEST_KEY = 'slitherlink.best';
  var DIFF_LABEL = { kolay: 'Kolay', orta: 'Orta', zor: 'Zor' };

  var U = 40;    // hücre kenarı (viewBox birimi)
  var PAD = 20;

  var els = {
    board: el('board'), overlay: el('overlay'), overlayBox: el('overlay-box'),
    size: el('size'), difficulty: el('difficulty'),
    timer: el('timer'), lines: el('lines'), hints: el('hints'), best: el('best'),
    undo: el('undo'), redo: el('redo'), clearX: el('clear-x'),
    check: el('check'), hint: el('hint'), pause: el('pause'), solve: el('solve'),
    newGame: el('new-game'), restart: el('restart')
  };

  var S = null;
  var gfx = { edges: [], crosses: [], hits: [], dots: [], clues: [] };
  var genTimer = null;

  var clock = new P.Stopwatch(function (sec) {
    els.timer.textContent = P.formatTime(sec);
  });

  /* ------------------------------------------------------------------ durum */

  function makeState(puzzle) {
    var topo = Core.buildTopology(puzzle.rows, puzzle.cols);
    return {
      rows: puzzle.rows, cols: puzzle.cols, difficulty: puzzle.difficulty,
      topo: topo,
      clues: puzzle.clues.slice(),
      solution: Array.prototype.slice.call(puzzle.solution),
      edges: new Int8Array(topo.nE),
      locked: new Uint8Array(topo.nE),
      hintsUsed: 0, solved: false, gaveUp: false,
      history: [], future: []
    };
  }

  function saveState() {
    if (!S) return;
    P.store.set(STATE_KEY, {
      rows: S.rows, cols: S.cols, difficulty: S.difficulty,
      clues: S.clues, solution: S.solution,
      edges: Array.prototype.slice.call(S.edges),
      locked: Array.prototype.slice.call(S.locked),
      hintsUsed: S.hintsUsed, elapsed: clock.elapsed,
      solved: S.solved, gaveUp: S.gaveUp
    });
  }

  function restoreState() {
    var d = P.store.get(STATE_KEY, null);
    if (!d || !d.rows || !d.clues || !d.solution) return false;
    S = makeState({
      rows: d.rows, cols: d.cols, difficulty: d.difficulty,
      clues: d.clues, solution: d.solution
    });
    if (d.edges && d.edges.length === S.topo.nE) S.edges = Int8Array.from(d.edges);
    if (d.locked && d.locked.length === S.topo.nE) S.locked = Uint8Array.from(d.locked);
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

  function svg(tag, attrs) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
    return e;
  }

  function dotXY(r, c) { return [PAD + c * U, PAD + r * U]; }

  function buildBoard() {
    var rows = S.rows, cols = S.cols, topo = S.topo;
    var b = els.board;
    b.innerHTML = '';
    b.setAttribute('viewBox', '0 0 ' + (cols * U + 2 * PAD) + ' ' + (rows * U + 2 * PAD));
    b.classList.remove('solved');

    gfx = { edges: new Array(topo.nE), crosses: new Array(topo.nE), hits: new Array(topo.nE), dots: [], clues: [] };

    var gHit = svg('g', {}), gCross = svg('g', {}), gEdge = svg('g', {}), gDot = svg('g', {}), gClue = svg('g', {});

    // ipucu sayıları
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var ci = r * cols + c;
        if (S.clues[ci] < 0) { gfx.clues[ci] = null; continue; }
        var t = svg('text', {
          x: PAD + c * U + U / 2, y: PAD + r * U + U / 2,
          'font-size': (U * 0.42).toFixed(1), class: 'clue'
        });
        t.textContent = String(S.clues[ci]);
        gClue.appendChild(t);
        gfx.clues[ci] = t;
      }
    }

    // kenarlar: tıklama alanı + çizgi + çarpı
    function addEdge(e, x1, y1, x2, y2, horizontal) {
      var line = svg('line', { x1: x1, y1: y1, x2: x2, y2: y2, class: 'edge hidden' });
      gEdge.appendChild(line);
      gfx.edges[e] = line;

      var mx = (x1 + x2) / 2, my = (y1 + y2) / 2, s = 4.5;
      var cross = svg('g', { class: 'cross hidden' });
      cross.appendChild(svg('line', { x1: mx - s, y1: my - s, x2: mx + s, y2: my + s }));
      cross.appendChild(svg('line', { x1: mx - s, y1: my + s, x2: mx + s, y2: my - s }));
      gCross.appendChild(cross);
      gfx.crosses[e] = cross;

      var pad = 6, thick = 15;
      var hit = svg('rect', {
        x: horizontal ? x1 + pad : mx - thick / 2,
        y: horizontal ? my - thick / 2 : y1 + pad,
        width: horizontal ? U - 2 * pad : thick,
        height: horizontal ? thick : U - 2 * pad,
        rx: 3, class: 'hit'
      });
      hit.dataset.edge = e;
      gHit.appendChild(hit);
      gfx.hits[e] = hit;
    }

    for (r = 0; r <= rows; r++) {
      for (c = 0; c < cols; c++) {
        var a = dotXY(r, c), z = dotXY(r, c + 1);
        addEdge(topo.hIdx(r, c), a[0], a[1], z[0], z[1], true);
      }
    }
    for (r = 0; r < rows; r++) {
      for (c = 0; c <= cols; c++) {
        var a2 = dotXY(r, c), z2 = dotXY(r + 1, c);
        addEdge(topo.vIdx(r, c), a2[0], a2[1], z2[0], z2[1], false);
      }
    }

    // noktalar
    for (r = 0; r <= rows; r++) {
      for (c = 0; c <= cols; c++) {
        var p = dotXY(r, c);
        var dot = svg('circle', { cx: p[0], cy: p[1], r: 2.6, class: 'dot' });
        gDot.appendChild(dot);
        gfx.dots[topo.dIdx(r, c)] = dot;
      }
    }

    b.appendChild(gHit);
    b.appendChild(gCross);
    b.appendChild(gEdge);
    b.appendChild(gDot);
    b.appendChild(gClue);
  }

  /* ------------------------------------------------------------------- çizim */

  function render() {
    var topo = S.topo, e, i;

    var deg = new Int8Array(topo.nD);
    var lineCount = 0;
    for (e = 0; e < topo.nE; e++) {
      if (S.edges[e] === 1) {
        lineCount++;
        deg[topo.edgeDots[e][0]]++;
        deg[topo.edgeDots[e][1]]++;
      }
    }

    // dallanma: derecesi 3+ olan nokta ve ona bağlı çizgiler hatalı
    var badDot = new Uint8Array(topo.nD);
    for (i = 0; i < topo.nD; i++) if (deg[i] > 2) badDot[i] = 1;

    for (e = 0; e < topo.nE; e++) {
      var st = S.edges[e];
      var line = gfx.edges[e], cross = gfx.crosses[e];
      var bad = st === 1 && (badDot[topo.edgeDots[e][0]] || badDot[topo.edgeDots[e][1]]);
      line.setAttribute('class', 'edge' + (st === 1 ? '' : ' hidden') + (bad ? ' err' : ''));
      cross.setAttribute('class', 'cross' + (st === 2 ? '' : ' hidden'));
      gfx.hits[e].style.cursor = (S.locked[e] || S.solved || S.gaveUp) ? 'default' : 'pointer';
    }

    for (i = 0; i < topo.nD; i++) {
      gfx.dots[i].setAttribute('class', 'dot' + (deg[i] > 0 ? ' used' : '') + (badDot[i] ? ' err' : ''));
      gfx.dots[i].setAttribute('r', deg[i] > 0 ? 3.1 : 2.6);
    }

    for (i = 0; i < S.clues.length; i++) {
      var t = gfx.clues[i];
      if (!t) continue;
      var es = topo.cellEdges[i], on = 0, off = 0;
      for (var k = 0; k < 4; k++) {
        if (S.edges[es[k]] === 1) on++;
        else if (S.edges[es[k]] === 2) off++;
      }
      var unknown = 4 - on - off;
      var cls = 'clue';
      if (on > S.clues[i] || on + unknown < S.clues[i]) cls += ' bad';
      else if (on === S.clues[i]) cls += ' done';
      t.setAttribute('class', cls);
    }

    els.lines.textContent = String(lineCount);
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
    els.clearX.disabled = lock;
    els.board.classList.toggle('solved', lock);

    if (!lock && Core.isSolution(S.edges, topo, S.clues)) win();
  }

  /* ----------------------------------------------------------------- eylemler */

  function pushHistory() {
    S.history.push(Int8Array.from(S.edges));
    if (S.history.length > 300) S.history.shift();
    S.future.length = 0;
  }

  /** Kenar durumunu ileri (dir=1) ya da geri (dir=-1) çevirir: boş → çizgi → ✕ → boş */
  function cycleEdge(e, dir) {
    if (S.solved || S.gaveUp || S.locked[e]) return;
    pushHistory();
    S.edges[e] = (S.edges[e] + (dir > 0 ? 1 : 2)) % 3;
    if (!clock.running) clock.start();
    render();
    saveState();
  }

  function undo() {
    if (!S.history.length) return;
    S.future.push(Int8Array.from(S.edges));
    S.edges = S.history.pop();
    render(); saveState();
  }

  function redo() {
    if (!S.future.length) return;
    S.history.push(Int8Array.from(S.edges));
    S.edges = S.future.pop();
    render(); saveState();
  }

  function clearCrosses() {
    pushHistory();
    for (var e = 0; e < S.topo.nE; e++) if (S.edges[e] === 2 && !S.locked[e]) S.edges[e] = 0;
    render(); saveState();
  }

  function checkBoard() {
    var wrong = [];
    for (var e = 0; e < S.topo.nE; e++) {
      if (S.edges[e] === 1 && S.solution[e] !== 1) wrong.push(e);
    }
    if (!wrong.length) { flash('Çizdiğin çizgilerin hepsi doğru.'); return; }
    wrong.forEach(function (e) {
      var line = gfx.edges[e];
      line.setAttribute('class', 'edge err');
      setTimeout(function () { if (S) render(); }, 1000);
    });
    flash(wrong.length + ' çizgi hatalı.');
  }

  function giveHint() {
    var wrong = [], missing = [];
    for (var e = 0; e < S.topo.nE; e++) {
      if (S.locked[e]) continue;
      if (S.edges[e] === 1 && S.solution[e] !== 1) wrong.push(e);
      else if (S.solution[e] === 1 && S.edges[e] !== 1) missing.push(e);
    }
    var pool = wrong.length ? wrong : missing;
    if (!pool.length) return;
    var pick = pool[Math.floor(Math.random() * pool.length)];
    pushHistory();
    S.edges[pick] = S.solution[pick] === 1 ? 1 : 2;
    S.locked[pick] = 1;
    S.hintsUsed++;
    if (!clock.running) clock.start();
    render();
    saveState();
  }

  function revealAll() {
    S.gaveUp = true;
    clock.pause();
    for (var e = 0; e < S.topo.nE; e++) S.edges[e] = S.solution[e] === 1 ? 1 : 0;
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
      '<h2>Döngü kapandı 🎉</h2>' +
      '<div class="big">' + P.formatTime(sec) + '</div>' +
      '<p>' + S.rows + '×' + S.cols + ' · ' + DIFF_LABEL[S.difficulty] +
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

  function startNew(rows, difficulty) {
    if (genTimer) { clearTimeout(genTimer); genTimer = null; }
    clock.reset(0);
    els.pause.textContent = '⏸ Duraklat';
    showOverlay('<div class="spinner"></div><p>Bulmaca hazırlanıyor…</p>');

    genTimer = setTimeout(function () {
      genTimer = null;
      var puzzle = Core.generate(rows, difficulty, 6000);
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
    S.edges = new Int8Array(S.topo.nE);
    S.locked = new Uint8Array(S.topo.nE);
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

  els.board.addEventListener('click', function (ev) {
    var hit = ev.target.closest('.hit');
    if (!hit || !S) return;
    cycleEdge(Number(hit.dataset.edge), 1);
  });

  els.board.addEventListener('contextmenu', function (ev) {
    var hit = ev.target.closest('.hit');
    if (!hit || !S) return;
    ev.preventDefault();
    cycleEdge(Number(hit.dataset.edge), -1);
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
  els.clearX.addEventListener('click', clearCrosses);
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
