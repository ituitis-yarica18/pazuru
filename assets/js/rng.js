/* Pazuru — tohumlanabilir rastgelelik.
 *
 * Kampanya seviyeleri ve günlük görevler her açılışta AYNI bulmacayı vermek zorunda.
 * Bu yüzden üreteçler doğrudan Math.random yerine Pazuru.random üzerinden çalışır:
 * tohum verilmişse deterministik dizi, verilmemişse normal Math.random.
 *
 * Üreteçler bu dosya yüklenmemişse (ör. Node testleri) Math.random'a düşer.
 */
(function (global) {
  'use strict';

  var current = null;   // tohumlu üretici ya da null (serbest mod)

  /** mulberry32 — küçük durum, iyi dağılım, tarayıcılar arası aynı sonuç. */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Metinden 32-bit tohum (cyrb53 türevi). Aynı metin her yerde aynı sayıyı verir. */
  function hashSeed(str) {
    str = String(str);
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)) % 4294967296;
  }

  var api = {
    /** Üreteçlerin çağırdığı tek rastgelelik kaynağı. */
    random: function () { return current ? current() : Math.random(); },

    /** Küresel duruma dokunmayan, bağımsız ve deterministik bir üretici. */
    makeRng: function (seed) {
      return mulberry32(typeof seed === 'number' ? (seed >>> 0) : hashSeed(seed));
    },

    /** Bundan sonraki üretimi verilen tohuma bağlar. */
    setSeed: function (seed) {
      current = mulberry32(typeof seed === 'number' ? (seed >>> 0) : hashSeed(seed));
    },

    /** Serbest (tohumsuz) moda döner. */
    clearSeed: function () { current = null; },

    seeded: function () { return current !== null; },

    hashSeed: hashSeed
  };

  global.Pazuru = global.Pazuru || {};
  for (var k in api) if (api.hasOwnProperty(k)) global.Pazuru[k] = api[k];
})(window);
