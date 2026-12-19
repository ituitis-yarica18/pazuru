/* KenKen — arayüz ve oyun döngüsü. */
(function () {
  'use strict';

  var P = window.Pazuru;
  var Core = window.KenKenCore;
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

  var STATE_KEY = 'kenken.state' + SES.suffix;
  var DIFF_LABEL = { kolay: 'Easy', orta: 'Medium', zor: 'Hard' };
  var OP_SYMBOL = { '=': '', '+': '+', '-': '−', '*': '×', '/': '÷' };

  var els = {
    board: el('board'), overlay: el('overlay'), overlayBox: el('overlay-box'),
    timer: el('timer'), left: el('left'), hints: el('hints'), best: el('best'),
    noteMode: el('note-mode'), undo: el('undo'), redo: el('redo'),
    pause: el('pause'), info: el('info'),
    restart: el('restart')
  };

  var S = null;
  var cellEls = [];
  var labelEls = [];      // kafes başına etiket <span>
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
      solved: false,
      tint: newTint(),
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
      solved: S.solved, tint: S.tint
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
    if (typeof d.tint === 'number') S.tint = d.tint;
    clock.reset(d.elapsed || 0);
    return true;
  }


  /* --------------------------------------------------------------- tahta kurma */

  function buildBoard() {
    var n = S.n;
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
      // Kafes sınırları artık sınıfla değil paintCages()'in karo gölgeleriyle çiziliyor.
      var cls = 'cell';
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

    paintCages();
    sizeBoard();
  }

  /* ------------------------------------------------------- kafes renkleri

     Her kafes altı pastel tonundan birini alır (--b-tint-1…6, iki temada ayrı).
     Komşu iki kafes asla aynı tonu almaz: kafes komşuluğu düzlemsel bir graf,
     düzlemsel graflar 5-dejeneredir, yani "en küçük derece sona" sırasıyla
     açgözlü boyama 6 renge her zaman sığar (her kafes boyanırken en çok 5 komşusu
     önceden boyanmış olur). Serbest kalan tonlardan en az kullanılanı seçilir ki
     tahta tek renge yığılmasın.

     S.tint paletin sırasını karıştıran tohum. 🗑️ ve "baştan başla" onu yeniler:
     aynı bulmaca yeni renklerle açılır, tekrar oynamak tazelenir (R1-Ö20). */

  var TINTS = 6;

  function newTint() { return (Math.random() * 2147483647) | 0; }

  function cageTints(seed) {
    var n = S.n, m = S.cages.length;
    var adj = [], i, k;
    for (i = 0; i < m; i++) adj.push({});
    for (i = 0; i < n * n; i++) {
      var a = S.owner[i];
      if (i % n < n - 1 && S.owner[i + 1] !== a) { adj[a][S.owner[i + 1]] = 1; adj[S.owner[i + 1]][a] = 1; }
      if (i + n < n * n && S.owner[i + n] !== a) { adj[a][S.owner[i + n]] = 1; adj[S.owner[i + n]][a] = 1; }
    }

    // en küçük derece sona: her adımda kalan grafta derecesi en küçük kafes çıkarılır
    var deg = [], gone = [], order = [];
    for (i = 0; i < m; i++) { deg.push(Object.keys(adj[i]).length); gone.push(false); }
    for (var step = 0; step < m; step++) {
      var best = -1;
      for (i = 0; i < m; i++) if (!gone[i] && (best < 0 || deg[i] < deg[best])) best = i;
      gone[best] = true;
      order.push(best);
      for (k in adj[best]) if (!gone[k]) deg[k]--;
    }
    order.reverse();

    // tohumdan paletin karışık sırası (küçük bir LCG ile Fisher-Yates)
    var perm = [], x = seed >>> 0;
    for (i = 0; i < TINTS; i++) perm.push(i);
    for (i = TINTS - 1; i > 0; i--) {
      x = (x * 1103515245 + 12345) >>> 0;
      var j = x % (i + 1), t = perm[i];
      perm[i] = perm[j]; perm[j] = t;
    }

    var col = new Array(m), used = [];
    for (i = 0; i < m; i++) col[i] = -1;
    for (i = 0; i < TINTS; i++) used.push(0);
    order.forEach(function (ci) {
      var banned = {};
      for (var nb in adj[ci]) if (col[nb] >= 0) banned[col[nb]] = true;
      var pick = -1;
      for (var q = 0; q < TINTS; q++) {
        var cand = perm[q];
        if (banned[cand]) continue;
        if (pick < 0 || used[cand] < used[pick]) pick = cand;
      }
      if (pick < 0) pick = perm[0];          // düzlemsel grafta olmaz; yine de güvence
      col[ci] = pick;
      used[pick]++;
    });
    return col;
  }

  /* Her hücreye kafes tonu, köşe yuvarlaklığı ve "dikiş" gölgesi.
     Aynı kafesteki sağ/alt komşuya doğru hücrenin gölgesi tam --gap kadar
     kaydırılır ve aradaki boşluğu karonun koyulaşmış rengiyle doldurur (önce
     yarı saydam --b-seam, altında kafes tonu). Dört hücresi de aynı kafeste olan
     köşede çapraz gölge ortadaki küçük kareyi kapatır; yoksa kafesin içinde
     sınır rengi bir nokta kalırdı. Komşusuyla birleşen kenarın köşeleri sivri:
     yuvarlak kalsa dikişin uçlarında çentik açılırdı. */
  function paintCages() {
    var n = S.n, own = S.owner;
    var tints = cageTints(S.tint);
    for (var i = 0; i < n * n; i++) {
      var r = (i / n) | 0, c = i % n, o = own[i];
      var R = c < n - 1 && own[i + 1] === o;
      var B = r < n - 1 && own[i + n] === o;
      var L = c > 0 && own[i - 1] === o;
      var T = r > 0 && own[i - n] === o;
      var D = R && B && own[i + n + 1] === o;
      var st = cellEls[i].root.style;
      st.setProperty('--tint', 'var(--b-tint-' + (tints[o] + 1) + ')');
      st.borderRadius = [T || L, T || R, B || R, B || L].map(function (sharp) {
        return sharp ? '0' : 'var(--rad)';
      }).join(' ');
      var sh = [];
      function seam(x, y) {
        sh.push(x + ' ' + y + ' 0 var(--b-seam)', x + ' ' + y + ' 0 var(--tint)');
      }
      if (R) seam('var(--gap)', '0');
      if (B) seam('0', 'var(--gap)');
      if (D) seam('var(--gap)', 'var(--gap)');
      if (sh.length) st.setProperty('--seam', sh.join(', '));
      else st.removeProperty('--seam');
    }
  }

  /**
   * Tahta hem genişliğe hem yüksekliğe göre ölçülür: sayfa tek ekrana sığdığı için
   * dar bir telefonda sınırlayan boyut genellikle yüksekliktir.
   */
  function sizeBoard() {
    if (!S) return;
    var stage = els.board.parentElement;
    var w = stage.clientWidth || 320;
    var h = stage.clientHeight || w;
    var avail = Math.min(w, h) - 2;                 // yuvarlama payı
    /* RAHAT-DOKUNMA TABANI YOK — bilerek. Burada bir alt sınır (28/24/22 px)
       vardı ve sahneye sığmayan tahtayı zorla büyütüyordu; .board-stage
       `overflow: hidden` taşıdığı için taşan ALT SIRALAR sessizce kırpılıyor,
       bulmaca oynanamaz hâle geliyordu. 360×640 gibi kısa ekranlarda gerçekten
       oluyordu ve fit.mjs bunu görmüyordu: sayfa kaydırması oluşmuyor, kırpma
       sahnenin içinde kalıyor. Küçük ama tamamı görünen bir tahta, büyük ama
       yarısı kesik olandan iyidir. 8 px'lik sınır yalnızca ölçüm oturmadan
       çizilirse sıfır boy çıkmasın diye; resize'da yeniden hesaplanıyor. */
    var fit = P.tileFit(avail, S.n);
    var cell = Math.max(8, Math.min(96, fit.cell));
    fit.apply(els.board, cell);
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
    NumInput.refresh();          // tahta boyutu değiştiyse tuşları güncelle
    var n = S.n;
    var bad = conflicts();
    var selVal = S.selected >= 0 ? S.values[S.selected] : 0;
    var selR = S.selected >= 0 ? (S.selected / n) | 0 : -1;
    var selC = S.selected >= 0 ? S.selected % n : -1;
    var selCage = S.selected >= 0 ? S.owner[S.selected] : -1;
    var filled = 0;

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
      ce.root.className = cls;

      ce.num.textContent = v ? String(v) : '';
      if (v) filled++;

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

    els.undo.disabled = S.history.length === 0;
    els.redo.disabled = S.future.length === 0;

    var lock = S.solved;
    els.restart.disabled = false;
    Hints.render();
    els.pause.disabled = lock;


    /* Ölçüm: doğru kapanmış kafes sayısı ve hatalı hücre sayısı.
       groups: kapanmış kafeslerin hücreleri — yeni kapanan kafes parıldar. */
    var doneCages = 0, groups = {};
    for (var q = 0; q < S.cages.length; q++) {
      if (bad.cages[q] !== 'done') continue;
      doneCages++;
      groups[q] = S.cages[q].cells.map(function (idx) { return cellEls[idx].root; });
    }
    fxLast = { done: doneCages, bad: Object.keys(bad.cells).length, groups: groups };

    if (!lock && filled === n * n && Object.keys(bad.cells).length === 0) win();
  }

  /* ----------------------------------------------------------------- eylemler */

  function pushHistory() {
    S.history.push({ values: S.values.slice(), notes: S.notes.slice() });
    if (S.history.length > 200) S.history.shift();
    S.future.length = 0;
  }

  function editable(i) {
    return i >= 0 && !S.revealed[i] && !S.solved;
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
      if (S.values[i]) {                       // aynı satır/sütundaki notlardan düş
        var r = (i / n) | 0, c = i % n, bit = 1 << (v - 1);
        for (var k = 0; k < n; k++) {
          S.notes[r * n + k] &= ~bit;
          S.notes[k * n + c] &= ~bit;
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

  function wrongCells() {
    var out = [];
    for (var i = 0; i < S.n * S.n; i++) {
      if (!S.revealed[i] && S.values[i] !== S.solution[i]) out.push(i);
    }
    return out;
  }

  function revealCell(i) {
    if (i < 0 || S.revealed[i] || S.values[i] === S.solution[i]) return false;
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
      '</p><div class="row">' +
      '<button class="btn primary" data-act="new">Start over</button>' +
      '<button class="btn" data-act="close">View board</button></div>';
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
    for (var i = 0; i < S.values.length; i++) {
      S.notes[i] = 0;
      if (!S.revealed[i]) S.values[i] = 0;
    }
    S.tint = newTint();          // baştan başlamak yeni renklerle (R1-Ö20)
    paintCages();
    render();
    saveState();
  }

  function restart() {
    if (!S) return;
    Hints.cancel();
    var size = S.n * S.n;
    S.values = new Array(size).fill(0);
    S.notes = new Array(size).fill(0);
    S.revealed = new Array(size).fill(false);
    S.hintsUsed = 0;
    S.solved = false;
    S.history.length = 0; S.future.length = 0;
    S.selected = -1;
    S.tint = newTint();
    paintCages();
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

  /* ------------------------------------------------- ipucu dükkânı ve kurallar */

  Hints.mount(el('hint-shop'), {
    playable: function () { return !!S && !S.solved; },
    revealRandom: hintRandom,
    status: hintStatus,
    revealAt: revealCell,
    after: function () { render(); }
  });
  Rules.mount('kenken', el('info'));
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
