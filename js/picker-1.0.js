/* رفيق المسلم — قائمة اختيار بشكل التطبيق
   قائمة <select> الافتراضية بيرسمها النظام (أبيض في الوضع الليلي وأزرق مش بتاعنا)،
   فبنستبدلها بقائمة من عندنا بنفس ألوان وخطوط التطبيق. الـ select الأصلي بيفضل في
   الصفحة مخفي، فأي كود قديم بيقرأ قيمته أو بيسمع change بيكمل شغله زي ما هو. */
(() => {
  'use strict';
  if (window.RafiqPicker) return;

  const sheet = document.createElement('div');
  sheet.className = 'rp-sheet';
  sheet.hidden = true;
  sheet.innerHTML = '<div class="rp-panel" role="dialog" aria-modal="true">' +
      '<div class="rp-title"></div><div class="rp-list"></div>' +
      '<button type="button" class="rp-cancel">إلغاء</button></div>';
  document.addEventListener('DOMContentLoaded', () => document.body.append(sheet));
  if (document.readyState !== 'loading') document.body.append(sheet);

  let current = null;

  function close() {
    sheet.hidden = true;
    current = null;
  }

  function open(sel, btn) {
    current = sel;
    const title = sel.getAttribute('aria-label') || sel.dataset.title || 'اختر';
    sheet.querySelector('.rp-title').textContent = title;
    const list = sheet.querySelector('.rp-list');
    list.replaceChildren();
    Array.from(sel.options).forEach((opt) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'rp-opt' + (opt.value === sel.value ? ' on' : '');
      b.innerHTML = '<span class="rp-radio" aria-hidden="true"></span><span class="rp-label"></span>';
      b.querySelector('.rp-label').textContent = opt.textContent;
      b.addEventListener('click', () => {
        sel.value = opt.value;
        sel.dispatchEvent(new Event('change', {bubbles: true}));
        if (btn) sync(sel, btn);
        close();
      });
      list.append(b);
    });
    sheet.hidden = false;
  }

  function sync(sel, btn) {
    const opt = sel.options[sel.selectedIndex];
    btn.querySelector('.rp-value').textContent = opt ? opt.textContent : '';
  }

  function enhance(sel) {
    if (sel.dataset.rpReady === '1') return;
    sel.dataset.rpReady = '1';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rp-trigger';
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.innerHTML = '<span class="rp-value"></span><i class="fas fa-chevron-down" aria-hidden="true"></i>';
    sel.parentNode.insertBefore(btn, sel);
    sel.classList.add('rp-native');
    sync(sel, btn);
    btn.addEventListener('click', () => open(sel, btn));
    // لو الكود غيّر القيمة برمجيًا (زي قائمة الانتقال لآية)، السطر يتحدّث فورًا
    sel.addEventListener('change', () => sync(sel, btn));
    btn.addEventListener('focus', () => sync(sel, btn));
  }

  function scan() {
    document.querySelectorAll('select:not(.rp-native)').forEach(enhance);
  }

  sheet.addEventListener('click', (e) => { if (e.target === sheet) close(); });
  sheet.querySelector('.rp-cancel').addEventListener('click', close);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sheet.hidden) close(); });

  window.RafiqPicker = {scan, close, refresh: (sel) => {
    if (!sel || !sel.parentNode) return;
    const btn = sel.parentNode.querySelector('.rp-trigger');
    if (btn) sync(sel, btn);
  }};

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scan);
  } else {
    scan();
  }
  // أي select بيتضاف بعد كده (زي صفوف بتظهر بشروط) بيتظبط لوحده
  new MutationObserver(scan).observe(document.documentElement, {childList: true, subtree: true});
})();
