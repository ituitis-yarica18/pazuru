/* Pazuru — oyun oturumu: sayfa hangi kampanya seviyesini ya da günlük görevi açıyor?
 *
 * Bulmacalara yalnızca bu iki mod üzerinden girilir; serbest rastgele oyun yoktur.
 * Oyun sayfaları URL ile çağrılır:
 *   ...?mode=campaign&level=7
 *   ...?mode=daily&date=2026-08-07
 * Bu dosya adresi çözer, tohumu kurar, üstteki bilgi şeridini basar ve bitişte
 * ilerlemeyi kaydeder. Mod bilgisi olmadan gelinirse yönlendirme ekranı basılır.
 *
 * game.js tarafındaki bağlantı noktaları:
 *   SES.active              → oturum yoksa game.js hiç kurulmaz
 *   SES.size / SES.difficulty → tahtanın boyutu ve zorluğu (seçici yok, sabittir)
 *   SES.suffix              → yarım kalan tahta kaydını mod başına ayırır
 *   SES.seed()              → üretimden hemen önce tohumu kurar
 *   SES.afterWin(sn, ipucu) → kaydeder ve kazanma kutusunu moda göre yeniden yazar
 */
(function (global) {
  'use strict';

  var P = global.Pazuru;
  var Catalog = global.PazuruGames;
  var Prog = global.PazuruProgress;
  var Confirm = global.PazuruConfirm;
  var Levels = global.PazuruLevels;

  /* Ödüller — yalnızca bir bölümün İLK bitirilişinde verilir. */
  var REWARD = {
    level: 10,       // kampanyada seviye başına
    daily: 10,       // günlük görevde bulmaca başına
    dayBonus: 60     // günün 6'sı da bitince ek (gün toplamı 120)
  };

  /* Ödül kutusunda bir zamanlar "📺 Reklam İzle (2× Kazanç)" düğmesi vardı. Reklam
     entegrasyonu hiç yapılmadı; düğme 1,2 sn bekleyip ödülü ikinci kez veriyordu,
     yani oyuncuya izlemediği bir reklam karşılığı ödeme yapıyordu. Mağazaya giden
     bir derlemede bu "yanıltıcı davranış" sayılır, bu yüzden v1.0'da kaldırıldı.
     Geri gelecekse ödülü veren yer gerçek bir reklam SDK'sının tamamlanma geri
     çağrısı olmalı, setTimeout değil. */

  function param(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(global.location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null;
  }

  /**
   * Sayfanın hangi oyuna ait olduğu <body data-game="..."> ile işaretlenir.
   * Geçiş barı yalnızca kampanya/günlük sayfalarında kaldığı için oyun ekranında
   * artık yok; eski işaret yine de yedek olarak okunur.
   */
  function detectGameId() {
    if (document.body && document.body.dataset.game) return document.body.dataset.game;
    var bar = document.querySelector('.gamebar[data-game]');
    return bar ? bar.dataset.game : null;
  }

  var S = {
    active: false,
    mode: 'free',
    gameId: null,
    level: 0,
    date: null,
    size: 0,
    difficulty: null,
    seedString: null,
    suffix: '',
    root: '../../'
  };

  /**
   * Bulmacalara yalnızca kampanya ya da günlük görev üzerinden girilir; serbest
   * rastgele oyun yok. Geçersiz adresle gelinirse ana sayfaya dönülür.
   */
  function build() {
    var gameId = detectGameId();
    if (!gameId || !Prog) return;
    var mode = param('mode');
    if (mode !== 'campaign' && mode !== 'daily') return;

    S.gameId = gameId;

    if (mode === 'campaign') {
      var level = parseInt(param('level'), 10);
      if (!(level >= 1 && level <= Prog.LEVELS)) return;
      if (!Prog.isUnlocked(gameId, level)) { level = Prog.nextLevel(gameId); }
      var spec = Prog.levelSpec(gameId, level);
      S.active = true; S.mode = 'campaign'; S.level = level;
      S.size = spec.size; S.difficulty = spec.difficulty; S.seedString = spec.seed;
      S.suffix = ':c' + level;
    } else {
      var date = param('date') || Prog.todayKey();
      if (!Prog.isDateOpen(date)) return;              // gelecek tarih oynanamaz
      var dspec = Prog.dailySpec(gameId, date);
      S.active = true; S.mode = 'daily'; S.date = date;
      S.size = dspec.size; S.difficulty = dspec.difficulty; S.seedString = dspec.seed;
      S.suffix = ':d' + date;
    }

    // Üst bardaki ilgili sekme işaretlensin (bar DOMContentLoaded'da çiziliyor).
    var bar = document.querySelector('.gamebar');
    if (bar) bar.dataset.mode = S.mode;
  }

  /* ------------------------------------------------------------------- arayüz */

  /** Bilgi barı tek satır: yıl yazılmıyor, zaten hep içinde bulunulan yıl. */
  function fmtDate(key) {
    var AYLAR = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];
    var d = Prog.parseKey(key);
    return AYLAR[d.getMonth()] + ' ' + d.getDate();
  }

  function backUrl() {
    return S.mode === 'campaign'
      ? S.root + 'campaign.html#' + S.gameId
      : S.root + 'daily.html?date=' + S.date;
  }

  function nextUrl() {
    if (S.mode !== 'campaign' || S.level >= Prog.LEVELS) return null;
    return Catalog.pathTo(Catalog.byId(S.gameId), S.root, { mode: 'campaign', level: S.level + 1 });
  }

  /** Yarım kalan tahtanın kaydı; ana menüye dönerken silinen şey bu. */
  function stateKey() { return S.gameId + '.state' + S.suffix; }

  /**
   * Tek satırlık bilgi barının metnini yazar (bar sayfada hazır durur).
   * Örnek: "4×4 Hard · August 22" ya da "4×4 Hard · Level 7". Toplam seviye
   * sayısı yazılmaz — merdivenin bir tavanı varmış gibi görünmemeli.
   */
  function mount() {
    if (!S.active) return;
    var el = document.getElementById('session-info');
    if (!el) return;
    var label = S.size + '×' + S.size + ' ' + Prog.DIFF_LABEL[S.difficulty];
    el.textContent = S.mode === 'campaign'
      ? label + ' · Level ' + S.level
      : label + ' · ' + fmtDate(S.date);
  }

  /** Bulmaca çözülmüş mü? Her hamlede yazılan tahta kaydının içinde duruyor. */
  function isSolved() {
    var d = P.store.get(stateKey(), null);
    return !!(d && d.solved);
  }

  /**
   * Ana menü düğmesi. Yarım tahtadan çıkarken onay ister, çünkü çıkış o tahtayı siler.
   *
   * Bulmaca BİTMİŞSE onay sorulmaz: kaybedilecek bir hamle yok, bölüm zaten
   * tamamlandı ve sonucu ilerlemeye yazıldı. Bitmiş bir oyunda "ilerlemeniz
   * silinecek" diye sormak yanlış bilgi veriyordu.
   *
   * Tarayıcının/cihazın geri düğmesi bu yoldan geçmez ve tahtayı silmez — orası
   * "çıkmadım, geri baktım" demek.
   */
  function mountHome() {
    var btn = document.getElementById('home');
    if (!btn || !S.active) return;
    btn.addEventListener('click', function () {
      if (isSolved()) {
        P.store.remove(stateKey());
        global.location.href = S.root + 'index.html';
        return;
      }
      Confirm.ask({
        title: 'Back to menu',
        text: 'Your progress on this puzzle will be lost.',
        yes: 'Quit',
        no: 'Keep playing',
        onYes: function () {
          P.store.remove(stateKey());
          global.location.href = S.root + 'index.html';
        }
      });
    });
  }

  /**
   * Kampanyada bölüm seçici. Ana menü yalnızca kalınan seviyeyi gösterdiği için
   * geçmiş bölümlere dönüşün tek yolu bu kutu. Günlük görevde "seviye" kavramı
   * olmadığından düğme gizli kalır.
   */
  function mountLevels() {
    var btn = document.getElementById('levels');
    if (!btn || !S.active || S.mode !== 'campaign') return;
    Levels.mount(btn, { gameId: S.gameId, level: S.level, root: S.root });
  }

  /**
   * Günlük görevde günün altı bulmacası arasında sayfadan çıkmadan geçiş barı.
   * Kampanyada gösterilmez: orada "günün diğer türleri" diye bir küme yok, seviye
   * merdivenleri türden bağımsız ilerliyor.
   *
   * Geçiş güvenli: her oyun her hamlede tahtasını kaydediyor, yani başka türe geçip
   * dönünce kaldığın yerden devam edersin. Bu yüzden onay istenmez.
   */
  function mountDailyBar() {
    var bar = document.getElementById('daily-switch');
    if (!bar) return;
    if (!S.active || S.mode !== 'daily') return;

    bar.innerHTML = Catalog.list.map(function (g) {
      var active = g.id === S.gameId;
      var url = Catalog.pathTo(g, S.root, { mode: 'daily', date: S.date });
      return '<a class="ds-item' + (active ? ' active' : '') + '" href="' + url + '"' +
        (active ? ' aria-current="page"' : '') +
        ' title="' + g.name + '" aria-label="' + g.name + '">' + g.icon + '</a>';
    }).join('');
    bar.hidden = false;
  }

  /** Mod bilgisi olmadan açılan oyun sayfası anlamsız: ana sayfaya dönülür. */
  function bounce() {
    // Tek ekran düzeni burada geçerli değil: yönlendirme metni normal akışta dursun.
    document.body.classList.remove('game-page');
    document.body.innerHTML =
      '<div class="wrap"><section class="panel" style="padding:28px">' +
      '<h1>This page can’t be opened directly</h1>' +
      '<p class="lead">Puzzles are opened from the Campaign or the Daily Challenge.</p>' +
      '<p style="margin-top:16px">' +
      '<a class="btn primary" href="' + S.root + 'campaign.html">🗺️ Campaign</a> ' +
      '<a class="btn" href="' + S.root + 'daily.html">📅 Daily Challenge</a></p>' +
      '</section></div>';
  }

  /* ------------------------------------------------------------- game.js kancası */

  var api = {
    get active() { return S.active; },
    get mode() { return S.mode; },
    get gameId() { return S.gameId; },
    get level() { return S.level; },
    get date() { return S.date; },
    get size() { return S.size; },
    get difficulty() { return S.difficulty; },
    get suffix() { return S.suffix; },

    /** Üretimden hemen önce çağrılır. */
    seed: function () {
      if (S.active && S.seedString) P.setSeed(S.seedString);
      else P.clearSeed();
    },

    /** Kazanma kutusunu moda göre yeniden yazar, ilerlemeyi kaydeder, coin verir. */
    afterWin: function (seconds, hints) {
      /* Kazanma arpeji altı oyunun ortak noktası olan burada çalar. Konfeti artık
         burada değil: PazuruFx.win() kartı açarken patlatıyor (tahta dalgasından
         sonra). Coin sesi ödül varsa arpejin sonuna doğru gelir. */
      var Snd = global.PazuruSound;
      if (Snd) Snd.play('win');
      if (!S.active) return;
      var res, extra = '', reward = 0, breakdown = [], lastNote = '';

      if (S.mode === 'campaign') {
        res = Prog.recordCampaign(S.gameId, S.level, seconds, hints);
        if (res.first) { reward = REWARD.level; breakdown.push('Level complete +' + REWARD.level); }
        var nxt = nextUrl();
        if (nxt) {
          extra = '<a class="btn primary" href="' + nxt + '">Level ' + (S.level + 1) + ' ▶</a>' +
            '<a class="btn" href="' + backUrl() + '">Levels</a>';
        } else {
          /* Merdivenin sonu. "Sonraki seviye" düğmesi gösterilemez; yerine ne
             olduğu söylenir, yoksa oyuncu bir hata olduğunu düşünüyor. */
          lastNote = 'You’ve finished every level of this puzzle 🏁 ' +
            'New levels are coming in the next update; until then, ' +
            'the daily challenges and your level times are waiting for you.';
          extra = '<a class="btn primary" href="' + backUrl() + '">Levels</a>';
        }
      } else {
        res = Prog.recordDaily(S.gameId, S.date, seconds, hints);
        if (res.first) {
          reward = REWARD.daily;
          breakdown.push('Daily puzzle +' + REWARD.daily);
          if (res.dayComplete) {
            reward += REWARD.dayBonus;
            breakdown.push('Full day bonus +' + REWARD.dayBonus);
          }
        }
        extra = '<a class="btn primary" href="' + backUrl() + '">' +
          (res.dayComplete ? 'Day complete 🏁' : 'Other puzzles of the day') + '</a>';
      }

      if (reward > 0) {
        P.wallet.add(reward);
        if (Snd) Snd.play('coin', { at: 0.75 });
      }

      var box = document.getElementById('overlay-box');
      if (box) {
        var row = box.querySelector('.row');
        if (row) {
          if (reward > 0) {
            var rewardBox = document.createElement('div');
            rewardBox.className = 'reward';
            rewardBox.innerHTML =
              '<div class="amount"><span>🪙</span><span id="reward-amount">+' + reward + '</span></div>' +
              '<div class="note">' + breakdown.join(' · ') + '</div>';
            row.parentNode.insertBefore(rewardBox, row);
          }
          row.innerHTML = extra + '<button class="btn" data-act="close">View board</button>';
        }
        if (lastNote) {
          var endBox = document.createElement('p');
          endBox.className = 'end-note';
          endBox.textContent = lastNote;
          var anchor = box.querySelector('.reward') || box.querySelector('.row');
          if (anchor) anchor.parentNode.insertBefore(endBox, anchor);
        }

        var p = box.querySelector('p');
        if (p && res && !res.first) {
          p.innerHTML += '<br><span style="font-size:12px">Already solved' +
            (res.improved ? ' · new best time' : '') + ' · coins are only awarded the first time.</span>';
        }
      }
    }
  };

  build();
  global.Pazuru.session = api;

  // mount() game.js'ten ÖNCE çalışmalı: game.js açılışta oturumun boyut/zorluk
  // değerlerini okuyor. Bu dosya gövdenin sonunda yüklendiği için öğeler hazırdır.
  function mountAll() { mount(); mountHome(); mountDailyBar(); mountLevels(); }

  if (S.active) {
    if (document.querySelector('.layout')) mountAll();
    else document.addEventListener('DOMContentLoaded', mountAll);
  } else if (detectGameId()) {
    if (document.body) bounce();
    else document.addEventListener('DOMContentLoaded', bounce);
  }
})(window);
