/* Pazuru — eylem simgeleri.
 *
 *   PazuruIcons.get('undo')            // → '<svg ...>'
 *   PazuruIcons.set(button, 'pause')   // düğmenin içeriğini simgeyle değiştirir
 *   <button data-icon="pencil">        // yüklenince kendiliğinden dolar
 *
 * Emojiler cihazdan cihaza farklı çiziliyordu (duraklat düğmesi bazı telefonlarda
 * turuncu bir kutu) ve tek bir çizgi diline uymuyordu. Bu set tek aile: 24'lük
 * viewBox, 2 birim çizgi, yuvarlak uçlar, renk currentColor — düğmenin yazı
 * rengini alır, iki temada da kendiliğinden uyar. Yollar elle çizildi (lisans yok).
 */
(function (global) {
  'use strict';

  var HEAD = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
  var DOT = ' fill="currentColor" stroke="none"';

  var PATHS = {
    pencil: '<path d="M4 20l1-4L15.5 5.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M13.5 7.5l3 3"/>',
    // Geri al / yinele: YARIM kıvrık ok. Yön düğmesinin tam daire okundan biçimce ayrı.
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    pause: '<path d="M9 5.5v13M15 5.5v13"/>',
    play: '<path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/>',
    trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/>' +
      '<path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12"/>' +
      '<path d="M9 7V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V7"/>',
    eraser: '<path d="M8.5 20H20"/><path d="M4.6 15.4l9.8-9.8a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L11 19H8.2z"/>' +
      '<path d="M9.5 10.5l5 5"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3.5"/>' +
      '<circle cx="8.6" cy="8.6" r="1.4"' + DOT + '/><circle cx="12" cy="12" r="1.4"' + DOT + '/>' +
      '<circle cx="15.4" cy="15.4" r="1.4"' + DOT + '/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>' +
      '<circle cx="12" cy="12" r="1.2"' + DOT + '/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r="1.2"' + DOT + '/>',
    // Yön düğmesi: TAM daire (315°) ok, ucu sağ üstte. ccw aynısının aynası.
    'cycle-cw': '<path d="M19 12a7 7 0 1 1-2.05-4.95"/><path d="M13.45 7.05h3.5v-3.5"/>',
    'cycle-ccw': '<path d="M5 12a7 7 0 1 0 2.05-4.95"/><path d="M10.55 7.05h-3.5v-3.5"/>'
  };

  function get(name) {
    return PATHS[name] ? HEAD + PATHS[name] + '</svg>' : '';
  }

  function set(el, name) {
    if (!el || !PATHS[name]) return;
    el.innerHTML = get(name);
  }

  function fill(root) {
    var list = (root || document).querySelectorAll('[data-icon]');
    for (var i = 0; i < list.length; i++) set(list[i], list[i].getAttribute('data-icon'));
  }

  global.PazuruIcons = { get: get, set: set, fill: fill };

  // Betikler gövdenin sonunda yüklendiği için düğmeler genelde hazır.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { fill(); });
  else fill();
})(window);
