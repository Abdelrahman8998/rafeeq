/* رفيق المسلم: قياس شريط الحالة الحقيقي على الجهاز وتغذية CSS بيه.
   في المتصفح و PWA الشغل بتاعه env(safe-area-inset-top) في safe-area-1.0.css.
   في تطبيق أندرويد الويب فيو env بيرجّع صفر، فبنسأل الجسر الأصلي عن الارتفاع
   الحقيقي بالـ dp (وهو نفسه الـ CSS px جوه الويب فيو) ونحطه في --sat. */
(function () {
  var root = document.documentElement;

  function bridgeInset() {
    var b = window.RafeeqNative || window.AndroidBridge || window.Android;
    if (!b) return 0;
    try {
      var v = typeof b.getStatusBarHeight === 'function' ? b.getStatusBarHeight() : b.statusBarHeight;
      v = parseFloat(v);
      if (isFinite(v) && v > 0 && v < 200) return v;
    } catch (e) {}
    return 0;
  }

  function apply() {
    var inset = bridgeInset();
    if (inset > 0) root.style.setProperty('--sat', inset + 'px');
    else root.style.removeProperty('--sat');
  }

  apply();
  window.addEventListener('resize', apply, { passive: true });
  window.addEventListener('orientationchange', apply, { passive: true });
  window.addEventListener('pageshow', apply, { passive: true });
  document.addEventListener('visibilitychange', apply, { passive: true });
  window.RafeeqSafeArea = { refresh: apply };
})();
