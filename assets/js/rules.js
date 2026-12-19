/* Pazuru — kural metinleri ve bilgi modalı.
 *
 * Kurallar tahtanın yanında sabit metin bloğu olarak durmuyor; bilgi barındaki "i"
 * düğmesiyle açılan bir modalda toplandı. Modal hiçbir durumda kendiliğinden
 * açılmaz — oyuncu isterse bakar.
 */
(function (global) {
  'use strict';

  /* Metinler dil başına ayrı dosyada durur (assets/js/rules/<dil>.js) ve yalnızca
     seçilen dil yüklenir: yedi dilin hepsini her oyun sayfasına gömmek ~40 KB ölü
     yük olurdu. Arayüzün geri kalanı İngilizce; çok dilli olan yalnızca bu kutu.

     Dil sırası: oyuncunun kutudan seçtiği dil (kalıcı) → cihaz dili → İngilizce.
     Bir dil dosyası eksik ya da bozuksa İngilizceye düşülür. */
  var LANGS = [
    ['en', 'English'], ['tr', 'Türkçe'], ['de', 'Deutsch'], ['es', 'Español'],
    ['fr', 'Français'], ['pt', 'Português'], ['ru', 'Русский']
  ];
  var KEY = 'rulesLang';
  var packs = {};
  var waiting = {};

  /* Dil dosyalarının yolu bu betiğin kendi konumundan çıkarılır: oyun sayfaları
     iki klasör içeride, ama hesap yerine currentScript kullanmak başka bir sayfadan
     yüklendiğinde de doğru kalır. */
  var BASE = (function () {
    var src = document.currentScript && document.currentScript.src;
    return src ? src.replace(/[^\/]*$/, '') + 'rules/' : 'rules/';
  })();

  function supported(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i][0] === code) return true;
    return false;
  }

  function preferred() {
    var saved = global.Pazuru && global.Pazuru.store.get(KEY, null);
    if (saved && supported(saved)) return saved;
    var list = navigator.languages || [navigator.language || 'en'];
    for (var i = 0; i < list.length; i++) {
      var code = String(list[i] || '').toLowerCase().slice(0, 2);
      if (supported(code)) return code;
    }
    return 'en';
  }

  function load(code, done) {
    if (packs[code]) { done(packs[code]); return; }
    if (waiting[code]) { waiting[code].push(done); return; }
    waiting[code] = [done];
    var s = document.createElement('script');
    s.src = BASE + code + '.js';
    function finish() {
      var cbs = waiting[code]; delete waiting[code];
      var pack = packs[code];
      if (!pack && code !== 'en') { cbs.forEach(function (cb) { load('en', cb); }); return; }
      cbs.forEach(function (cb) { cb(pack); });
    }
    s.onload = finish;
    s.onerror = finish;
    document.head.appendChild(s);
  }

  function add(code, pack) { packs[code] = pack; }

  /* --------------------------------------------------------------------- modal */

  var overlay = null;
  var current = null;   // açık olan oyunun kimliği

  function close() {
    if (overlay) overlay.hidden = true;
    current = null;
  }

  function ensureOverlay() {
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'modal-back';
    overlay.hidden = true;
    overlay.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' +
      '<button class="modal-x" aria-label="Close">✕</button>' +
      '<div class="modal-body"></div>' +
      '<div class="modal-foot"><button class="btn primary" data-close>Got it</button></div>' +
      '</div>';
    document.body.appendChild(overlay);

    overlay.addEventListener('click', function (ev) {
      var chip = ev.target.closest('[data-lang]');
      if (chip) {
        global.Pazuru.store.set(KEY, chip.dataset.lang);
        if (current) open(current);
        return;
      }
      if (ev.target === overlay || ev.target.closest('.modal-x') || ev.target.closest('[data-close]')) close();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') close();
    });
    return overlay;
  }

  /* Kural metinleri (7 dil) düğmeleri eski emoji/ok karakterleriyle anıyor.
     Metin dosyalarına dokunmadan, gösterirken aynı çizgisel simgelere çevrilir —
     oyuncu kutuda düğmede gördüğü simgeyi görsün. */
  var ICON_OF = [
    ['↻/↺', ['cycle-cw', 'cycle-ccw']], ['✏️', ['pencil']], ['↶', ['undo']], ['↷', ['redo']],
    ['🗑️', ['trash']], ['🧹', ['eraser']], ['⏸', ['pause']], ['🎲', ['dice']], ['🎯', ['target']]
  ];
  function withIcons(html) {
    var I = global.PazuruIcons;
    if (!I) return html;
    for (var i = 0; i < ICON_OF.length; i++) {
      var svgs = ICON_OF[i][1].map(function (n) { return '<span class="ri">' + I.get(n) + '</span>'; });
      html = html.split('<b>' + ICON_OF[i][0] + '</b>').join('<b>' + svgs.join('/') + '</b>');
    }
    return html;
  }

  function list(items) {
    return '<ul>' + items.map(function (x) { return '<li>' + withIcons(x) + '</li>'; }).join('') + '</ul>';
  }

  function chips(active) {
    return '<div class="lang-chips" role="group" aria-label="Language">' +
      LANGS.map(function (l) {
        return '<button class="lang-chip' + (l[0] === active ? ' on' : '') + '" data-lang="' + l[0] +
          '" title="' + l[1] + '" aria-pressed="' + (l[0] === active) + '">' + l[0].toUpperCase() + '</button>';
      }).join('') + '</div>';
  }

  function render(gameId, code, pack) {
    var r = pack && pack.games[gameId];
    if (!r) return;
    var L = pack.labels;
    var box = ensureOverlay();
    box.querySelector('.modal').setAttribute('lang', code);
    box.querySelector('.modal-x').setAttribute('aria-label', L.close);
    box.querySelector('[data-close]').textContent = L.ok;
    box.querySelector('.modal-body').innerHTML = chips(code) +
      '<h2>' + r.title + '</h2><p class="modal-sub">' + r.subtitle + '</p>' +
      '<h3>' + L.how + '</h3>' + list(r.how) +
      '<h3>' + L.tips + '</h3>' +
      r.tips.map(function (t) {
        return '<div class="tip"><b>' + t[0] + '</b><span>' + t[1] + '</span></div>';
      }).join('') +
      '<h3>' + L.controls + '</h3>' + list(r.controls);
    box.hidden = false;
  }

  function open(gameId) {
    current = gameId;
    var code = preferred();
    load(code, function (pack) {
      if (current !== gameId) return;   // bu arada kapatıldı
      render(gameId, packs[code] ? code : 'en', pack);
    });
  }

  /**
   * "i" düğmesini kurar. Modal kendiliğinden AÇILMAZ — bir tür ilk kez oynanırken
   * bile. Oyuncu tahtayla karşılaşmadan önce bir kutu kapatmak zorunda kalmasın;
   * kurallar istendiğinde bilgi barındaki düğmeden açılır.
   */
  function mount(gameId, button) {
    if (button) {
      button.addEventListener('click', function () { open(gameId); });
    }
  }

  global.PazuruRules = { open: open, close: close, mount: mount, add: add, languages: LANGS };
})(window);
