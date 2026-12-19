/* Hashiwokakero — arayüz ve oyun döngüsü. Tahta SVG olarak çizilir. */
(function () {
  'use strict';

  var P = window.Pazuru;
  var Core = window.HashiCore;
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

  var STATE_KEY = 'hashiwokakero.state' + SES.suffix;
  var DIFF_LABEL = { kolay: 'Easy', orta: 'Medium', zor: 'Hard' };

  var U = 46;     // hücre adımı (viewBox birimi)
  var PAD = 22;
  var R = 15;     // ada yarıçapı
  var OFFSET = 4; // çift köprüde çizgiler arası mesafe

  var els = {
    board: el('board'), overlay: el('overlay'), overlayBox: el('overlay-box'),
    timer: el('timer'), left: el('left'), hints: el('hints'), best: el('best'),
    undo: el('undo'), redo: el('redo'),
    pause: el('pause'), info: el('info'),
    restart: el('restart'), dir: el('dir')
  };

  var S = null;
  var gfx = { lines: [], hits: [], isles: [], degs: [] };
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
    var topo = Core.buildTopology(puzzle.n, puzzle.islands);
    return {
      n: puzzle.n, difficulty: puzzle.difficulty,
      islands: puzzle.islands.map(function (i) { return { r: i.r, c: i.c, deg: i.deg }; }),
      topo: topo,
      solution: puzzle.solution.slice(),
      values: new Int8Array(topo.edges.length),
      locked: new Uint8Array(topo.edges.length),
      hintsUsed: 0, solved: false,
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
      solved: S.solved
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
    clock.reset(d.elapsed || 0);
    return true;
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

    /* Paspas (R2-G16): öbür tahtalardaki zeminin SVG karşılığı. Bu tahtada hücre
       yok — noktalar/adalar ve çizgiler var — o yüzden "karo" uygulanmadı; yalnızca
       viewBox'ın tamamını kaplayan yuvarlak köşeli bir zemin. SVG sahneyi oranını
       koruyarak doldurduğu için zemin tam tahtanın göründüğü alana oturur ve
       ölçüye bir şey eklemez. En arkada çizilir, dokunuşu yutmaz. */
    b.appendChild(svg('rect', {
      'class': 'mat', x: 0, y: 0, width: n * U + 2 * PAD, height: n * U + 2 * PAD, rx: 16, ry: 16
    }));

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

      /* Köprü şeridinin dokunma kalınlığı. Adalar U=46 birim arayla durduğu için
         paralel köprüler çakışmıyor; kesişen köprüler zaten üst üste biniyor ve
         kalınlığı daha fazla büyütmek kesişimde yanlış köprüyü seçtiriyor. 26,
         parmağa yetecek en büyük güvenli değer. */
      var thick = 26;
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
      gfx.hits[ei].style.cursor = (S.locked[ei] || S.solved) ? 'default' : 'pointer';
    });

    S.islands.forEach(function (isl, i) {
      var cls = '';
      if (deg[i] > isl.deg) cls = ' over';
      else if (deg[i] === isl.deg) cls = ' done';
      else remaining++;
      gfx.isles[i].setAttribute('class', 'isle' + cls);
      gfx.degs[i].setAttribute('class', 'deg' + cls);
    });

    els.undo.disabled = S.history.length === 0;
    els.redo.disabled = S.future.length === 0;

    var lock = S.solved;
    els.restart.disabled = false;
    Hints.render();
    els.pause.disabled = lock;
    els.board.classList.toggle('solved', lock);

    /* Ölçüm: doymuş ada sayısı; kesişen köprü + aşılmış ada sayısı.
       groups: doymuş adaların dairesi — yeni doyan adanın kenarı nabız atar. */
    var doneIsles = 0, overIsles = 0, groups = {};
    for (var q = 0; q < S.islands.length; q++) {
      if (deg[q] === S.islands[q].deg) { doneIsles++; groups[q] = [gfx.isles[q]]; }
      else if (deg[q] > S.islands[q].deg) overIsles++;
    }
    fxLast = { done: doneIsles, bad: Object.keys(cross).length + overIsles, groups: groups };

    if (!lock && isWin()) win();
  }

  /* ----------------------------------------------------------------- eylemler */

  function pushHistory() {
    S.history.push(Int8Array.from(S.values));
    if (S.history.length > 300) S.history.shift();
    S.future.length = 0;
  }

  function cycleEdge(ei, dir) {
    if (S.solved || S.locked[ei]) return;
    var before = fxLast;
    pushHistory();
    S.values[ei] = (S.values[ei] + (dir > 0 ? 1 : 2)) % 3;
    if (!clock.running) clock.start();
    render();
    saveState();
    var v = S.values[ei];
    if (Fx) {
      // Çift köprüde iki çizginin ikisi de belirir.
      Fx.feedback({ before: before, after: fxLast, solved: S.solved,
        sound: v ? 'bridge' : 'unbridge', opt: { n: v },
        el: v === 1 ? gfx.lines[ei].single : (v === 2 ? gfx.lines[ei].pair : null), svg: true });
    }
  }

  function undo() {
    if (!S.history.length) return;
    sfx('undo');
    S.future.push(Int8Array.from(S.values));
    S.values = S.history.pop();
    render(); saveState();
  }

  function redo() {
    if (!S.future.length) return;
    sfx('redo');
    S.history.push(Int8Array.from(S.values));
    S.values = S.future.pop();
    render(); saveState();
  }



  /* --------------------------------------------------- ipucu kancaları (coin) */

  function wrongEdges() {
    var out = [];
    for (var e = 0; e < S.topo.edges.length; e++) {
      if (!S.locked[e] && S.values[e] !== S.solution[e]) out.push(e);
    }
    return out;
  }

  function revealEdge(e) {
    if (e < 0 || e >= S.topo.edges.length || S.locked[e] || S.values[e] === S.solution[e]) return false;
    pushHistory();
    S.values[e] = S.solution[e];
    S.locked[e] = 1;
    S.hintsUsed++;
    if (!clock.running) clock.start();
    render();
    saveState();
    /* Odak: açılan köprü; köprüsüz çıktıysa (doğrusu "köprü yok") iki uçtaki ada. */
    var ln = gfx.lines[e], ed = S.topo.edges[e];
    Hints.focus(S.values[e] === 1 ? [ln.single] : (S.values[e] === 2 ? ln.pair : [gfx.isles[ed.a], gfx.isles[ed.b]]));
    return true;
  }

  function hintRandom() {
    var pool = wrongEdges();
    if (!pool.length) return false;
    return revealEdge(pool[Math.floor(Math.random() * pool.length)]);
  }

  function hintStatus() {
    var correct = 0, wrong = 0, left = 0;
    for (var e = 0; e < S.topo.edges.length; e++) {
      if (!S.values[e] && !S.solution[e]) { correct++; continue; }
      if (!S.values[e]) { left++; continue; }
      if (S.values[e] === S.solution[e]) correct++; else wrong++;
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
      '<p>' + S.n + '×' + S.n + ' · ' + DIFF_LABEL[S.difficulty] +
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

  function startNew(n, difficulty) {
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
      var puzzle = hazir || Core.generate(n, difficulty);
      if (!puzzle) {
        showOverlay('<h2>Couldn’t generate</h2><p>No puzzle found for these settings, try again.</p>' +
          '<div class="row"><button class="btn primary" data-act="new">Retry</button></div>');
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
    for (var e = 0; e < S.values.length; e++) if (!S.locked[e]) S.values[e] = 0;
    render();
    saveState();
  }

  function restart() {
    if (!S) return;
    Hints.cancel();
    S.values = new Int8Array(S.topo.edges.length);
    S.locked = new Uint8Array(S.topo.edges.length);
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
  Rules.mount('hashiwokakero', el('info'));
  Dir.mount(els.dir);
  P.wallet.mountBadge(el('coin-badge'));

  /* --------------------------------------------------------------------- açılış */

  if (restoreState()) {
    buildBoard();
    render();
    if (!S.solved && clock.elapsed > 0) {
      showOverlay('<h2>Welcome back</h2><p>' + S.n + '×' + S.n + ' · ' +
        DIFF_LABEL[S.difficulty] + ' puzzle in progress.</p><div class="row">' +
        '<button class="btn primary" data-act="resume">Resume</button>' +
        '<button class="btn" data-act="new">Start over</button></div>');
      pauseIcon('play'); els.pause.title = 'Resume';
    }
  } else {
    startNew(SES.size, SES.difficulty);
  }
})();
