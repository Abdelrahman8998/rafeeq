/* رفيق المسلم — بطاقة الصلاة القادمة في الرئيسية */
(() => {
  'use strict';
  const names = {fajr:'الفجر', dhuhr:'الظهر', asr:'العصر', maghrib:'المغرب', isha:'العشاء'};
  const keys = Object.keys(names);
  const fallback = {name:'القاهرة، مصر', latitude:30.0444, longitude:31.2357, timezone:'Africa/Cairo'};
  const load = (key) => { try { return JSON.parse(localStorage.getItem('rafiq.' + key)); } catch { return null; } };
  const cityOK = (c) => c && typeof c.name === 'string' && Number.isFinite(c.latitude) && Number.isFinite(c.longitude) && Math.abs(c.latitude) <= 90 && Math.abs(c.longitude) <= 180 && typeof c.timezone === 'string';
  const ar = (n) => Number(n).toLocaleString('ar-EG');
  const METHOD_NAMES = {Egyptian:'الهيئة المصرية', MuslimWorldLeague:'رابطة العالم الإسلامي', UmmAlQura:'أم القرى', NorthAmerica:'أمريكا الشمالية', Karachi:'كراتشي', Dubai:'دبي', Kuwait:'الكويت', Qatar:'قطر', Singapore:'سنغافورة', Turkey:'تركيا'};

  function autoMethod(zone) {
    return ({'Africa/Cairo':'Egyptian','Asia/Riyadh':'UmmAlQura','Asia/Dubai':'Dubai','Asia/Kuwait':'Kuwait','Asia/Qatar':'Qatar','Asia/Karachi':'Karachi','Asia/Singapore':'Singapore','Europe/Istanbul':'Turkey'})[zone] || (/^America\/(New_York|Chicago|Denver|Los_Angeles|Toronto|Vancouver|Edmonton|Phoenix|Detroit)$/.test(zone) ? 'NorthAmerica' : 'MuslimWorldLeague');
  }

  function init() {
    const card = document.getElementById('nextPrayerCard');
    if (!card || !window.PrayerCalculator) return;

    // لو مفيش موقع محفوظ بنحسب على القاهرة بس بنقول للمستخدم بصراحة إن دي
    // مواقيت مدينة افتراضية — نفس حالة صفحة المواقيت.
    const savedCity = cityOK(load('city')) ? load('city') : null;
    const city = savedCity || fallback;
    const cityEl = document.getElementById('npCityName');
    if (cityEl) cityEl.textContent = savedCity ? savedCity.name : 'حدّد موقعك';
    if (card) {
      card.classList.toggle('needs-location', !savedCity);
      if (!savedCity) card.setAttribute('title', 'حدّد موقعك — المواقيت دي لمدينة افتراضية');
    }
    const savedMethod = load('method');
    const madhab = load('asr') === 'hanafi' ? 'hanafi' : 'shafi';
    const timeFmt = new Intl.DateTimeFormat('ar-EG', {timeZone:city.timezone, hour:'2-digit', minute:'2-digit', hour12:true});
    // ساعة واحدة لكل المواقيت: ١٢ ساعة بدون صفر في الأول، زي ما بيقرأها الناس.
    const fmtTime = (ms) => timeFmt.format(ms).replace(/^\u0660/, '');
    const dayFmt = new Intl.DateTimeFormat('en-GB', {timeZone:city.timezone, year:'numeric', month:'2-digit', day:'2-digit'});
    const method = (savedMethod && window.PrayerCalculator.CalculationMethod[savedMethod]) ? savedMethod : autoMethod(city.timezone);
    const explicit = !!(savedMethod && window.PrayerCalculator.CalculationMethod[savedMethod]);
    const methodEl = document.getElementById('npMethod');
    // N9: من غير مدينة محفوظة، المواقيت اللي فوق مش مواقيت بلده — لازم تتقال بصراحة
    // في نفس السطر اللي بيشرح مصدر الحساب، مش في سطر جديد ولا كارت جديد.
    if (methodEl) {
      methodEl.textContent = savedCity
        ? 'حساب المواقيت: ' + (METHOD_NAMES[method] || method) + (explicit ? '' : ' • تلقائي')
        : 'المواقيت دي لمدينة افتراضية';
      methodEl.classList.toggle('is-default-city', !savedCity);
    }
    const params = window.PrayerCalculator.CalculationMethod[method]();
    params.madhab = madhab === 'hanafi' ? window.PrayerCalculator.Madhab.Hanafi : window.PrayerCalculator.Madhab.Shafi;
    const coords = new window.PrayerCalculator.Coordinates(city.latitude, city.longitude);

    let events = [], stamp = '';
    const nameEl = document.getElementById('npName');
    const timeEl = document.getElementById('npTime');
    const leftEl = document.getElementById('npLeft');

    function build(now) {
      const day = Object.fromEntries(dayFmt.formatToParts(now).map(({type,value}) => [type, value]));
      const id = [day.year, day.month, day.day, city.latitude, city.longitude, method, madhab].join('|');
      if (id === stamp) return;
      stamp = id;
      const calc = (delta) => {
        const civil = new Date(+day.year, +day.month - 1, +day.day + delta, 12);
        const actual = new window.PrayerCalculator.PrayerTimes(coords, civil, params);
        return keys.map(key => ({key, when:Number(actual[key])}));
      };
      events = [...calc(-1), ...calc(0), ...calc(1)].filter(x => Number.isFinite(x.when)).sort((a,b) => a.when - b.when);
      // ننشر المواقيت زي صفحة المواقيت بالظبط، عشان الويدجت والتذكيرات يتحدّثوا
      // من الرئيسية كمان مش بس لما المستخدم يفتح صفحة المواقيت.
      const pad = (n) => String(n).padStart(2, '0');
      const days = [];
      for (let delta = -1; delta <= 14; delta++) {
        const civil = new Date(+day.year, +day.month - 1, +day.day + delta, 12);
        const actual = new window.PrayerCalculator.PrayerTimes(coords, civil, params);
        const t = {};
        keys.forEach(key => { t[key] = Number(actual[key]); });
        t.sunrise = Number(actual.sunrise);
        days.push({date: civil.getFullYear() + '-' + pad(civil.getMonth() + 1) + '-' + pad(civil.getDate()), times: t});
      }
      window.RafiqTimes = {events, today: events.filter(x => dayFmt.format(x.when) === dayFmt.format(now)), place: city, days};
      try { if (typeof window.RafiqAdhanSync === 'function') window.RafiqAdhanSync(); } catch (e) {}
    }

    function update() {
      const now = new Date();
      build(now);
      const next = events.find(x => x.when > +now);
      if (!next) { nameEl.textContent = 'غير متاحة'; timeEl.textContent = '––'; leftEl.textContent = ''; return; }
      const tomorrow = dayFmt.format(next.when) !== dayFmt.format(now);
      const nameText = names[next.key] + (tomorrow ? ' (بكرة)' : '');
      const timeText = fmtTime(next.when);
      const total = Math.max(0, Math.ceil((next.when - now) / 1000));
      const h = Math.floor(total / 3600);
      const m = Math.max(0, Math.min(59, Math.floor(total / 60) % 60));
      const s = Math.max(0, Math.min(59, total % 60));
      const leftText = h > 0
        ? ('باقي ' + ar(h) + ' ساعة و' + ar(m) + ' دقيقة')
        : ('باقي ' + ar(m) + ' دقيقة و' + ar(s) + ' ثانية');
      // كل ثانية بنكتب بس اللي اتغير فعلاً، بدل ما نلمس الـ DOM كله كل ثانية.
      if (nameEl.textContent !== nameText) nameEl.textContent = nameText;
      if (timeEl.textContent !== timeText) timeEl.textContent = timeText;
      if (leftEl.textContent !== leftText) leftEl.textContent = leftText;
      const label = 'الصلاة القادمة: ' + names[next.key] + ' الساعة ' + timeText;
      if (card.getAttribute('aria-label') !== label) card.setAttribute('aria-label', label);
    }

    update();
    setInterval(update, 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
