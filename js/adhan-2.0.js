/* رفيق المسلم — الأذان
   يقرأ المواقيت اللي حسبتها صفحة المواقيت (window.RafiqTimes)،
   ويشغّل الأذان اللي اختاره المستخدم عند دخول الوقت.
   كل الإعدادات محفوظة في الجهاز: rafiq.adhan */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const STORE = 'rafiq.adhan';
  const PLAYED = 'rafiq.adhan.played';
  // الأذانات الستة بمصادرها المسجلة في audio/adhan/LICENSES.md:
  // ثلاثة منها من أرشيف موقع إسلام ويب (islamweb.net): محمد رفعت ومحمود خليل
  // الحصري (أذان القاهرة) ومحمد صديق المنشاوي (أذان مصر)، وثلاثة من مجموعة
  // aladhan.com المنشورة: مشاري العفاسي وأحمد النفيس ومصطفى أوزجان.
  // كل ملف اتقاس مدته واتأكد إنه بيكمل لآخره قبل ما يتشحن.
  const TRACKS = [
    {id:'minshawi', name:'محمد صديق المنشاوي', dur:'٤:١٢', file:'audio/adhan/adhan-minshawi.mp3'},
    {id:'refat', name:'محمد رفعت', dur:'٣:٢٤', file:'audio/adhan/adhan-refat.mp3'},
    {id:'husary', name:'محمود خليل الحصري', dur:'٢:٠٨', file:'audio/adhan/adhan-husary.mp3'},
    {id:'alafasy', name:'مشاري راشد العفاسي', dur:'٤:١٧', file:'audio/adhan/adhan-alafasy.mp3'},
    {id:'nafees', name:'أحمد النفيس', dur:'٣:٣٤', file:'audio/adhan/adhan-nafees.mp3'},
    {id:'ozcan', name:'مصطفى أوزجان', dur:'٣:٥٨', file:'audio/adhan/adhan-ozcan.mp3'}
  ];
  const NAMES = {fajr:'الفجر', dhuhr:'الظهر', asr:'العصر', maghrib:'المغرب', isha:'العشاء'};

  const load = (key, fallback) => {
    try { const v = JSON.parse(localStorage.getItem(key)); return v && typeof v === 'object' ? v : fallback; }
    catch { return fallback; }
  };
  const store = (key, val) => { try { localStorage.setItem(key, JSON.stringify(val)); } catch {} };

  const PRAYERS = ['fajr','dhuhr','asr','maghrib','isha'];
  const settings = Object.assign({master:true, on:false, pick:'minshawi', iqama:0, pre:0, notify:false, adhkar:true, me:true, fasting:false, white:false, qiyam:false, salawat:false, salawatEvery:120, kahf:false, duha:false, witr:false, prayers:{}}, load(STORE, {}));
  if (!settings.prayers || typeof settings.prayers !== 'object') settings.prayers = {};
  PRAYERS.forEach(k => { if (settings.prayers[k] === undefined) settings.prayers[k] = true; });
  if (!TRACKS.some(t => t.id === settings.pick)) settings.pick = 'minshawi';
  if (![0,5,10,15,20,25,30].includes(Number(settings.iqama))) settings.iqama = 0;
  if (![0,5,10,15].includes(Number(settings.pre))) settings.pre = 0;

  let audio = null;
  let playing = null;      // اللي شغال دلوقتي: 'preview' أو 'adhan'
  let lastCheck = Date.now();
  const status = () => $('adhan-status');

  function bind(el, ev, fn) { if (el) el.addEventListener(ev, fn); }

  function closeAdhanSheet() {
    const el = $('adhanSheet');
    if (el) el.hidden = true;
  }
  window.closeAdhanSheet = closeAdhanSheet;

  function openSettingsSheet() {
    const el = document.getElementById('settingsSheet');
    if (el) el.hidden = false;
  }
  function closeSettingsSheet() {
    const el = document.getElementById('settingsSheet');
    if (el) el.hidden = true;
  }
  window.openSettingsSheet = openSettingsSheet;
  window.closeSettingsSheet = closeSettingsSheet;

  function openSettingsFromUrl() {
    try {
      const q = new URLSearchParams(location.search);
      if (q.get('settings') === '1') openSettingsSheet();
    } catch (e) {}
  }
  window.addEventListener('load', () => setTimeout(openSettingsFromUrl, 250));
  document.addEventListener('DOMContentLoaded', () => {
    const ss = document.getElementById('settingsSheet');
    if (ss) ss.addEventListener('click', (e) => { if (e.target === ss) closeSettingsSheet(); });
    setTimeout(openSettingsFromUrl, 900);
  });

  // أرقام عربية في أي نص بيظهر للمستخدم (تنبيه قبل الأذان مثلاً)
  const arDigits = (value) => String(value).replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

  function paintSummary() {
    const el = $('adhan-summary');
    if (!el) return;
    if (settings.master === false) { el.textContent = 'كل الإشعارات متوقفة'; return; }
    const parts = [];
    if (settings.on) parts.push('الأذان: ' + track(settings.pick).name);
    if (Number(settings.pre) > 0) parts.push('تنبيه قبل ' + arDigits(settings.pre) + ' دقائق');
    if (settings.adhkar !== false) parts.push('أذكار بعد الصلاة');
    if (settings.me !== false) parts.push('أذكار الصباح والمساء');
    el.textContent = parts.length ? parts.join(' • ') : 'مفيش إشعار شغال — اضغط للاختيار';
  }

  function say(text) {
    const el = status();
    if (el) el.textContent = text;
  }

  function saveSettings() {
    store(STORE, settings);
    try { if (typeof syncNative === 'function') syncNative(); } catch {}
  }

  function track(id) {
    return TRACKS.find(t => t.id === id) || TRACKS[0];
  }

  function ensureAudio() {
    if (!audio) {
      audio = document.getElementById('adhan-audio') || document.createElement('audio');
      if (!audio.parentNode) {
        audio.id = 'adhan-audio';
        audio.hidden = true;
        audio.setAttribute('playsinline', '');
        audio.preload = 'none';
        document.body.append(audio);
      }
      audio.addEventListener('ended', () => { playing = null; paint(); });
      audio.addEventListener('error', () => {
        playing = null;
        paint();
        say('تعذّر تشغيل الصوت. جرّب تاني.');
      });
    }
    return audio;
  }

  function playFile(file, mode) {
    const el = ensureAudio();
    if (playing === mode) { el.pause(); playing = null; paint(); return; }
    playing = mode;
    paint();
    el.src = file;
    const started = el.play();
    if (started && typeof started.catch === 'function') {
      started.catch(() => {
        playing = null;
        paint();
        if (mode === 'adhan') {
          const now = $('adhan-now');
          if (now) now.hidden = false;
          say('المتصفح منع التشغيل التلقائي. اضغط الزرار ده عشان تسمع الأذان.');
        } else {
          say('المتصفح منع التشغيل التلقائي. اضغط «اسمع» مرة عشان يسمح بالصوت بعد كده.');
        }
      });
    }
  }

  function stop() {
    if (audio) { audio.pause(); audio.currentTime = 0; }
    playing = null;
    paint();
  }

  /* ---- الرسم ---- */
  function paintPrayers() {
    const box = $('adhan-prayers');
    if (!box) return;
    box.replaceChildren();
    for (const key of PRAYERS) {
      const on = settings.prayers[key] !== false;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'adhan-chip';
      chip.dataset.prayer = key;
      chip.setAttribute('aria-pressed', String(on));
      chip.textContent = NAMES[key];
      chip.addEventListener('click', () => {
        settings.prayers[key] = settings.prayers[key] === false;
        saveSettings();
        paint();
        say(settings.prayers[key] ? ('الأذان هيشتغل في ' + NAMES[key] + '.') : ('الأذان اتوقف في ' + NAMES[key] + '.'));
      });
      box.append(chip);
    }
  }

  function paint() {
    paintPrayers();
    const list = $('adhan-list');
    if (!list) return;
    list.replaceChildren();
    for (const t of TRACKS) {
      const row = document.createElement('div');
      row.className = 'adhan-opt' + (settings.pick === t.id ? ' is-picked' : '');

      const pick = document.createElement('button');
      pick.type = 'button';
      pick.className = 'adhan-pick';
      pick.setAttribute('aria-pressed', String(settings.pick === t.id));
      pick.innerHTML = '<span class="adhan-check" aria-hidden="true"><i class="fas fa-check"></i></span>' +
        '<span class="adhan-name">' + t.name + '</span>' +
        '<span class="adhan-dur">' + t.dur + '</span>';
      pick.addEventListener('click', () => {
        settings.pick = t.id;
        settings.on = true;
        saveSettings();
        paint();
        say('تم اختيار ' + t.name + '. هتشغّل تلقائيًا عند دخول الوقت.');
      });

      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'adhan-play';
      const isThis = playing === 'preview' && audio && audio.src.indexOf(t.file) !== -1;
      play.setAttribute('aria-label', (isThis ? 'وقّف ' : 'اسمع ') + t.name);
      play.innerHTML = '<i class="fas fa-' + (isThis ? 'stop' : 'play') + '" aria-hidden="true"></i>';
      play.addEventListener('click', () => playFile(t.file, 'preview'));

      row.append(pick, play);
      list.append(row);
    }

    paintSummary();
    const master = $('notif-master');
    if (master) master.checked = settings.master !== false;
    const body = $('notif-body');
    if (body) body.classList.toggle('off', settings.master === false);
    const me = $('adhan-me');
    if (me) me.checked = settings.me !== false;
    const fasting = $('notif-fasting');
    if (fasting) fasting.checked = !!settings.fasting;
    const white = $('notif-white');
    if (white) white.checked = !!settings.white;
    const witrEl = $('notif-witr');
    if (witrEl) witrEl.checked = !!settings.witr;
    const salawatEl = $('notif-salawat');
    if (salawatEl) salawatEl.checked = !!settings.salawat;
    const on = $('adhan-on');
    if (on) on.checked = !!settings.on;
    const adh = $('adhan-adhkar');
    if (adh) adh.checked = settings.adhkar !== false;
    const pre = $('adhan-pre');
    if (pre) pre.value = String(settings.pre);
    const notify = $('adhan-notify');
    if (notify) {
      const granted = typeof Notification !== 'undefined' && Notification.permission === 'granted';
      notify.textContent = granted ? 'الإشعارات مفعّلة' : 'فعّل الإشعارات';
      notify.disabled = granted;
      notify.classList.toggle('is-on', granted);
    }
  }

  /* ---- الإشعارات ---- */
  function askNotify() {
    if (typeof Notification === 'undefined') { say('المتصفح ده مش بيدعم الإشعارات.'); return; }
    if (Notification.permission === 'granted') { settings.notify = true; saveSettings(); paint(); say('الإشعارات مفعّلة.'); return; }
    if (Notification.permission === 'denied') { say('الإشعارات مرفوضة من إعدادات المتصفح. فعّلها من إعدادات الموقع.'); return; }
    Notification.requestPermission().then((p) => {
      settings.notify = p === 'granted';
      saveSettings();
      paint();
      say(settings.notify ? 'الإشعارات مفعّلة.' : 'من غير الإشعارات، الأذان هيشتغل بس والتطبيق مفتوح.');
    });
  }

  function notify(title, body) {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    try { new Notification(title, {body, icon:'icons/icon-192.png', badge:'icons/icon-192.png', tag:'rafeeq-prayer'}); } catch {}
  }

  /* ---- التوقيت ---- */
  function playedSet() {
    const arr = load(PLAYED, []);
    return new Set(Array.isArray(arr) ? arr.slice(-40) : []);
  }

  function markPlayed(key) {
    const set = playedSet();
    set.add(key);
    store(PLAYED, [...set].slice(-40));
  }

  /* في تطبيق الأندرويد: بنبعت المواقيت للجزء الأصلي عشان يشتغل حتى والتطبيق مقفول. */
  function syncNative() {
    const bridge = window.RafiqNative;
    if (!bridge) return;
    const times = window.RafiqTimes;
    if (!times || !Array.isArray(times.events)) return;
    const now = Date.now();

    // الإعدادات نفسها بتروح للجزء الأصلي، عشان الإلغاء والتحقق لحظة الإطلاق.
    if (typeof bridge.setNotificationSettings === 'function') {
      try {
        bridge.setNotificationSettings(JSON.stringify({
          master: settings.master !== false,
          on: !!settings.on,
          pick: settings.pick,
          iqama: Number(settings.iqama) || 0,
          silent: !!settings.silent,
          pre: Number(settings.pre) || 0,
          adhkar: settings.adhkar !== false,
          me: settings.me !== false,
          fasting: !!settings.fasting,
          white: !!settings.white,
          salawat: !!settings.salawat,
          salawatEvery: Number(settings.salawatEvery) || 120,
          kahf: !!settings.kahf,
          duha: !!settings.duha,
          witr: !!settings.witr,
          prayers: settings.prayers
        }));
      } catch {}
    }

    if (typeof bridge.setAdhanPlan === 'function') {
      const plan = times.events
        .filter(ev => Number.isFinite(ev.when) && ev.when > now - 60000)
        .slice(0, 12)
        .map(ev => ({at: Math.round(ev.when), prayer: ev.key, sound: settings.pick, pre: Number(settings.pre) || 0,
                     on: settings.master !== false && !!settings.on && settings.prayers[ev.key] !== false,
                     adhkar: settings.master !== false && !!settings.adhkar,
                     me: settings.master !== false && settings.me !== false}));
      try { bridge.setAdhanPlan(JSON.stringify(plan)); } catch {}
    }

    if (typeof bridge.setReminders === 'function') {
      try { bridge.setReminders(JSON.stringify(buildReminders())); } catch {}
    }

    // بيانات الويدجت: مواقيت النهارده وبكرة
    if (typeof bridge.setPrayerDays === 'function' && Array.isArray(times.days)) {
      try {
        bridge.setPrayerDays(JSON.stringify({city: (times.place && times.place.name) || '', days: times.days, hijri: hijriDay(new Date())}));
      } catch {}
    }
  }

  function hijriDay(date) {
    try {
      const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric' }).formatToParts(date);
      const day = parts.filter(p => p.type === 'day')[0];
      return day ? Number(day.value) : 0;
    } catch (e) { return 0; }
  }

  /* التذكيرات كلها من مواقيت التطبيق نفسه (RafiqTimes.days)، مفيش ساعة ثابتة،
     عشان الفجر والعصر بيتغيروا طول السنة، والصيام والأيام البيض بيمشوا على
     التاريخ الهجري اللي بيتحسب هنا. */
  const REM_WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const SALAWAT_TEXT = 'اللهم صل وسلم وبارك على سيدنا محمد.';

  function buildReminders() {
    if (settings.master === false) return [];
    const times = window.RafiqTimes;
    const days = (times && Array.isArray(times.days)) ? times.days : [];
    const out = [];
    const now = Date.now();
    const push = (at, kind, title, body) => {
      if (!Number.isFinite(at)) return;
      at = Math.round(at);
      if (at <= now + 60000) return;
      out.push({at, kind, title, body});
    };
    const H = 3600000;

    // ١) الصلاة على النبي كل مدة يختارها المستخدم
    if (settings.salawat) {
      const every = Math.max(15, Number(settings.salawatEvery) || 120) * 60000;
      const limit = now + 36 * H;
      for (let t = Math.ceil(now / every) * every; t < limit; t += every) {
        push(t, 'salawat', 'الصلاة على النبي صلى الله عليه وسلم', SALAWAT_TEXT);
      }
    }

    for (let i = 0; i < days.length; i++) {
      const t = (days[i] && days[i].times) || {};
      const fajr = Number(t.fajr), sunrise = Number(t.sunrise), dhuhr = Number(t.dhuhr), asr = Number(t.asr), maghrib = Number(t.maghrib);
      if (!Number.isFinite(fajr)) continue;
      const dayDate = new Date(fajr);
      const wd = dayDate.getDay();
      const prev = (i > 0 && days[i - 1] && days[i - 1].times) || {};
      const prevMaghrib = Number(prev.maghrib);

      // ٢) سورة الكهف يوم الجمعة
      if (settings.kahf && wd === 5) {
        push(fajr + H, 'kahf', 'سورة الكهف', 'النهارده الجمعة، خد لك ورد من سورة الكهف.');
      }

      // ٣) صلاة الضحى: بعد الشروق، وقبل ما الشمس تعلى (قبل الظهر بـ ٤٥ دقيقة كتير)
      if (settings.duha && Number.isFinite(sunrise) && Number.isFinite(dhuhr)) {
        let at = sunrise + 90 * 60000;
        const cap = dhuhr - 45 * 60000;
        if (at > cap) at = cap;
        push(at, 'duha', 'صلاة الضحى', 'وقت الضحى، صلّي ركعتين قبل ما الشمس تعلى.');
      }

      // ٤) الوتر قبل الفجر
      if (settings.witr) {
        push(fajr - 45 * 60000, 'witr', 'الوتر', 'قبل ما الفجر يدخل، اقفل ليلتك بركعة وتر.');
      }

      // ٥) صيام الاثنين والخميس: تنبيه الليلة اللي قبلها بعد المغرب
      if (settings.fasting && (wd === 1 || wd === 4) && Number.isFinite(prevMaghrib)) {
        push(prevMaghrib + 90 * 60000, 'fasting', 'صيام بكرة', 'بكرة ' + REM_WEEKDAYS[wd] + '، ناوي تصوم؟');
      }

      // ٦) الأيام البيض ١٣–١٥ هجري: تنبيه الليلة اللي قبلها
      if (settings.white && Number.isFinite(prevMaghrib)) {
        const hd = hijriDay(dayDate);
        if (hd === 13 || hd === 14 || hd === 15) {
          push(prevMaghrib + 90 * 60000, 'white', 'الأيام البيض', 'بكرة ' + hd + ' من الشهر الهجري، من الأيام البيض.');
        }
      }
    }
    out.sort((a, b) => a.at - b.at);
    return out;
  }

  window.RafiqReminders = buildReminders;
  window.RafiqAdhanSync = syncNative;

  function check() {
    syncNative();
    if (settings.master === false) return;
    const times = window.RafiqTimes;
    const now = Date.now();
    const from = lastCheck - 1000;
    lastCheck = now;
    const reminders = buildReminders();
    for (const r of reminders) {
      if (r.at > from && r.at <= now) {
        const k = 'r|' + r.kind + '|' + r.at;
        const played = playedSet();
        if (!played.has(k)) { markPlayed(k); notify(r.title, r.body); }
      }
    }
    if (!times || !Array.isArray(times.events) || !times.events.length) return;

    for (const ev of times.events) {
      if (!Number.isFinite(ev.when)) continue;
      const stamp = new Date(ev.when).toISOString();
      const key = 'p|' + ev.key + '|' + stamp;
      const preKey = 'a|' + ev.key + '|' + stamp;

      // تنبيه قبل الوقت
      if (settings.pre > 0) {
        const at = ev.when - settings.pre * 60000;
        if (at > from && at <= now) {
          const played = playedSet();
          if (!played.has(preKey)) {
            markPlayed(preKey);
            notify('قرب وقت ' + (NAMES[ev.key] || 'الصلاة'), 'فاضل ' + arDigits(settings.pre) + ' دقيقة على ' + (NAMES[ev.key] || 'الصلاة') + '.');
          }
        }
      }

      // تذكير أذكار بعد الصلاة (١٠ دقايق)
      if (settings.adhkar) {
        const at = ev.when + 10 * 60000;
        if (at > from && at <= now) {
          const k = 'd|' + ev.key + '|' + stamp;
          const played = playedSet();
          if (!played.has(k)) {
            markPlayed(k);
            notify('أذكار بعد الصلاة', 'ما تنساش أذكار ما بعد صلاة ' + (NAMES[ev.key] || '') + '.');
          }
        }
      }

      // أذكار الصباح والمساء: بعد الفجر وبعد العصر بـ ٢٠ دقيقة
      if (settings.me !== false && (ev.key === 'fajr' || ev.key === 'asr')) {
        const at = ev.when + 20 * 60000;
        if (at > from && at <= now) {
          const k = 'm|' + ev.key + '|' + stamp;
          const played = playedSet();
          if (!played.has(k)) {
            markPlayed(k);
            notify(ev.key === 'fajr' ? 'أذكار الصباح' : 'أذكار المساء',
                   ev.key === 'fajr' ? 'ابدأ يومك بأذكار الصباح.' : 'اقفل يومك بأذكار المساء.');
          }
        }
      }

      // دخول الوقت
      if (ev.when > from && ev.when <= now) {
        const played = playedSet();
        if (played.has(key)) continue;
        markPlayed(key);
        notify('حان وقت ' + (NAMES[ev.key] || 'الصلاة'), 'الله أكبر. حان الآن وقت صلاة ' + (NAMES[ev.key] || 'الصلاة') + '.');
        if (settings.on && settings.prayers[ev.key] !== false) {
          const t = track(settings.pick);
          playFile(t.file, 'adhan');
          say('بيشتغل الآن ' + t.name + ' لصلاة ' + (NAMES[ev.key] || 'الصلاة') + '.');
        }
      }
    }
  }

  /* ---- التهيئة ---- */
  function init() {
    if (!$('adhan-list')) return;

    bind($('notif-master'), 'change', (e) => {
      settings.master = e.target.checked;
      saveSettings();
      paint();
      say(settings.master ? 'الإشعارات شغالة.' : 'كل الإشعارات متوقفة.');
      if (!settings.master) stop();
    });

    bind($('adhan-me'), 'change', (e) => {
      settings.me = e.target.checked;
      saveSettings();
      say(settings.me ? 'هنبّهك بأذكار الصباح والمساء.' : 'تذكير أذكار الصباح والمساء اتوقف.');
    });

    bind($('notif-fasting'), 'change', (e) => {
      settings.fasting = e.target.checked; saveSettings(); paint();
      say(settings.fasting ? 'هنبّهك بصيام الاثنين والخميس.' : 'تذكير صيام الاثنين والخميس اتوقف.');
    });
    bind($('notif-white'), 'change', (e) => {
      settings.white = e.target.checked; saveSettings(); paint();
      say(settings.white ? 'هنبّهك بالأيام البيض.' : 'تذكير الأيام البيض اتوقف.');
    });
    bind($('notif-witr'), 'change', (e) => {
      settings.witr = e.target.checked; saveSettings(); paint();
      say(settings.witr ? 'هنبّهك بالوتر قبل الفجر.' : 'تذكير الوتر اتوقف.');
    });
    bind($('notif-salawat'), 'change', (e) => {
      settings.salawat = e.target.checked; saveSettings(); paint();
      say(settings.salawat ? 'هنبّهك بالصلاة على النبي.' : 'تذكير الصلاة على النبي اتوقف.');
    });

    function askNative(fn) {
      try { if (window.RafiqNative && RafiqNative[fn]) RafiqNative[fn](); } catch (e) {}
    }

    /*
     * إذنين بس، وكل واحد بيظهر لوحده وبس لو ناقص فعلاً:
     * البطارية (عشان الأذان يوصل والتطبيق مقفول) والمنبهات الدقيقة (عشان يجي في وقته).
     * مفيش أي حاجة بتظهر من غير ما المستخدم يفتح الإعدادات دي بنفسه.
     */
    function refreshPerms() {
      const box = document.getElementById('adhan-perms');
      if (!box) return;
      let st = null;
      try { st = JSON.parse(RafiqNative.permissionState()); } catch (e) { return; }
      if (!st) return;
      const batt = document.getElementById('adhan-battery');
      const exact = document.getElementById('adhan-exact');
      const showBatt = st.battery === 'settings';
      const showExact = st.exact_alarm === 'settings';
      if (batt) batt.hidden = !showBatt;
      if (exact) exact.hidden = !showExact;
      box.hidden = !(showBatt || showExact);
    }
    function ensureNotify() {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        try { Notification.requestPermission(); } catch (e) {}
      }
      askNative('requestNotifications');
    }

    bind($('adhan-on'), 'change', (e) => {
      settings.on = e.target.checked;
      // إذن واحد بس في اللحظة دي: الإشعارات. المنبهات الدقيقة ليها سطرها جوه الشيت.
      if (settings.on) { ensureNotify(); refreshPerms(); }
      saveSettings();
      say(settings.on ? 'الأذان هشتغل تلقائيًا عند دخول الوقت.' : 'الأذان متوقف.');
      if (!settings.on) stop();
    });

    const preEl = $('adhan-pre');
    if (preEl) preEl.addEventListener('change', (e) => {
      settings.pre = Number(e.target.value) || 0;
      saveSettings();
      say(settings.pre ? 'هيوصلك تنبيه قبل الوقت بـ ' + arDigits(settings.pre) + ' دقائق.' : 'التنبيه قبل الوقت متوقف.');
    });

    const opener = $('adhan-open');
    if (opener) opener.addEventListener('click', () => { $('adhanSheet').hidden = false; refreshPerms(); paint(); });
    const sheetEl = $('adhanSheet');
    if (sheetEl) sheetEl.addEventListener('click', (e) => { if (e.target === sheetEl) closeAdhanSheet(); });

    bind($('adhan-notify'), 'click', askNotify);
    bind($('adhan-adhkar'), 'change', (e) => {
      settings.adhkar = e.target.checked;
      saveSettings();
      say(settings.adhkar ? 'هنبّهك بأذكار بعد الصلاة.' : 'تذكير الأذكار اتوقف.');
    });
    bind($('adhan-stop'), 'click', () => { stop(); say('تم إيقاف الصوت.'); });
    bind($('adhan-now'), 'click', () => {
      $('adhan-now').hidden = true;
      playFile(track(settings.pick).file, 'adhan');
    });

    // فتح الصوت بعد أول لمسة، عشان التشغيل التلقائي يشتغل بعد كده.
    const unlock = () => {
      const el = ensureAudio();
      const was = el.src;
      if (playing) return;
      el.src = 'audio/adhan/adhan-minshawi.mp3';
      el.muted = true;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => { el.pause(); el.currentTime = 0; el.muted = false; if (!was) el.removeAttribute('src'); }).catch(() => { el.muted = false; });
      } else { el.muted = false; }
      document.removeEventListener('pointerdown', unlock, true);
    };
    document.addEventListener('pointerdown', unlock, true);

    paint();
    setInterval(check, 15000);
    check();
    refreshPerms();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { check(); refreshPerms(); } });
  }

  window.RafiqAdhan = {check, stop, get settings() { return settings; }};

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
