/* Pazuru — yerel kabuk davranışı (Android/iOS).
 *
 * Tarayıcıda bu dosya hiçbir şey yapmaz: window.Capacitor yoksa hemen çıkar.
 * Yani web sürümü etkilenmez, ayrı bir yapı gerekmez — aynı dosyalar hem
 * tarayıcıda hem kabukta çalışır.
 *
 * Capacitor eklentilerine window.Capacitor.Plugins üzerinden erişilir; proje
 * paketleyici (bundler) kullanmadığı için import yolu yok, olması da gerekmiyor.
 *
 * Kapsadıkları:
 *   · donanım geri tuşu   — Android'de yakalanmazsa uygulama yarım tahtada kapanır
 *   · splash              — tahta üretimi bitmeden kapatılırsa boş ekran görünür
 *   · durum çubuğu        — tema değişince rengi de değişmeli
 */
(function (global) {
  'use strict';

  var Cap = global.Capacitor;
  if (!Cap || !Cap.Plugins) return;                 // tarayıcı: buradan öteye geçilmez

  var Plugins = Cap.Plugins;
  var P = global.Pazuru;

  /* Kök yolu: oyun sayfaları iki klasör içeride, menü sayfaları kökte. */
  var ROOT = document.body && document.body.dataset.game ? '../../' : '';

  /* --------------------------------------------------------------- sayfa türü */

  function isGamePage() { return !!(document.body && document.body.dataset.game); }
  function isHomePage() { return !!(document.body && document.body.classList.contains('menu-page')); }

  /** Açık olan en üstteki modal (kural, onay, ayarlar, bölüm seçici — hepsi aynı sınıf). */
  function openModal() {
    var boxes = document.querySelectorAll('.modal-back:not([hidden])');
    return boxes.length ? boxes[boxes.length - 1] : null;
  }

  /**
   * Oyun sayfasından çıkışta gidilecek yer: geldiği mod sayfası.
   * Tahta SİLİNMEZ — bilerek. Bilgi barındaki "ana menü" düğmesi yarım tahtayı
   * silmek için onay ister; geri tuşu ise "çıkmadım, geri baktım" demektir ve
   * oyuncu döndüğünde kaldığı yerden devam eder.
   */
  function gameBackUrl() {
    var S = P && P.session;
    if (!S || !S.active) return ROOT + 'index.html';
    return S.mode === 'campaign'
      ? ROOT + 'campaign.html#' + S.gameId
      : ROOT + 'daily.html?date=' + S.date;
  }

  /* ------------------------------------------------------------ §5.1 geri tuşu */

  var exitAsked = false;

  function onBack() {
    /* 1) Açık kutu varsa önce o kapanır. */
    var modal = openModal();
    if (modal) {
      modal.hidden = true;
      return;
    }

    /* 2) Ana menü geri yığınının dibidir: buradan geri = uygulamadan çık.
          (Eskiden burada açık kampanya akordeonunu toplayan bir dal vardı;
          akordeon kaldırıldı, altı tür artık doğrudan listeleniyor.) */
    if (isHomePage()) {
      askExit();
      return;
    }

    /* 3) Oyun sayfası → geldiği mod sayfasına. */
    if (isGamePage()) {
      global.location.href = gameBackUrl();
      return;
    }

    /* 4) Kampanya / günlük görev → ana menü. */
    global.location.href = ROOT + 'index.html';
  }

  /** Ana menüde geri tuşu uygulamayı kapatır — ama sormadan değil. */
  function askExit() {
    if (exitAsked) return;
    var Confirm = global.PazuruConfirm;
    if (!Confirm) {                                  // onay kutusu yüklü değilse doğrudan çık
      if (Plugins.App && Plugins.App.exitApp) Plugins.App.exitApp();
      return;
    }
    exitAsked = true;
    Confirm.ask({
      title: 'Pazuru’dan çık',
      text: 'Uygulamadan çıkmak istiyor musunuz?',
      yes: 'Çık',
      no: 'Kal',
      onYes: function () {
        if (Plugins.App && Plugins.App.exitApp) Plugins.App.exitApp();
      }
    });
    /* Kutu kapanınca (hangi yolla olursa olsun) yeniden sorulabilsin. */
    setTimeout(function () { exitAsked = false; }, 400);
  }

  if (Plugins.App && Plugins.App.addListener) {
    Plugins.App.addListener('backButton', onBack);
  }

  /* -------------------------------------------------------- §5.4 durum çubuğu */

  /* Tema değişkenleri base.css'te; rengi oradan okuyoruz ki tek kaynak kalsın. */
  function themeBg() {
    var v = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    return v || '#0e1116';
  }

  /**
   * Durum çubuğunun YAZI/SİMGE rengi. Zemin rengi artık buradan gelmiyor.
   *
   * Hedef SDK 35'ten itibaren Android kenardan kenara çizimi zorunlu kılıyor ve
   * StatusBar.setBackgroundColor eklentinin kendi içinde devre dışı kalıyor
   * (StatusBar.java → shouldSetStatusBarColor, hedef 36'da her zaman false).
   * Çağrı hata vermiyor, sessizce hiçbir şey yapmıyor.
   *
   * Yerine zemin ANDROID TEMASINDAN geliyor: sistem çubukları saydam bırakıldı ve
   * altlarında pencere arka planı (@color/pazuruWindowBackground) duruyor — o da
   * oyunun koyu zeminiyle aynı değer. Bkz. android/app/src/main/res/values/.
   * Çağrı yine de duruyor: zararsız ve eski cihazlarda bir işe yarıyorsa yarar.
   */
  function paintStatusBar() {
    var SB = Plugins.StatusBar;
    if (!SB) return;
    var light = (global.PazuruTheme && global.PazuruTheme.current() === 'light');
    /* Style.Dark = koyu içerik üstünde AÇIK yazı. Ada göre ters okunuyor, dikkat. */
    if (SB.setStyle) SB.setStyle({ style: light ? 'LIGHT' : 'DARK' });
    if (SB.setBackgroundColor) SB.setBackgroundColor({ color: themeBg() });
  }

  /**
   * Durum çubuğu Android'de inatçı: rengi kalıcı yazılıyor ama STYLE'ı (yazı ve
   * simge rengi) splash kapanışı ve activity'nin yeniden öne gelişi kendi
   * temasından geri yüklüyor. Emülatörde ölçüldü — tek seferlik boyama yetmiyor,
   * renk tutuyor ama style DARK'a düşüyordu. Bu yüzden birkaç kez yazılır.
   */
  function repaintSoon() {
    paintStatusBar();
    setTimeout(paintStatusBar, 300);
    setTimeout(paintStatusBar, 900);
  }

  paintStatusBar();
  if (global.PazuruTheme && global.PazuruTheme.onChange) {
    global.PazuruTheme.onChange(paintStatusBar);
  }

  /* Arka plandan dönüşte de aynı şey oluyor. */
  if (Plugins.App && Plugins.App.addListener) {
    Plugins.App.addListener('appStateChange', function (state) {
      if (state && state.isActive) repaintSoon();
    });
    Plugins.App.addListener('resume', repaintSoon);
  }

  /* -------------------------------------------------------------- §5.4 splash */

  /**
   * Splash, tahta ekranda olana kadar durur. capacitor.config.json'da
   * launchAutoHide kapalı: erken kapanırsa oyuncu üretim biterken boş ekrana bakar.
   * Yine de bir üst sınır var — JS bir yerde patlarsa splash sonsuza kadar kalmasın.
   */
  function hideSplash() {
    var SS = Plugins.SplashScreen;
    if (!SS || !SS.hide) { paintStatusBar(); return; }
    var done = SS.hide();
    /* Splash kapanışı durum çubuğunu eziyor; renk ondan SONRA yazılmalı. */
    if (done && done.then) done.then(repaintSoon, repaintSoon);
    else repaintSoon();
  }

  function whenReady(done) {
    var board = document.getElementById('board');
    if (!board) { done(); return; }                  // menü sayfası: beklenecek bir şey yok

    if (board.children.length) { done(); return; }

    var obs = new MutationObserver(function () {
      if (board.children.length) { obs.disconnect(); done(); }
    });
    obs.observe(board, { childList: true });

    /* Üretim çok uzarsa ya da hata verirse yine de aç. */
    setTimeout(function () { obs.disconnect(); done(); }, 15000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { whenReady(hideSplash); });
  } else {
    whenReady(hideSplash);
  }
})(window);
