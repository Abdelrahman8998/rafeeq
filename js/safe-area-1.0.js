/* رفيق المسلم: قياس شريط الحالة الحقيقي على الجهاز وتغذية CSS بيه.
   في المتصفح و PWA الشغل بتاعه env(safe-area-inset-top) في safe-area-1.0.css.
   في تطبيق أندرويد الويب فيو env بيرجّع صفر، فبنسأل الجسر الأصلي عن الارتفاع
   الحقيقي بالـ dp (وهو نفسه الـ CSS px جوه الويب فيو) ونحطه في --sat. */
(function () {
  var root = document.documentElement;

  function bridgeInset(kind) {
    var b = window.RafeeqNative || window.AndroidBridge || window.Android;
    if (!b) return 0;
    try {
      var fn = kind === 'bottom' ? 'getNavBarHeight' : 'getStatusBarHeight';
      var v = typeof b[fn] === 'function' ? b[fn]() : b.statusBarHeight;
      v = parseFloat(v);
      if (isFinite(v) && v > 0 && v < 200) return v;
    } catch (e) {}
    return 0;
  }

  function apply() {
    var inset = bridgeInset('top');
    if (inset > 0) root.style.setProperty('--sat', inset + 'px');
    else root.style.removeProperty('--sat');
    var bottom = bridgeInset('bottom');
    if (bottom > 0) root.style.setProperty('--sab', bottom + 'px');
    else root.style.removeProperty('--sab');
  }

  /* ارتفاع الشريط السفلي الحقيقي، عشان آخر كارت في أي صفحة يعدّي من فوقه
     كامل ومتقصّش. الشريط ثابت (fixed) فمش بيدخل في طول الصفحة لوحده. */
  function applyNav() {
    try {
      var nav = document.querySelector('.bottom-nav-fixed, .bottom-nav');
      if (!nav) { root.style.removeProperty('--nav-h'); return; }
      var h = nav.getBoundingClientRect().height;
      if (h > 20 && h < 200) root.style.setProperty('--nav-h', Math.round(h) + 'px');
    } catch (e) {}
  }

  function applyAll() { apply(); applyNav(); }

  applyAll();
  window.addEventListener('load', applyAll, { passive: true });
  window.addEventListener('resize', applyAll, { passive: true });
  window.addEventListener('orientationchange', applyAll, { passive: true });
  window.addEventListener('pageshow', applyAll, { passive: true });
  document.addEventListener('visibilitychange', applyAll, { passive: true });
  window.RafeeqSafeArea = { refresh: applyAll };
})();
