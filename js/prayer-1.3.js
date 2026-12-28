(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  // أسماء المواقيت للعرض: الشروق بين الفجر والظهر.
  const names = {fajr:'الفجر', sunrise:'الشروق', dhuhr:'الظهر', asr:'العصر', maghrib:'المغرب', isha:'العشاء'};
  // أيقونات المواقيت مرسومة هنا كـSVG جوّه الصفحة: مفيش خط أيقونات في النص،
  // فمستحيل تتكسر لو ملف الأيقونات اتولّد تاني أو ناقص. نفس الوزن (1.7 على
  // مربع 24) ونفس المقاس البصري، والقرص الشمسي دهبي والباقي بلون النص.
  const SVG = (body) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">' + body + '</svg>';
  const SUN = ' fill="#E4C77F"';
  const icons = {
    // الفجر: هلال ونجمة صغيرة
    fajr: SVG('<path d="M14.6 5.4a7 7 0 1 0 0 13.2 6.2 6.2 0 0 1 0-13.2z"/><path d="M18.4 4.6l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="currentColor" stroke="none"/>'),
    // الشروق: الشمس نصها فوق الخط
    sunrise: SVG('<path d="M3.4 17.6h17.2"/><path d="M7.7 17.6a4.3 4.3 0 0 1 8.6 0z"' + SUN + '/><path d="M12 5.4v2.8"/><path d="M6 8.6l1.9 1.9"/><path d="M18 8.6l-1.9 1.9"/>'),
    // الظهر: شمس كاملة عالية
    dhuhr: SVG('<circle cx="12" cy="12" r="3.9"' + SUN + '/><path d="M12 3.2v2.2M12 18.6v2.2M3.2 12h2.2M18.6 12h2.2M5.8 5.8l1.6 1.6M16.6 16.6l1.6 1.6M18.2 5.8l-1.6 1.6M7.4 16.6l-1.6 1.6"/>'),
    // العصر: شمس ورا سحابة
    asr: SVG('<circle cx="15.4" cy="8.2" r="3.3"' + SUN + '/><path d="M15.4 2.4v2M20.6 4.2l-1.4 1.4M21.6 8.2h-2"/><path d="M4.4 18.4h8.4a2.45 2.45 0 0 0 .1-4.9 3.55 3.55 0 0 0-6.7-1 2.45 2.45 0 0 0-1.8 5.9z"/>'),
    // المغرب: الشمس نازلة تحت الخط
    maghrib: SVG('<path d="M3.4 15.4h17.2"/><path d="M7.4 15.4a4.6 4.6 0 0 0 9.2 0z"' + SUN + '/><path d="M12 4.6v2.6"/><path d="M5.6 7.6l1.9 1.9"/><path d="M18.4 7.6l-1.9 1.9"/>'),
    // العشاء: هلال من غير نجمة
    isha: SVG('<path d="M14.8 5.6a7 7 0 1 0 0 12.8 6.1 6.1 0 0 1 0-12.8z"/>')
  };
  // المواقيت اللي بتتحسب وبيأذن لها. الشروق مش صلاة، فمش داخل في الحساب ولا
  // في «الصلاة القادمة» ولا في خطة الأذان، بس بيتعرض في القائمة.
  const keys = ['fajr','dhuhr','asr','maghrib','isha'];
  const cities = {name:'القاهرة، مصر', latitude:30.0444, longitude:31.2357, timezone:'Africa/Cairo'};
  const methods = {Egyptian:'الهيئة المصرية العامة للمساحة', MuslimWorldLeague:'رابطة العالم الإسلامي', UmmAlQura:'أم القرى', NorthAmerica:'أمريكا الشمالية (ISNA)', Karachi:'جامعة العلوم الإسلامية بكراتشي', Dubai:'دبي', Kuwait:'الكويت', Qatar:'قطر', Singapore:'سنغافورة', Turkey:'تركيا'};
  const load = (key) => { try { return JSON.parse(localStorage.getItem('rafiq.' + key)); } catch { return null; } };
  const save = (key, val) => { try { localStorage.setItem('rafiq.' + key, JSON.stringify(val)); } catch {} };
  const cityOK = (c) => {
    if (!c || typeof c.name !== 'string' || !Number.isFinite(c.latitude) || !Number.isFinite(c.longitude) || Math.abs(c.latitude) > 90 || Math.abs(c.longitude) > 180) return false;
    try { return typeof c.timezone === 'string' && !!new Intl.DateTimeFormat('ar', {timeZone:c.timezone}); } catch { return false; }
  };
  let city = load('city');
  if (!cityOK(city)) city = null;
  const place = () => city || cities;
  let savedMethod = load('method');
  if (savedMethod && !Object.hasOwn(methods, savedMethod)) savedMethod = '';
  let madhab = load('asr') === 'hanafi' ? 'hanafi' : 'shafi';
  let calendarKey = '', zoneKey = '', timeFmt, gregFmt, hijriFmt, dayFmt;
  let today = [], events = [], active = '', searched = [], placeRequest = 0, sunriseToday = NaN;
  // ساعة واحدة لكل المواقيت: ١٢ ساعة بدون صفر في الأول، زي ما بيقرأها الناس.
  function fmtTime(ms) { return timeFmt ? timeFmt.format(ms).replace(/^\u0660/, '') : ''; }
  function fmt(zone) {
    if (zoneKey === zone) return;
    zoneKey = zone;
    timeFmt = new Intl.DateTimeFormat('ar-EG', {timeZone:zone, hour:'2-digit', minute:'2-digit', hour12:true});
    dayFmt = new Intl.DateTimeFormat('en-GB', {timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit'});
    const date = {timeZone:zone, day:'numeric', month:'short', year:'numeric'};
    gregFmt = new Intl.DateTimeFormat('ar-EG', date);
    hijriFmt = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', date);
  }
  function autoMethod(zone) {
    return ({'Africa/Cairo':'Egyptian','Asia/Riyadh':'UmmAlQura','Asia/Dubai':'Dubai','Asia/Kuwait':'Kuwait','Asia/Qatar':'Qatar','Asia/Karachi':'Karachi','Asia/Singapore':'Singapore','Europe/Istanbul':'Turkey'})[zone] || (/^America\/(New_York|Chicago|Denver|Los_Angeles|Toronto|Vancouver|Edmonton|Phoenix|Detroit)$/.test(zone) ? 'NorthAmerica' : 'MuslimWorldLeague');
  }
  function calendar(now) {
    const p = place();
    fmt(p.timezone);
    const day = Object.fromEntries(dayFmt.formatToParts(now).map(({type,value}) => [type, value]));
    const method = savedMethod || autoMethod(p.timezone);
    const id = [day.year,day.month,day.day,p.latitude,p.longitude,p.timezone,method,madhab].join('|');
    if (id === calendarKey) return;
    calendarKey = id;
    const params = PrayerCalculator.CalculationMethod[method]();
    params.madhab = madhab === 'hanafi' ? PrayerCalculator.Madhab.Hanafi : PrayerCalculator.Madhab.Shafi;
    const coords = new PrayerCalculator.Coordinates(p.latitude, p.longitude);
    const calculate = (delta) => {
      // Calculator accepts civil calendar components and returns absolute UTC instants.
      const civil = new Date(+day.year, +day.month - 1, +day.day + delta, 12);
      const actual = new PrayerCalculator.PrayerTimes(coords, civil, params);
      return keys.map(key => ({key, when: Number(actual[key])}));
    };
    today = calculate(0);
    // Include neighboring civil days for events after midnight at high latitudes.
    events = [...calculate(-1), ...today, ...calculate(1)].filter(x => Number.isFinite(x.when)).sort((a,b) => a.when - b.when);
    // مواقيت ٣ أيام للويدجت: امبارح والنهارده وبكرة.
    const pad = (n) => String(n).padStart(2, '0');
    // ١٥ يوم قدام: الويدجت بياخد منه النهارده وبكرة، والتذكيرات (الضحى، الوتر،
    // الكهف، الصيام، الأيام البيض) بتحتاج مواقيت الأيام الجاية كلها.
    const days = [];
    for (let delta = -1; delta <= 14; delta++) {
      const civil = new Date(+day.year, +day.month - 1, +day.day + delta, 12);
      const actual = new PrayerCalculator.PrayerTimes(coords, civil, params);
      const times = {};
      keys.forEach(key => { times[key] = Number(actual[key]); });
      // الشروق مطلوب للويدجت ولحساب وقت الضحى.
      times.sunrise = Number(actual.sunrise);
      days.push({date: civil.getFullYear() + '-' + pad(civil.getMonth() + 1) + '-' + pad(civil.getDate()), times});
    }
    // الشروق بتاع النهارده (اليوم اللي في نص الأيام: -١ و +١٤ حواليه).
    sunriseToday = (days.length > 1 && Number.isFinite(Number(days[1].times.sunrise))) ? Number(days[1].times.sunrise) : NaN;
    // بنسلّم المواقيت لسكربت الأذان والويدجت.
    window.RafiqTimes = {events, today, place: p, days};
    $('gregorian-date').querySelector('span').textContent = gregFmt.format(now);
    $('hijri-date').querySelector('span').textContent = hijriFmt.format(now);
    $('times-note').textContent = today.some(x => !Number.isFinite(x.when)) ? 'بعض المواقيت لم تُحسب هنا بسبب ظروف الشروق والغروب. راجع تقويم مسجدك.' : 'طريقة الحساب: ' + methods[method] + ' • راجع مسجدك عند اختلاف المواقيت.';
    active = '';
    renderTimes();
  }
  function renderTimes() {
    const box = $('prayers-list');
    // صفوف الشاشة: الفجر، الشروق، الظهر، العصر، المغرب، العشاء.
    const rows = [];
    today.forEach(row => {
      rows.push(row);
      if (row.key === 'fajr') rows.push({key:'sunrise', when:sunriseToday});
    });
    box.innerHTML = rows.map(({key,when}) => `<div class="prayer-item" id="prayer-${key}">
      <div class="prayer-name-group"><span class="prayer-icon" aria-hidden="true">${icons[key]}</span><span>${names[key]}</span></div>
      <div class="time-control-group"><span class="prayer-time">${Number.isFinite(when) ? fmtTime(when) : 'غير متاح'}</span></div>
    </div>`).join('');
  }
  function tick() {
    const now = new Date();
    const ms = +now;
    calendar(now);
    const clockText = fmtTime(now);
    if ($('liveClock').textContent !== clockText) $('liveClock').textContent = clockText;
    const next = events.find(x => x.when > ms);
    const key = next ? next.key : '';
    if (key !== active || !$('next-prayer-name').textContent.trim()) {
      document.querySelectorAll('.prayer-item.active').forEach(x => x.classList.remove('active'));
      $('next-prayer-name').textContent = next ? names[key] : 'غير متاحة';
      active = key;
    }
    const nextDay = next && dayFmt.format(next.when) !== dayFmt.format(now);
    $('prayer-' + key)?.classList.toggle('active', !nextDay);
    const nextDayText = next ? (nextDay ? 'غدًا • ' : '') + fmtTime(next.when) : '';
    if ($('next-day').textContent !== nextDayText) $('next-day').textContent = nextDayText;
    let seconds = next ? Math.ceil((next.when - ms) / 1000) : 0;
    const parts = [Math.floor(seconds / 3600),Math.floor(seconds / 60)%60,seconds%60];
    ['count-hours','count-minutes','count-seconds'].forEach((id,i) => {
      const target=$(id);
      // من غير صفر في الأول: الصفر العربي بيتقري نقطة على الشمال
      const text=next?String(parts[i]).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[d]):'––';
      if(target.textContent!==text) target.textContent=text;
    });
  }
  function refresh() {
    $('location-text').textContent = place().name;
    // أول مرة: الزرار نفسه بيقول إن المواقيت لمدينة افتراضية وإنه يحدد موقعه.
    $('zone-label').textContent = city ? 'التوقيت المحلي للموقع المختار' : 'حدّد موقعك — المواقيت دي لمدينة افتراضية';
    const locBtn = $('location-toggle');
    if (locBtn) locBtn.classList.toggle('needs-location', !city);
    $('prayer-method').value = savedMethod || '';
    $('asr-method').value = madhab;
    tick();
  }
  function selectCity(c) {
    if (!cityOK(c)) return;
    city = c;
    save('city', c);
    $('location-panel').open = false;
    refresh();
  }
  $('location-toggle').addEventListener('click', () => {
    $('location-panel').open = !$('location-panel').open;
    $('location-toggle').setAttribute('aria-expanded', String($('location-panel').open));
    if ($('location-panel').open) $('search-input').focus();
  });
  $('location-panel').addEventListener('toggle', () => $('location-toggle').setAttribute('aria-expanded', String($('location-panel').open)));
  $('city-search').addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = $('search-input').value.trim();
    $('city-results').replaceChildren();
    if (q.length < 2) { $('city-status').textContent = 'اكتب حرفين على الأقل.'; return; }
    const seq = ++placeRequest;
    $('city-status').textContent = 'جاري البحث…';
    try {
      const url = 'https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({name:q,count:'6',language:'ar'});
      const response = await fetch(url, {signal:AbortSignal.timeout(7500)});
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (seq !== placeRequest) return;
      searched = (data.results || []).map(x => ({...x,name:[x.name,x.admin1 === x.name ? '' : x.admin1,x.country].filter(Boolean).join('، ')})).filter(cityOK);
      $('city-status').textContent = searched.length ? 'اختر المدينة الصحيحة:' : 'لم نجد مدينة بهذا الاسم.';
      searched.forEach(c => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = c.name;
        button.addEventListener('click', () => selectCity(c));
        $('city-results').append(button);
      });
    } catch { if (seq === placeRequest) $('city-status').textContent = 'البحث عن مدينة يحتاج إنترنت. يمكنك استخدام موقع الجهاز بدلًا من ذلك.'; }
  });
  $('use-gps').addEventListener('click', () => {
    if (!navigator.geolocation) { $('city-status').textContent = 'متصفحك لا يدعم تحديد الموقع.'; return; }
    const seq = ++placeRequest;
    $('city-results').replaceChildren();
    $('city-status').textContent = 'جاري تحديد الموقع…';
    navigator.geolocation.getCurrentPosition(({coords}) => {
      if (seq !== placeRequest) return;
      selectCity({name:'موقع الجهاز',latitude:coords.latitude,longitude:coords.longitude,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone});
      $('city-status').textContent = 'تم حفظ الموقع. يتم استخدام المنطقة الزمنية التي يضبطها جهازك.';
    }, () => { if (seq === placeRequest) $('city-status').textContent = 'تعذّر تحديد الموقع. اسمح بالوصول للموقع أو ابحث باسم المدينة.'; }, {timeout:60000,maximumAge:60000});
  });
  for (const [value, label] of Object.entries(methods)) $('prayer-method').add(new Option(label,value));
  $('prayer-method').addEventListener('change', (e) => { savedMethod = e.target.value; save('method', savedMethod); refresh(); });
  $('asr-method').addEventListener('change', (e) => { madhab = e.target.value; save('asr', madhab); refresh(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  refresh();
  setInterval(tick, 1000);
})();
