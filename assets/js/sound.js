/* Pazuru — ses efektleri.
 *
 *   PazuruSound.play('place', { digit: 5 });   // opt: { digit, step, n, at }
 *   PazuruSound.enabled() / setEnabled(bool) / toggle()
 *   PazuruSound.buttonHtml()                   // ayarlar ve duraklat kutusundaki düğme
 *
 * Dosya yok, kütüphane yok: her ses Web Audio ile o an sentezlenir (sine/triangle,
 * C majör pentatonik). Telif ve indirme derdi yok, APK büyümüyor, ağ izni gerekmiyor.
 *
 * Ayar tek anahtar: pazuru.sound = "on" | "off", varsayılan açık. Uygulama çok
 * sayfalı; her sayfa açılışta bu anahtarı okur, durum başka yolla taşınmaz.
 * Kapalıyken AudioContext HİÇ oluşturulmaz.
 *
 * Tarayıcı desteği yoksa (eski WebView, AudioContext yok) modül sessizce hiçbir
 * şey yapmaz — oyun bozulmamalı.
 */
(function (global) {
  'use strict';

  var P = global.Pazuru;
  var AC = global.AudioContext || global.webkitAudioContext;

  var ctx = null;          // ilk play()'de kurulur, sayfa yüklenirken değil
  var master = null;
  var voices = 0;          // çalan + zamanlanmış osilatör sayısı
  var MAX_VOICES = 8;      // düşük donanımda çıtırtının ana nedeni aşırı polifoni
  var lastAt = {};         // ad → son çalınma (ms)

  /* Aynı ses bu kadar ms içinde ikinci kez çalmaz. Sürüklemede boyama çok sık
     tetiklenir; hata sesi art arda gelince rahatsız eder, saniyede bir yeter. */
  var GAP = { paint: 45, error: 1000 };
  var GAP_DEFAULT = 40;

  /* Kazanma ve coin bulmaca başına bir kez çalar ve ikisi birlikte 8 osilatörü
     zaten doldurur; son hamlenin sesi hâlâ sönerken atlanmasınlar diye sınırdan
     muaflar. */
  var NO_LIMIT = { win: 1, coin: 1 };

  var PENTA = [262, 294, 330, 392, 440, 523, 587, 659, 784];
  var P2 = [196, 220, 262, 294, 330, 392, 440, 523];

  /* -------------------------------------------------------------------- ayar */

  function enabled() {
    var v = P && P.store ? P.store.get('sound', 'on') : 'on';
    return v !== 'off';
  }

  /* ----------------------------------------------------------- ses zinciri */

  /** osc → env → [lowpass] → master(0.6) → kompresör → hoparlör */
  function ensure() {
    if (ctx) return ctx;
    if (!AC) return null;
    try {
      ctx = new AC({ latencyHint: 'interactive' });
    } catch (e) {
      // Eski WebView seçenek nesnesini tanımıyor: seçeneksiz yeniden dene.
      try { ctx = new AC(); } catch (e2) { ctx = null; return null; }
    }
    try {
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.15;
      comp.connect(ctx.destination);
      master = ctx.createGain();
      master.gain.value = 0.6;
      master.connect(comp);
    } catch (e3) {
      ctx = null; master = null;
      return null;
    }
    voices = 0;
    return ctx;
  }

  function safeResume() {
    if (!ctx || !ctx.resume) return;
    try {
      var pr = ctx.resume();
      if (pr && pr.catch) pr.catch(function () {});
    } catch (e) { /* yok say */ }
  }

  function safeSuspend() {
    if (!ctx || !ctx.suspend || ctx.state !== 'running') return;
    try {
      var pr = ctx.suspend();
      if (pr && pr.catch) pr.catch(function () {});
    } catch (e) { /* yok say */ }
  }

  /**
   * Kilit açma. WebView bağlamı kullanıcı dokunuşu olmadan başlatmıyor; her
   * dokunuşta askıdaysa resume() denenir. 300 ms sonra hâlâ çalışmıyorsa bağlam
   * bozulmuş sayılır (bazı WebView'ler arka plandan dönünce resume'u hiç
   * çözmüyor): kapatılır, bir sonraki play() temiz bir bağlam kurar.
   */
  function unlock() {
    if (!ctx || !enabled() || ctx.state === 'running') return;
    safeResume();
    setTimeout(function () {
      if (!ctx || document.hidden) return;
      if (ctx.state !== 'running' && ctx.state !== 'closed') {
        try { ctx.close(); } catch (e) { /* yok say */ }
        ctx = null; master = null; voices = 0;
      }
    }, 300);
  }

  /* ---------------------------------------------------------------- tarifler

     Katman: { type, f, to, atk, dec, peak, at, lp, vib }
     Zarf: 0.0001 → peak (lineer, atk) → 0.0001 (üstel, dec). Üstel iniş
     kulağa doğal geliyor; sıfıra lineer iniş "tık" bırakıyordu. */

  function L(type, f, atk, dec, peak, extra) {
    var o = { type: type, f: f, atk: atk, dec: dec, peak: peak, at: 0 };
    if (extra) for (var k in extra) if (extra.hasOwnProperty(k)) o[k] = extra[k];
    return o;
  }

  function digitOf(opt) {
    var d = Math.round(opt.digit || 1);
    return Math.max(1, Math.min(9, d));
  }

  function errorLayers() {
    return [
      L('triangle', 233, 0.008, 0.16, 0.08, { lp: 1200 }),
      L('triangle', 247, 0.008, 0.16, 0.08, { lp: 1200 })
    ];
  }

  /* jitter: true olanlar ±12 cent rastgele kayar — aynı rakam üst üste
     basılınca makineli tüfek gibi tekrar etmesin. */
  var RECIPES = {
    place: { jitter: true, make: function (o) {
      var f = PENTA[digitOf(o) - 1];
      return [L('triangle', f, 0.004, 0.14, 0.14), L('sine', 2 * f, 0.004, 0.06, 0.04)];
    } },
    note: { jitter: true, make: function (o) {
      return [L('sine', 2 * PENTA[digitOf(o) - 1], 0.003, 0.05, 0.05)];
    } },
    erase: { make: function () { return [L('sine', 520, 0.003, 0.09, 0.07, { to: 330 })]; } },
    clear: { make: function () { return [L('sine', 400, 0.005, 0.20, 0.10, { to: 200 })]; } },
    undo: { make: function () { return [L('sine', 784, 0.003, 0.07, 0.05, { to: 587 })]; } },
    redo: { make: function () { return [L('sine', 587, 0.003, 0.07, 0.05, { to: 784 })]; } },
    /* Sürükleyerek boyama: her yeni hücre bir basamak yukarı, ses giderek kısılır. */
    paint: { jitter: true, make: function (o) {
      var s = Math.max(0, Math.min(7, Math.round(o.step || 0)));
      var f = P2[s];
      return [L('sine', f, 0.003, 0.08, Math.max(0.05, 0.12 * (1 - 0.08 * s)), { to: f * 0.75, lp: 900 })];
    } },
    mark: { jitter: true, make: function () { return [L('sine', 880, 0.002, 0.04, 0.05)]; } },
    cross: { jitter: true, make: function () { return [L('sine', 1175, 0.002, 0.03, 0.04)]; } },
    line: { jitter: true, make: function () {
      return [L('triangle', 440, 0.003, 0.09, 0.10), L('sine', 880, 0.003, 0.05, 0.03)];
    } },
    bridge: { jitter: true, make: function (o) {
      return [L('triangle', o.n === 2 ? 494 : 392, 0.004, 0.12, 0.12)];
    } },
    unbridge: { make: function () { return [L('triangle', 330, 0.004, 0.10, 0.07, { to: 247 })]; } },
    complete: { make: function () {
      return [L('sine', 659, 0.005, 0.22, 0.10), L('sine', 784, 0.005, 0.22, 0.10, { at: 0.045 })];
    } },
    error: { make: errorLayers },
    hint: { make: function () {
      return [L('sine', 1047, 0.003, 0.16, 0.06), L('sine', 1319, 0.003, 0.16, 0.06, { at: 0.035 }),
        L('sine', 1568, 0.003, 0.16, 0.06, { at: 0.07 })];
    } },
    'check-good': { make: function () {
      return [L('sine', 523, 0.005, 0.18, 0.09), L('sine', 659, 0.005, 0.18, 0.09, { at: 0.07 })];
    } },
    'check-bad': { make: function () {
      return errorLayers().concat([L('sine', 196, 0.005, 0.16, 0.09, { at: 0.12 })]);
    } },
    poor: { make: function () { return [L('sine', 220, 0.005, 0.12, 0.06, { vib: true })]; } },
    win: { make: function () {
      var notes = [523, 659, 784, 1047], out = [];
      for (var i = 0; i < notes.length; i++) {
        var last = i === notes.length - 1;
        out.push(L('triangle', notes[i], 0.006, last ? 0.90 : 0.26, 0.13, { at: i * 0.09 }));
      }
      out.push(L('sine', 262, 0.04, 1.10, 0.06, { at: 0.27 }));
      out.push(L('sine', 392, 0.04, 1.10, 0.06, { at: 0.27 }));
      return out;
    } },
    coin: { make: function () {
      return [L('triangle', 988, 0.003, 0.09, 0.09), L('triangle', 1319, 0.003, 0.30, 0.09, { at: 0.075 })];
    } }
  };

  /* ------------------------------------------------------------------ çalma */

  function nowMs() {
    return global.performance && performance.now ? performance.now() : Date.now();
  }

  function voice(c, layer, t0, ratio) {
    var t = t0 + (layer.at || 0);
    var end = t + layer.atk + layer.dec;
    var osc = c.createOscillator();
    var env = c.createGain();
    var nodes = [osc, env];
    osc.type = layer.type;
    osc.frequency.setValueAtTime(layer.f * ratio, t);
    if (layer.to) osc.frequency.exponentialRampToValueAtTime(layer.to * ratio, end);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(layer.peak, t + layer.atk);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(env);
    if (layer.lp) {
      var lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = layer.lp;
      env.connect(lp);
      lp.connect(master);
      nodes.push(lp);
    } else {
      env.connect(master);
    }
    var lfo = null;
    if (layer.vib) {
      // "Yetmiyor" sesi: 8 Hz titreşim, ±6 Hz.
      lfo = c.createOscillator();
      var depth = c.createGain();
      lfo.frequency.value = 8;
      depth.gain.value = 6;
      lfo.connect(depth);
      depth.connect(osc.frequency);
      nodes.push(lfo, depth);
      voices++;
      lfo.start(t);
      lfo.stop(end + 0.02);
    }
    voices++;
    // Düğümler bitince koparılır: bağlı kalan düğümler düşük donanımda birikiyordu.
    osc.onended = function () {
      voices -= lfo ? 2 : 1;
      if (voices < 0) voices = 0;
      for (var i = 0; i < nodes.length; i++) {
        try { nodes[i].disconnect(); } catch (e) { /* yok say */ }
      }
    };
    osc.start(t);
    osc.stop(end + 0.02);
  }

  function play(name, opt) {
    if (!enabled()) return;
    var rec = RECIPES[name];
    if (!rec) return;
    opt = opt || {};

    var now = nowMs();
    var gap = GAP.hasOwnProperty(name) ? GAP[name] : GAP_DEFAULT;
    if (lastAt[name] !== undefined && now - lastAt[name] < gap) return;

    var c = ensure();
    if (!c || !master) return;
    /* Bağlam askıdaysa açmayı dene ve BU sesi atla: sıraya alınan ses geç çalar,
       geç çalan ses yanlış anda çalan sestir. */
    if (c.state !== 'running') { safeResume(); return; }

    var layers = rec.make(opt);
    var need = 0;
    for (var i = 0; i < layers.length; i++) need += layers[i].vib ? 2 : 1;
    if (!NO_LIMIT[name] && voices + need > MAX_VOICES) return;

    lastAt[name] = now;
    // İki katman aynı sapmayı paylaşır, yoksa akor bozulur.
    var ratio = rec.jitter ? Math.pow(2, (Math.random() * 24 - 12) / 1200) : 1;
    var t0 = c.currentTime + (opt.at || 0);
    try {
      for (var k = 0; k < layers.length; k++) voice(c, layers[k], t0, ratio);
    } catch (e) { /* ses hiçbir zaman oyunu durdurmamalı */ }
  }

  /* ------------------------------------------------------------- aç / kapat */

  function label(on) { return 'Sound: ' + (on ? 'On' : 'Off'); }

  function syncButtons() {
    var on = enabled();
    var list = document.querySelectorAll('[data-act="sound"]');
    for (var i = 0; i < list.length; i++) {
      list[i].textContent = label(on);
      list[i].setAttribute('aria-pressed', String(on));
    }
  }

  function setEnabled(on) {
    on = !!on;
    if (P && P.store) P.store.set('sound', on ? 'on' : 'off');
    if (ctx) { if (on) safeResume(); else safeSuspend(); }
    syncButtons();
  }

  function toggle() {
    var on = !enabled();
    setEnabled(on);
    return on;
  }

  function buttonHtml() {
    var on = enabled();
    return '<button class="btn" data-act="sound" aria-pressed="' + on + '">' + label(on) + '</button>';
  }

  /* ------------------------------------------------------------------ olaylar */

  // Üçüncü argüman true (yakalama): eski WebView seçenek nesnesini tanımıyor.
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (ev) {
    document.addEventListener(ev, unlock, true);
  });

  // Arka plana alınınca sustur; dönüşte bir şey yapılmaz, ilk dokunuş açar.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) safeSuspend();
  });

  /* Ses düğmesi her yerde aynı: ayarlar kutusu ve oyunların duraklat kutusu.
     Delege olduğu için düğmeyi basan sayfanın ek kod yazması gerekmez. Açılınca
     örnek bir ses çalar — oyuncu ayarın işe yaradığını hemen duysun. */
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest ? ev.target.closest('[data-act="sound"]') : null;
    if (!b) return;
    if (toggle()) play('place', { digit: 5 });
  });

  global.PazuruSound = {
    play: play,
    enabled: enabled,
    setEnabled: setEnabled,
    toggle: toggle,
    buttonHtml: buttonHtml
  };
})(window);
