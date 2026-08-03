/* Hashiwokakero — arayüz ve oyun döngüsü. Tahta SVG olarak çizilir. */
(function () {
  'use strict';

  var P = window.Pazuru;
  var Core = window.HashiCore;
  var el = P.el;
  var SVGNS = 'http://www.w3.org/2000/svg';

  var STATE_KEY = 'hashiwokakero.state';
  var BEST_KEY = 'hashiwokakero.best';
  var DIFF_LABEL = { kolay: 'Kolay', orta: 'Orta', zor: 'Zor' };

  var U = 46;     // hücre adımı (viewBox birimi)
  var PAD = 22;
  var R = 15;     // ada yarıçapı
  var OFFSET = 4; // çift köprüde çizgiler arası mesafe

  var els = {
    board: el('board'), overlay: el('overlay'), overlayBox: el('overlay-box'),
    size: el('size'), difficulty: el('difficulty'),
    timer: el('timer'), left: el('left'), hints: el('hints'), best: el('best'),
    undo: el('undo'), redo: el('redo'),
    check: el('check'), hint: el('hint'), pause: el('pause'), solve: el('solve'),
    newGame: el('new-game'), restart: el('restart')
  };

  var S = null;
  var gfx = { lines: [], hits: [], isles: [], degs: [] };
  var genTimer = null;

  var clock = new P.Stopwatch(function (sec) {
    els.timer.textContent = P.formatTime(sec);
  });

  /* ------------------------------------------------------------------ durum */

  function makeState(puzzle) {
    var topo = Core.buildTopology(puzzle.n, puzzle.islands);
    return {
      n: puzzle.n, difficulty: puzzle.difficulty,
      islands: puzzle.islands.map(function (i) { return { r: i.r, c: i.c, deg: i.deg }; }),
      topo: topo,
      solution: puzzle.solution.slice(),
      values: new Int8Array(topo.edges.length),
      locked: new Uint8Array(topo.edges.length),
      hintsUsed: 0, solved: false, gaveUp: false,
      history: [], future: []
    };
  }

  function saveState() {
    if (!S) return;
    P.store.set(STATE_KEY, {
      n: S.n, difficulty: S.difficulty,
      islands: S.islands, solution: S.solution,
      values: Array.prototype.slice.call(S.values),
      locked: Array.prototype.slice.call(S.locked),
      hintsUsed: S.hintsUsed, elapsed: clock.elapsed,
      solved: S.solved, gaveUp: S.gaveUp
    });
  }

  function restoreState() {
    var d = P.store.get(STATE_KEY, null);
    if (!d || !d.n || !d.islands || !d.islands.length || !d.solution) return false;
    S = makeState({ n: d.n, difficulty: d.difficulty, islands: d.islands, solution: d.solution });
    var m = S.topo.edges.length;
    if (d.values && d.values.length === m) S.values = Int8Array.from(d.values);
    if (d.locked && d.locked.length === m) S.locked = Uint8Array.from(d.locked);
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

  function svg(tag, attrs) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) if (attrs.hasOwnProperty(k)) e.setAttribute(k, attrs[k]);
    return e;
  }

  function center(isl) {
    return [PAD + isl.c * U + U / 2, PAD + isl.r * U + U / 2];
  }

  function buildBoard() {
    var n = S.n, topo = S.topo;
    var b = els.board;
    b.innerHTML = '';
    b.setAttribute('viewBox', '0 0 ' + (n * U + 2 * PAD) + ' ' + (n * U + 2 * PAD));
    b.classList.remove('solved');

    gfx = {
      lines: new Array(topo.edges.length),
      hits: new Array(topo.edges.length),
      isles: new Array(S.islands.length),
      degs: new Array(S.islands.length)
    };

    var gHit = svg('g', {}), gLine = svg('g', {}), gIsle = svg('g', {});

    topo.edges.forEach(function (e, ei) {
      var A = center(S.islands[e.a]), B = center(S.islands[e.b]);
      var horiz = e.horizontal;
      // uçlar ada çemberinin dışında başlasın
      var x1 = A[0], y1 = A[1], x2 = B[0], y2 = B[1];
      if (horiz) { x1 += R; x2 -= R; } else { y1 += R; y2 -= R; }

      var pair = [];
      for (var k = 0; k < 2; k++) {
        var off = (k === 0 ? -OFFSET : OFFSET);
        var line = svg('line', {
          x1: horiz ? x1 : x1 + off, y1: horiz ? y1 + off : y1,
          x2: horiz ? x2 : x2 + off, y2: horiz ? y2 + off : y2,
          class: 'bridge hidden'
        });
        gLine.appendChild(line);
        pair.push(line);
      }
      // tek köprü ortada çizilir
      var single = svg('line', { x1: x1, y1: y1, x2: x2, y2: y2, class: 'bridge hidden' });
      gLine.appendChild(single);
      gfx.lines[ei] = { single: single, pair: pair };

      var thick = 22;
      var hit = svg('rect', {
        x: horiz ? Math.min(x1, x2) : Math.min(x1, x2) - thick / 2,
        y: horiz ? Math.min(y1, y2) - thick / 2 : Math.min(y1, y2),
        width: horiz ? Math.abs(x2 - x1) : thick,
        height: horiz ? thick : Math.abs(y2 - y1),
        rx: 4, class: 'hit'
      });
      hit.dataset.edge = ei;
      gHit.appendChild(hit);
      gfx.hits[ei] = hit;
    });

    S.islands.forEach(function (isl, i) {
      var p = center(isl);
      var circle = svg('circle', { cx: p[0], cy: p[1], r: R, class: 'isle' });
      gIsle.appendChild(circle);
      var t = svg('text', { x: p[0], y: p[1], 'font-size': 17, class: 'deg' });
      t.textContent = String(isl.deg);
      gIsle.appendChild(t);
      gfx.isles[i] = circle;
      gfx.degs[i] = t;
    });

    b.appendChild(gHit);
    b.appendChild(gLine);
    b.appendChild(gIsle);
  }

  /* -------------------------------------------------------------- kural denetimi */

  function degrees() {
    var deg = new Array(S.islands.length).fill(0);
    S.topo.edges.forEach(function (e, ei) {
      deg[e.a] += S.values[ei];
      deg[e.b] += S.values[ei];
    });
    return deg;
  }

  /** Çizilmiş köprülerden kesişenler. */
  function crossings() {
    var bad = {};
    S.topo.edges.forEach(function (e, ei) {
      if (!S.values[ei]) return;
      S.topo.edgeCrossings[ei].forEach(function (oe) {
        if (S.values[oe]) { bad[ei] = true; bad[oe] = true; }
      });
    });
    return bad;
  }

  function isWin() {
    var deg = degrees();
    for (var i = 0; i < S.islands.length; i++) if (deg[i] !== S.islands[i].deg) return false;
    var cr = crossings();
    for (var k in cr) if (cr.hasOwnProperty(k)) return false;
    var state = new Int8Array(S.topo.edges.length * 2);
    for (var ei = 0; ei < S.topo.edges.length; ei++) {
      state[2 * ei] = S.values[ei];
      state[2 * ei + 1] = S.values[ei];
    }
    return Core.connectedSolution(state, S.topo);
  }

  /* ------------------------------------------------------------------- çizim */

  function render() {
    var deg = degrees();
    var cross = crossings();
    var remaining = 0;

    S.topo.edges.forEach(function (e, ei) {
      var v = S.values[ei];
      var g = gfx.lines[ei];
      var err = !!cross[ei];
      g.single.setAttribute('class', 'bridge' + (v === 1 ? '' : ' hidden') + (err ? ' err' : ''));
      g.pair.forEach(function (line) {
        line.setAttribute('class', 'bridge' + (v === 2 ? '' : ' hidden') + (err ? ' err' : ''));
      });
      gfx.hits[ei].style.cursor = (S.locked[ei] || S.solved || S.gaveUp) ? 'default' : 'pointer';
    });

    S.islands.forEach(function (isl, i) {
      var cls = '';
      if (deg[i] > isl.deg) cls = ' over';
      else if (deg[i] === isl.deg) cls = ' done';
      else remaining++;
      gfx.isles[i].setAttribute('class', 'isle' + cls);
      gfx.degs[i].setAttribute('class', 'deg' + cls);
    });

    els.left.textContent = String(remaining);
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
    els.board.classList.toggle('solved', lock);

    if (!lock && isWin()) win();
  }

  /* ----------------------------------------------------------------- eylemler */

  function pushHistory() {
    S.history.push(Int8Array.from(S.values));
    if (S.history.length > 300) S.history.shift();
    S.future.length = 0;
  }

  function cycleEdge(ei, dir) {
    if (S.solved || S.gaveUp || S.locked[ei]) return;
    pushHistory();
    S.values[ei] = (S.values[ei] + (dir > 0 ? 1 : 2)) % 3;
    if (!clock.running) clock.start();
    render();
    saveState();
  }

  function undo() {
    if (!S.history.length) return;
    S.future.push(Int8Array.from(S.values));
    S.values = S.history.pop();
    render(); saveState();
  }

  function redo() {
    if (!S.future.length) return;
    S.history.push(Int8Array.from(S.values));
    S.values = S.future.pop();
    render(); saveState();
  }

  function checkBoard() {
    var wrong = [];
    for (var ei = 0; ei < S.topo.edges.length; ei++) {
      if (S.values[ei] && S.values[ei] !== S.solution[ei]) wrong.push(ei);
    }
    if (!wrong.length) { flash('Çizdiğin köprülerin hepsi doğru.'); return; }
    wrong.forEach(function (ei) {
      var g = gfx.lines[ei];
      g.single.classList.add('err');
      g.pair.forEach(function (l) { l.classList.add('err'); });
    });
    setTimeout(function () { if (S) render(); }, 1000);
    flash(wrong.length + ' köprü hatalı.');
  }

  function giveHint() {
    var pool = [];
    for (var ei = 0; ei < S.topo.edges.length; ei++) {
      if (!S.locked[ei] && S.values[ei] !== S.solution[ei]) pool.push(ei);
    }
    if (!pool.length) return;
    var pick = pool[Math.floor(Math.random() * pool.length)];
    pushHistory();
    S.values[pick] = S.solution[pick];
    S.locked[pick] = 1;
    S.hintsUsed++;
    if (!clock.running) clock.start();
    render();
    saveState();
  }

  function revealAll() {
    S.gaveUp = true;
    clock.pause();
    for (var ei = 0; ei < S.topo.edges.length; ei++) S.values[ei] = S.solution[ei];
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
      '<h2>Ağ tamam 🎉</h2>' +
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
    S.values = new Int8Array(S.topo.edges.length);
    S.locked = new Uint8Array(S.topo.edges.length);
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
