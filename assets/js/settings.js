/* Pazuru — ayarlar kutusu.
 *
 * Şimdilik yalnızca tema seçimi var; ses ve gizlilik politikası buraya gelecek.
 * Kutu kural/onay modallarıyla aynı .modal-back görünümünü kullanır.
 *
 *   PazuruSettings.mount(document.getElementById('settings-btn'));
 */
(function (global) {
  'use strict';

  var Theme = global.PazuruTheme;
  var overlay = null;

  function close() { if (overlay) overlay.hidden = true; }

  function rows() {
    return '<h3>Görünüm</h3>' +
      '<div class="set-row">' +
      '<div><b>Tema</b><span>Koyu ve açık arasında geçiş</span></div>' +
      '<button class="btn" data-act="theme" id="set-theme"></button>' +
      '</div>' +
      '<h3>Ses</h3>' +
      '<div class="set-row muted-row">' +
      '<div><b>Ses efektleri</b><span>Henüz ses yok — eklenince buradan kapatılabilecek.</span></div>' +
      '<button class="btn" disabled>Yakında</button>' +
      '</div>' +
      '<h3>Gizlilik</h3>' +
      '<div class="set-row muted-row">' +
      '<div><b>Gizlilik politikası</b>' +
      '<span>İlerleme yalnızca bu cihazda saklanır; hiçbir veri sunucuya gönderilmez.</span></div>' +
      '<button class="btn" disabled>Yakında</button>' +
      '</div>';
  }

  function refresh() {
    if (!overlay) return;
    var btn = overlay.querySelector('#set-theme');
    if (btn) btn.textContent = Theme.current() === 'light' ? '☀️ Açık' : '🌙 Koyu';
  }

  function ensure() {
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'modal-back';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="modal settings" role="dialog" aria-modal="true" aria-label="Ayarlar">' +
      '<button class="modal-x" aria-label="Kapat">✕</button>' +
      '<div class="modal-body"><h2>Ayarlar</h2>' +
      '<p class="modal-sub">Pazuru · kurulum gerekmez, tamamı cihazında çalışır</p>' +
      rows() + '</div>' +
      '<div class="modal-foot"><button class="btn primary" data-close>Kapat</button></div>' +
      '</div>';
    document.body.appendChild(overlay);

    overlay.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-act="theme"]')) { Theme.toggle(); refresh(); return; }
      if (ev.target === overlay || ev.target.closest('.modal-x') || ev.target.closest('[data-close]')) close();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && overlay && !overlay.hidden) close();
    });
    return overlay;
  }

  function open() {
    var box = ensure();
    refresh();
    box.hidden = false;
  }

  function mount(button) {
    if (button) button.addEventListener('click', open);
  }

  global.PazuruSettings = { open: open, close: close, mount: mount };
})(window);
