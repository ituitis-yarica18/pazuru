/* Pazuru — bulmaca çözülünce kısa bir konfeti patlaması.
 *
 *   PazuruConfetti.burst();
 *
 * Kütüphane yok: tek bir tam ekran <canvas>, ~1,8 sn sonra kendini siler.
 * Renkler tema tokenlerinden okunur (renk kuralı: ham renk yok); çağrı yeri
 * PazuruFx.win(), kazanma kartı açılırken.
 * Kazanma kutusunun (z-index 80) üstünde ama tıklamaları geçiriyor, yani
 * animasyon sürerken de "Sonraki seviye" düğmesine basılabilir.
 * "Hareketi azalt" sistem ayarı açıksa hiç çalışmaz.
 */
(function (global) {
  'use strict';

  var TOKENS = ['--accent', '--coin-ink', '--good', '--danger', '--g-slitherlink', '--g-kakuro'];
  var DURATION = 1800;   // ms
  var COUNT = 110;

  function reduced() {
    return global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** Tokenlerin o anki temadaki çözülmüş değerleri; boş dönen atlanır. */
  function colors() {
    var out = [];
    try {
      var cs = global.getComputedStyle(document.documentElement);
      for (var i = 0; i < TOKENS.length; i++) {
        var v = cs.getPropertyValue(TOKENS[i]).trim();
        if (v) out.push(v);
      }
    } catch (e) { /* yok say */ }
    return out;
  }

  function burst() {
    if (reduced() || !document.body) return;
    var COLORS = colors();
    if (!COLORS.length) return;

    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    var w = global.innerWidth, h = global.innerHeight;
    var cv = document.createElement('canvas');
    cv.width = w * dpr; cv.height = h * dpr;
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:90';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    var ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);

    /* İki köşeden yukarı-içeri doğru fışkırır; ortadan tek patlama tahtanın
       üstünde kalabalık görünüyordu. */
    var parts = [];
    for (var i = 0; i < COUNT; i++) {
      var left = i % 2 === 0;
      var angle = (left ? -60 : -120) + (Math.random() - 0.5) * 50;
      var speed = 9 + Math.random() * 9;
      var rad = angle * Math.PI / 180;
      parts.push({
        x: left ? w * 0.08 : w * 0.92,
        y: h * 0.72,
        vx: Math.cos(rad) * speed,
        vy: Math.sin(rad) * speed,
        size: 5 + Math.random() * 5,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.35,
        color: COLORS[i % COLORS.length],
        round: Math.random() < 0.3
      });
    }

    /* Fizik kare başına değil, geçen süreye göre: 60 Hz'e göre yazılmış sabitler
       k = dt / 16,667 ms ile ölçeklenir. Eskiden 120 Hz ekranda (Galaxy A16'nın
       yüksek tazeleme ayarı) konfeti iki kat hızlı düşüyordu. k en fazla 3:
       sekme arka plandan dönünce dev bir sıçrama olmasın. */
    var start = null, last = null;
    function frame(t) {
      if (start === null) start = t;
      var el = t - start;
      var k = last === null ? 1 : Math.min((t - last) / 16.667, 3);
      last = t;
      var drag = Math.pow(0.985, k);
      ctx.clearRect(0, 0, w, h);
      var fade = el > DURATION * 0.65 ? 1 - (el - DURATION * 0.65) / (DURATION * 0.35) : 1;
      ctx.globalAlpha = Math.max(0, fade);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.vy += 0.32 * k;       // yerçekimi
        p.vx *= drag;           // hava direnci
        p.vy *= drag;
        p.x += p.vx * k; p.y += p.vy * k;
        p.rot += p.vr * k;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.round) {
          ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2); ctx.fill();
        } else {
          // Kâğıt şerit: dönerken incelip kalınlaşıyormuş gibi görünsün.
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 * Math.abs(Math.cos(p.rot * 2)) + 1);
        }
        ctx.restore();
      }
      if (el < DURATION) global.requestAnimationFrame(frame);
      else if (cv.parentNode) cv.parentNode.removeChild(cv);
    }
    global.requestAnimationFrame(frame);
  }

  global.PazuruConfetti = { burst: burst };
})(window);
