/* Pazuru — kural metinleri ve bilgi modalı.
 *
 * Kurallar tahtanın yanında sabit metin bloğu olarak durmuyor; bilgi barındaki "i"
 * düğmesiyle açılan bir modalda toplandı. Modal hiçbir durumda kendiliğinden
 * açılmaz — oyuncu isterse bakar.
 */
(function (global) {
  'use strict';

  var RULES = {
    futoshiki: {
      title: 'Futoshiki',
      subtitle: 'Eşitsizlik bulmacası',
      how: [
        'Her <b>satır</b> ve her <b>sütun</b> 1’den N’e kadar tüm rakamları birer kez içerir.',
        'Hücreler arasındaki <code>&lt;</code> ve <code>&gt;</code> işaretlerine <b>mutlaka</b> uyulur: işaretin sivri ucu küçük sayıyı gösterir.',
        'Koyu zeminli rakamlar başlangıç ipuçlarıdır, değiştirilemez.',
        'Kural ihlalleri anında kırmızıyla işaretlenir; her bulmacanın tek bir çözümü vardır.'
      ],
      tips: [
        ['Uç değer sınırlaması', 'İşaretin sivri ucundaki hücre asla <b>N</b> olamaz; açık tarafındaki hücre asla <b>1</b> olamaz.'],
        ['Eşitsizlik zincirleri', '<code>A &gt; B &gt; C &gt; D</code> zincirinde 5×5’te A en az 4, D en fazla 2 olabilir. Zincir uzadıkça uçlar kesinleşir.'],
        ['Kesişim eleme', 'Bir hücrenin olasılıkları, aynı satır ve sütunda kullanılmış rakamlar elenerek daraltılır.']
      ],
      controls: [
        'Hücreye dokun, alttaki tuş takımından rakamı seç · <b>⌫</b> siler',
        '<b>✏️</b> not modu: hücreye küçük olasılık notları yazar',
        '<b>↶</b> geri al · <b>↷</b> ileri · <b>🗑️</b> tahtayı baştan',
        'Masaüstünde klavye de çalışır: rakam tuşları, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    kakuro: {
      title: 'Kakuro',
      subtitle: 'Sayısal çengel bulmaca',
      how: [
        'Beyaz hücrelere yalnızca <b>1–9</b> arası rakamlar yazılır.',
        'Çapraz bölünmüş hücredeki <b>sağ üst</b> sayı sağa giden bloğun, <b>sol alt</b> sayı aşağı inen bloğun toplamıdır.',
        'Bir blok içinde <b>aynı rakam iki kez</b> kullanılamaz.',
        'Toplam aşıldığında ya da blok yanlış kapandığında ipucu kırmızıya döner.'
      ],
      tips: [
        ['Benzersiz toplamlar', '2 hücrede 3=(1,2), 4=(1,3), 16=(7,9), 17=(8,9); 3 hücrede 6=(1,2,3), 7=(1,2,4), 23=(6,8,9), 24=(7,8,9). Bulmacaya buralardan girilir.'],
        ['Kesişim daraltma', 'Her beyaz hücre bir yatay ve bir dikey bloğa aittir; yazılabilecek rakam iki bloğun olasılıklarının kesişimindedir.'],
        ['Kalan toplam', 'Blokta yazılmış rakamları hedeften düş; kalan toplamı kalan hücre sayısıyla tekrar tabloda ara.']
      ],
      controls: [
        'Beyaz hücreye dokun, tuş takımından rakamı seç · <b>⌫</b> siler',
        '<b>✏️</b> not modu: olası rakamları hücreye küçük yazar',
        '<b>↶</b> geri al · <b>↷</b> ileri · <b>🗑️</b> tahtayı baştan',
        'Masaüstünde klavye de çalışır: rakam tuşları, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    kenken: {
      title: 'KenKen',
      subtitle: 'Aritmetik ızgara (Calcudoku)',
      how: [
        'Her <b>satır</b> ve <b>sütun</b> 1’den N’e kadar tüm rakamları birer kez içerir.',
        'Kalın çizgilerle ayrılmış <b>kafeslerdeki</b> rakamlar, köşedeki işlemle hedefi vermelidir.',
        'Tek hücreli kafeste yazan sayı doğrudan o hücreye girer.',
        'Aynı kafeste bir rakam, <b>farklı satır ve sütunlarda kaldığı sürece tekrarlanabilir</b>.',
        'Çıkarma ve bölme yalnızca 2 hücreli kafeslerde bulunur; sıra fark etmez.'
      ],
      tips: [
        ['Tek seçenekli kafesler', 'Asal çarpanlar kafesi kilitler: 6×6’da 2 hücreli <code>35×</code> yalnızca (5, 7) olabilir. Bölme kafesleri hep 2 hücreliktir.'],
        ['Satır toplamı kuralı', '1’den N’e toplam sabittir: 4×4’te 10, 5×5’te 15, 6×6’da 21, 7×7’de 28. Satırdaki kafeslerin toplamı biliniyorsa açıkta kalan hücre çıkarmayla bulunur.'],
        ['Kesişim eleme', 'Kafesin olası kümeleriyle satır/sütunda kalan rakamların kesişimi çoğu zaman tek değere iner.']
      ],
      controls: [
        'Hücreye dokun, alttaki tuş takımından rakamı seç · <b>⌫</b> siler',
        '<b>✏️</b> not modu: kafesteki olasılıkları küçük yazar',
        '<b>↶</b> geri al · <b>↷</b> ileri · <b>🗑️</b> tahtayı baştan',
        'Masaüstünde klavye de çalışır: rakam tuşları, <kbd>Ctrl</kbd>+<kbd>Z</kbd>'
      ]
    },

    slitherlink: {
      title: 'Slitherlink',
      subtitle: 'Çit bulmacası',
      how: [
        'Noktaları birleştirerek <b>tek bir kapalı döngü</b> çiz.',
        'Döngü kendini kesemez, dallanamaz; ayrı bir ikinci halka olamaz.',
        'Hücredeki sayı, o karenin <b>dört kenarından kaçının</b> döngüye ait olduğunu söyler.',
        'Sayısız hücrelerin kenar sayısı serbesttir.',
        'Tamamlanan sayılar soluklaşır; ihlal edilenler kırmızıya döner.'
      ],
      tips: [
        ['Nokta kuralı', 'Bir noktaya bağlanan çizgi sayısı ya <b>0</b> ya da <b>2</b>’dir. Tek çizgi açık uç, üç çizgi dallanma demektir — ikisi de yasak.'],
        ['0 ipucu', '<b>0</b>’ın dört kenarı da kapalıdır. Hemen ✕ koy; komşu sayılar böylece çok daralır.'],
        ['Yan yana iki 3', 'Bitişik iki <b>3</b> arasındaki ortak kenar kesin çizgidir; dış uçlardaki paralel kenarlar da döngüye girer.'],
        ['Çapraz iki 3', 'Köşeleri değen iki <b>3</b>’ün dışa bakan köşe kenarları kesin çizgidir.'],
        ['Erken kapanma', 'Halkayı kapatmadan önce dışarıda kalan çizgi ya da tamamlanmamış sayı var mı diye bak — döngü <i>tek</i> olmak zorunda.']
      ],
      controls: [
        'İki nokta arasına <b>dokun</b>: boş → çizgi → ✕ → boş',
        '<b>↻/↺</b> düğmesi yönü çevirir: dokunuş ters sırada ilerler',
        '<b>↶</b> geri al · <b>↷</b> ileri · <b>🧹</b> ✕ işaretlerini temizler',
        'Masaüstünde sağ tık da ters yönde ilerler · <kbd>Ctrl</kbd>+<kbd>Z</kbd> geri al'
      ]
    },

    nurikabe: {
      title: 'Nurikabe',
      subtitle: 'Ada ve deniz bulmacası',
      how: [
        'Her ada tam olarak <b>bir sayı</b> barındırır ve büyüklüğü o sayıya eşittir.',
        'Farklı adalar yatay/dikey <b>temas edemez</b>; aralarında deniz olmalıdır.',
        'Tüm deniz hücreleri <b>tek parça</b> olmalıdır.',
        'Deniz hiçbir yerde <b>2×2 blok</b> oluşturamaz.',
        'Boyanmamış her hücre ada sayılır — kazanmak için denizi doğru boyaman yeter.'
      ],
      tips: [
        ['"1" kuralı', 'İçinde <b>1</b> yazan ada tek hücreliktir; dört komşusu da doğrudan denizdir.'],
        ['Ada çitleri', 'İki sayı yan yanaysa ya da aralarında tek hücre varsa, o hücre kesin denizdir — yoksa iki ada birleşirdi.'],
        ['2×2 yasağı', 'Bir 2×2 alanın üç hücresi denizse dördüncüsü kesin adadır.'],
        ['Denizin tıkanmaması', 'Hiçbir deniz parçası adalarla çevrilip ana denizden kopamaz.'],
        ['Ulaşılamayan hücreler', 'Hiçbir sayının kendi büyüklüğü içinde uzanamayacağı hücreler kesin denizdir.']
      ],
      controls: [
        'Hücreye <b>dokun</b>: boş → deniz → ada işareti → boş',
        '<b>↻/↺</b> düğmesi yönü çevirir: dokunuş ters sırada ilerler',
        'Parmağını kaldırmadan sürükleyerek birden çok hücre boyanır',
        '<b>↶</b> geri al · <b>↷</b> ileri · <b>🧹</b> ada işaretlerini temizler',
        'Masaüstünde sağ tık da ters yönde ilerler · <kbd>Ctrl</kbd>+<kbd>Z</kbd> geri al'
      ]
    },

    hashiwokakero: {
      title: 'Hashiwokakero',
      subtitle: 'Köprüler',
      how: [
        'Adadaki sayı, o adadan çıkan <b>toplam köprü sayısıdır</b>.',
        'Köprüler yalnızca <b>yatay veya dikey</b> çekilir; iki ada arasında <b>en fazla iki</b> köprü olur.',
        'Köprüler birbirini kesemez, başka adanın üzerinden geçemez.',
        'Tüm adalar <b>tek bir bağlantılı ağ</b> oluşturmalıdır.',
        'Sayısı tamamlanan ada yeşile, aşılan ada kırmızıya döner.'
      ],
      tips: [
        ['Kapasite hesabı', 'Bir adadan en fazla 4 yöne, her yöne 2 köprü çıkar. <b>8</b> olan adanın dört yönüne de 2’şer köprü gider; <b>7</b> olanın dört yönüne de en az 1’er.'],
        ['Kenar ve köşe adaları', 'Yalnızca iki yöne bakabilen <b>4</b> adasının her iki yönüne 2’şer köprü zorunludur; aynı konumdaki <b>3</b>’ten her iki yöne en az 1’er.'],
        ['"1"lerin tuzağı', 'Yan yana iki <b>1</b> arasına köprü çekilirse o ikili ana ağdan kopar — başka ada varsa bu köprü çekilemez.'],
        ['Ağı bölme', 'Bir grubu erken kapatıp kalan adaları dışarıda bırakan seçenekler elenir; ağ sonunda tek parça olmalıdır.']
      ],
      controls: [
        'İki ada arasına <b>dokun</b>: köprü yok → tek → çift → yok',
        '<b>↻/↺</b> düğmesi yönü çevirir: dokunuş ters sırada ilerler',
        '<b>↶</b> geri al · <b>↷</b> ileri · <b>🗑️</b> tahtayı baştan',
        'Masaüstünde sağ tık da ters yönde ilerler · <kbd>Ctrl</kbd>+<kbd>Z</kbd> geri al'
      ]
    }
  };

  /* --------------------------------------------------------------------- modal */

  var overlay = null;

  function close() {
    if (overlay) overlay.hidden = true;
  }

  function ensureOverlay() {
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'modal-back';
    overlay.hidden = true;
    overlay.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' +
      '<button class="modal-x" aria-label="Kapat">✕</button>' +
      '<div class="modal-body"></div>' +
      '<div class="modal-foot"><button class="btn primary" data-close>Anladım</button></div>' +
      '</div>';
    document.body.appendChild(overlay);

    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay || ev.target.closest('.modal-x') || ev.target.closest('[data-close]')) close();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') close();
    });
    return overlay;
  }

  function list(items) {
    return '<ul>' + items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
  }

  function open(gameId) {
    var r = RULES[gameId];
    if (!r) return;
    var box = ensureOverlay();
    box.querySelector('.modal-body').innerHTML =
      '<h2>' + r.title + '</h2><p class="modal-sub">' + r.subtitle + '</p>' +
      '<h3>Nasıl oynanır</h3>' + list(r.how) +
      '<h3>Taktikler</h3>' +
      r.tips.map(function (t) {
        return '<div class="tip"><b>' + t[0] + '</b><span>' + t[1] + '</span></div>';
      }).join('') +
      '<h3>Kontroller</h3>' + list(r.controls);
    box.hidden = false;
  }

  /**
   * "i" düğmesini kurar. Modal kendiliğinden AÇILMAZ — bir tür ilk kez oynanırken
   * bile. Oyuncu tahtayla karşılaşmadan önce bir kutu kapatmak zorunda kalmasın;
   * kurallar istendiğinde bilgi barındaki düğmeden açılır.
   */
  function mount(gameId, button) {
    if (button) {
      button.addEventListener('click', function () { open(gameId); });
    }
  }

  global.PazuruRules = { open: open, close: close, mount: mount, data: RULES };
})(window);
