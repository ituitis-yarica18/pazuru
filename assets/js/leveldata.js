/* Pazuru — önceden üretilmiş kampanya seviyeleri.
 *
 * Kampanya bulmacaları oyun açılırken üretilmez; assets/levels/<oyun>.js içinde
 * hazır durur ve buradan okunur. İki kazanç: her oyuncu aynı seviyede aynı
 * bulmacayı görür, ve seviye üretim beklemesi olmadan anında açılır.
 *
 * Dosyalar tools yerine mobile/build-levels.mjs ile üretilir; tohumlar seviyeye
 * bağlı olduğu için çıktı deterministiktir (aynı betik aynı bulmacaları verir).
 *
 * GÜNLÜK GÖREV buraya girmez: günün bulmacası tarihten türeyen tohumla üretilir,
 * önceden yazılamaz. Bu yüzden çağıranlar yalnızca kampanya modunda sorar.
 *
 * Veri PazuruLevelBank altında durur, PazuruLevels DEĞİL: o ad assets/js/levels.js'in
 * (bölüm seçici kutusu). Aynı adı kullanmak sessizce bozuyordu — get() null döner,
 * oyun üreticiye düşer ve hazır seviyeler hiç kullanılmazdı.
 *
 * Veri yoksa null döner — çağıran taraf üreticiye düşer. Yani seviye dosyası
 * eksik ya da bozuk olsa bile oyun oynanır kalır.
 */
(function (global) {
  'use strict';

  /**
   * Seviyenin hazır bulmacası. Dönen nesne her çağrıda YENİ bir kopyadır:
   * game.js tahtayı oynarken değiştiriyor, paylaşılan nesne ikinci açılışta
   * yarım kalmış hâliyle gelirdi.
   */
  /**
   * Tipli dizileri geri kurar. Tahtalar Int8Array/Int32Array taşıyor; düz JSON
   * bunları nesneye çeviriyor ve .length ile dizi davranışı kayboluyor — o hâlde
   * bulmaca çözülemez oluyor. Üretici tarafı {__ta, d} olarak sarıyor, burası açıyor.
   * Aynı gezinme kopyayı da üretir: dönen nesne her çağrıda yenidir, çünkü game.js
   * tahtayı oynarken değiştiriyor.
   */
  function ac(v) {
    if (!v || typeof v !== 'object') return v;
    if (v.__ta) {
      var Tip = global[v.__ta];
      return Tip ? new Tip(v.d) : v.d.slice();
    }
    var i;
    if (Object.prototype.toString.call(v) === '[object Array]') {
      var dizi = [];
      for (i = 0; i < v.length; i++) dizi[i] = ac(v[i]);
      return dizi;
    }
    var o = {};
    for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = ac(v[k]);
    return o;
  }

  function get(gameId, level) {
    var all = global.PazuruLevelBank;
    if (!all || !all[gameId]) return null;
    var puzzle = all[gameId][level];
    if (!puzzle) return null;
    try {
      return ac(puzzle);
    } catch (e) {
      return null;
    }
  }

  global.PazuruLevelData = { get: get };
})(window);
