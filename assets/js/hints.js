/* Pazuru — coin ile çalışan üç kademeli ipucu sistemi.
 *
 *   🎲 Rastgele kare göster   10 coin  — doğru bir hücreyi/kenarı açar
 *   ✓  Şu anki durumu kontrol 20 coin  — kaç doğru, kaç yanlış hamle var
 *   🎯 Seçili yeri göster     30 coin  — oyuncunun gösterdiği yerin doğrusunu açar
 *
 * Üçüncü kademe "önce düğmeye bas, sonra tahtada yeri tıkla" şeklinde çalışır:
 * coin ancak geçerli bir hedef seçilince düşer, yanlışlıkla harcama olmaz.
 *
 * Her oyun kendi tahta anlamını bilir; buraya yalnızca dört kanca verir:
 *   playable()      → şu an ipucu alınabilir mi
 *   revealRandom()  → rastgele bir doğruyu açtı mı (bool)
 *   status()        → { correct, wrong, left }
 *   revealAt(hedef) → o hedefi açtı mı (bool)
 */
(function (global) {
  'use strict';

  var P = global.Pazuru;

  /* short: düğmenin içine sığan etiket. label/title uzun açıklama olarak kalır. */
  var TIERS = [
    { id: 'random', cost: 10, icon: '🎲', short: 'Rastgele',
      label: 'Rastgele kare', title: 'Tahtadaki doğru bir kareyi açar' },
    { id: 'status', cost: 20, icon: '✓', short: 'Kontrol Et',
      label: 'Durumu kontrol et', title: 'Kaç doğru, kaç yanlış hamle yaptığını gösterir' },
    { id: 'target', cost: 30, icon: '🎯', short: 'Seçileni Göster',
      label: 'Seçili yeri göster', title: 'Önce bas, sonra tahtada istediğin yeri tıkla' }
  ];

  var cfg = null;
  var arming = false;
  var host = null;

  function wallet() { return P.wallet; }

  function setArming(on) {
    arming = !!on;
    if (host) host.classList.toggle('arming', arming);
    document.body.classList.toggle('picking-target', arming);
    render();
  }

  function notify(text, kind) {
    var box = document.createElement('div');
    box.className = 'hint-toast' + (kind ? ' ' + kind : '');
    box.innerHTML = text;
    document.body.appendChild(box);
    setTimeout(function () { box.classList.add('out'); }, 2200);
    setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 2700);
  }

  function buy(tier) {
    if (!cfg || !cfg.playable()) return;

    if (tier.id === 'target') {
      setArming(!arming);                      // coin hedef seçilince düşer
      if (arming) notify('Açmak istediğin yeri tahtada tıkla · <b>' + tier.cost + ' 🪙</b>');
      return;
    }

    if (wallet().balance() < tier.cost) {
      notify('Yetersiz coin — <b>' + tier.cost + ' 🪙</b> gerekiyor. Bölüm bitirerek kazanabilirsin.', 'bad');
      return;
    }

    if (tier.id === 'random') {
      if (!cfg.revealRandom(true)) { notify('Açılacak yer kalmadı.', 'bad'); return; }
      wallet().spend(tier.cost);
      notify('Bir kare açıldı · <b>−' + tier.cost + ' 🪙</b>');
    } else {
      var s = cfg.status();
      wallet().spend(tier.cost);
      notify('<b>' + s.correct + '</b> doğru · <b>' + s.wrong + '</b> yanlış · ' +
        s.left + ' boş <small>−' + tier.cost + ' 🪙</small>', s.wrong ? 'warn' : 'good');
    }
    if (cfg.after) cfg.after();
    render();
  }

  /** Oyun, tahtadaki tıklamayı buraya yönlendirir. Harcama burada olur. */
  function tryTarget(payload) {
    if (!arming || !cfg) return false;
    var tier = TIERS[2];
    if (wallet().balance() < tier.cost) {
      notify('Yetersiz coin — <b>' + tier.cost + ' 🪙</b> gerekiyor.', 'bad');
      setArming(false);
      return true;
    }
    if (!cfg.revealAt(payload)) {
      notify('Burası zaten doğru ya da açılamaz — başka bir yer seç.', 'bad');
      return true;                              // tıklama tüketildi, coin düşmedi
    }
    wallet().spend(tier.cost);
    notify('Seçtiğin yer açıldı · <b>−' + tier.cost + ' 🪙</b>');
    setArming(false);
    if (cfg.after) cfg.after();
    return true;
  }

  /**
   * Tek satır, üç düğme. Her düğmede üstte simge + fiyat, altta kısa etiket.
   * Bakiye burada tekrarlanmaz — üst durum çubuğunda duruyor.
   */
  function render() {
    if (!host) return;
    var coins = wallet().balance();
    var live = cfg && cfg.playable();

    host.innerHTML =
      '<div class="hint-row">' +
      TIERS.map(function (t) {
        var disabled = !live || (t.id !== 'target' && coins < t.cost);
        var name = t.label + ' — ' + t.cost + ' coin · ' + t.title;
        return '<button class="btn hint-btn' + (t.id === 'target' && arming ? ' on' : '') +
          (coins < t.cost ? ' poor' : '') + '"' +
          ' data-tier="' + t.id + '" title="' + name + '" aria-label="' + name + '"' +
          (disabled ? ' disabled' : '') + '>' +
          '<span class="hi">' + t.icon + '</span>' +
          '<span class="hc">' + t.cost + '</span>' +
          '<span class="hl">' + t.short + '</span></button>';
      }).join('') +
      '</div>';
  }

  /** Oyun sayfası açılışta bir kez çağırır. */
  function mount(container, hooks) {
    host = container;
    cfg = hooks;
    if (!host) return;

    host.className = 'hints';
    host.addEventListener('click', function (ev) {
      var b = ev.target.closest('.hint-btn');
      if (!b || b.disabled) return;
      var tier = TIERS.filter(function (t) { return t.id === b.dataset.tier; })[0];
      if (tier) buy(tier);
    });

    wallet().onChange(render);
    render();
  }

  global.PazuruHints = {
    mount: mount,
    render: render,
    arming: function () { return arming; },
    cancel: function () { setArming(false); },
    tryTarget: tryTarget,
    TIERS: TIERS
  };
})(window);
