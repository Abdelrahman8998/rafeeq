(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const names = {fajr:'الفجر', dhuhr:'الظهر', asr:'العصر', maghrib:'المغرب', isha:'العشاء'};
  const icons = {fajr:'cloud-moon', dhuhr:'sun', asr:'cloud-sun', maghrib:'cloud-sun', isha:'moon'};
  const keys = Object.keys(names);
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
  let toggles = load('alerts');
  if (!toggles) {
    toggles = {};
    for (const key of keys) {
      try { toggles[key] = localStorage.getItem('adhan_' + key[0].toUpperCase() + key.slice(1)) !== 'false'; }
      catch { toggles[key] = true; }
    }
  }
  let armed = false, previewing = false, lastTick = Date.now(), calendarKey = '', zoneKey = '', timeFmt, gregFmt, hijriFmt, dayFmt;
  let today = [], events = [], active = '', searched = [], placeRequest = 0;
  const audio = $('adhan-audio');
  function fmt(zone) {
    if (zoneKey === zone) return;
    zoneKey = zone;
    timeFmt = new Intl.DateTimeFormat('ar-EG', {timeZone:zone, hour:'numeric', minute:'2-digit', hour12:true});
    dayFmt = new Intl.DateTimeFormat('en-GB', {timeZone:zone, year:'numeric', month:'2-digit', day:'2-digit'});
    const date = {timeZone:zone, day:'numeric', month:'short', year:'numeric'};
    gregFmt = new Intl.DateTimeFormat('ar-EG', date);
    hijriFmt = new Intl.DateTimeFormat('ar-SA-u-ca-islamic', date);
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
    const params = adhan.CalculationMethod[method]();
    params.madhab = madhab === 'hanafi' ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
    const coords = new adhan.Coordinates(p.latitude, p.longitude);
    const calculate = (delta) => {
      // Adhan accepts civil calendar components and returns absolute UTC instants.
      const civil = new Date(+day.year, +day.month - 1, +day.day + delta, 12);
      const actual = new adhan.PrayerTimes(coords, civil, params);
      return keys.map(key => ({key, when: Number(actual[key])}));
    };
    today = calculate(0);
    // Include neighboring civil days for events after midnight at high latitudes.
    events = [...calculate(-1), ...today, ...calculate(1)].filter(x => Number.isFinite(x.when)).sort((a,b) => a.when - b.when);
    $('gregorian-date').querySelector('span').textContent = gregFmt.format(now);
    $('hijri-date').querySelector('span').textContent = hijriFmt.format(now);
    $('times-note').textContent = today.some(x => !Number.isFinite(x.when)) ? 'بعض المواقيت لم تُحسب هنا بسبب ظروف الشروق والغروب. راجع تقويم مسجدك.' : 'طريقة الحساب: ' + methods[method] + ' • راجع مسجدك عند اختلاف المواقيت.';
    active = '';
    renderTimes();
  }
  function renderTimes() {
    const box = $('prayers-list');
    box.innerHTML = today.map(({key,when}) => `<div class="prayer-item" id="prayer-${key}">
      <div class="prayer-name-group"><i class="fas fa-${icons[key]} prayer-icon" aria-hidden="true"></i><span>${names[key]}</span></div>
      <div class="time-control-group"><span class="prayer-time">${Number.isFinite(when) ? timeFmt.format(when) : 'غير متاح'}</span>
      <button class="adhan-toggle ${toggles[key] ? 'enabled' : 'disabled'}" type="button" data-prayer="${key}" aria-label="أذان ${names[key]}" aria-pressed="${!!toggles[key]}" ${Number.isFinite(when) ? '' : 'disabled'}><i aria-hidden="true" class="fas fa-${toggles[key] ? 'bell' : 'bell-slash'}"></i></button></div>
    </div>`).join('');
  }
  $('prayers-list').addEventListener('click', (e) => {
    const button = e.target.closest('[data-prayer]');
    if (!button) return;
    const k = button.dataset.prayer;
    toggles[k] = !toggles[k];
    save('alerts', toggles);
    button.setAttribute('aria-pressed', String(toggles[k]));
    button.classList.toggle('enabled', toggles[k]);
    button.classList.toggle('disabled', !toggles[k]);
    button.firstElementChild.className = toggles[k] ? 'fas fa-bell' : 'fas fa-bell-slash';
    if (toggles[k] && !armed) $('adhan-status').textContent = 'اضغط «تفعيل الصوت» لتشغيل الأذان في هذه الصفحة.';
  });
  function stopAudio() {
    previewing = false;
    audio.pause();
    if (audio.readyState) audio.currentTime = 0;
    $('adhan-stop').hidden = true;
  }
  audio.addEventListener('ended', stopAudio);
  $('adhan-stop').addEventListener('click', stopAudio);
  $('adhan-enable').addEventListener('click', async () => {
    if (armed) {
      armed = false;
      stopAudio();
      $('adhan-enable').textContent = 'تفعيل الصوت';
      $('adhan-status').textContent = 'صوت الأذان متوقف.';
      return;
    }
    // Play the same media element from an explicit tap, then reuse it at prayer time.
    try {
      await audio.play();
      stopAudio();
      armed = true;
      lastTick = Date.now();
      $('adhan-enable').textContent = 'إيقاف التنبيه الصوتي';
      $('adhan-status').textContent = 'صوت الأذان مفعّل طالما هذه الصفحة على الشاشة.';
    } catch { $('adhan-status').textContent = 'تعذّر تفعيل الصوت. اضغط مرة أخرى وتأكد أن المتصفح يسمح به.'; }
  });
  $('adhan-preview').addEventListener('click', async () => {
    try {
      stopAudio();
      await audio.play();
      previewing = true;
      $('adhan-stop').hidden = false;
      $('adhan-status').textContent = 'يعمل الآن تسجيل الأذان التجريبي.';
    } catch { $('adhan-status').textContent = 'تعذّر تشغيل التسجيل في هذا المتصفح.'; }
  });
  function notificationsLabel() {
    $('adhan-notify').textContent = !('Notification' in window) || !('serviceWorker' in navigator) ? 'الإشعارات غير مدعومة' : Notification.permission === 'granted' ? 'الإشعارات مسموحة' : 'السماح بالإشعارات';
    $('adhan-notify').disabled = !('Notification' in window) || !('serviceWorker' in navigator) || Notification.permission === 'granted';
  }
  notificationsLabel();
  $('adhan-notify').addEventListener('click', async () => {
    try {
      const result = await Notification.requestPermission();
      $('adhan-status').textContent = result === 'granted' ? 'الإشعارات مفعّلة لهذه الصفحة. أبقها مفتوحة على الشاشة.' : 'لم يُمنح إذن الإشعارات. يمكنك تغييره من إعدادات الموقع.';
    } catch { $('adhan-status').textContent = 'الإشعارات غير متاحة هنا. على iPhone جرّب إضافة التطبيق للشاشة الرئيسية أولاً.'; }
    notificationsLabel();
  });
  async function announce(event) {
    const tag = 'rafiq-prayer-' + event.key + '-' + event.when;
    if (load('last-' + event.key) === event.when) return;
    const notify = 'Notification' in window && Notification.permission === 'granted' && 'serviceWorker' in navigator;
    if (!armed && !notify) return;
    save('last-' + event.key, event.when);
    const title = 'حان وقت صلاة ' + names[event.key];
    $('adhan-status').textContent = title;
    if (armed && !previewing) {
      stopAudio();
      audio.play().then(() => { $('adhan-stop').hidden = false; }).catch(() => {
        armed = false;
        $('adhan-enable').textContent = 'تفعيل الصوت';
        $('adhan-status').textContent = title + '، لكن المتصفح منع الصوت. فعّله مجددًا.';
      });
    }
    if (notify) {
      try {
        const sw = await navigator.serviceWorker.getRegistration();
        if (!sw?.active) throw new Error('No active Service Worker');
        await sw.showNotification(title, {body:place().name, tag, silent:armed, icon:'./icons/icon-192.png'});
      } catch { $('adhan-status').textContent += ' • تعذّر عرض إشعار النظام.'; }
    }
  }
  function tick() {
    const now = new Date();
    const ms = +now;
    calendar(now);
    $('liveClock').textContent = timeFmt.format(now);
    if (!document.hidden && ms >= lastTick && ms - lastTick <= 15000) {
      const due = events.find(x => toggles[x.key] && x.when > lastTick && x.when <= ms);
      if (due) void announce(due);
    }
    lastTick = ms;
    const next = events.find(x => x.when > ms);
    const key = next ? next.key : '';
    if (key !== active || !$('next-prayer-name').textContent.trim()) {
      document.querySelectorAll('.prayer-item.active').forEach(x => x.classList.remove('active'));
      $('next-prayer-name').textContent = next ? names[key] : 'غير متاحة';
      active = key;
    }
    const nextDay = next && dayFmt.format(next.when) !== dayFmt.format(now);
    $('prayer-' + key)?.classList.toggle('active', !nextDay);
    $('next-day').textContent = next ? (nextDay ? 'غدًا • ' : '') + timeFmt.format(next.when) : '';
    let seconds = next ? Math.ceil((next.when - ms) / 1000) : 0;
    $('countdown').textContent = next ? [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(x => String(x).padStart(2,'0')).join(':') : '–:–:–';
  }
  function refresh() {
    $('location-text').textContent = place().name;
    $('zone-label').textContent = city ? 'التوقيت المحلي للموقع المختار' : 'الموقع الافتراضي. اضغط للتغيير';
    $('prayer-method').value = savedMethod || '';
    $('asr-method').value = madhab;
    lastTick = Date.now();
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
    }, () => { if (seq === placeRequest) $('city-status').textContent = 'تعذّر تحديد الموقع. اسمح بالوصول للموقع أو ابحث باسم المدينة.'; }, {timeout:8000,maximumAge:60000});
  });
  for (const [value, label] of Object.entries(methods)) $('prayer-method').add(new Option(label,value));
  $('prayer-method').addEventListener('change', (e) => { savedMethod = e.target.value; save('method', savedMethod); refresh(); });
  $('asr-method').addEventListener('change', (e) => { madhab = e.target.value; save('asr', madhab); refresh(); });
  document.addEventListener('visibilitychange', () => { lastTick = Date.now(); if (!document.hidden) tick(); });
  refresh();
  setInterval(tick, 1000);
})();
