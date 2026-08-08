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

  /* Ödüller — yalnızca bir bölümün İLK bitirilişinde verilir. */
  var REWARD = {
    level: 10,       // kampanyada seviye başına
    daily: 10,       // günlük görevde bulmaca başına
    dayBonus: 60     // günün 6'sı da bitince ek (gün toplamı 120)
  };

  /**
   * "Reklam İzle (2× Kazanç)" — reklam entegrasyonu henüz yok, düğme yalnızca
   * akışı ve ödülü simüle eder: kısa bir bekleme, sonra aynı miktar bir kez daha.
   */
  function wireAdButton(scope) {
    var btn = scope.querySelector('#watch-ad');
    if (!btn) return;
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      var amount = Number(btn.dataset.reward) || 0;
      btn.disabled = true;
      btn.textContent = '📺 Reklam oynatılıyor…';

      setTimeout(function () {
        P.wallet.add(amount);
        P.wallet.toast(amount, 'reklam ödülü');
        btn.textContent = '✓ 2× kazanç alındı';
        var amountEl = scope.querySelector('#reward-amount');
        if (amountEl) amountEl.textContent = '+' + (amount * 2);
        var note = scope.querySelector('.note');
        if (note) note.textContent += ' · reklam ×2';
      }, 1200);
    });
  }

  function param(name) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(global.location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null;
  }

  /** Sayfanın hangi oyuna ait olduğunu geçiş barındaki işaretten okur. */
  function detectGameId() {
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

  function fmtDate(key) {
    var AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
      'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
    var d = Prog.parseKey(key);
    return d.getDate() + ' ' + AYLAR[d.getMonth()] + ' ' + d.getFullYear();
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

  /** Bilgi şeridini basar. */
  function mount() {
    if (!S.active) return;
    var game = Catalog.byId(S.gameId);
    var title = S.mode === 'campaign'
      ? 'Kampanya · Seviye ' + S.level + ' / ' + Prog.LEVELS
      : 'Günlük Görev · ' + fmtDate(S.date);
    var backText = S.mode === 'campaign' ? '← Seviyeler' : '← Takvim';

    var bar = document.createElement('div');
    bar.className = 'panel sessionbar';
    bar.innerHTML =
      '<a class="btn" href="' + backUrl() + '">' + backText + '</a>' +
      '<div class="sb-title"><strong>' + title + '</strong>' +
      '<span>' + (game ? game.name : '') + ' · ' + S.size + '×' + S.size +
      ' · ' + Prog.DIFF_LABEL[S.difficulty] + '</span></div>' +
      '<div class="sb-actions" id="sb-actions"></div>';

    var anchor = document.querySelector('.layout');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(bar, anchor);
    else document.querySelector('.wrap').appendChild(bar);

    renderStatus();
  }

  /** Mod bilgisi olmadan açılan oyun sayfası anlamsız: ana sayfaya dönülür. */
  function bounce() {
    document.body.innerHTML =
      '<div class="wrap"><section class="panel" style="padding:28px">' +
      '<h1>Bu sayfaya doğrudan girilmiyor</h1>' +
      '<p class="lead">Bulmacalar kampanya ya da günlük görev üzerinden açılır.</p>' +
      '<p style="margin-top:16px">' +
      '<a class="btn primary" href="' + S.root + 'campaign.html">🗺️ Kampanya</a> ' +
      '<a class="btn" href="' + S.root + 'daily.html">📅 Günlük Görev</a></p>' +
      '</section></div>';
  }

  /** Şeridin sağındaki durum rozetini (tamamlandı / süre) tazeler. */
  function renderStatus() {
    var box = document.getElementById('sb-actions');
    if (!box) return;
    var rec = S.mode === 'campaign'
      ? Prog.campaignDone(S.gameId)[S.level]
      : Prog.dailyDone(S.date)[S.gameId];

    if (rec) {
      box.innerHTML = '<span class="tag live">✓ ' + P.formatTime(rec.time) + '</span>';
      var nxt = nextUrl();
      if (nxt && Prog.isUnlocked(S.gameId, S.level + 1)) {
        box.innerHTML += '<a class="btn primary" href="' + nxt + '">Sonraki ▶</a>';
      }
    } else {
      box.innerHTML = '<span class="tag">Çözülmedi</span>';
    }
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
      if (!S.active) return;
      var res, extra = '', reward = 0, breakdown = [];

      if (S.mode === 'campaign') {
        res = Prog.recordCampaign(S.gameId, S.level, seconds, hints);
        if (res.first) { reward = REWARD.level; breakdown.push('Seviye tamamlandı +' + REWARD.level); }
        var nxt = nextUrl();
        extra = '<a class="btn primary" href="' + (nxt || backUrl()) + '">' +
          (nxt ? 'Seviye ' + (S.level + 1) + ' ▶' : 'Kampanya tamam 🏁') + '</a>' +
          '<a class="btn" href="' + backUrl() + '">Seviyeler</a>';
      } else {
        res = Prog.recordDaily(S.gameId, S.date, seconds, hints);
        if (res.first) {
          reward = REWARD.daily;
          breakdown.push('Günlük bulmaca +' + REWARD.daily);
          if (res.dayComplete) {
            reward += REWARD.dayBonus;
            breakdown.push('Günün 6’sı da bitti +' + REWARD.dayBonus);
          }
        }
        extra = '<a class="btn primary" href="' + backUrl() + '">' +
          (res.dayComplete ? 'Gün tamamlandı 🏁' : 'Günün diğer bulmacaları') + '</a>';
      }

      if (reward > 0) P.wallet.add(reward);

      var box = document.getElementById('overlay-box');
      if (box) {
        var row = box.querySelector('.row');
        if (row) {
          if (reward > 0) {
            var rewardBox = document.createElement('div');
            rewardBox.className = 'reward';
            rewardBox.innerHTML =
              '<div class="amount"><span>🪙</span><span id="reward-amount">+' + reward + '</span></div>' +
              '<div class="note">' + breakdown.join(' · ') + '</div>' +
              '<div class="row" style="margin-top:10px">' +
              '<button class="btn ad" id="watch-ad" data-reward="' + reward + '">📺 Reklam İzle (2× Kazanç)</button>' +
              '</div>';
            row.parentNode.insertBefore(rewardBox, row);
            wireAdButton(rewardBox);
          }
          row.innerHTML = extra + '<button class="btn" data-act="close">Tahtayı gör</button>';
        }
        var p = box.querySelector('p');
        if (p && res && !res.first) {
          p.innerHTML += '<br><span style="font-size:12px">Bu bölüm zaten çözülmüştü' +
            (res.improved ? ' · süreni iyileştirdin' : '') + ' · coin yalnızca ilk bitirişte verilir.</span>';
        }
      }
      renderStatus();
    }
  };

  build();
  global.Pazuru.session = api;

  // mount() game.js'ten ÖNCE çalışmalı: game.js açılışta oturumun boyut/zorluk
  // değerlerini okuyor. Bu dosya gövdenin sonunda yüklendiği için öğeler hazırdır.
  if (S.active) {
    if (document.querySelector('.layout')) mount();
    else document.addEventListener('DOMContentLoaded', mount);
  } else if (detectGameId()) {
    if (document.body) bounce();
    else document.addEventListener('DOMContentLoaded', bounce);
  }
})(window);
