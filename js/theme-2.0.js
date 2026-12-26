/* v2.0: الوضع الليلي كإعداد على مستوى التطبيق */
(function () {
    var KEY = 'rafeeq.theme';

    // الويدجت في الشاشة الرئيسية بيلبس نفس وضع التطبيق.
    function tellNative() {
        try {
            if (window.RafiqNative && RafiqNative.setTheme) {
                RafiqNative.setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
            }
        } catch (e) {}
    }

    function paint() {
        var dark = document.documentElement.getAttribute('data-theme') === 'dark';
        var btns = document.querySelectorAll('.theme-toggle');
        for (var i = 0; i < btns.length; i++) {
            // أيقونة واحدة في الوضعين: نص دايرة (نهاري/ليلي). الشمس بترعاتها كانت
            // بتتقرأ كترس على الشاشة، فالأوضح علامة واحدة والزر نفسه بيغمق في الليلي.
            btns[i].innerHTML = '<i class="fas fa-circle-half-stroke"></i>';
            btns[i].setAttribute('aria-label', dark ? 'الوضع النهاري' : 'الوضع الليلي');
            btns[i].setAttribute('aria-pressed', dark ? 'true' : 'false');
        }
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', dark ? '#0E1512' : '#0a6c58');
    }

    window.rafeeqToggleTheme = function () {
        var dark = document.documentElement.getAttribute('data-theme') !== 'dark';
        document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
        document.body.classList.toggle('dark-mode', dark);
        try { localStorage.setItem(KEY, dark ? 'dark' : 'light'); } catch (e) {}
        paint();
        tellNative();
    };

    document.addEventListener('DOMContentLoaded', function () {
        if (document.documentElement.getAttribute('data-theme') === 'dark') document.body.classList.add('dark-mode');
        paint();
        tellNative();
    });
})();
