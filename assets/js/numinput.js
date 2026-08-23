/* Pazuru — dokunmatikte rakam girişi.
 *
 * Tahtanın altındaki 1–9 tuş takımı kaldırıldı; girişler klavyeden yapılıyor.
 * Masaüstünde bu zaten çalışıyordu (game.js'teki document keydown), ama telefonda
 * fiziksel klavye yok. Bu dosya aradaki boşluğu kapatır: dokunmatik bir cihazda
 * hücreye basıldığında görünmez bir <input> odaklanır ve işletim sistemi kendi
 * sayı klavyesini açar.
 *
 * Neden keydown değil de input olayı: Android yazılım klavyeleri çoğu zaman
 * anlamlı bir `key` değeri üretmez (hepsi "Unidentified" gelir), ama `input`
 * olayı her zaman doğru metni taşır.
 *
 * Silme hilesi: alan boşken Backspace hiçbir olay üretmez. Bu yüzden içeride
 * her zaman tek bir dolgu karakteri tutulur — Backspace onu silince değer
 * boşalır ve bunu "sil" komutu olarak okuruz.
 *
 *   PazuruNumInput.mount({
 *     host:    tahtanın kapsayıcısı (input buraya eklenir),
 *     max:     function () { return S.n; },      // kabul edilen en büyük rakam
 *     enabled: function () { return !!S && S.selected >= 0 && !S.solved; },
 *     onDigit: function (d) { place(S.selected, d); }   // d = 0 → sil
 *   });
 *   PazuruNumInput.open();     // hücre seçildiğinde, kullanıcı hareketi içinde
 */
(function (global) {
  'use strict';

  var FILLER = ' ';        // görünmez dolgu: Backspace'in olay üretmesi için
  var cfg = null;
  var input = null;

  /** Yalnızca dokunmatik cihazlarda klavye açılır; farede zaten fiziksel klavye var. */
  function isTouch() {
    return global.matchMedia && global.matchMedia('(pointer: coarse)').matches;
  }

  function reset() {
    if (!input) return;
    input.value = FILLER;
    try { input.setSelectionRange(FILLER.length, FILLER.length); } catch (e) { /* desteklemeyen tarayıcı */ }
  }

  function onInput() {
    if (!cfg || !input) return;
    var raw = input.value;
    reset();
    if (!cfg.enabled()) return;

    if (raw.length <= FILLER.length) { cfg.onDigit(0); return; }   // dolgu silindi → sil

    var last = raw.charAt(raw.length - 1);
    if (last === '0') { cfg.onDigit(0); return; }
    var d = Number(last);
    if (d >= 1 && d <= cfg.max()) cfg.onDigit(d);
  }

  function mount(hooks) {
    cfg = hooks;
    if (!cfg || !cfg.host || input) return;

    input = document.createElement('input');
    input.className = 'ghost-input';
    input.type = 'text';
    input.inputMode = 'numeric';
    input.setAttribute('aria-hidden', 'true');
    input.setAttribute('tabindex', '-1');
    /* Klavyenin kendi yardımcılarını sustur: düzeltme ve büyük harf burada zararlı. */
    input.autocapitalize = 'off';
    input.autocomplete = 'off';
    input.spellcheck = false;

    input.addEventListener('input', onInput);
    cfg.host.appendChild(input);
    reset();
  }

  /** Hücre seçildiğinde çağrılır — tarayıcının klavyeyi açması için tıklama olayının içinde olmalı. */
  function open() {
    if (!input || !isTouch()) return;
    reset();
    input.focus({ preventScroll: true });
  }

  function close() {
    if (input) input.blur();
  }

  /** Tahtayı ölçerken kullanılır: klavye açıkken yeniden boyutlandırma istenmez. */
  function focused() {
    return !!input && document.activeElement === input;
  }

  global.PazuruNumInput = { mount: mount, open: open, close: close, focused: focused };
})(window);
