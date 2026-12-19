/* Pazuru — kampanya merdivenleri, günlük görev seti ve ilerleme kaydı.
 *
 * İki mod da aynı temele dayanır: bir (oyun, seviye/tarih) çifti tek bir TOHUM üretir,
 * tohum da üreteci deterministik kılar. Yani bulmacanın kendisi saklanmaz — seviye 7'yi
 * ne zaman açarsan aç, aynı bulmaca yeniden üretilir.
 */
(function (global) {
  'use strict';

  var P = global.Pazuru;
  var Catalog = global.PazuruGames;

  /* Her tür için seviye sayısı. Bütün merdiven buna göre dağıtılır (bkz. ladder) ve
     seviye dosyaları bu sayıya göre üretilir — değiştirince `npm run levels` şart. */
  var LEVELS = 100;
  var DIFFS = ['kolay', 'orta', 'zor'];
  var DIFF_LABEL = { kolay: 'Easy', orta: 'Medium', zor: 'Hard' };

  var CAMPAIGN_KEY = 'progress.campaign';
  var DAILY_KEY = 'progress.daily';

  /* ------------------------------------------------------------------ merdiven */

  var ladderCache = {};

  /**
   * Seviye listesi — sürekli artan bir zorluk eğrisi.
   *
   * Izgara boyu hiç küçülmez; her boyut içinde zorluk yükselir. "Kolay" yalnızca en
   * küçük ızgarada, öğretici basamak olarak bulunur — sonraki boyutlar ORTA'dan başlar.
   * Böylece merdiven "4×4 zor → 5×5 kolay" gibi geriye düşmez ama boyut da
   * 4→5→4 diye zıplamaz. İlk seviye en küçük + kolay, son seviye en büyük + zor.
   *
   * Basamak sayısı boyut listesinin uzunluğuna bağlı: k boyut → 3 + 2(k−1) basamak.
   * 100 seviye bunlara eşit bölünür, yani her 7–9 seviyede bir tarife değişir. Boyut
   * listeleri (games.js) bu yüzden geniş tutuldu — üç boyutla basamak başına 14 seviye
   * düşüyordu ve merdiven düzleşiyordu.
   */
  function ladder(gameId) {
    if (ladderCache[gameId]) return ladderCache[gameId];
    var game = Catalog.byId(gameId);
    var sizes = (game && game.sizes) || [5, 7, 9];

    var cells = [];
    sizes.forEach(function (size, si) {
      var diffs = si === 0 ? DIFFS : DIFFS.slice(1);   // ilk boyut kolaydan, sonrakiler ortadan
      diffs.forEach(function (d) { cells.push({ size: size, difficulty: d }); });
    });

    var out = [];
    for (var i = 0; i < LEVELS; i++) {
      var c = cells[Math.floor(i * cells.length / LEVELS)];
      out.push({ size: c.size, difficulty: c.difficulty });
    }
    ladderCache[gameId] = out;
    return out;
  }

  /** Seviyenin bulmaca tarifi: boyut, zorluk ve tohum. */
  function levelSpec(gameId, level) {
    var list = ladder(gameId);
    var idx = Math.max(1, Math.min(LEVELS, level)) - 1;
    return {
      size: list[idx].size,
      difficulty: list[idx].difficulty,
      seed: 'pazuru:campaign:' + gameId + ':' + (idx + 1)
    };
  }

  /* -------------------------------------------------------------- kampanya kaydı */

  function campaignAll() { return P.store.get(CAMPAIGN_KEY, {}); }

  /** { "3": {time, hints, at}, ... } — tamamlanan seviyeler. */
  function campaignDone(gameId) { return campaignAll()[gameId] || {}; }

  function completedCount(gameId) { return Object.keys(campaignDone(gameId)).length; }

  /** Sıradaki oynanacak seviye: tamamlananların en büyüğü + 1. */
  function nextLevel(gameId) {
    var done = campaignDone(gameId), max = 0;
    Object.keys(done).forEach(function (k) { var n = Number(k); if (n > max) max = n; });
    return Math.min(LEVELS, max + 1);
  }

  /**
   * Merdivenin sonuna gelindi mi? Son seviyenin kaydı varsa evet — oraya ancak
   * öncekilerin hepsi bitirilerek gelinir (bkz. isUnlocked).
   *
   * Çağıranlar bunu "Seviye 100" yazmak yerine bitiş durumu göstermek için sorar:
   * nextLevel() tavanda sapladığı için bitmiş bir türde sonsuza kadar son seviyeyi
   * döndürüyordu ve oyuncu tıklayınca bitirdiği bölümü yeniden açıyordu.
   */
  function isCampaignDone(gameId) { return !!campaignDone(gameId)[LEVELS]; }

  /** Seviye 1 hep açık; sonrası bir öncekinin tamamlanmasına bağlı. */
  function isUnlocked(gameId, level) {
    if (level <= 1) return true;
    if (level > LEVELS) return false;
    return !!campaignDone(gameId)[level - 1];
  }

  function recordCampaign(gameId, level, seconds, hints) {
    var all = campaignAll();
    var mine = all[gameId] || (all[gameId] = {});
    var prev = mine[level];
    var improved = !prev || seconds < prev.time;
    mine[level] = {
      time: improved ? seconds : prev.time,
      hints: improved ? hints : prev.hints,
      at: new Date().toISOString().slice(0, 10)
    };
    P.store.set(CAMPAIGN_KEY, all);
    return { first: !prev, improved: improved };
  }

  /* ------------------------------------------------------------- günlük görevler */

  function pad2(x) { return (x < 10 ? '0' : '') + x; }
  function dateKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayKey() { return dateKey(new Date()); }

  function parseKey(key) {
    var p = String(key).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  /** Gelecek tarihler kilitli; bugün ve geçmiş açıktır. */
  function isDateOpen(key) { return key <= todayKey(); }

  var mixCache = {};

  /**
   * Günün zorluk dağılımı: 6 türden rastgele 3'ü ZOR, kalan 3'ü ORTA.
   * Hangi üçünün zor olacağı tarihten türetilen bağımsız bir üreticiyle karılır —
   * yani rastgele ama her cihazda aynı. Küresel tohuma dokunmaz.
   */
  function dailyMix(key) {
    if (mixCache[key]) return mixCache[key];
    var rng = P.makeRng('pazuru:dailymix:' + key);
    var ids = Catalog.list.map(function (g) { return g.id; });

    for (var i = ids.length - 1; i > 0; i--) {        // Fisher-Yates, tohumlu
      var j = Math.floor(rng() * (i + 1));
      var t = ids[i]; ids[i] = ids[j]; ids[j] = t;
    }

    var hardCount = Math.floor(ids.length / 2);       // 6 türde 3
    var map = {};
    ids.forEach(function (id, idx) { map[id] = idx < hardCount ? 'zor' : 'orta'; });
    mixCache[key] = map;
    return map;
  }

  /**
   * Günün bulmaca tarifi. Zorluk dailyMix'ten (3 zor / 3 orta), ızgara boyu
   * ay gününe ve türe göre gelir; böylece günün 6 bulmacası birbirinin aynı olmaz.
   */
  function dailySpec(gameId, key) {
    var game = Catalog.byId(gameId);
    var sizes = (game && game.sizes) || [5, 7, 9];
    var d = parseKey(key);
    var gi = Math.max(0, Catalog.indexOf(gameId));
    return {
      size: sizes[(d.getDate() + gi) % sizes.length],
      difficulty: dailyMix(key)[gameId] || 'orta',
      seed: 'pazuru:daily:' + gameId + ':' + key
    };
  }

  function dailyAll() { return P.store.get(DAILY_KEY, {}); }

  /** O güne ait çözülmüş türler. */
  function dailyDone(key) { return dailyAll()[key] || {}; }

  function dailyCount(key) { return Object.keys(dailyDone(key)).length; }

  function recordDaily(gameId, key, seconds, hints) {
    var all = dailyAll();
    var day = all[key] || (all[key] = {});
    var prev = day[gameId];
    var improved = !prev || seconds < prev.time;
    day[gameId] = {
      time: improved ? seconds : prev.time,
      hints: improved ? hints : prev.hints
    };
    P.store.set(DAILY_KEY, all);
    return { first: !prev, improved: improved, dayComplete: Object.keys(day).length === Catalog.list.length };
  }

  /** Bir ayın günleri: [{key, day, open, done, total}] */
  function monthDays(year, month) {
    var out = [];
    var total = Catalog.list.length;
    var last = new Date(year, month + 1, 0).getDate();
    for (var day = 1; day <= last; day++) {
      var key = year + '-' + pad2(month + 1) + '-' + pad2(day);
      out.push({
        key: key, day: day,
        open: isDateOpen(key),
        today: key === todayKey(),
        done: dailyCount(key),
        total: total
      });
    }
    return out;
  }

  /** Ayın ilk gününün haftanın kaçıncı günü olduğu (Pazartesi = 0). */
  function monthOffset(year, month) {
    return (new Date(year, month, 1).getDay() + 6) % 7;
  }

  global.PazuruProgress = {
    LEVELS: LEVELS,
    DIFF_LABEL: DIFF_LABEL,
    ladder: ladder,
    levelSpec: levelSpec,
    campaignDone: campaignDone,
    completedCount: completedCount,
    nextLevel: nextLevel,
    isCampaignDone: isCampaignDone,
    isUnlocked: isUnlocked,
    recordCampaign: recordCampaign,
    todayKey: todayKey,
    dateKey: dateKey,
    parseKey: parseKey,
    isDateOpen: isDateOpen,
    dailySpec: dailySpec,
    dailyMix: dailyMix,
    dailyDone: dailyDone,
    dailyCount: dailyCount,
    recordDaily: recordDaily,
    monthDays: monthDays,
    monthOffset: monthOffset
  };
})(window);
