/* رفيق المسلم: بوصلة القبلة. الحساب محلي، والحساس من الجهاز نفسه. */
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const KAABA = { lat: 21.4224779, lon: 39.8251832 };
  // تصحيح الشمال المغناطيسي (نموذج WMM مختصر حتى الدرجة الرابعة)
  const WMM = (() => {
    const G = { '1,0': -29404.5, '1,1': -1450.7, '2,0': -2499.6, '2,1': 2982.0, '2,2': 1677.0,
      '3,0': 1363.2, '3,1': -2381.2, '3,2': 1236.2, '3,3': 525.7,
      '4,0': 903.0, '4,1': 808.9, '4,2': 362.9, '4,3': -45.1, '4,4': -242.9 };
    const H = { '1,1': 4652.9, '2,1': -2991.6, '2,2': -734.6, '3,1': -82.1, '3,2': 241.9, '3,3': -542.9,
      '4,1': 156.4, '4,2': -42.0, '4,3': 214.6, '4,4': 68.5 };
    const R = 6371200, N = 4;
    const rad = (d) => d * Math.PI / 180, deg = (r) => r * 180 / Math.PI;

    function legendre(theta) {
      const x = Math.cos(theta), s = Math.sin(theta);
      const P = [];
      for (let n = 0; n <= N; n++) P.push(new Array(N + 1).fill(0));
      P[0][0] = 1;
      for (let n = 1; n <= N; n++) {
        for (let m = 0; m <= n; m++) {
          if (m === n) P[n][n] = Math.sqrt((2 * n - 1) / (2 * n)) * s * P[n - 1][n - 1];
          else if (m === n - 1) P[n][m] = Math.sqrt(2 * n - 1) * x * P[n - 1][m];
          else P[n][m] = ((2 * n - 1) * x * P[n - 1][m] - Math.sqrt((n - 1) * (n - 1) - m * m) * P[n - 2][m]) / Math.sqrt(n * n - m * m);
        }
      }
      return P;
    }

    return function declination(lat, lon) {
      const a = 6378137, f = 1 / 298.257223563, e2 = f * (2 - f);
      const phi = rad(lat);
      const Nn = a / Math.sqrt(1 - e2 * Math.sin(phi) * Math.sin(phi));
      const px = Nn * Math.cos(phi), pz = Nn * (1 - e2) * Math.sin(phi);
      const r = Math.hypot(px, pz), theta = Math.atan2(px, pz), lam = rad(lon);
      const P = legendre(theta), Pd = legendre(theta + 1e-6), Pm = legendre(theta - 1e-6);
      let Br = 0, Bt = 0, Bp = 0;
      for (let n = 1; n <= N; n++) {
        const ar = Math.pow(R / r, n + 2);
        for (let m = 0; m <= n; m++) {
          const g = G[n + ',' + m] || 0, h = H[n + ',' + m] || 0;
          const c = Math.cos(m * lam), s = Math.sin(m * lam);
          Br += (n + 1) * ar * (g * c + h * s) * P[n][m];
          Bt += -ar * (g * c + h * s) * ((Pd[n][m] - Pm[n][m]) / 2e-6);
          if (m) Bp += ar * m * (g * s - h * c) * P[n][m];
        }
      }
      if (Math.abs(Math.sin(theta)) > 1e-8) Bp /= Math.sin(theta);
      return deg(Math.atan2(Bp, -Bt));
    };
  })();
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

  function bearingTo(lat1, lon1, lat2, lon2) {
    const p1 = toRad(lat1), p2 = toRad(lat2), dl = toRad(lon2 - lon1);
    const y = Math.sin(dl) * Math.cos(p2);
    const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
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
  const bearing = bearingTo(city.latitude, city.longitude, KAABA.lat, KAABA.lon);
  const bearingRounded = Math.round(bearing);
  let declination = 0;
  try { declination = WMM(city.latitude, city.longitude); } catch (e) { declination = 0; }

  let heading = null;          // اتجاه الجهاز من الشمال الحقيقي
  let trueNorth = false;       // هل القراءة مصححة للشمال الحقيقي
  let listening = false;
  let absSeen = false;
  let samples = [];
  let accuracyKnown = null;
  let calibrating = false;
  let calibTimer = null;
  let aligned = false;

  const arabic = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);

  function circularMean(list) {
    let x = 0, y = 0;
    for (const v of list) { x += Math.cos(toRad(v)); y += Math.sin(toRad(v)); }
    if (!x && !y) return null;
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
  }

  function signedDiff(from, to) {
    return ((to - from + 540) % 360) - 180;
  }

  function paint() {
    if (heading === null) {
      dial.style.setProperty('--heading', '0deg');
      degreesOut.classList.add('qibla-idle');
      if (!degreesOut.querySelector('.qibla-idle-label')) degreesOut.innerHTML = '<i class="fas fa-compass" aria-hidden="true"></i><span class="qibla-idle-label">جاهزة للتشغيل</span>';
      needle.style.opacity = '0.55';
      return;
    }
    dial.style.setProperty('--heading', (-heading) + 'deg');
    const diff = signedDiff(heading, bearing);
    degreesOut.classList.remove('qibla-idle');
    degreesOut.textContent = arabic(Math.round(Math.abs(diff))) + '°';
    needle.style.opacity = '1';
    const near = Math.abs(diff) <= 5;
    dial.classList.toggle('aligned', near);
    if (near && !aligned) {
      aligned = true;
      if (navigator.vibrate) { try { navigator.vibrate([30, 60, 30]); } catch (e) {} }
    } else if (!near) {
      aligned = false;
    }
    if (near) {
      hintOut.textContent = 'أنت في اتجاه القبلة ✅';
    } else {
      const side = diff > 0 ? 'يمين' : 'شمال';
      hintOut.textContent = 'لف الموبايل ' + arabic(Math.round(Math.abs(diff))) + '° ناحية ال' + side + ' لحد ما السهم يبقى فوق.';
    }
  }

  function stability() {
    if (samples.length < 6) return null;
    const recent = samples.slice(-12);
    const mean = circularMean(recent);
    let worst = 0;
    for (const value of recent) {
      let diff = Math.abs(value - mean);
      if (diff > 180) diff = 360 - diff;
      if (diff > worst) worst = diff;
    }
    return worst;
  }

  function showAccuracy() {
    if (!trueNorth) {
      accOut.hidden = false;
      accOut.textContent = 'دقة غير مؤكدة';
      accOut.className = 'qibla-acc bad';
      return;
    }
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
    if (spread === null) { accOut.hidden = true; return; }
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

  function push(value, isTrue) {
    if (!Number.isFinite(value)) return;
    trueNorth = isTrue;
    heading = value;
    samples.push(value);
    if (samples.length > 40) samples.shift();
    const smooth = samples.length >= 3 ? circularMean(samples.slice(-6)) : value;
    if (smooth !== null) heading = smooth;
    paint();
    showAccuracy();
  }

  function onOrientation(event) {
    if (typeof event.webkitCompassHeading === 'number' && event.webkitCompassHeading >= 0) {
      if (typeof event.webkitCompassAccuracy === 'number') accuracyKnown = event.webkitCompassAccuracy;
      push(event.webkitCompassHeading, true);
      return;
    }
    if (typeof event.alpha !== 'number') return;
    const magnetic = (360 - event.alpha) % 360;
    const isAbsolute = event.absolute === true || absSeen;
    if (!isAbsolute) {
      push(magnetic, false);
      return;
    }
    if (Math.abs(event.beta || 0) > 40 || Math.abs(event.gamma || 0) > 40) {
      hintOut.textContent = 'خلي الموبايل أفقي في إيدك عشان القراءة تبقى مظبوطة.';
    }
    push((magnetic + declination + 360) % 360, true);
  }

  function onAbsolute(event) {
    absSeen = true;
    onOrientation(event);
  }

  function stopListening() {
    listening = false;
    window.removeEventListener('deviceorientationabsolute', onAbsolute, true);
    window.removeEventListener('deviceorientation', onOrientation, true);
    startBtn.textContent = 'تشغيل البوصلة';
  }

  function begin() {
    listening = true;
    samples = [];
    window.addEventListener('deviceorientationabsolute', onAbsolute, true);
    window.addEventListener('deviceorientation', onOrientation, true);
    startBtn.textContent = 'إيقاف البوصلة';
    if (heading === null) hintOut.textContent = 'خلي الموبايل أفقي، ولفه ببطء لحد ما السهم يبقى فوق.';
    setTimeout(() => {
      if (listening && heading === null) {
        noSensor('مفيش قراءة من حساس البوصلة في الجهاز ده.');
      }
    }, 2500);
  }

  function startListening() {
    if (listening) { stopListening(); return; }
    if (!('DeviceOrientationEvent' in window)) {
      noSensor('المتصفح ده مش بيدعم حساس البوصلة.');
      return;
    }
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
    hintOut.textContent = message + ' القبلة على ' + arabic(bearingRounded) + '° من الشمال، يعني لو الشمال قصادك، القبلة على يمينك بـ' + arabic(bearingRounded) + '°.';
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
          hintOut.textContent = 'تمام، البوصلة بقت مستقرة. لو السهم لسه مش مظبوط، ابعد عن أي حديد أو موبايل تاني.';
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

  // على أندرويد الحساس بيشتغل من غير إذن، فبنشغله تلقائيًا
  if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission !== 'function') {
    setTimeout(begin, 400);
  }
})();
