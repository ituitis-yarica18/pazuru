/* Pazuru — ayarlar kutusu.
 *
 * Tema seçimi, ses aç/kapa ve gizlilik politikasına giden bağlantı. Kutu kural/onay
 * modallarıyla aynı .modal-back görünümünü kullanır.
 *
 *   PazuruSettings.mount(document.getElementById('settings-btn'));
 */
(function (global) {
  'use strict';

  var Theme = global.PazuruTheme;
  var overlay = null;

  /* Kök yolu: oyun sayfaları iki klasör içeride, menü sayfaları kökte (shell.js
     ile aynı kural). Gizlilik bağlantısının her sayfadan çalışması için gerekli. */
  var ROOT = document.body && document.body.dataset.game ? '../../' : '';

  function close() { if (overlay) overlay.hidden = true; }

  /**
   * Ses bölümü geri geldi (sound.js). Düğmenin tıklamasını sound.js document
   * üzerinden delege ile yakalıyor; burada ek işleyici yok. Modül yüklenmemişse
   * satır hiç basılmaz — işlevsiz bir düğme göstermektense yok.
   *
   * Gizlilik satırı artık gerçek bir bağlantı: Play Console her uygulamada
   * yayımlanmış bir gizlilik metni istiyor ve oyuncunun da uygulama içinden
   * ulaşabilmesi gerekiyor (bkz. privacy.html).
   */
  function rows() {
    return '<h3>Appearance</h3>' +
      '<div class="set-row">' +
      '<div><b>Theme</b><span>Switch between dark and light</span></div>' +
      '<button class="btn" data-act="theme" id="set-theme"></button>' +
      '</div>' +
      (global.PazuruSound
        ? '<h3>Sound</h3>' +
          '<div class="set-row">' +
          '<div><b>Sound effects</b><span>Moves, hints and wins</span></div>' +
          global.PazuruSound.buttonHtml() +
          '</div>'
        : '') +
      '<h3>Privacy</h3>' +
      '<div class="set-row">' +
      '<div><b>Privacy policy</b></div>' +
      '<a class="btn" href="' + ROOT + 'privacy.html">Read</a>' +
      '</div>';
    /* Gizlilik satırındaki "ilerleme bu cihazda saklanır" alt metni 2026-12-19'da
       kaldırıldı (kullanıcı geri bildirimi): işlevi olmayan bilgilendirme
       satırları oyuncuya bir şey kazandırmıyordu. */
  }

  function refresh() {
    if (!overlay) return;
    var btn = overlay.querySelector('#set-theme');
    if (btn) btn.textContent = Theme.current() === 'light' ? '☀️ Light' : '🌙 Dark';
  }

  function ensure() {
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'modal-back';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="modal settings" role="dialog" aria-modal="true" aria-label="Settings">' +
      '<button class="modal-x" aria-label="Close">✕</button>' +
      '<div class="modal-body"><h2>Settings</h2>' +
      rows() + '</div>' +
      '<div class="modal-foot"><button class="btn primary" data-close>Close</button></div>' +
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
