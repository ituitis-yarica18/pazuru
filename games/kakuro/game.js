/* Kakuro — arayüz ve oyun döngüsü. */
(function () {
  'use strict';

  var P = window.Pazuru;
  var Core = window.KakuroCore;
  var el = P.el;
  var Hints = window.PazuruHints;
  var Rules = window.PazuruRules;
  var LevelData = window.PazuruLevelData;
  var NumInput = window.PazuruNumInput;

  // Kampanya / günlük görev oturumu. Serbest oyunda hepsi etkisiz kalır.
  var SES = P.session || {
    active: false, suffix: '',
    seed: function () {}, afterWin: function () {}
  };
  // Oturum yoksa session.js zaten yönlendirme ekranını bastı; tahtayı kurmaya kalkma.
  if (!SES.active) return;

  var STATE_KEY = 'kakuro.state' + SES.suffix;
  var DIFF_LABEL = { kolay: 'Easy', orta: 'Medium', zor: 'Hard' };

  var els = {
    board: el('board'), overlay: el('overlay'), overlayBox: el('overlay-box'),
    timer: el('timer'), left: el('left'), hints: el('hints'), best: el('best'),
    noteMode: el('note-mode'), undo: el('undo'), redo: el('redo'),
    pause: el('pause'), info: el('info'),
    restart: el('restart')
  };

  var S = null;          // oyun durumu
  var cellEls = [];      // hücre başına DOM referansları
  var clueEls = [];      // blok (run) başına ipucu <span>
  var genTimer = null;   // sürmekte olan üretim döngüsü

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
      solved: false,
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
      solved: S.solved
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
    clock.reset(d.elapsed || 0);
    return true;
  }


  /* --------------------------------------------------------------- tahta kurma */

  function buildBoard() {
    var rows = S.rows, cols = S.cols;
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

    sizeBoard();
  }

  /**
   * Tahta hem genişliğe hem yüksekliğe göre ölçülür: sayfa tek ekrana sığdığı için
   * dar bir telefonda sınırlayan boyut genellikle yüksekliktir. Izgara kare değil,
   * bu yüzden iki eksen ayrı hesaplanıp küçük olan alınır (aradaki 1px boşluklar dahil).
   */
  function sizeBoard() {
    if (!S) return;
    var stage = els.board.parentElement;
    var w = stage.clientWidth || 320;
    var h = stage.clientHeight || w;
    // karo boşluğu ve paspas tileFit'te sayılıyor; 2 px yuvarlama payı
    var fit = P.tileFit(w - 2, S.cols, h - 2, S.rows);
    /* RAHAT-DOKUNMA TABANI YOK — bilerek. Burada bir alt sınır (28/24/22 px)
       vardı ve sahneye sığmayan tahtayı zorla büyütüyordu; .board-stage
       `overflow: hidden` taşıdığı için taşan ALT SIRALAR sessizce kırpılıyor,
       bulmaca oynanamaz hâle geliyordu. 360×640 gibi kısa ekranlarda gerçekten
       oluyordu ve fit.mjs bunu görmüyordu: sayfa kaydırması oluşmuyor, kırpma
       sahnenin içinde kalıyor. Küçük ama tamamı görünen bir tahta, büyük ama
       yarısı kesik olandan iyidir. 8 px'lik sınır yalnızca ölçüm oturmadan
       çizilirse sıfır boy çıkmasın diye; resize'da yeniden hesaplanıyor. */
    var cell = Math.max(8, Math.min(72, fit.cell));
    fit.apply(els.board, cell);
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
    NumInput.refresh();          // tahta boyutu değiştiyse tuşları güncelle
    var bad = conflicts();
    var selVal = S.selected >= 0 ? valueAt(S.selected) : 0;
    var peers = {};
    if (S.selected >= 0 && S.cellRuns[S.selected]) {
      S.cellRuns[S.selected].forEach(function (ri) {
        S.runs[ri].cells.forEach(function (idx) { peers[idx] = true; });
      });
    }

    var filled = 0;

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
      ce.root.className = cls;

      ce.num.textContent = v ? String(v) : '';
      if (v) filled++;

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

    els.undo.disabled = S.history.length === 0;
    els.redo.disabled = S.future.length === 0;

    var lock = S.solved;
    els.restart.disabled = false;
    Hints.render();
    els.pause.disabled = lock;


    /* Ölçüm: tamamen dolu, ihlalsiz blok sayısı ve hatalı hücre sayısı.
       groups: tamamlanmış blokların hücreleri — yeni tamamlanan blok parıldar. */
    var doneRuns = 0, groups = {};
    S.runs.forEach(function (run, ri) {
      if (bad.runs[ri]) return;
      for (var q = 0; q < run.cells.length; q++) {
        if (!valueAt(run.cells[q]) || bad.cells[run.cells[q]]) return;
      }
      doneRuns++;
      groups[ri] = run.cells.map(function (idx) { return cellEls[idx].root; });
    });
    fxLast = { done: doneRuns, bad: Object.keys(bad.cells).length, groups: groups };

    if (!lock && filled === S.whites.length && Object.keys(bad.cells).length === 0) win();
  }

  /* ----------------------------------------------------------------- eylemler */

  function pushHistory() {
    S.history.push({ values: S.values.slice(), notes: S.notes.slice() });
    if (S.history.length > 200) S.history.shift();
    S.future.length = 0;
  }

  function editable(i) {
    return i >= 0 && S.cells[i] && !S.revealed[i] && !S.solved;
  }

  function place(i, v) {
    if (!editable(i)) return;
    var before = fxLast;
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
    if (!clock.running && !S.solved) clock.start();
    render();
    saveState();
    /* Silme (0 ya da aynı rakama yeniden basmak) "erase", not modunda ince
       "note", yoksa rakamın perdesi. Kazanma olduysa feedback susar. */
    var sound = v === 0 ? 'erase' : (S.noteMode ? 'note' : (S.values[i] ? 'place' : 'erase'));
    if (Fx) {
      Fx.feedback({ before: before, after: fxLast, solved: S.solved, sound: sound,
        opt: { digit: v }, el: cellEls[i].root });
    }
  }

  function undo() {
    if (!S.history.length) return;
    sfx('undo');
    S.future.push({ values: S.values.slice(), notes: S.notes.slice() });
    var prev = S.history.pop();
    S.values = prev.values; S.notes = prev.notes;
    render(); saveState();
  }

  function redo() {
    if (!S.future.length) return;
    sfx('redo');
    S.history.push({ values: S.values.slice(), notes: S.notes.slice() });
    var next = S.future.pop();
    S.values = next.values; S.notes = next.notes;
    render(); saveState();
  }



  /* --------------------------------------------------- ipucu kancaları (coin) */

  function wrongCells() {
    return S.whites.filter(function (i) {
      return !S.revealed[i] && S.values[i] !== S.solution[i];
    });
  }

  function revealCell(i) {
    if (i < 0 || !S.cells[i] || S.revealed[i] || S.values[i] === S.solution[i]) return false;
    pushHistory();
    S.values[i] = S.solution[i];
    S.notes[i] = 0;
    S.revealed[i] = true;
    S.hintsUsed++;
    S.selected = i;
    if (!clock.running) clock.start();
    render();
    saveState();
    Hints.focus(cellEls[i].root);
    return true;
  }

  function hintRandom() {
    var pool = wrongCells();
    if (!pool.length) return false;
    return revealCell(pool[Math.floor(Math.random() * pool.length)]);
  }

  function hintStatus() {
    var correct = 0, wrong = 0, left = 0;
    S.whites.forEach(function (i) {
      if (!S.values[i]) left++;
      else if (S.values[i] === S.solution[i]) correct++;
      else wrong++;
    });
    return { correct: correct, wrong: wrong, left: left };
  }


  function win() {
    S.solved = true;
    clock.pause();
    var sec = clock.elapsed;
    var clean = S.hintsUsed === 0;
    saveState();
    /* Kart gizliyken yazılır; önce tahta dalgası (PazuruFx.win), ~0,5–0,85 sn
       sonra kart + konfeti. afterWin kutuyu moda göre yeniden yazıp kazanma
       sesini çalar. Dalga sürerken 🗑️ ile tahta sıfırlanırsa kart açılmaz. */
    els.overlay.hidden = true;
    els.overlayBox.innerHTML =
      '<h2 class="win-title">' + (clean ? 'Perfect!' : 'Solved!') + '</h2>' +
      '<div class="big">' + P.formatTime(sec) + '</div>' +
      '<p>' + S.rows + '×' + S.cols + ' · ' + DIFF_LABEL[S.difficulty] +
      (clean ? '' : ' · ' + S.hintsUsed + (S.hintsUsed === 1 ? ' hint' : ' hints') + ' used (no best time)') +
      '</p>' +
      '<div class="row">' +
      '<button class="btn primary" data-act="new">Start over</button>' +
      '<button class="btn" data-act="close">View board</button></div>';
    SES.afterWin(sec, S.hintsUsed);
    var st = S;
    var reveal = function () { if (S === st && S.solved) els.overlay.hidden = false; };
    if (Fx) Fx.win(S.whites.map(function (i) { return { el: cellEls[i].root, d: ((i / S.cols) | 0) + i % S.cols }; }), reveal);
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

  /**
   * Üretim büyük ızgaralarda saniyeler sürebiliyor; sekmeyi dondurmamak için
   * çekirdeğin dilimli API'siyle 40 ms'lik parçalar hâlinde çalıştırılır.
   */
  function startNew(rows, difficulty) {
    if (genTimer) { clearTimeout(genTimer); genTimer = null; }
    clock.reset(0);
    pauseIcon('pause'); els.pause.title = 'Pause';

    SES.seed();

    /* Kampanya seviyesi hazır dosyadan geliyorsa üretim hiç başlamaz: dilimli
       üretim burada saniyeler sürebiliyordu, hazır tahta anında kuruluyor. */
    var hazir = SES.mode === 'campaign' ? LevelData.get(SES.gameId, SES.level) : null;
    if (hazir) {
      hazir.difficulty = difficulty;
      S = makeState(hazir);
      buildBoard();
      hideOverlay();
      render();
      saveState();
      return;
    }

    var job = Core.createJob(rows, difficulty);
    var started = Date.now();
    showOverlay('<div class="spinner"></div><p>Preparing puzzle…' +
      '<br><span id="gen-elapsed" style="font-size:12px"></span></p>');
    var elapsedEl = el('gen-elapsed');

    function step() {
      var puzzle = Core.tick(job, 40);
      var waited = Date.now() - started;

      // Oturum modunda erken pes etmek belirlenmiş bulmacayı değiştirirdi; eşik yüksek tutulur.
      if (!puzzle && waited > (SES.active ? 90000 : 12000)) {
        // Zorluk profiline uyan bulunamadı: tek çözümlü eldekiyle, o da yoksa küçük ızgarayla devam.
        puzzle = Core.settle(job) || Core.generate(8, 'kolay', 3000);
      }
      if (!puzzle) {
        if (elapsedEl && waited > 1200) elapsedEl.textContent = (waited / 1000).toFixed(1) + ' s';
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
    for (var i = 0; i < S.values.length; i++) {
      S.notes[i] = 0;
      if (!S.revealed[i]) S.values[i] = 0;
    }
    render();
    saveState();
  }

  function restart() {
    if (!S) return;
    Hints.cancel();
    var total = S.rows * S.cols;
    S.values = new Array(total).fill(0);
    S.notes = new Array(total).fill(0);
    S.revealed = new Array(total).fill(false);
    S.hintsUsed = 0;
    S.solved = false;
    S.history.length = 0; S.future.length = 0;
    S.selected = -1;
    clock.reset(0);
    pauseIcon('pause'); els.pause.title = 'Pause';
    hideOverlay();
    render();
    saveState();
  }

  /* -------------------------------------------------------------------- olaylar */

  els.board.addEventListener('click', function (e) {
    var cell = e.target.closest('.cell.white');
    if (!cell || !S) return;
    var idx = Number(cell.dataset.index);
    if (Hints.arming()) { Hints.tryTarget(idx); return; }
    S.selected = idx;
    render();
  });

  els.overlay.addEventListener('click', function (e) {
    var b = e.target.closest('button');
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

  /* ------------------------------------------------- ipucu dükkânı ve kurallar */

  Hints.mount(el('hint-shop'), {
    playable: function () { return !!S && !S.solved; },
    revealRandom: hintRandom,
    status: hintStatus,
    revealAt: revealCell,
    after: function () { render(); }
  });
  Rules.mount('kakuro', el('info'));
  P.wallet.mountBadge(el('coin-badge'));

  // Tuş takımı yok; telefonda rakamlar cihazın kendi klavyesinden geliyor.
  NumInput.mount({
    host: el('numpad'),
    max: function () { return 9; },
    enabled: function () { return !!S && !S.solved && S.selected >= 0; },
    onDigit: function (d) { place(S.selected, d); }
  });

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
