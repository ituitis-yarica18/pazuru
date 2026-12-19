/* Futoshiki — arayüz ve oyun döngüsü. */
(function () {
  'use strict';

  var P = window.Pazuru;
  var Core = window.FutoshikiCore;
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

  var STATE_KEY = 'futoshiki.state' + SES.suffix;
  var DIFF_LABEL = { kolay: 'Easy', orta: 'Medium', zor: 'Hard' };

  var els = {
    board: el('board'), overlay: el('overlay'), overlayBox: el('overlay-box'),
    timer: el('timer'), left: el('left'), hints: el('hints'), best: el('best'),
    noteMode: el('note-mode'), undo: el('undo'), redo: el('redo'),
    pause: el('pause'), info: el('info'),
    restart: el('restart')
  };

  /** Oyun durumu. values/notes kullanıcı girdisi, diğerleri bulmacadan gelir. */
  var S = null;
  var cellEls = [];
  var signEls = [];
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
      hintsUsed: S.hintsUsed, elapsed: clock.elapsed, solved: S.solved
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
    clock.reset(d.elapsed || 0);
    return true;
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

    sizeBoard();
  }

  /**
   * Tahta hem genişliğe hem yüksekliğe göre ölçülür: sayfa tek ekrana sığdığı için
   * dar bir telefonda sınırlayan boyut genellikle yüksekliktir. Izgara n hücre ve
   * aralarında (n−1) işaret sütunu taşır, işaret sütunu hücrenin 0,42 katıdır.
   */
  function sizeBoard() {
    if (!S) return;
    var n = S.n;
    var stage = els.board.parentElement;
    var w = stage.clientWidth || 320;
    var h = stage.clientHeight || w;
    var span = n + (n - 1) * 0.42;
    /* RAHAT-DOKUNMA TABANI YOK — bilerek. Burada bir alt sınır (28/24/22 px)
       vardı ve sahneye sığmayan tahtayı zorla büyütüyordu; .board-stage
       `overflow: hidden` taşıdığı için taşan ALT SIRALAR sessizce kırpılıyor,
       bulmaca oynanamaz hâle geliyordu. 360×640 gibi kısa ekranlarda gerçekten
       oluyordu ve fit.mjs bunu görmüyordu: sayfa kaydırması oluşmuyor, kırpma
       sahnenin içinde kalıyor. Küçük ama tamamı görünen bir tahta, büyük ama
       yarısı kesik olandan iyidir. 8 px'lik sınır yalnızca ölçüm oturmadan
       çizilirse sıfır boy çıkmasın diye; resize'da yeniden hesaplanıyor. */
    // işaret sütunları hücre gibi ölçekleniyor; paspas ve iç kenar sabit (tileFit
    // ile aynı ölçüler: 6 px paspas + 3 px iç kenar, iki yanda)
    var frame = 2 * (6 + 3) + 2;
    var cell = Math.max(8, Math.min(96, (Math.min(w, h) - frame) / span));
    cell = Math.floor(cell * 10) / 10;
    els.board.style.setProperty('--cell', cell + 'px');
    els.board.style.setProperty('--sign', (Math.floor(cell * 4.2) / 10) + 'px');
    els.board.style.setProperty('--gap', '3px');
    els.board.style.setProperty('--mat', '6px');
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
    NumInput.refresh();          // tahta boyutu değiştiyse tuşları güncelle
    var n = S.n;
    var bad = conflicts();
    var selVal = S.selected >= 0 ? valueAt(S.selected) : 0;
    var selR = S.selected >= 0 ? (S.selected / n) | 0 : -1;
    var selC = S.selected >= 0 ? S.selected % n : -1;
    var filled = 0;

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
      ce.root.className = cls;

      ce.num.textContent = v ? String(v) : '';
      if (v) filled++;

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

    els.undo.disabled = S.history.length === 0;
    els.redo.disabled = S.future.length === 0;

    var lock = S.solved;
    els.restart.disabled = false;
    Hints.render();
    els.pause.disabled = lock;

    /* Ölçüm: tamamen dolu ve hatasız satır + sütun; hatalı hücre + işaret.
       groups: tamamlanmış satır/sütunların hücreleri — yeni tamamlanan parıldar. */
    var doneLines = 0, groups = {};
    for (var a = 0; a < n; a++) {
      var rowOk = true, colOk = true, rowEls = [], colEls = [];
      for (var b = 0; b < n; b++) {
        var ri = a * n + b, ci = b * n + a;
        if (!valueAt(ri) || bad.cells[ri]) rowOk = false;
        if (!valueAt(ci) || bad.cells[ci]) colOk = false;
        rowEls.push(cellEls[ri].root);
        colEls.push(cellEls[ci].root);
      }
      if (rowOk) { doneLines++; groups['r' + a] = rowEls; }
      if (colOk) { doneLines++; groups['c' + a] = colEls; }
    }
    fxLast = { done: doneLines, bad: Object.keys(bad.cells).length + Object.keys(bad.signs).length, groups: groups };

    if (!lock && filled === n * n && Object.keys(bad.cells).length === 0) win();
  }

  /* ----------------------------------------------------------------- eylemler */

  function pushHistory() {
    S.history.push({ values: S.values.slice(), notes: S.notes.slice() });
    if (S.history.length > 200) S.history.shift();
    S.future.length = 0;
  }

  function editable(i) {
    return i >= 0 && !S.givens[i] && !S.revealed[i] && !S.solved;
  }

  function place(i, v) {
    if (!editable(i)) return;
    var before = fxLast;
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

  /** Henüz doğru olmayan hücreler — ipuçlarının hedefi. */
  function wrongCells() {
    var out = [];
    for (var i = 0; i < S.n * S.n; i++) {
      if (!S.givens[i] && !S.revealed[i] && S.values[i] !== S.solution[i]) out.push(i);
    }
    return out;
  }

  function revealCell(i) {
    if (i < 0 || S.givens[i] || S.revealed[i] || S.values[i] === S.solution[i]) return false;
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
    for (var i = 0; i < S.n * S.n; i++) {
      if (S.givens[i]) continue;
      if (!S.values[i]) left++;
      else if (S.values[i] === S.solution[i]) correct++;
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
    /* Kart gizliyken yazılır; önce tahta dalgası (PazuruFx.win), ~0,5–0,85 sn
       sonra kart + konfeti. afterWin kutuyu moda göre yeniden yazıp kazanma
       sesini çalar. Dalga sürerken 🗑️ ile tahta sıfırlanırsa kart açılmaz. */
    els.overlay.hidden = true;
    els.overlayBox.innerHTML =
      '<h2 class="win-title">' + (clean ? 'Perfect!' : 'Solved!') + '</h2>' +
      '<div class="big">' + P.formatTime(sec) + '</div>' +
      '<p>' + S.n + '×' + S.n + ' · ' + DIFF_LABEL[S.difficulty] +
      (clean ? '' : ' · ' + S.hintsUsed + (S.hintsUsed === 1 ? ' hint' : ' hints') + ' used (no best time)') +
      '</p>' +
      '<div class="row">' +
      '<button class="btn primary" data-act="new">Start over</button>' +
      '<button class="btn" data-act="close">View board</button>' +
      '</div>';
    SES.afterWin(sec, S.hintsUsed);
    var st = S;
    var reveal = function () { if (S === st && S.solved) els.overlay.hidden = false; };
    if (Fx) Fx.win(cellEls.map(function (ce, i) { return { el: ce.root, d: ((i / S.n) | 0) + i % S.n }; }), reveal);
    else reveal();
  }

  /* ------------------------------------------------------------------ kaplama */

  function showOverlay(html) {
    els.overlayBox.innerHTML = html;
    els.overlay.hidden = false;
  }
  function hideOverlay() { els.overlay.hidden = true; }


  function togglePause() {
    if (S.solved) return;
    if (clock.running) {
      clock.pause();
      showOverlay('<h2>Paused</h2><p>Timer stopped.</p><div class="row"><button class="btn primary" data-act="resume">Resume</button>' + soundBtn() + '</div>');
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
    showOverlay('<div class="spinner"></div><p>Preparing puzzle…</p>');
    clock.reset(0);
    pauseIcon('pause'); els.pause.title = 'Pause';
    // Üretim senkron; arayüzün "hazırlanıyor" halini çizebilmesi için bir tur bekletiyoruz.
    setTimeout(function () {
      SES.seed();
      /* Kampanya seviyeleri hazır: üretici yalnızca günlük görevde ve
         seviye dosyası eksikse çalışır (bkz. assets/js/leveldata.js). */
      var hazir = SES.mode === 'campaign' ? LevelData.get(SES.gameId, SES.level) : null;
      var puzzle = hazir || Core.generate(n, difficulty);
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
    for (var i = 0; i < S.values.length; i++) {
      S.notes[i] = 0;
      if (!S.revealed[i] && !S.givens[i]) S.values[i] = 0;
    }
    render();
    saveState();
  }

  function restart() {
    if (!S) return;
    Hints.cancel();
    S.values = new Array(S.n * S.n).fill(0);
    S.notes = new Array(S.n * S.n).fill(0);
    S.revealed = new Array(S.n * S.n).fill(false);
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
    var cell = e.target.closest('.cell');
    if (!cell || !S) return;
    var idx = Number(cell.dataset.index);
    // "Seçili yeri göster" açıkken tıklama hedef seçimidir, seçim değil.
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

  /* ------------------------------------------------- ipucu dükkânı ve kurallar */

  Hints.mount(el('hint-shop'), {
    playable: function () { return !!S && !S.solved; },
    revealRandom: hintRandom,
    status: hintStatus,
    revealAt: revealCell,
    after: function () { render(); }
  });
  Rules.mount('futoshiki', el('info'));
  P.wallet.mountBadge(el('coin-badge'));

  // Tuş takımı yok; telefonda rakamlar cihazın kendi klavyesinden geliyor.
  NumInput.mount({
    host: el('numpad'),
    max: function () { return S ? S.n : 9; },
    enabled: function () { return !!S && !S.solved && S.selected >= 0; },
    onDigit: function (d) { place(S.selected, d); }
  });

  /* --------------------------------------------------------------------- açılış */

  if (restoreState()) {
    buildBoard();
    render();
    if (!S.solved && clock.elapsed > 0) {
      showOverlay('<h2>Welcome back</h2><p>' + S.n + '×' + S.n + ' · ' + DIFF_LABEL[S.difficulty] +
        ' puzzle in progress.</p><div class="row">' +
        '<button class="btn primary" data-act="resume">Resume</button>' +
        '<button class="btn" data-act="new">Start over</button></div>');
      pauseIcon('play'); els.pause.title = 'Resume';
    }
  } else {
    startNew(SES.size, SES.difficulty);
  }
})();
