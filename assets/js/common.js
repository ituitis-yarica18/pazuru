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

  // rng.js / session.js da aynı ada yazdığı için üzerine değil, içine eklenir.
  var api = {
    shuffle: shuffle,
    formatTime: formatTime,
    store: store,
    Stopwatch: Stopwatch,
    el: el
  };
  global.Pazuru = global.Pazuru || {};
  for (var k in api) if (api.hasOwnProperty(k)) global.Pazuru[k] = api[k];
})(window);
