/* شاشة تحميل موحّدة لكل الأقسام */
(function () {
    var css = '#rqBoot{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;background:#f4f8f5;transition:opacity .26s ease}' +
        '#rqBoot.rq-hide{opacity:0;pointer-events:none}' +
        '#rqBoot .rq-in{display:flex;flex-direction:column;align-items:center;gap:14px}' +
        '#rqBoot .rq-ring{width:46px;height:46px;border-radius:50%;border:3px solid #d7e6dd;border-top-color:#0a6c58;animation:rqSpin .8s linear infinite}' +
        '#rqBoot .rq-name{font:850 1.05rem Cairo,sans-serif;color:#0a6c58;letter-spacing:.2px}' +
        '#rqBoot .rq-sub{font:700 .76rem Cairo,sans-serif;color:#6a887a}' +
        '@keyframes rqSpin{to{transform:rotate(360deg)}}' +
        'html[data-theme="dark"] #rqBoot{background:#0E1512}' +
        'html[data-theme="dark"] #rqBoot .rq-ring{border-color:#24332b;border-top-color:#3fae8b}' +
        'html[data-theme="dark"] #rqBoot .rq-name{color:#8ED0B4}' +
        'html[data-theme="dark"] #rqBoot .rq-sub{color:#8FA79C}';
    var style = document.createElement('style');
    style.id = 'rqBootStyle';
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);

    var el = document.createElement('div');
    el.id = 'rqBoot';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<div class="rq-in"><div class="rq-ring"></div><div class="rq-name">رفيق المسلم</div><div class="rq-sub">لحظة…</div></div>';

    function mount() {
        if (!document.body) { requestAnimationFrame(mount); return; }
        if (!document.getElementById('rqBoot')) document.body.appendChild(el);
    }
    mount();

    var hidden = false;
    function hide() {
        if (hidden) return;
        hidden = true;
        var node = document.getElementById('rqBoot');
        if (!node) return;
        setTimeout(function () {
            node.classList.add('rq-hide');
            setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 280);
        }, 300);
    }
    if (document.readyState === 'complete') hide();
    else window.addEventListener('load', hide);
    setTimeout(hide, 5000);
})();
