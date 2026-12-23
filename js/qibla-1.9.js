/* رفيق المسلم: بوصلة القبلة. الحساب محلي، والحساس من الجهاز نفسه. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const KAABA = { lat: 21.4224779, lon: 39.8251832 };
  const toRad = (d) => d * Math.PI / 180;
  const toDeg = (r) => r * 180 / Math.PI;

  function place() {
    let city = null;
    try { city = JSON.parse(localStorage.getItem('rafiq.city')); } catch (e) {}
    if (!city || !Number.isFinite(city.latitude) || !Number.isFinite(city.longitude)) {
      city = { name: 'القاهرة، مصر', latitude: 30.0444, longitude: 31.2357 };
    }
    return city;
  }

  function qiblaBearing(lat, lon) {
    const dLon = toRad(KAABA.lon - lon);
    const y = Math.sin(dLon);
    const x = Math.cos(toRad(lat)) * Math.tan(toRad(KAABA.lat)) - Math.sin(toRad(lat)) * Math.cos(dLon);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
  }

  const card = $('qibla-card');
  if (!card) return;

  const dial = $('qiblaDial');
  const needle = $('qiblaNeedle');
  const degreesOut = $('qiblaDegrees');
  const bearingOut = $('qiblaBearing');
  const hintOut = $('qiblaHint');
  const accOut = $('qiblaAcc');
  const startBtn = $('qiblaStart');
  const calibBtn = $('qiblaCalibrate');
  const calibWrap = $('calibWrap');
  const calibBar = $('calibProgress');

  const city = place();
  const bearing = qiblaBearing(city.latitude, city.longitude);
  const bearingRounded = Math.round(bearing);

  let heading = null;          // اتجاه الجهاز من الشمال المغناطيسي
  let listening = false;
  let samples = [];            // آخر القراءات لحساب الاستقرار
  let accuracyKnown = null;    // دقة iOS إن وُجدت
  let calibrating = false;
  let calibTimer = null;

  const arabic = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

  function paint() {
    if (heading === null) {
      dial.style.setProperty('--heading', '0deg');
      degreesOut.textContent = '—';
      needle.style.opacity = '0.55';
      return;
    }
    dial.style.setProperty('--heading', (-heading) + 'deg');
    const relative = (bearing - heading + 360) % 360;
    degreesOut.textContent = arabic(Math.round(relative)) + '°';
    needle.style.opacity = '1';
    dial.classList.toggle('aligned', relative < 8 || relative > 352);
  }

  function stability() {
    if (samples.length < 6) return null;
    const recent = samples.slice(-12);
    let sum = 0;
    for (const value of recent) sum += value;
    const mean = sum / recent.length;
    let worst = 0;
    for (const value of recent) {
      let diff = Math.abs(value - mean);
      if (diff > 180) diff = 360 - diff;
      if (diff > worst) worst = diff;
    }
    return worst;
  }

  function showAccuracy() {
    if (accuracyKnown === -1) {
      accOut.hidden = false;
      accOut.textContent = 'الدقة غير معروفة';
      accOut.className = 'qibla-acc bad';
      return;
    }
    if (accuracyKnown !== null && accuracyKnown > 25) {
      accOut.hidden = false;
      accOut.textContent = 'دقة ضعيفة';
      accOut.className = 'qibla-acc bad';
      return;
    }
    const spread = stability();
    if (spread === null) {
      accOut.hidden = true;
      return;
    }
    accOut.hidden = false;
    if (spread <= 4 && (accuracyKnown === null || accuracyKnown <= 15)) {
      accOut.textContent = 'دقة عالية';
      accOut.className = 'qibla-acc good';
    } else if (spread <= 12) {
      accOut.textContent = 'دقة متوسطة';
      accOut.className = 'qibla-acc mid';
    } else {
      accOut.textContent = 'محتاج معايرة';
      accOut.className = 'qibla-acc bad';
    }
  }

  function onOrientation(event) {
    let value = null;
    if (typeof event.webkitCompassHeading === 'number' && event.webkitCompassHeading >= 0) {
      value = event.webkitCompassHeading;
      if (typeof event.webkitCompassAccuracy === 'number') accuracyKnown = event.webkitCompassAccuracy;
    } else if (typeof event.alpha === 'number') {
      value = (360 - event.alpha) % 360;
    }
    if (value === null || !Number.isFinite(value)) return;
    if (event.absolute === false && accuracyKnown === null) accuracyKnown = null;
    heading = value;
    samples.push(value);
    if (samples.length > 40) samples.shift();
    paint();
    showAccuracy();
  }

  function stopListening() {
    listening = false;
    window.removeEventListener('deviceorientationabsolute', onOrientation, true);
    window.removeEventListener('deviceorientation', onOrientation, true);
    startBtn.textContent = 'تشغيل البوصلة';
  }

  function startListening() {
    if (listening) { stopListening(); return; }
    if (!('DeviceOrientationEvent' in window)) {
      noSensor('الجهاز ده مش فيه حساس بوصلة، أو المتصفح مش بيسمح بيه.');
      return;
    }
    const begin = () => {
      listening = true;
      samples = [];
      window.addEventListener('deviceorientationabsolute', onOrientation, true);
      window.addEventListener('deviceorientation', onOrientation, true);
      startBtn.textContent = 'إيقاف البوصلة';
      hintOut.textContent = 'خلي الموبايل أفقي، ولفه لحد ما السهم يبقى لفوق.';
      setTimeout(() => {
        if (listening && heading === null) {
          noSensor('مفيش قراءة من الحساس. لو الموبايل فيه بوصلة، افتح التطبيق تاني ووافق على الإذن.');
        }
      }, 2500);
    };
    if (typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then((state) => {
        if (state === 'granted') begin();
        else noSensor('لازم توافق على إذن الحساس عشان البوصلة تشتغل.');
      }).catch(() => noSensor('المتصفح رفض طلب إذن الحساس.'));
    } else {
      begin();
    }
  }

  function noSensor(message) {
    stopListening();
    heading = null;
    paint();
    accOut.hidden = true;
    hintOut.textContent = message + ' استخدم الرقم اللي فوق: القبلة على ' + arabic(bearingRounded) + '° من الشمال، يعني لف الموبايل ناحية الشمال وبعدين لفّه ' + arabic(bearingRounded) + '° ناحية اليمين (شرقًا).';
  }

  function startCalibration() {
    if (calibrating) return;
    calibrating = true;
    samples = [];
    calibWrap.hidden = false;
    calibBar.value = 0;
    calibBtn.disabled = true;
    if (!listening) startListening();
    const started = Date.now();
    const duration = 8000;
    calibTimer = setInterval(() => {
      const done = Math.min(1, (Date.now() - started) / duration);
      calibBar.value = Math.round(done * 100);
      if (done >= 1) {
        clearInterval(calibTimer);
        calibrating = false;
        calibBtn.disabled = false;
        calibWrap.hidden = true;
        const spread = stability();
        if (spread === null) {
          hintOut.textContent = 'مفيش قراءة من الحساس، فالمعايرة محتاجة جهاز فيه بوصلة.';
        } else if (spread <= 6) {
          hintOut.textContent = 'تمام، البوصلة بقت مستقرة. لو السهم لسه مش مظبوط، ابعد عن أي حديد أو موبايل تاني وقف بعيد عن الحيطة.';
        } else {
          hintOut.textContent = 'القراءة لسه بتتأرجح. جرّب تاني وحرّك الموبايل على شكل ٨ في الهوا، وابعد عن المعادن.';
        }
        showAccuracy();
      }
    }, 120);
  }

  bearingOut.textContent = 'القبلة على ' + arabic(bearingRounded) + '° من الشمال، لموقع ' + city.name + '.';
  degreesOut.textContent = '—';
  needle.style.setProperty('--qibla', bearing + 'deg');
  paint();
  startBtn.addEventListener('click', startListening);
  calibBtn.addEventListener('click', startCalibration);
  window.addEventListener('pagehide', () => { if (listening) stopListening(); });
})();
