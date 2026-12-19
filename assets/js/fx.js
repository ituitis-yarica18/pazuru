/* Pazuru — hamle geri bildirimi: kısa hareket + ses, tek giriş noktası.
 *
 *   PazuruFx.feedback({ before, after, solved, sound, opt, el, svg });
 *   PazuruFx.win(items, reveal);
 *   PazuruFx.pop(el) / fadeIn(el) / shake(el) / glow(els) / reduced()
 *   PazuruFx.haptics.enabled() / setEnabled(bool) / available() / pulse(kind)
 *
 * Hareketler Web Animations API (el.animate) ile, CSS sınıfıyla değil: oyunların
 * render()'ı her çağrıda hücrenin className'ini sıfırdan yazıyor, JS'in eklediği
 * geçici bir sınıf bir sonraki çizimde silinirdi. WAAPI animasyonu sınıflardan
 * bağımsız yaşar.
 *
 * "Hareketi azalt" açıksa ya da tarayıcı el.animate bilmiyorsa hareket atlanır,
 * ses yine çalar. Titreşim (haptik) de buradan çıkar: hareketle aynı anda,
 * aynı olay sınıflandırmasıyla (yerleştirme / tamamlama / hata / kazanma).
 */
(function (global) {
  'use strict';

  function reduced() {
    return !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function sound(name, opt) {
    if (global.PazuruSound) global.PazuruSound.play(name, opt);
  }

  /* ------------------------------------------------------------------ haptik

     @capacitor/haptics yerel eklentisi window.Capacitor.Plugins.Haptics üzerinden
     (paketleyici yok, bkz. shell.js). Tarayıcıda Capacitor yok: available() false,
     pulse() sessizce hiçbir şey yapmaz — web sürümü etkilenmez.

     Ayar ses ayarından AYRI (pazuru.haptics = "on" | "off", varsayılan açık):
     sessize alınmış telefonda titreşim tek geri bildirim olabilir, ya da tersine
     oyuncu sesi açık tutup titreşimi istemeyebilir.

     Çağrılar Promise döndürür; reddedilirse (eklenti eski, cihazda titreşim
     motoru yok) yakalanır — titreşim hiçbir zaman oyunu durdurmamalı. */

  var KIND = {
    light:   { fn: 'impact', arg: { style: 'LIGHT' } },
    medium:  { fn: 'impact', arg: { style: 'MEDIUM' } },
    warning: { fn: 'notification', arg: { type: 'WARNING' } },
    success: { fn: 'notification', arg: { type: 'SUCCESS' } }
  };

  function plugin() {
    var C = global.Capacitor;
    return C && C.Plugins && C.Plugins.Haptics ? C.Plugins.Haptics : null;
  }

  function hapticsEnabled() {
    var P = global.Pazuru;
    var v = P && P.store ? P.store.get('haptics', 'on') : 'on';
    return v !== 'off';
  }

  function setHaptics(on) {
    var P = global.Pazuru;
    if (P && P.store) P.store.set('haptics', on ? 'on' : 'off');
  }

  function pulse(kind) {
    var H = plugin();
    var k = KIND[kind];
    if (!H || !k || !hapticsEnabled() || typeof H[k.fn] !== 'function') return;
    try {
      var r = H[k.fn](k.arg);
      if (r && r.then) r.then(null, function () { /* yok say */ });
    } catch (e) { /* yok say */ }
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

  function cssVar(name) {
    try {
      return global.getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    } catch (e) { return ''; }
  }

  function isSvg(x) { return !!x.ownerSVGElement; }

  /**
   * Tamamlanan grubun (satır, sütun, blok, kafes, ada…) hücrelerinde kısa bir
   * --good-dim dalgası. Kazanma dalgasıyla aynı dil ama daha kısa ve ölçeksiz:
   * oyun sürüyor, tahta yerinden oynamasın. Hücreler listedeki sırayla 25 ms
   * arayla yanar — dizi grubun doğal sırasında (soldan sağa, yukarıdan aşağı).
   *
   * SVG öğesinde box-shadow yok (Hashi adası bir daire): orada kenar kalınlığı
   * kısa bir nabız atar. Renk sınıftan gelir, dokunulmaz.
   */
  function glow(list) {
    if (!list || !list.length || reduced()) return;
    var shine = 'inset 0 0 0 999px ' + (cssVar('--good-dim') || 'transparent');
    var none = 'inset 0 0 0 0 transparent';
    for (var i = 0; i < list.length; i++) {
      var x = list[i];
      if (!x || !x.animate) continue;
      try {
        if (isSvg(x)) {
          x.animate([
            { strokeWidth: '2px' }, { strokeWidth: '5px', offset: 0.4 }, { strokeWidth: '2px' }
          ], { duration: 380, delay: i * 25, easing: 'ease-out' });
        } else {
          x.animate([
            { boxShadow: none }, { boxShadow: shine, offset: 0.35 }, { boxShadow: none }
          ], { duration: 380, delay: i * 25, easing: 'ease-out' });
        }
      } catch (e) { /* yok say */ }
    }
  }

  /** after.groups'ta olup before.groups'ta olmayan grupların öğeleri (tekrarsız). */
  function newGroups(b, a) {
    var out = [];
    if (!a.groups) return out;
    var bg = b.groups || {};
    for (var k in a.groups) {
      if (!a.groups.hasOwnProperty(k) || bg.hasOwnProperty(k)) continue;
      var g = a.groups[k];
      for (var i = 0; i < g.length; i++) if (out.indexOf(g[i]) < 0) out.push(g[i]);
    }
    return out;
  }

  /**
   * Hamleden sonra çağrılır. before/after = { done, bad, groups }: done
   * tamamlanmış kısıt sayısı (blok, kafes, ada…), bad kural ihlali sayısı,
   * groups (isteğe bağlı) şu an tamam olan grupların { anahtar: [öğe] } haritası.
   * Sıra önemli: yeni bir hata tamamlamadan, tamamlama sıradan yerleştirmeden
   * önce gelir.
   *
   * Titreşim: sıradan hamlede hafif. Sürükleyerek boyamada (Nurikabe, opt.step
   * > 0) yalnızca ilk hücre titrer — her hücrede titreşim parmakta vızıltıya
   * dönüşüyordu.
   */
  function feedback(o) {
    if (!o || o.solved) return;               // kazanma kendi sesini çaldı
    var b = o.before || { done: 0, bad: 0 };
    var a = o.after || { done: 0, bad: 0 };
    var appear = o.svg ? fadeIn : pop;
    var fresh = newGroups(b, a);
    if (a.bad > b.bad) {
      sound('error');
      pulse('warning');
      shake(o.el);
    } else if (a.done > b.done || fresh.length) {
      sound('complete');
      pulse('medium');
      appear(o.el);
      glow(fresh);
    } else {
      sound(o.sound, o.opt);
      if (!(o.opt && o.opt.step > 0)) pulse('light');
      if (o.sound !== 'erase') appear(o.el);
    }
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
    pulse('success');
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
    glow: glow,
    feedback: feedback,
    win: win,
    haptics: {
      available: function () { return !!plugin(); },
      enabled: hapticsEnabled,
      setEnabled: setHaptics,
      pulse: pulse
    }
  };
})(window);
