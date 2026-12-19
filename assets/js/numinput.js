/* Pazuru — oyun içi sayı klavyesi.
 *
 * Cihazın kendi klavyesi KULLANILMAZ. Önceden görünmez bir <input> odaklanıp
 * işletim sisteminin sayı klavyesi açılıyordu; o klavye ekranın yarısını kaplıyor,
 * tahtayı ittiriyor ve her cihazda farklı davranıyordu. Yerine tahtanın altında
 * duran, her zaman görünür, 5×2'lik kendi tuş takımımız var.
 *
 * Düzen sabit: üst sırada 1–5, alt sırada 6–9 ve silme. Sıfır yok — bulmacalarda
 * 0 ve iki basamaklı sayı kullanılmıyor. Tahtanın kabul ettiği en büyük rakamdan
 * (max) büyük tuşlar soluk ve tıklanamaz durur; 4×4 bir ızgarada 7'ye basılamaz.
 *
 * Yalnızca sayı giren türler bu dosyayı yükler (Kakuro, KenKen, Futoshiki).
 * Çizgi/döngü çeken türlerde tuş takımı hiç yoktur.
 *
 *   PazuruNumInput.mount({
 *     host:    tuş takımının yerleştirileceği kap (HTML'de yeri belli),
 *     max:     function () { return S.n; },      // kabul edilen en büyük rakam
 *     enabled: function () { return !!S && S.selected >= 0 && !S.solved; },
 *     onDigit: function (d) { place(S.selected, d); }   // d = 0 → sil
 *   });
 *   PazuruNumInput.refresh();   // tahta kurulunca: max değişmiş olabilir
 */
(function (global) {
  'use strict';

  var SIL = 'sil';
  var DIZILIM = [
    ['1', '2', '3', '4', '5'],
    ['6', '7', '8', '9', SIL]
  ];

  var cfg = null;
  var pad = null;

  function tusHtml(t) {
    if (t === SIL) {
      return '<button type="button" class="np-key np-del" data-d="0" ' +
        'aria-label="Delete">⌫</button>';
    }
    return '<button type="button" class="np-key" data-d="' + t + '">' + t + '</button>';
  }

  var sonMax = -1;

  /**
   * max değiştiğinde (yeni tahta, farklı boyut) fazla rakamları kapatır.
   * Her çizimde çağrılabilsin diye önce değişiklik var mı diye bakar: 4×4 bir
   * ızgarada 5–9 kapalı, 9×9 Kakuro'da hepsi açık olmalı ve bu ancak tahta
   * kurulduktan sonra bilinir.
   */
  function refresh() {
    if (!pad || !cfg) return;
    var enBuyuk = cfg.max ? cfg.max() : 9;
    if (enBuyuk === sonMax) return;
    sonMax = enBuyuk;
    var tuslar = pad.querySelectorAll('.np-key');
    for (var i = 0; i < tuslar.length; i++) {
      var d = Number(tuslar[i].dataset.d);
      var kapali = d > 0 && d > enBuyuk;
      tuslar[i].disabled = kapali;
    }
  }

  function mount(hooks) {
    cfg = hooks;
    if (!cfg || !cfg.host || pad) return;

    pad = cfg.host;
    pad.classList.add('numpad');
    pad.setAttribute('role', 'group');
    pad.setAttribute('aria-label', 'Number keys');
    pad.innerHTML = DIZILIM.map(function (satir) {
      return satir.map(tusHtml).join('');
    }).join('');

    /* pointerdown değil click: sürükleyerek yanlış tuşa basmak istenmiyor ve
       tahtanın kendi dokunma işleyicileriyle yarışmamalı. */
    pad.addEventListener('click', function (ev) {
      var tus = ev.target.closest ? ev.target.closest('.np-key') : null;
      if (!tus || tus.disabled) return;
      ev.preventDefault();
      if (cfg.enabled && !cfg.enabled()) return;      // hücre seçili değil: sessizce yok say
      var d = Number(tus.dataset.d);
      if (d === 0) { cfg.onDigit(0); return; }        // silme
      if (d >= 1 && d <= (cfg.max ? cfg.max() : 9)) cfg.onDigit(d);
    });

    refresh();
  }

  global.PazuruNumInput = { mount: mount, refresh: refresh };
})(window);
