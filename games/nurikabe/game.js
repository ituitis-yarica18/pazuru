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

  var STATE_KEY = 'nurikabe.state' + SES.suffix;
  var DIFF_LABEL = { kolay: 'Easy', orta: 'Medium', zor: 'Hard' };

  var els = {
    board: el('board'), overlay: el('overlay'), overlayBox: el('overlay-box'),
    timer: el('timer'), sea: el('sea'), hints: el('hints'), best: el('best'),
    undo: el('undo'), redo: el('redo'), clearMarks: el('clear-marks'),
    pause: el('pause'), info: el('info'),
    restart: el('restart'), dir: el('dir')
  };

  var S = null;
  var cellEls = [];
  var genTimer = null;
  var drag = null;      // sürükleyerek boyama: uygulanacak durum
  var dragStep = 0;     // sürüklemede kaçıncı hücre: boyama sesi basamak basamak yükselir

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
    var size = puzzle.n * puzzle.n;
    return {
      n: puzzle.n, difficulty: puzzle.difficulty,
      clues: puzzle.clues.slice(),
      solution: puzzle.solution.slice(),       // 1 = ada, 0 = deniz
      marks: new Int8Array(size),
      locked: new Uint8Array(size),
      hintsUsed: 0, solved: false,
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
      solved: S.solved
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
    clock.reset(d.elapsed || 0);
    return true;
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

  /**
   * Tahta hem genişliğe hem yüksekliğe göre ölçülür: sayfa tek ekrana sığdığı için
   * dar bir telefonda sınırlayan boyut genellikle yüksekliktir. Hücreler arası
   * 1px boşluk ve kenarlık payı düşülür.
   */
  function sizeBoard() {
    if (!S) return;
    var stage = els.board.parentElement;
    var w = stage.clientWidth || 320;
    var h = stage.clientHeight || w;
    var avail = Math.min(w, h) - 2;      // karo boşluğu ve paspas tileFit'te
    /* RAHAT-DOKUNMA TABANI YOK — bilerek. Burada bir alt sınır (28/24/22 px)
       vardı ve sahneye sığmayan tahtayı zorla büyütüyordu; .board-stage
       `overflow: hidden` taşıdığı için taşan ALT SIRALAR sessizce kırpılıyor,
       bulmaca oynanamaz hâle geliyordu. 360×640 gibi kısa ekranlarda gerçekten
       oluyordu ve fit.mjs bunu görmüyordu: sayfa kaydırması oluşmuyor, kırpma
       sahnenin içinde kalıyor. Küçük ama tamamı görünen bir tahta, büyük ama
       yarısı kesik olandan iyidir. 8 px'lik sınır yalnızca ölçüm oturmadan
       çizilirse sıfır boy çıkmasın diye; resize'da yeniden hesaplanıyor. */
    var fit = P.tileFit(avail, S.n);
    var cell = Math.max(8, Math.min(88, fit.cell));
    fit.apply(els.board, cell);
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
  /**
   * Ana denizden kesin olarak kopmuş deniz parçaları.
   *
   * Bir parça yalnızca KAPALIYSA işaretlenir: çevresinde boyanmamış hücre kalmamış,
   * yani artık hiçbir hamleyle başka denize bağlanamaz. Oyunun ortasında henüz
   * birleştirilmemiş parçalar bu yüzden sessiz kalır. Eskiden bu ihlal hiç
   * gösterilmiyordu: adalar doğru olunca bütün sayılar yeşil yanıyor, tahta bitmiş
   * görünüyor ama oyun bitmiyordu (2026-12-19, kullanıcı telefonda takıldı).
   *
   * En büyük parça (açık ya da kapalı) "ana deniz" sayılır ve işaretlenmez; diğer
   * her kapalı parça ihlaldir. İlk sürüm "açık parça varsa bütün kapalıları
   * işaretle" diyordu ve tek bir açık hücre yüzünden ana deniz de kırmızı oluyordu.
   */
  function cutOffSea() {
    var n = S.n, size = n * n, seen = new Uint8Array(size), comps = [];
    for (var s = 0; s < size; s++) {
      if (seen[s] || !isSea(s)) continue;
      var cells = [], open = false, stack = [s];
      seen[s] = 1;
      while (stack.length) {
        var i = stack.pop(), r = (i / n) | 0, c = i % n;
        cells.push(i);
        var nb = [];
        if (r > 0) nb.push(i - n);
        if (r < n - 1) nb.push(i + n);
        if (c > 0) nb.push(i - 1);
        if (c < n - 1) nb.push(i + 1);
        for (var k = 0; k < nb.length; k++) {
          var j = nb[k];
          if (isSea(j)) { if (!seen[j]) { seen[j] = 1; stack.push(j); } }
          else if (S.clues[j] === 0 && S.marks[j] === 0) open = true;   // hâlâ boyanabilir
        }
      }
      comps.push({ cells: cells, open: open });
    }

    var bad = {};
    if (comps.length < 2) return bad;
    var keep = comps.reduce(function (a, b) { return b.cells.length > a.cells.length ? b : a; });
    comps.forEach(function (x) {
      if (!x.open && x !== keep) x.cells.forEach(function (i) { bad[i] = true; });
    });
    return bad;
  }

  function violations() {
    var badCells = seaSquares(), badClues = {}, doneClues = {}, islands = {};
    var cut = cutOffSea();
    for (var ci in cut) if (cut.hasOwnProperty(ci)) badCells[ci] = true;

    whiteRegions().forEach(function (reg) {
      if (reg.clues.length === 0) {
        reg.cells.forEach(function (c) { badCells[c] = true; });      // ipuçsuz beyaz bölge
      } else if (reg.clues.length === 1) {
        var clue = reg.clues[0], want = S.clues[clue];
        if (reg.cells.length === want) { doneClues[clue] = true; islands[clue] = reg.cells; }
        else if (reg.cells.length < want) badClues[clue] = true;      // ada boğuldu
      }
      // 2+ ipuçlu bölge henüz ayrılmamış olabilir — sessiz geçilir
    });

    return { cells: badCells, clues: badClues, done: doneClues, islands: islands };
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
      d.className = cls;
    }

    els.undo.disabled = S.history.length === 0;
    els.redo.disabled = S.future.length === 0;

    var lock = S.solved;
    els.restart.disabled = false;
    Hints.render();
    els.pause.disabled = lock;
    els.clearMarks.disabled = lock;
    els.board.classList.toggle('solved', lock);

    /* Ölçüm: tamamlanmış ada sayısı; hatalı hücre + boğulmuş ada sayısı.
       groups: tamamlanmış adaların hücreleri — yeni tamamlanan ada parıldar.
       Anahtar ipucu hücresi + boyut: ada aynı ipucuyla başka biçimde yeniden
       tamamlanırsa da yeni sayılsın. */
    var groups = {};
    for (var ck in v.islands) {
      if (!v.islands.hasOwnProperty(ck)) continue;
      var isl = v.islands[ck].slice().sort(function (x, y) { return x - y; });
      groups[ck + ':' + isl.join(',')] = isl.map(function (c) { return cellEls[c]; });
    }
    fxLast = { done: Object.keys(v.done).length, bad: Object.keys(v.cells).length + Object.keys(v.clues).length, groups: groups };

    if (!lock && isWin()) win();
  }

  /* ----------------------------------------------------------------- eylemler */

  function pushHistory() {
    S.history.push(Int8Array.from(S.marks));
    if (S.history.length > 300) S.history.shift();
    S.future.length = 0;
  }

  function editable(i) {
    return S.clues[i] === 0 && !S.locked[i] && !S.solved;
  }

  /** Değişiklik olduysa true döner (sürüklemede ses basamağı buna bakar). */
  function setMark(i, value, isNewAction) {
    if (!editable(i) || S.marks[i] === value) return false;
    var before = fxLast;
    if (isNewAction) pushHistory();
    S.marks[i] = value;
    if (!clock.running) clock.start();
    render();
    saveState();
    if (Fx) {
      Fx.feedback({ before: before, after: fxLast, solved: S.solved,
        sound: value === 1 ? 'paint' : (value === 2 ? 'mark' : 'erase'),
        opt: { step: dragStep }, el: cellEls[i] });
    }
    return true;
  }

  function cycle(i, dir) {
    if (!editable(i)) return null;
    var next = (S.marks[i] + (dir > 0 ? 1 : 2)) % 3;
    setMark(i, next, true);
    return next;
  }

  function undo() {
    if (!S.history.length) return;
    sfx('undo');
    S.future.push(Int8Array.from(S.marks));
    S.marks = S.history.pop();
    render(); saveState();
  }

  function redo() {
    if (!S.future.length) return;
    sfx('redo');
    S.history.push(Int8Array.from(S.marks));
    S.marks = S.future.pop();
    render(); saveState();
  }

  function clearIslandMarks() {
    sfx('clear');
    pushHistory();
    for (var i = 0; i < S.marks.length; i++) if (S.marks[i] === 2 && !S.locked[i]) S.marks[i] = 0;
    render(); saveState();
  }



  /* --------------------------------------------------- ipucu kancaları (coin) */

  function wantMark(i) { return S.solution[i] === 0 ? 1 : 2; }   // 1 = deniz, 2 = ada

  function wrongCells() {
    var out = [];
    for (var i = 0; i < S.n * S.n; i++) {
      if (S.clues[i] > 0 || S.locked[i]) continue;
      if (S.marks[i] !== wantMark(i)) out.push(i);
    }
    return out;
  }

  function revealCell(i) {
    if (i < 0 || S.clues[i] > 0 || S.locked[i] || S.marks[i] === wantMark(i)) return false;
    pushHistory();
    S.marks[i] = wantMark(i);
    S.locked[i] = 1;
    S.hintsUsed++;
    if (!clock.running) clock.start();
    render();
    saveState();
    Hints.focus(cellEls[i]);
    return true;
  }

  function hintRandom() {
    var pool = wrongCells();
    if (!pool.length) return false;
    return revealCell(pool[Math.floor(Math.random() * pool.length)]);
  }

  function hintStatus() {
    var correct = 0, wrong = 0, left = 0;
    for (var i = 0; i < S.n * S.n; i++) {
      if (S.clues[i] > 0) continue;
      if (!S.marks[i]) left++;
      else if (S.marks[i] === wantMark(i)) correct++;
      else wrong++;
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
    if (Fx) Fx.win(cellEls.map(function (c, i) { return { el: c, d: ((i / S.n) | 0) + i % S.n }; }), reveal);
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
    for (var i = 0; i < S.marks.length; i++) if (!S.locked[i]) S.marks[i] = 0;
    render();
    saveState();
  }

  function restart() {
    if (!S) return;
    Hints.cancel();
    var size = S.n * S.n;
    S.marks = new Int8Array(size);
    S.locked = new Uint8Array(size);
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

  function cellFrom(el) {
    var t = el && el.closest ? el.closest('.cell') : null;
    return t ? Number(t.dataset.index) : -1;
  }

  /* Pointer olayları, fare değil: dokunmatikte tarayıcı mousedown/mouseover'ı
     yalnızca tek dokunuşta üretiyor, parmak kayarken hiç üretmiyor — sürükleyerek
     boyama telefonda çalışmıyordu (Galaxy A16'da görüldü). Dokunmada hedef ilk
     dokunulan hücreye kilitlendiği için kaydırılan hücre elementFromPoint ile
     bulunuyor. */
  els.board.addEventListener('pointerdown', function (ev) {
    if (!S || ev.button === 2) return;
    var i = cellFrom(ev.target);
    if (i < 0) return;
    ev.preventDefault();
    if (Hints.arming()) { Hints.tryTarget(i); return; }
    dragStep = 0;
    var next = cycle(i, Dir.value());
    if (next !== null) drag = next;          // sürüklerken aynı durumu uygula
  });

  els.board.addEventListener('pointermove', function (ev) {
    if (drag === null || !S) return;
    var i = cellFrom(document.elementFromPoint(ev.clientX, ev.clientY));
    // Geçmişe tek kayıt: sürüklemenin tamamı tek "geri al" adımı olsun.
    if (i >= 0) {
      var prev = dragStep;
      dragStep = Math.min(dragStep + 1, 7);
      if (!setMark(i, drag, false)) dragStep = prev;   // aynı hücrede kaydı: basamak artmaz
    }
  });

  document.addEventListener('pointerup', function () { drag = null; });
  document.addEventListener('pointercancel', function () { drag = null; });

  els.board.addEventListener('contextmenu', function (ev) {
    if (!S) return;
    var i = cellFrom(ev.target);     // ev değil ev.target: closest olay nesnesinde yok, sağ tık hiç çalışmıyordu
    if (i < 0) return;
    ev.preventDefault();
    dragStep = 0;
    cycle(i, -Dir.value());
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
  els.clearMarks.addEventListener('click', clearIslandMarks);
  els.pause.addEventListener('click', togglePause);

  document.addEventListener('keydown', function (ev) {
    if (!S) return;
    if (ev.target.tagName === 'SELECT' || ev.target.tagName === 'INPUT') return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') { ev.preventDefault(); undo(); }
    else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'y') { ev.preventDefault(); redo(); }
  });

  window.addEventListener('resize', sizeBoard);

  /* ------------------------------------------------- ipucu dükkânı ve kurallar */

  Hints.mount(el('hint-shop'), {
    playable: function () { return !!S && !S.solved; },
    revealRandom: hintRandom,
    status: hintStatus,
    revealAt: revealCell,
    after: function () { render(); }
  });
  Rules.mount('nurikabe', el('info'));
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
