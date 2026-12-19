/* Slitherlink — arayüz ve oyun döngüsü. Tahta SVG olarak çizilir. */
(function () {
  'use strict';

  var P = window.Pazuru;
  var Core = window.SlitherCore;
  var el = P.el;
  var Hints = window.PazuruHints;
  var Rules = window.PazuruRules;
  var LevelData = window.PazuruLevelData;
  var Dir = window.PazuruDir;

  // Kampanya / günlük görev oturumu. Serbest oyunda hepsi etkisiz kalır.
  var SES = P.session || {
    active: false, suffix: '',
    seed: function () {}, afterWin: function () {}
  };
  // Oturum yoksa session.js zaten yönlendirme ekranını bastı; tahtayı kurmaya kalkma.
  if (!SES.active) return;
  var SVGNS = 'http://www.w3.org/2000/svg';

  var STATE_KEY = 'slitherlink.state' + SES.suffix;
  var DIFF_LABEL = { kolay: 'Easy', orta: 'Medium', zor: 'Hard' };

  var U = 40;    // hücre kenarı (viewBox birimi)
  var PAD = 20;

  var els = {
    board: el('board'), overlay: el('overlay'), overlayBox: el('overlay-box'),
    timer: el('timer'), lines: el('lines'), hints: el('hints'), best: el('best'),
    undo: el('undo'), redo: el('redo'), clearX: el('clear-x'),
    pause: el('pause'), info: el('info'),
    restart: el('restart'), dir: el('dir')
  };

  var S = null;
  var gfx = { edges: [], crosses: [], hits: [], dots: [], clues: [] };
  var genTimer = null;

  /* Geri bildirim (fx.js / sound.js / icons.js). fxLast son çizimin ölçümü:
     done = tamamlanmış kısıt, bad = kural ihlali. Hamleden önceki ve sonraki
     ölçüm karşılaştırılarak hata / tamamlama / sıradan hamle sesi seçilir. */
  var Fx = window.PazuruFx;
  var Snd = window.PazuruSound;
  var Icons = window.PazuruIcons;
  var fxLast = { done: 0, bad: 0 };
  function sfx(name, opt) { if (Snd) Snd.play(name, opt); }
  function pauseIcon(name) { if (Icons) Icons.set(els.pause, name); }
  function soundBtn() { return Snd ? Snd.buttonHtml() : ''; }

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
      hintsUsed: 0, solved: false,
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
      solved: S.solved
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
    clock.reset(d.elapsed || 0);
    return true;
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

    /* Paspas (R2-G16): öbür tahtalardaki zeminin SVG karşılığı. Bu tahtada hücre
       yok — noktalar/adalar ve çizgiler var — o yüzden "karo" uygulanmadı; yalnızca
       viewBox'ın tamamını kaplayan yuvarlak köşeli bir zemin. SVG sahneyi oranını
       koruyarak doldurduğu için zemin tam tahtanın göründüğü alana oturur ve
       ölçüye bir şey eklemez. En arkada çizilir, dokunuşu yutmaz. */
    b.appendChild(svg('rect', {
      'class': 'mat', x: 0, y: 0, width: cols * U + 2 * PAD, height: rows * U + 2 * PAD, rx: 16, ry: 16
    }));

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

      /* Dokunma alanı çizginin kendisinden kalın: parmak 12 px'lik bir şeridi
         ıskalıyor. thick 15 → 22 birim; komşu paralel kenar U=40 birim uzakta
         olduğu için çakışma yok. pad 6 → 9 ise kenarların UÇLARINI kısaltıyor:
         yatay ve dikey kenarın hit dikdörtgenleri köşede üst üste biniyordu ve
         köşeye basınca yanlış kenar seçiliyordu. 9/22 ile binişme 2 birime
         (~1,3 px) düşüyor. Mutlak 34 px hedefine çıkmak mümkün değil — 10×10
         bir tahtada hücrenin kendisi ~29 px. */
      var pad = 9, thick = 22;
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
      gfx.hits[e].style.cursor = (S.locked[e] || S.solved) ? 'default' : 'pointer';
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

    els.undo.disabled = S.history.length === 0;
    els.redo.disabled = S.future.length === 0;

    var lock = S.solved;
    els.restart.disabled = false;
    Hints.render();
    els.pause.disabled = lock;
    els.clearX.disabled = lock;
    els.board.classList.toggle('solved', lock);

    /* Ölçüm: ipucu "tamam" durumu çok sık değişiyor, tamamlama sesi yok (done 0);
       hata = dallanan nokta sayısı. */
    var badDots = 0;
    for (i = 0; i < topo.nD; i++) badDots += badDot[i];
    fxLast = { done: 0, bad: badDots };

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
    if (S.solved || S.locked[e]) return;
    var before = fxLast;
    pushHistory();
    S.edges[e] = (S.edges[e] + (dir > 0 ? 1 : 2)) % 3;
    if (!clock.running) clock.start();
    render();
    saveState();
    var st = S.edges[e];
    if (Fx) {
      Fx.feedback({ before: before, after: fxLast, solved: S.solved,
        sound: st === 1 ? 'line' : (st === 2 ? 'cross' : 'erase'),
        el: st === 1 ? gfx.edges[e] : (st === 2 ? gfx.crosses[e] : null), svg: true });
    }
  }

  function undo() {
    if (!S.history.length) return;
    sfx('undo');
    S.future.push(Int8Array.from(S.edges));
    S.edges = S.history.pop();
    render(); saveState();
  }

  function redo() {
    if (!S.future.length) return;
    sfx('redo');
    S.history.push(Int8Array.from(S.edges));
    S.edges = S.future.pop();
    render(); saveState();
  }

  function clearCrosses() {
    sfx('clear');
    pushHistory();
    for (var e = 0; e < S.topo.nE; e++) if (S.edges[e] === 2 && !S.locked[e]) S.edges[e] = 0;
    render(); saveState();
  }



  /* --------------------------------------------------- ipucu kancaları (coin) */

  /** Oyuncunun durumu çözümden ayrılan kenarlar. */
  function wrongEdges() {
    var out = [];
    for (var e = 0; e < S.topo.nE; e++) {
      if (S.locked[e]) continue;
      var want = S.solution[e] === 1 ? 1 : 2;
      if (S.edges[e] !== want) out.push(e);
    }
    return out;
  }

  function revealEdge(e) {
    if (e < 0 || e >= S.topo.nE || S.locked[e]) return false;
    var want = S.solution[e] === 1 ? 1 : 2;
    if (S.edges[e] === want) return false;
    pushHistory();
    S.edges[e] = want;
    S.locked[e] = 1;
    S.hintsUsed++;
    if (!clock.running) clock.start();
    render();
    saveState();
    Hints.focus(want === 1 ? gfx.edges[e] : gfx.crosses[e]);
    return true;
  }

  function hintRandom() {
    var pool = wrongEdges();
    if (!pool.length) return false;
    return revealEdge(pool[Math.floor(Math.random() * pool.length)]);
  }

  function hintStatus() {
    var correct = 0, wrong = 0, left = 0;
    for (var e = 0; e < S.topo.nE; e++) {
      if (S.edges[e] === 0) { left++; continue; }
      var want = S.solution[e] === 1 ? 1 : 2;
      if (S.edges[e] === want) correct++; else wrong++;
    }
    return { correct: correct, wrong: wrong, left: left };
  }


  function win() {
    S.solved = true;
    clock.pause();
    var sec = clock.elapsed;
    var clean = S.hintsUsed === 0;
    saveState();
    els.board.classList.add('solved');
    /* Kart gizliyken yazılır; önce tahta dalgası (PazuruFx.win), ~0,5–0,85 sn
       sonra kart + konfeti. afterWin kutuyu moda göre yeniden yazıp kazanma
       sesini çalar. Dalga sürerken 🗑️ ile tahta sıfırlanırsa kart açılmaz. */
    els.overlay.hidden = true;
    els.overlayBox.innerHTML =
      '<h2 class="win-title">' + (clean ? 'Perfect!' : 'Solved!') + '</h2>' +
      '<div class="big">' + P.formatTime(sec) + '</div>' +
      '<p>' + S.rows + '×' + S.cols + ' · ' + DIFF_LABEL[S.difficulty] +
      (clean ? '' : ' · ' + S.hintsUsed + (S.hintsUsed === 1 ? ' hint' : ' hints') + ' used (no best time)') +
      '</p><div class="row">' +
      '<button class="btn primary" data-act="new">Start over</button>' +
      '<button class="btn" data-act="close">View board</button></div>';
    SES.afterWin(sec, S.hintsUsed);
    var st = S;
    var reveal = function () { if (S === st && S.solved) els.overlay.hidden = false; };
    if (Fx) Fx.win([{ el: els.board, d: 0 }], reveal);
    else reveal();
  }

  /* ------------------------------------------------------------------ kaplama */

  function showOverlay(html) {
    els.overlayBox.innerHTML = html;
    els.overlay.hidden = false;
  }
  function hideOverlay() { els.overlay.hidden = true; }


  function togglePause() {
    if (!S || S.solved) return;
    if (clock.running) {
      clock.pause();
      showOverlay('<h2>Paused</h2><p>Timer stopped.</p><div class="row">' +
        '<button class="btn primary" data-act="resume">Resume</button>' + soundBtn() + '</div>');
      pauseIcon('play'); els.pause.title = 'Resume';
    } else {
      clock.start();
      hideOverlay();
      pauseIcon('pause'); els.pause.title = 'Pause';
    }
    saveState();
  }

  /* ------------------------------------------------------------------ yeni oyun */

  function startNew(rows, difficulty) {
    if (genTimer) { clearTimeout(genTimer); genTimer = null; }
    clock.reset(0);
    pauseIcon('pause'); els.pause.title = 'Pause';
    showOverlay('<div class="spinner"></div><p>Preparing puzzle…</p>');

    genTimer = setTimeout(function () {
      genTimer = null;
      SES.seed();
      /* Kampanya seviyeleri hazır: üretici yalnızca günlük görevde ve
         seviye dosyası eksikse çalışır (bkz. assets/js/leveldata.js). */
      var hazir = SES.mode === 'campaign' ? LevelData.get(SES.gameId, SES.level) : null;
      var puzzle = hazir || Core.generate(rows, difficulty);
      puzzle.difficulty = difficulty;
      S = makeState(puzzle);
      buildBoard();
      hideOverlay();
      render();
      saveState();
    }, 30);
  }

  /* 🗑️ düğmesi. Eskiden doğrudan restart()'ı çağırıyordu: tahta, geri alma geçmişi,
     süre ve ipuçları birlikte siliniyordu ve yanlışlıkla basılınca geri dönüş yoktu
     (2026-12-19, Galaxy A16'da kullanıcı yaşadı). Artık sıradan bir hamle: önce
     geçmişe yazılır, yalnızca oyuncunun girdileri temizlenir, ↶ ile geri gelir.
     Süre ve ipucuyla açılmış hücreler yerinde kalır — sil + geri al ile süreyi
     sıfırlayıp en iyi süreye hile yapılamasın. Çözülmüş tahtada tam sıfırlama. */
  function clearBoard() {
    if (!S) return;
    if (S.solved) { restart(); return; }
    Hints.cancel();
    sfx('clear');
    pushHistory();
    for (var e = 0; e < S.edges.length; e++) if (!S.locked[e]) S.edges[e] = 0;
    render();
    saveState();
  }

  function restart() {
    if (!S) return;
    Hints.cancel();
    S.edges = new Int8Array(S.topo.nE);
    S.locked = new Uint8Array(S.topo.nE);
    S.hintsUsed = 0;
    S.solved = false;
    S.history.length = 0; S.future.length = 0;
    clock.reset(0);
    pauseIcon('pause'); els.pause.title = 'Pause';
    hideOverlay();
    render();
    saveState();
  }

  /* -------------------------------------------------------------------- olaylar */

  els.board.addEventListener('click', function (ev) {
    var hit = ev.target.closest('.hit');
    if (!hit || !S) return;
    var e = Number(hit.dataset.edge);
    if (Hints.arming()) { Hints.tryTarget(e); return; }
    cycleEdge(e, Dir.value());
  });

  els.board.addEventListener('contextmenu', function (ev) {
    var hit = ev.target.closest('.hit');
    if (!hit || !S) return;
    ev.preventDefault();
    cycleEdge(Number(hit.dataset.edge), -Dir.value());
  });

  els.overlay.addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    var act = b.dataset.act;
    if (act === 'new') startNew(SES.size, SES.difficulty);
    else if (act === 'close') hideOverlay();
    else if (act === 'resume') togglePause();
  });

  els.restart.addEventListener('click', clearBoard);
  els.undo.addEventListener('click', undo);
  els.redo.addEventListener('click', redo);
  els.clearX.addEventListener('click', clearCrosses);
  els.pause.addEventListener('click', togglePause);

  document.addEventListener('keydown', function (ev) {
    if (!S) return;
    if (ev.target.tagName === 'SELECT' || ev.target.tagName === 'INPUT') return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); undo(); }
    else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'y') { ev.preventDefault(); redo(); }
  });

  /* ------------------------------------------------- ipucu dükkânı ve kurallar */

  Hints.mount(el('hint-shop'), {
    playable: function () { return !!S && !S.solved; },
    revealRandom: hintRandom,
    status: hintStatus,
    revealAt: revealEdge,
    after: function () { render(); }
  });
  Rules.mount('slitherlink', el('info'));
  Dir.mount(els.dir);
  P.wallet.mountBadge(el('coin-badge'));

  /* --------------------------------------------------------------------- açılış */

  if (restoreState()) {
    buildBoard();
    render();
    if (!S.solved && clock.elapsed > 0) {
      showOverlay('<h2>Welcome back</h2><p>' + S.rows + '×' + S.cols + ' · ' +
        DIFF_LABEL[S.difficulty] + ' puzzle in progress.</p><div class="row">' +
        '<button class="btn primary" data-act="resume">Resume</button>' +
        '<button class="btn" data-act="new">Start over</button></div>');
      pauseIcon('play'); els.pause.title = 'Resume';
    }
  } else {
    startNew(SES.size, SES.difficulty);
  }
})();
