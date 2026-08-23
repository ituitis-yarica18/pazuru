/* Pazuru — koyu / açık tema.
 *
 * Tema <html data-theme="dark|light"> ile taşınır; bütün renkler base.css'teki
 * tokenlerden geldiği için başka hiçbir yerde iş yapılmaz.
 *
 * Bu dosya <head> içinde, stil dosyasından SONRA ve gövdeden ÖNCE yüklenir:
 * seçim ilk boyamadan önce uygulanmazsa açık tema kullanan oyuncu her sayfa
 * geçişinde koyu bir yanıp sönme görür.
 *
 * Kayıtlı seçim yoksa cihazın tercihi (prefers-color-scheme) kullanılır ve
 * kaydedilmez — oyuncu düğmeye basana kadar sistemi izlemeyi sürdürür.
 */
(function (global) {
  'use strict';

  var KEY = 'pazuru.theme';
  var listeners = [];

  function systemTheme() {
    return global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches
      ? 'light' : 'dark';
  }

  function saved() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function current() {
    return document.documentElement.getAttribute('data-theme') || saved() || systemTheme();
  }

  function apply(theme) {
    document.documentElement.setAttribute('data-theme', theme === 'light' ? 'light' : 'dark');
  }

  function set(theme) {
    apply(theme);
    try { localStorage.setItem(KEY, theme); } catch (e) { /* yok say */ }
    for (var i = 0; i < listeners.length; i++) listeners[i](theme);
  }

  function toggle() {
    var next = current() === 'light' ? 'dark' : 'light';
    set(next);
    return next;
  }

  /** Kaydedilmiş seçim yokken sistem tercihi değişirse takip et. */
  if (global.matchMedia) {
    var mq = global.matchMedia('(prefers-color-scheme: light)');
    var follow = function () { if (!saved()) apply(systemTheme()); };
    if (mq.addEventListener) mq.addEventListener('change', follow);
    else if (mq.addListener) mq.addListener(follow);
  }

  apply(saved() || systemTheme());

  global.PazuruTheme = {
    current: current,
    set: set,
    toggle: toggle,
    onChange: function (fn) { listeners.push(fn); }
  };
})(window);
