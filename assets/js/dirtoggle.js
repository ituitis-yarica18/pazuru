/* Pazuru — döngü yönü düğmesi.
 *
 * Slitherlink, Nurikabe ve Hashiwokakero'da hücre/kenar durumu bir döngüde ilerler
 * (örn. boş → çizgi → ✕ → boş). Masaüstünde sol tık ileri, sağ tık geri gider.
 * Dokunmatikte sağ tık YOKTUR — bu düğme onun karşılığıdır: basılıyken dokunuşlar
 * döngüyü ters yönde ilerletir.
 *
 * Neden uzun basma değil: Nurikabe'de basılı tutup sürükleyerek boyama var, uzun
 * basma orada oynanışla çakışıyor. Neden çift dokunma değil: tek dokunmanın
 * tepkisini geciktiriyor, hızlı oynarken tökezliyor. Düğme yer kaplar ama üç
 * oyunda da aynı şekilde çalışır ve görünür — oyuncunun keşfetmesi gerekmez.
 *
 * Sağ tık masaüstünde çalışmayı sürdürür ve düğmeye GÖRE ters yöne gider:
 * düğme basılıyken sağ tık ileri gider. İki giriş yolu birbirini iptal etmez.
 *
 *   PazuruDir.mount(document.getElementById('dir'));
 *   cycle(i, PazuruDir.value());        // sol tık / dokunma
 *   cycle(i, -PazuruDir.value());       // sağ tık
 */
(function (global) {
  'use strict';

  var dir = 1;
  var btn = null;

  /* Simge tam daire ok (icons.js cycle-cw/ccw). Eskiden ↻/↺ karakterleriydi ve
     geri al/yinele'nin ↶/↷ okuyla karışıyordu; biçimce ayrı çizildi. */
  var FACE = {
    '1': { icon: 'cycle-cw', title: 'Direction: forward — each tap moves to the next state' },
    '-1': { icon: 'cycle-ccw', title: 'Direction: backward — each tap goes back to the previous state' }
  };

  function paint() {
    if (!btn) return;
    var f = FACE[String(dir)];
    if (global.PazuruIcons) global.PazuruIcons.set(btn, f.icon);
    btn.title = f.title;
    btn.setAttribute('aria-label', f.title);
    btn.setAttribute('aria-pressed', String(dir === -1));
  }

  function set(v) {
    dir = v < 0 ? -1 : 1;
    paint();
  }

  function mount(button) {
    if (!button) return;
    btn = button;
    btn.hidden = false;
    paint();
    btn.addEventListener('click', function () { set(-dir); });
  }

  global.PazuruDir = {
    mount: mount,
    value: function () { return dir; }
  };
})(window);
