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

  /* short: düğmenin içine sığan etiket. label/title uzun açıklama olarak kalır.
     icon: icons.js'teki simge adı (emoji değil — bkz. icons.js). */
  var TIERS = [
    { id: 'random', cost: 10, icon: 'dice', short: 'Random',
      label: 'Random cell', title: 'Reveals a correct cell on the board' },
    { id: 'status', cost: 20, icon: 'check', short: 'Check',
      label: 'Check progress', title: 'Shows how many of your moves are right and wrong' },
    { id: 'target', cost: 30, icon: 'target', short: 'Reveal Cell',
      label: 'Reveal a chosen spot', title: 'Tap this first, then tap the spot you want on the board' }
  ];

  var cfg = null;
  var arming = false;
  var host = null;

  function wallet() { return P.wallet; }

  /* İpucu sesleri. Açma bulmacayı bitirdiyse kazanma sesi zaten çaldı; üstüne
     ipucu sesi binmesin diye yalnızca bulmaca hâlâ oynanırken çalar. */
  function sound(name, always) {
    if (!global.PazuruSound) return;
    if (!always && cfg && !cfg.playable()) return;
    global.PazuruSound.play(name);
  }

  function iconHtml(name) {
    return global.PazuruIcons ? global.PazuruIcons.get(name) : '';
  }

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
      if (arming) notify('Tap the spot on the board you want to reveal · <b>' + tier.cost + ' 🪙</b>');
      return;
    }

    if (wallet().balance() < tier.cost) {
      notify('Not enough coins — you need <b>' + tier.cost + ' 🪙</b>. Finish levels to earn more.', 'bad');
      sound('poor', true);
      return;
    }

    if (tier.id === 'random') {
      if (!cfg.revealRandom(true)) { notify('Nothing left to reveal.', 'bad'); sound('poor', true); return; }
      wallet().spend(tier.cost);
      notify('Cell revealed · <b>−' + tier.cost + ' 🪙</b>');
      sound('hint');
    } else {
      var s = cfg.status();
      wallet().spend(tier.cost);
      notify('<b>' + s.correct + '</b> right · <b>' + s.wrong + '</b> wrong · ' +
        s.left + ' empty <small>−' + tier.cost + ' 🪙</small>', s.wrong ? 'warn' : 'good');
      sound(s.wrong ? 'check-bad' : 'check-good');
    }
    if (cfg.after) cfg.after();
    render();
  }

  /** Oyun, tahtadaki tıklamayı buraya yönlendirir. Harcama burada olur. */
  function tryTarget(payload) {
    if (!arming || !cfg) return false;
    var tier = TIERS[2];
    if (wallet().balance() < tier.cost) {
      notify('Not enough coins — you need <b>' + tier.cost + ' 🪙</b>.', 'bad');
      sound('poor', true);
      setArming(false);
      return true;
    }
    if (!cfg.revealAt(payload)) {
      notify('That spot is already correct or can’t be revealed — pick another.', 'bad');
      sound('poor', true);
      return true;                              // tıklama tüketildi, coin düşmedi
    }
    wallet().spend(tier.cost);
    notify('Spot revealed · <b>−' + tier.cost + ' 🪙</b>');
    sound('hint');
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
        var name = t.label + ' — ' + t.cost + ' coins · ' + t.title;
        return '<button class="btn hint-btn' + (t.id === 'target' && arming ? ' on' : '') +
          (coins < t.cost ? ' poor' : '') + '"' +
          ' data-tier="' + t.id + '" title="' + name + '" aria-label="' + name + '"' +
          (disabled ? ' disabled' : '') + '>' +
          '<span class="hi">' + iconHtml(t.icon) + '</span>' +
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
