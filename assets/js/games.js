/* Pazuru — oyun kataloğu ve üst geçiş barı.
 *
 * Yeni bir oyun eklerken: aşağıdaki listeye kaydını gir (ready: true yap),
 * sayfaya <nav class="gamebar" data-root="../../" data-active="<id>"></nav> koy
 * ve bu dosyayı base.css'ten sonra yükle. Bar her sayfada kendiliğinden çizilir.
 */
(function (global) {
  'use strict';

  /**
   * icon: günlük geçiş barındaki 22px'lik simge. Metin glyph'i ("3 < 4", "16 ↘")
   * o boyutta okunmuyor, bu yüzden her tür için çizim var. Hepsi currentColor ile
   * boyanır, yani aktif/pasif rengi CSS'ten gelir.
   */
  function svg(body) {
    return '<svg viewBox="0 0 20 20" width="22" height="22" aria-hidden="true" ' +
      'fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round">' + body + '</svg>';
  }

  var GAMES = [
    { id: 'futoshiki',     name: 'Futoshiki',     short: 'Futoshiki', glyph: '3 < 4',   ready: true, sizes: [4, 5, 6, 7, 8],
      /* İki hücre ve aralarındaki eşitsizlik: "□ < □". Tek bir "<" geri tuşuna,
         karşılıklı "> <" ise KenKen'in çarpı ikonuna benziyordu. */
      icon: svg('<rect x="0.9" y="6" width="5.6" height="8" rx="1.3"/>' +
        '<rect x="13.5" y="6" width="5.6" height="8" rx="1.3"/>' +
        '<path d="M11.6 6.7 8.3 10l3.3 3.3"/>'),
      desc: 'Fill rows and columns with 1–N; obey the < and > signs between cells.' },
    { id: 'kakuro',        name: 'Kakuro',        short: 'Kakuro',    glyph: '16 ↘',    ready: true, sizes: [8, 9, 10, 11, 12],
      /* çapraz bölünmüş ipucu hücresi */
      icon: svg('<rect x="3" y="3" width="14" height="14" rx="2"/><path d="M3.6 3.6 16.4 16.4"/>'),
      desc: 'A number crossword: every run must hit its sum, with no repeated digits.' },
    { id: 'kenken',        name: 'KenKen',        short: 'KenKen',    glyph: '6×',      ready: true, sizes: [4, 5, 6, 7, 8],
      /* kafes + aritmetik işlem */
      icon: svg('<rect x="3" y="3" width="14" height="14" rx="2"/><path d="m7.4 7.4 5.2 5.2M12.6 7.4l-5.2 5.2"/>'),
      desc: 'Fill the grid so every cage hits its arithmetic target.' },
    { id: 'slitherlink',   name: 'Slitherlink',   short: 'Slither',   glyph: '┐└',      ready: true, sizes: [5, 6, 7, 8, 9, 10],
      /* tek kapalı döngü */
      icon: svg('<path d="M4 4h6v5h6v7H4z"/>'),
      desc: 'Draw one closed loop that matches the line count around each number.' },
    { id: 'nurikabe',      name: 'Nurikabe',      short: 'Nurikabe',  glyph: '▨',       ready: true, sizes: [5, 6, 7, 8, 9, 10],
      /* boyanmış deniz / boş ada */
      icon: svg('<rect x="3" y="3" width="14" height="14" rx="2"/>' +
        '<path d="M3.8 3.8h6.2v6.2H3.8zM10 10h6.2v6.2H10z" fill="currentColor" stroke="none"/>'),
      desc: 'Shade one connected sea that separates the islands.' },
    { id: 'hashiwokakero', name: 'Hashiwokakero', short: 'Bridges',   glyph: '╪',       ready: true, sizes: [7, 8, 9, 10, 11],
      /* iki ada, çift köprü */
      icon: svg('<circle cx="5" cy="10" r="2.8"/><circle cx="15" cy="10" r="2.8"/>' +
        '<path d="M7.9 8.6h4.2M7.9 11.4h4.2"/>'),
      desc: 'Connect the islands with bridges to match their numbers, all in one network.' }
  ];

  function pathTo(game, root, params) {
    var url = root + 'games/' + game.id + '/index.html';
    if (params) {
      var q = Object.keys(params).map(function (k) {
        return encodeURIComponent(k) + '=' + encodeURIComponent(params[k]);
      });
      if (q.length) url += '?' + q.join('&');
    }
    return url;
  }

  function byId(id) {
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i];
    return null;
  }

  function indexOf(id) {
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return i;
    return -1;
  }

  /**
   * Üst bar yalnızca iki modu taşır: oyunlara doğrudan giriş yok, oyuncu
   * bulmacalara ya kampanyadan ya günlük görevden ulaşır.
   */
  function renderBar() {
    var bars = document.querySelectorAll('.gamebar');
    Array.prototype.forEach.call(bars, function (bar) {
      var root = bar.dataset.root || '';
      var mode = bar.dataset.mode || '';
      bar.innerHTML =
        '<a class="gb-item gb-mode' + (mode === 'campaign' ? ' active' : '') +
        '" href="' + root + 'campaign.html">🗺️ Campaign</a>' +
        '<a class="gb-item gb-mode' + (mode === 'daily' ? ' active' : '') +
        '" href="' + root + 'daily.html">📅 Daily Challenge</a>';
    });
  }

  global.PazuruGames = { list: GAMES, pathTo: pathTo, byId: byId, indexOf: indexOf, renderBar: renderBar };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderBar);
  } else {
    renderBar();
  }
})(window);
