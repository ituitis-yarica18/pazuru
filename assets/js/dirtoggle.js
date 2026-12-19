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
 * Basınca düğmenin üstünde 1,6 sn'lik bir balon yeni dokunuş sırasını gösterir
 * (mini görsel + kısa metin). Oyuncu düğmenin ne işe yaradığını unutuyordu
 * (2026-12-19, kullanıcı geri bildirimi); kural kutusu bunu anlatıyor ama oyun
 * ortasında açılmıyor. Balon tıklamayı engellemez (pointer-events: none).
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

  /* Her oyunun döngüsü — kendi cycle kodundan doğrulandı, ileri yön (+1):
       Nurikabe     marks   0 boş → 1 deniz → 2 ada işareti → 0
       Slitherlink  edges   0 boş → 1 çizgi → 2 ✕ → 0
       Hashi        values  0 yok → 1 tek köprü → 2 çift köprü → 0
     Ters yön aynı döngüyü öbür taraftan dolaşır. Döngü burada ikinci kez
     yazılıyor; oyunlardaki sıra değişirse bu tablo da değişmeli. */
  var STEPS = {
    nurikabe: [
      { c: 'dt-empty', t: 'empty' }, { c: 'dt-sea', t: 'sea' }, { c: 'dt-island', t: 'island' }
    ],
    slitherlink: [
      { c: 'dt-none', t: 'empty' }, { c: 'dt-line', t: 'line' }, { c: 'dt-cross', t: '✕' }
    ],
    hashiwokakero: [
      { c: 'dt-none', t: 'none' }, { c: 'dt-single', t: 'single' }, { c: 'dt-double', t: 'double' }
    ]
  };

  function order() {
    var game = document.body && document.body.dataset.game;
    var s = STEPS[game];
    if (!s) return null;
    return dir === 1 ? s : [s[0], s[2], s[1]];
  }

  var tip = null, tipTimers = [];

  function hideTip() {
    tipTimers.forEach(clearTimeout);
    tipTimers = [];
    if (tip && tip.parentNode) tip.parentNode.removeChild(tip);
    tip = null;
  }

  /** Düğmenin üstünde yeni sırayı gösteren balon. Ekran kenarına taşmasın diye
      yatay konum ölçülüp sıkıştırılır; ok işareti düğmenin ortasında kalır. */
  function showTip() {
    var steps = order();
    if (!steps || !btn) return;
    hideTip();
    var html = steps.map(function (st) {
      return '<span class="dt-step"><i class="dt-ico ' + st.c + '" aria-hidden="true"></i>' + st.t + '</span>';
    }).join('<span class="dt-arrow" aria-hidden="true">→</span>');
    tip = document.createElement('div');
    tip.className = 'dir-tip';
    tip.setAttribute('role', 'status');
    tip.innerHTML = '<b>' + (dir === 1 ? 'Tap order' : 'Reversed order') + '</b>' +
      '<span class="dt-seq">' + html + '</span>';
    document.body.appendChild(tip);

    var r = btn.getBoundingClientRect();
    var vw = document.documentElement.clientWidth || global.innerWidth;
    var w = tip.offsetWidth;
    var mid = r.left + r.width / 2;
    var left = Math.max(8, Math.min(mid - w / 2, vw - w - 8));
    tip.style.left = left + 'px';
    tip.style.top = (r.top - tip.offsetHeight - 10) + 'px';
    tip.style.setProperty('--arrow-x', (mid - left) + 'px');

    tipTimers.push(setTimeout(function () { if (tip) tip.classList.add('out'); }, 1400));
    tipTimers.push(setTimeout(hideTip, 1650));
  }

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
    btn.addEventListener('click', function () { set(-dir); showTip(); });
    global.addEventListener('resize', hideTip);
  }

  global.PazuruDir = {
    mount: mount,
    value: function () { return dir; }
  };
})(window);
