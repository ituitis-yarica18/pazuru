/* Pazuru — evet/hayır onay kutusu.
 *
 * Geri alınamayan tek işlem için: ana menüye dönüş yarım tahtayı siliyor, bu yüzden
 * doğrudan yapılmaz. Kural modalıyla aynı .modal-back / .modal görünümünü kullanır;
 * ayrı bir kutu değil, aynı dilin ikinci cümlesi.
 *
 *   PazuruConfirm.ask({
 *     title: 'Ana menüye dön',
 *     text:  'Emin misiniz? ...',
 *     yes:   'Evet, çık',      // isteğe bağlı
 *     no:    'Oyuna dön',      // isteğe bağlı
 *     onYes: function () { ... }
 *   });
 *
 * Kapatmanın her yolu (✕, "hayır", dışına tıklama, Esc) "hayır" sayılır: yalnızca
 * onay düğmesi onYes'i çalıştırır.
 */
(function (global) {
  'use strict';

  var overlay = null;
  var pending = null;

  function close() {
    if (overlay) overlay.hidden = true;
    pending = null;
  }

  function ensure() {
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'modal-back';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="modal confirm" role="alertdialog" aria-modal="true">' +
      '<button class="modal-x" aria-label="Kapat">✕</button>' +
      '<div class="modal-body">' +
      '<h2 data-title></h2><p class="modal-sub" data-text></p>' +
      '</div>' +
      '<div class="modal-foot">' +
      '<button class="btn" data-no></button>' +
      '<button class="btn primary" data-yes></button>' +
      '</div></div>';
    document.body.appendChild(overlay);

    overlay.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-yes]')) {
        var fn = pending;
        close();
        if (fn) fn();
        return;
      }
      if (ev.target === overlay || ev.target.closest('.modal-x') || ev.target.closest('[data-no]')) {
        close();
      }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && overlay && !overlay.hidden) close();
    });

    return overlay;
  }

  function ask(opts) {
    var box = ensure();
    box.querySelector('[data-title]').textContent = opts.title || 'Emin misiniz?';
    box.querySelector('[data-text]').textContent = opts.text || '';
    box.querySelector('[data-yes]').textContent = opts.yes || 'Evet';
    box.querySelector('[data-no]').textContent = opts.no || 'Vazgeç';
    pending = opts.onYes || null;
    box.hidden = false;
    box.querySelector('[data-no]').focus();      // kazara onaylamayı zorlaştırır
  }

  global.PazuruConfirm = { ask: ask, close: close };
})(window);
