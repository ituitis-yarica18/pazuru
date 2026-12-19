/* Pazuru — hamle geri bildirimi: kısa hareket + ses, tek giriş noktası.
 *
 *   PazuruFx.feedback({ before, after, solved, sound, opt, el, svg });
 *   PazuruFx.win(items, reveal);
 *   PazuruFx.pop(el) / fadeIn(el) / shake(el) / reduced()
 *
 * Hareketler Web Animations API (el.animate) ile, CSS sınıfıyla değil: oyunların
 * render()'ı her çağrıda hücrenin className'ini sıfırdan yazıyor, JS'in eklediği
 * geçici bir sınıf bir sonraki çizimde silinirdi. WAAPI animasyonu sınıflardan
 * bağımsız yaşar.
 *
 * "Hareketi azalt" açıksa ya da tarayıcı el.animate bilmiyorsa hareket atlanır,
 * ses yine çalar. Faz B'de titreşim (haptik) de buraya eklenecek.
 */
(function (global) {
  'use strict';

  function reduced() {
    return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function sound(name, opt) {
    if (global.PazuruSound) global.PazuruSound.play(name, opt);
  }

  /** el tek öğe ya da öğe dizisi olabilir (Hashi'de çift köprünün iki çizgisi). */
  function each(el, fn) {
    if (!el) return;
    if (el.length !== undefined && !el.animate) {
      for (var i = 0; i < el.length; i++) each(el[i], fn);
      return;
    }
    if (!el.animate || reduced()) return;
    try { fn(el); } catch (e) { /* hareket hiçbir zaman oyunu durdurmamalı */ }
  }

  function pop(el) {
    each(el, function (x) {
      x.animate([
        { transform: 'scale(.9)' },
        { transform: 'scale(1.06)', offset: 0.6 },
        { transform: 'scale(1)' }
      ], { duration: 160, easing: 'cubic-bezier(.34, 1.56, .64, 1)' });
    });
  }

  /* SVG çizgileri için: SVG öğesinde scale'in dönüş noktası (transform-origin)
     tahtanın köşesine düşüyor ve çizgi yerinden kayıyor; opaklık güvenli. */
  function fadeIn(el) {
    each(el, function (x) {
      x.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 120, easing: 'ease-out' });
    });
  }

  function shake(el) {
    each(el, function (x) {
      x.animate([
        { transform: 'translateX(0)' },
        { transform: 'translateX(-5px)' },
        { transform: 'translateX(5px)' },
        { transform: 'translateX(-3px)' },
        { transform: 'translateX(0)' }
      ], { duration: 280, easing: 'ease-in-out' });
    });
  }

  /**
   * Hamleden sonra çağrılır. before/after = { done, bad }: done tamamlanmış
   * kısıt sayısı (blok, kafes, ada…), bad kural ihlali sayısı. Sıra önemli:
   * yeni bir hata tamamlamadan, tamamlama sıradan yerleştirmeden önce gelir.
   */
  function feedback(o) {
    if (!o || o.solved) return;               // kazanma kendi sesini çaldı
    var b = o.before || { done: 0, bad: 0 };
    var a = o.after || { done: 0, bad: 0 };
    var appear = o.svg ? fadeIn : pop;
    if (a.bad > b.bad) {
      sound('error');
      shake(o.el);
    } else if (a.done > b.done) {
      sound('complete');
      appear(o.el);
    } else {
      sound(o.sound, o.opt);
      if (o.sound !== 'erase') appear(o.el);
    }
  }

  function cssVar(name) {
    try {
      return global.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    } catch (e) { return ''; }
  }

  /**
   * Kazanma sahnesi: önce tahta (dalga ya da nabız), sonra kart + konfeti.
   * items = [{ el, d }] — d çapraz sıra (r + c), dalga sol üstten akar.
   * reveal() kartı açar; bir kez çağrılır.
   */
  function win(items, reveal) {
    var done = false;
    function show() {
      if (done) return;
      done = true;
      if (reveal) reveal();
    }
    function showWithConfetti() {
      show();
      if (global.PazuruConfetti) global.PazuruConfetti.burst();
    }

    if (reduced() || !items || !items.length) { show(); return; }

    if (items.length === 1) {
      var board = items[0].el;
      if (board && board.animate) {
        try {
          board.animate([
            { transform: 'scale(1)' },
            { transform: 'scale(1.03)', offset: 0.5 },
            { transform: 'scale(1)' }
          ], { duration: 420, easing: 'ease-in-out' });
        } catch (e) { /* yok say */ }
      }
      setTimeout(showWithConfetti, 480);
      return;
    }

    var maxD = 0, i;
    for (i = 0; i < items.length; i++) if (items[i].d > maxD) maxD = items[i].d;
    var step = Math.min(30, 420 / Math.max(1, maxD));
    var glow = 'inset 0 0 0 999px ' + (cssVar('--good-dim') || 'transparent');
    var none = 'inset 0 0 0 0 transparent';
    for (i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it.el || !it.el.animate) continue;
      try {
        it.el.animate([
          { transform: 'scale(1)', boxShadow: none },
          { transform: 'scale(1.12)', boxShadow: glow, offset: 0.4 },
          { transform: 'scale(1)', boxShadow: none }
        ], { duration: 360, delay: it.d * step, easing: 'ease-out' });
      } catch (e) { /* yok say */ }
    }
    setTimeout(showWithConfetti, maxD * step + 420);
  }

  global.PazuruFx = {
    reduced: reduced,
    pop: pop,
    fadeIn: fadeIn,
    shake: shake,
    feedback: feedback,
    win: win
  };
})(window);
