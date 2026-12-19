/* Pazuru — oyunların ortak kullandığı küçük yardımcılar.
   Klasik <script> olarak yüklenir (file:// ile de çalışsın diye modül değil). */
(function (global) {
  'use strict';

  var NS = 'pazuru';

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function formatTime(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    var mm = (h > 0 && m < 10 ? '0' : '') + m;
    var ss = (s < 10 ? '0' : '') + s;
    return (h > 0 ? h + ':' : '') + mm + ':' + ss;
  }

  var store = {
    get: function (key, fallback) {
      try {
        var raw = localStorage.getItem(NS + '.' + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { localStorage.setItem(NS + '.' + key, JSON.stringify(value)); } catch (e) { /* yok say */ }
    },
    remove: function (key) {
      try { localStorage.removeItem(NS + '.' + key); } catch (e) { /* yok say */ }
    }
  };

  /** Sayaç: duraklatılabilir, geçen süreyi saniye olarak tutar. */
  function Stopwatch(onTick) {
    this.elapsed = 0;
    this.running = false;
    this._id = null;
    this._onTick = onTick || function () {};
  }
  Stopwatch.prototype.start = function () {
    if (this.running) return;
    this.running = true;
    var self = this;
    this._id = setInterval(function () {
      self.elapsed++;
      self._onTick(self.elapsed);
    }, 1000);
  };
  Stopwatch.prototype.pause = function () {
    this.running = false;
    if (this._id) { clearInterval(this._id); this._id = null; }
  };
  Stopwatch.prototype.reset = function (to) {
    this.pause();
    this.elapsed = to || 0;
    this._onTick(this.elapsed);
  };

  function el(id) { return document.getElementById(id); }

  /* Karo tahta ölçüsü — Kakuro, KenKen, Nurikabe ve Futoshiki'nin paspası (R1-Ö4,
     R2-G16). Eskiden hücreler 1 px çizgiyle ayrılıyordu ve her oyunun sizeBoard()'u
     o 1 px'i kendi hesaplıyordu. Şimdi hücreler arasında --gap boşluğu, tahtanın
     çevresinde --gap kadar iç kenar ve MAT kadar paspas var; üçü de tahta ölçüsüne
     girmezse tahta sahneden taşar ve .board-stage alt sıraları sessizce keser.

     Boşluk 3 px; hücre 30 px'in altına düşecekse 2 px (12×12 Kakuro gibi büyük
     tahtalarda 1 px fazladan boşluk, hücreden ~1 px yer). Hücre ölçüsü aşağı
     yuvarlanır: toFixed yukarı yuvarlayınca 12 hücrede 0,6 px taşabiliyordu. */
  var TILE_MAT = 6;
  function tileFit(w, cols, h, rows) {
    if (h === undefined) { h = w; rows = cols; }
    function size(gap) {
      var frame = 2 * (TILE_MAT + gap);
      return Math.min((w - frame - (cols - 1) * gap) / cols,
                      (h - frame - (rows - 1) * gap) / rows);
    }
    var gap = 3, cell = size(3);
    if (cell < 30) { gap = 2; cell = size(2); }
    return {
      cell: cell,
      gap: gap,
      /** Oyunun sınırladığı son hücre ölçüsünü tahtaya yazar. */
      apply: function (board, c) {
        c = Math.floor(c * 10) / 10;
        board.style.setProperty('--cell', c + 'px');
        board.style.setProperty('--gap', gap + 'px');
        board.style.setProperty('--mat', TILE_MAT + 'px');
        // köşe yuvarlaklığı hücreyle ölçeklenir ama 3–6 px arasında kalır
        board.style.setProperty('--rad', Math.max(3, Math.min(6, c * 0.12)).toFixed(1) + 'px');
      }
    };
  }

  // rng.js / session.js da aynı ada yazdığı için üzerine değil, içine eklenir.
  var api = {
    shuffle: shuffle,
    formatTime: formatTime,
    store: store,
    Stopwatch: Stopwatch,
    tileFit: tileFit,
    el: el
  };
  global.Pazuru = global.Pazuru || {};
  for (var k in api) if (api.hasOwnProperty(k)) global.Pazuru[k] = api[k];
})(window);
