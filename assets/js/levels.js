/* Pazuru — bölüm (seviye) seçici.
 *
 * Ana menü artık her türde yalnızca KALINAN seviyeyi gösteriyor; merdivenin
 * tamamı buraya taşındı. Kampanya oyunundayken bilgi barındaki ▦ düğmesi bu
 * kutuyu açar ve oyuncu bitirdiği bir bölüme dönebilir.
 *
 * Yalnızca kampanya modunda kurulur — günlük görevde "seviye" kavramı yok.
 *
 *   PazuruLevels.mount(button, { gameId: 'kakuro', level: 7, root: '../../' });
 */
(function (global) {
  'use strict';

  var Catalog = global.PazuruGames;
  var Prog = global.PazuruProgress;
  var P = global.Pazuru;

  var overlay = null;
  var cfg = null;

  function close() { if (overlay) overlay.hidden = true; }

  function ensure() {
    if (overlay) return overlay;
    overlay = document.createElement('div');
    overlay.className = 'modal-back';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true" aria-label="Levels">' +
      '<button class="modal-x" aria-label="Close">✕</button>' +
      '<div class="modal-body"><h2>Levels</h2>' +
      '<p class="modal-sub" data-sub></p>' +
      '<div class="levels-grid" data-grid></div></div>' +
      '<div class="modal-foot"><button class="btn primary" data-close>Close</button></div>' +
      '</div>';
    document.body.appendChild(overlay);

    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay || ev.target.closest('.modal-x') || ev.target.closest('[data-close]')) close();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && overlay && !overlay.hidden) close();
    });
    return overlay;
  }

  /**
   * Kilitli bölüm <span>, açık bölüm <a> olarak basılır — kilitliye tıklanamaması
   * disabled görünümüne değil, bağlantının hiç olmamasına dayansın.
   */
  function render() {
    var box = ensure();
    var game = Catalog.byId(cfg.gameId);
    var done = Prog.campaignDone(cfg.gameId);

    box.querySelector('[data-sub]').textContent = game ? game.name : '';

    /* Yalnızca bitirilmiş bölümler, şu an oynanan ve sıradaki bölüm görünür;
       ileri kilitli bölümler basılmaz (campaign.html ile aynı kural — oyuncu
       merdivenin uzunluğunu görmesin). */
    var next = Prog.isCampaignDone(cfg.gameId) ? 0 : Prog.nextLevel(cfg.gameId);
    var cells = [];
    for (var lv = 1; lv <= Prog.LEVELS; lv++) {
      var rec = done[lv];
      if (!rec && lv !== cfg.level && lv !== next) continue;
      var unlocked = Prog.isUnlocked(cfg.gameId, lv);
      var cls = 'lv' + (lv === cfg.level ? ' now' : (rec ? ' done' : (unlocked ? '' : ' locked')));
      var inner = lv + (rec ? '<small>' + P.formatTime(rec.time) + '</small>' : '');

      if (!unlocked) {
        cells.push('<span class="' + cls + '" aria-disabled="true">' + lv + '</span>');
      } else {
        var url = Catalog.pathTo(game, cfg.root, { mode: 'campaign', level: lv });
        cells.push('<a class="' + cls + '" href="' + url + '"' +
          (lv === cfg.level ? ' aria-current="page"' : '') + '>' + inner + '</a>');
      }
    }
    box.querySelector('[data-grid]').innerHTML = cells.join('');
  }

  function open() {
    if (!cfg) return;
    render();
    ensure().hidden = false;
  }

  function mount(button, options) {
    cfg = options;
    if (!button || !cfg) return;
    button.hidden = false;
    button.addEventListener('click', open);
  }

  global.PazuruLevels = { mount: mount, open: open, close: close };
})(window);
