/* Pazuru — ayarlar kutusu.
 *
 * Tema seçimi, ses aç/kapa, titreşim aç/kapa ve gizlilik politikasına giden bağlantı. Kutu kural/onay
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

  /* Titreşim (fx.js → PazuruFx.haptics). Satır yalnızca yerel kabukta, Haptics
     eklentisi gerçekten varken basılır: tarayıcıda titreşim yok ve işlevsiz bir
     düğme göstermektense hiç göstermemek (ses satırıyla aynı kural). Duraklat
     kutusuna bilerek eklenmedi — oyun içinde kapatılması gereken acil bir şey
     değil, ayar bir kez seçilir. */
  function haptics() {
    var Fx = global.PazuruFx;
    return Fx && Fx.haptics && Fx.haptics.available() ? Fx.haptics : null;
  }

  function hapticLabel(on) { return 'Vibration: ' + (on ? 'On' : 'Off'); }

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
      (haptics()
        ? '<div class="set-row">' +
          '<div><b>Vibration</b><span>Taps, completed groups and wins</span></div>' +
          '<button class="btn" data-act="haptics" id="set-haptics"></button>' +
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
    var hb = overlay.querySelector('#set-haptics');
    var H = haptics();
    if (hb && H) {
      hb.textContent = hapticLabel(H.enabled());
      hb.setAttribute('aria-pressed', String(H.enabled()));
    }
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
      if (ev.target.closest('[data-act="haptics"]')) {
        var H = haptics();
        if (H) {
          H.setEnabled(!H.enabled());
          if (H.enabled()) H.pulse('medium');   // açılınca örnek titreşim: işe yaradığı hissedilsin
          refresh();
        }
        return;
      }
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
