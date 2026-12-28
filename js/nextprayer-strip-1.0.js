/* رفيق المسلم — شريط الصلاة القادمة في الرأس.
   يقرأ المدينة وطريقة الحساب من نفس مفاتيح التطبيق (rafiq.city / rafiq.method / rafiq.asr)،
   ويحسب اليوم بيوم واحد فقط. التحديث دقيقة بدقيقة، لا ثانية بثانية. */
(function () {
  'use strict';
  var NAMES = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
  var KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var MOON = '<svg class="np-moon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.8 8.8 0 1 0 11.1 11.1Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';

  function load(key) { try { return JSON.parse(localStorage.getItem('rafiq.' + key)); } catch (e) { return null; } }
  function cityOK(c) {
    return c && typeof c.name === 'string' && isFinite(c.latitude) && isFinite(c.longitude) &&
      Math.abs(c.latitude) <= 90 && Math.abs(c.longitude) <= 180 && typeof c.timezone === 'string';
  }
  function autoMethod(zone) {
    return ({ 'Africa/Cairo': 'Egyptian', 'Asia/Riyadh': 'UmmAlQura', 'Asia/Dubai': 'Dubai', 'Asia/Kuwait': 'Kuwait',
      'Asia/Qatar': 'Qatar', 'Asia/Karachi': 'Karachi', 'Asia/Singapore': 'Singapore', 'Europe/Istanbul': 'Turkey' })[zone] ||
      (/^America\/(New_York|Chicago|Denver|Los_Angeles|Toronto|Vancouver|Edmonton|Phoenix|Detroit)$/.test(zone) ? 'NorthAmerica' : 'MuslimWorldLeague');
  }
  function ar(n) { try { return Number(n).toLocaleString('ar-EG', { useGrouping: false }); } catch (e) { return String(n); } }

  function compute() {
    var PC = window.PrayerCalculator;
    if (!PC || !PC.CalculationMethod) return null;
    var saved = load('city');
    var city = cityOK(saved) ? saved : null;
    if (!city) return { unset: true };
    var methodName = load('method');
    var method = (methodName && PC.CalculationMethod[methodName]) ? methodName : autoMethod(city.timezone);
    var params = PC.CalculationMethod[method]();
    params.madhab = load('asr') === 'hanafi' ? PC.Madhab.Hanafi : PC.Madhab.Shafi;
    var coords = new PC.Coordinates(city.latitude, city.longitude);
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
    var out = [];
    [-1, 0, 1].forEach(function (delta) {
      var civil = new Date(today.getFullYear(), today.getMonth(), today.getDate() + delta, 12);
      var t = new PC.PrayerTimes(coords, civil, params);
      KEYS.forEach(function (k) { if (isFinite(t[k])) out.push({ key: k, when: Number(t[k]) }); });
    });
    out.sort(function (a, b) { return a.when - b.when; });
    var next = out.filter(function (x) { return x.when > +now; })[0];
    if (!next) return null;
    var timeFmt = new Intl.DateTimeFormat('ar-EG', { timeZone: city.timezone, hour: 'numeric', minute: '2-digit', hour12: true });
    var timeText = timeFmt.format(next.when).replace(/\s*[صم]\s*$/, '');
    var mins = Math.max(0, Math.ceil((next.when - +now) / 60000));
    var left;
    if (mins <= 0) left = 'الآن';
    else if (mins < 60) left = 'بعد ' + ar(mins) + ' د';
    else left = 'بعد ' + ar(Math.floor(mins / 60)) + ' س ' + ar(mins % 60) + ' د';
    return { name: NAMES[next.key], time: timeText, left: left, city: city.name };
  }

  function render(el, data) {
    var variant = el.getAttribute('data-np-strip') || 'plain';
    el.className = 'np-strip np-strip--' + variant;
    if (data.unset) {
      el.classList.add('np-strip--unset');
      el.setAttribute('href', 'prayer.html');
      el.setAttribute('aria-label', 'المواقيت غير محددة. اضبط الموقع.');
      el.innerHTML = MOON + '<span class="np-name">المواقيت غير محددة</span><span class="np-sep">·</span><span class="np-left">اضبط الموقع</span>';
      return;
    }
    el.setAttribute('href', 'prayer.html');
    el.setAttribute('aria-label', 'الصلاة القادمة: ' + data.name + ' الساعة ' + data.time + '، ' + data.left);
    el.innerHTML = MOON +
      '<span class="np-name">' + data.name + '</span>' +
      '<span class="np-time">' + data.time + '</span>' +
      '<span class="np-sep">·</span>' +
      '<span class="np-left">' + data.left + '</span>';
  }

  function mount() {
    var els = document.querySelectorAll('[data-np-strip]');
    if (!els.length) return;
    function paint() {
      var data;
      try { data = compute(); } catch (e) { data = null; }
      for (var i = 0; i < els.length; i++) {
        if (!data) { els[i].hidden = true; continue; }
        render(els[i], data);
      }
    }
    paint();
    // التحديث على رأس كل دقيقة، ومع رجوع الصفحة للمقدمة.
    var timer = null;
    function schedule() {
      if (timer) clearTimeout(timer);
      var now = Date.now();
      var wait = 60000 - (now % 60000) + 40;
      timer = setTimeout(function () { paint(); schedule(); }, wait);
    }
    schedule();
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { paint(); schedule(); } });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
