package com.pazuru.app;

import com.getcapacitor.BridgeActivity;

/**
 * Kabuk etkinliği — Capacitor'ın BridgeActivity'si olduğu gibi kullanılıyor.
 *
 * Burada bir süre `WindowCompat.setDecorFitsSystemWindows(window, false)` vardı:
 * amaç pencereyi her Android sürümünde kenardan kenara açmaktı. İşe yaramadı ve
 * zarar verdi — Capacitor WebView'i CoordinatorLayout içine koyuyor ve insets'i
 * orada tüketiyor, bayrak yalnızca üst şeridi aşağı kaydırıp ana menünün HUD
 * satırını (coin rozeti, tema ve ayar düğmeleri) ekran dışına itti. Emülatörde
 * görüldü.
 *
 * Sistem çubuklarının rengi artık temadan geliyor: çubuklar saydam, altlarında
 * pencere arka planı (`@color/pazuruWindowBackground`) duruyor ve o da oyunun
 * koyu zeminiyle aynı. Bkz. res/values/styles.xml ve res/values/colors.xml.
 */
public class MainActivity extends BridgeActivity {}
