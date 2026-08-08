/* Pazuru — coin cüzdanı.
 *
 * Coin kazanma: kampanyada seviye başına, günlük görevde bulmaca başına ve günü
 * tamamlayınca bonus. Harcama: üç kademeli ipucu (bkz. hints.js).
 *
 * Ödüller yalnızca İLK tamamlamada verilir; bitmiş bir bölümü tekrar oynamak coin
 * üretmez (yoksa aynı seviye döngüye alınıp sonsuz coin basılabilirdi).
 */
(function (global) {
  'use strict';

  var P = global.Pazuru;
  var KEY = 'wallet';
  var STARTING = 100;          // yeni oyuncu ipucu sistemini deneyebilsin diye

  var listeners = [];

  function read() {
    var w = P.store.get(KEY, null);
    if (!w || typeof w.coins !== 'number') {
      w = { coins: STARTING, earned: STARTING, spent: 0 };
      P.store.set(KEY, w);
    }
    return w;
  }

  function write(w) {
    P.store.set(KEY, w);
    for (var i = 0; i < listeners.length; i++) listeners[i](w.coins);
  }

  function balance() { return read().coins; }

  function add(amount) {
    if (!(amount > 0)) return balance();
    var w = read();
    w.coins += amount;
    w.earned = (w.earned || 0) + amount;
    write(w);
    return w.coins;
  }

  /** Yeterli bakiye varsa düşer ve true döner. */
  function spend(amount) {
    var w = read();
    if (w.coins < amount) return false;
    w.coins -= amount;
    w.spent = (w.spent || 0) + amount;
    write(w);
    return true;
  }

  function onChange(fn) { listeners.push(fn); fn(balance()); }

  /** Sayfa başlığındaki coin rozetini kurar ve bakiye değiştikçe günceller. */
  function mountBadge(host) {
    var el = host || document.getElementById('coin-badge');
    if (!el) return;
    el.className = 'coin-badge';
    onChange(function (coins) {
      el.innerHTML = '<span class="coin">🪙</span><b>' + coins + '</b>';
    });
  }

  /** Kısa "+N coin" bildirimi. */
  function toast(amount, note) {
    var box = document.createElement('div');
    box.className = 'coin-toast';
    box.innerHTML = '<span class="coin">🪙</span> +' + amount + (note ? ' <small>' + note + '</small>' : '');
    document.body.appendChild(box);
    setTimeout(function () { box.classList.add('out'); }, 1400);
    setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 1900);
  }

  global.Pazuru.wallet = {
    balance: balance,
    add: add,
    spend: spend,
    onChange: onChange,
    mountBadge: mountBadge,
    toast: toast,
    STARTING: STARTING
  };
})(window);
