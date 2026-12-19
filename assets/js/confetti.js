/* Pazuru — bulmaca çözülünce kısa bir konfeti patlaması.
 *
 *   PazuruConfetti.burst();
 *
 * Kütüphane yok: tek bir tam ekran <canvas>, ~1,8 sn sonra kendini siler.
 * Kazanma kutusunun (z-index 80) üstünde ama tıklamaları geçiriyor, yani
 * animasyon sürerken de "Sonraki seviye" düğmesine basılabilir.
 * "Hareketi azalt" sistem ayarı açıksa hiç çalışmaz.
 */
(function (global) {
  'use strict';

  var COLORS = ['#5cb2ff', '#f6c343', '#4cd08a', '#ff6b8b', '#ff9f43', '#b58cff'];
  var DURATION = 1800;   // ms
  var COUNT = 110;

  function reduced() {
    return global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function burst() {
    if (reduced() || !document.body) return;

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

    var start = null;
    function frame(t) {
      if (start === null) start = t;
      var el = t - start;
      ctx.clearRect(0, 0, w, h);
      var fade = el > DURATION * 0.65 ? 1 - (el - DURATION * 0.65) / (DURATION * 0.35) : 1;
      ctx.globalAlpha = Math.max(0, fade);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.vy += 0.32;           // yerçekimi
        p.vx *= 0.985;          // hava direnci
        p.vy *= 0.985;
        p.x += p.vx; p.y += p.vy;
        p.rot += p.vr;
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
