(() => {
  const $ = id => document.getElementById(id);
  const rad = Math.PI / 180;
  const norm = angle => (angle % 360 + 360) % 360;
  const delta = (from,to) => norm(to-from+180)-180;
  let qibla, localDeclination, lastHeading, dialAngle=0, needleAngle=0, aligned=false, idle;
  const KAABA = [21.422487,39.826206];
  const status = (message,type='') => {
    const el = $('statusBadge');
    if (el.textContent !== message) el.textContent = message;
    el.className = 'status-badge' + (type ? ' ' + type : '');
  };
  const initialBearing = (lat,lon) => {
    const phi=lat*rad, k=KAABA[0]*rad, change=(KAABA[1]-lon)*rad;
    return norm(Math.atan2(Math.sin(change), Math.cos(phi)*Math.tan(k)-Math.sin(phi)*Math.cos(change))/rad);
  };
  function updateVisual(heading) {
    dialAngle += delta(dialAngle, -heading);
    needleAngle += delta(needleAngle, qibla-heading);
    $('compassDial').style.transform = `rotate(${dialAngle}deg)`;
    $('qiblaIndicator').style.transform = `rotate(${needleAngle}deg)`;
  }
  function bearingOnly(message) {
    if (qibla !== undefined) updateVisual(0);
    lastHeading=undefined;
    aligned=false;
    $('compassWrapper').classList.remove('aligned');
    $('bearing-mode').textContent = 'الاتجاه محسوب من الشمال الحقيقي';
    status(message);
  }
  function orient(event) {
    if (qibla === undefined) return;
    if (Number.isFinite(event.beta) && Math.abs(event.beta)>35 || Number.isFinite(event.gamma) && Math.abs(event.gamma)>35) {
      status('ضع الهاتف أفقيًا لقراءة البوصلة');
      return;
    }
    // iOS and browser absolute sensor measurements use the magnetic frame on supported phones.
    // A relative alpha is never a north reference. Never display live alignment without a model.
    let magnetic;
    if (Number.isFinite(event.webkitCompassHeading) && event.webkitCompassHeading>=0) {
      if (Number.isFinite(event.webkitCompassAccuracy) && (event.webkitCompassAccuracy<0 || event.webkitCompassAccuracy>25)) {
        status('قراءة البوصلة ضعيفة؛ أبعد الهاتف عن المعادن');
        return;
      }
      magnetic=event.webkitCompassHeading;
    } else if (Number.isFinite(event.alpha) && (event.absolute===true || event.type==='deviceorientationabsolute')) {
      magnetic=360-event.alpha;
    } else return;
    if (!Number.isFinite(localDeclination)) { bearingOnly('زاوية القبلة متاحة. تصحيح البوصلة غير متاح هنا.'); return; }
    clearTimeout(idle);
    const angle=screen.orientation?.angle ?? window.orientation ?? 0;
    const heading=norm(magnetic+localDeclination-angle);
    lastHeading=lastHeading===undefined ? heading : norm(lastHeading + delta(lastHeading,heading)*0.45);
    updateVisual(lastHeading);
    const diff=Math.abs(delta(lastHeading,qibla));
    const nowAligned=diff<=(aligned?8:5);
    $('compassWrapper').classList.toggle('aligned',nowAligned);
    $('bearing-mode').textContent='قراءة حية من حساس الهاتف';
    status(nowAligned ? 'الهاتف باتجاه القبلة تقريبًا' : 'أدر الهاتف حتى يشير السهم إلى أعلى',''+(nowAligned?'success':''));
    if (nowAligned&&!aligned&&navigator.vibrate) navigator.vibrate(35);
    aligned=nowAligned;
    idle=setTimeout(() => bearingOnly('توقفت قراءة الحساس. استخدم الزاوية المعروضة.'),3500);
  }
  function listen() {
    window.addEventListener('deviceorientationabsolute',orient,true);
    window.addEventListener('deviceorientation',orient,true);
    clearTimeout(idle);
    idle=setTimeout(() => bearingOnly('لا توجد قراءة بوصلة. استخدم الزاوية المعروضة.'),2500);
  }
  const d=window.DeviceOrientationEvent;
  $('permissionBtn').addEventListener('click',async () => {
    try {
      if (!d || typeof d.requestPermission!=='function' || await d.requestPermission(true)!=='granted') {
        status('لم يسمح المتصفح بقراءة البوصلة','error'); return;
      }
      $('permissionBtn').hidden=true;
      status('حرّك الهاتف لقراءة البوصلة');
      listen();
    } catch { status('تعذّر تشغيل البوصلة','error'); }
  });
  function locate() {
    if (!navigator.geolocation) { status('تحديد الموقع غير مدعوم في هذا المتصفح','error'); return; }
    $('locationRetry').hidden=true;
    status('يتم تحديد الموقع…');
    navigator.geolocation.getCurrentPosition(({coords}) => {
      const {latitude,longitude,altitude,accuracy} = coords;
      qibla=initialBearing(latitude,longitude);
      try {
        const field=window.RafiqGeomagnetism.model(new Date()).point([latitude,longitude,(altitude||0)/1000]);
        if (Number.isFinite(field.decl) && field.h >= 6000) localDeclination=field.decl;
      } catch { localDeclination=undefined; }
      $('compassWrapper').classList.add('has-bearing');
      $('bearing-value').textContent=new Intl.NumberFormat('ar',{maximumFractionDigits:0}).format(qibla)+'°';
      bearingOnly(accuracy>5000 ? 'دقة الموقع محدودة؛ تحقّق من النتيجة' : 'تم حساب اتجاه القبلة');
      if (!d||!Number.isFinite(localDeclination)) return;
      if (typeof d.requestPermission==='function') $('permissionBtn').hidden=false;
      else listen();
    }, () => { status('اسمح بتحديد الموقع لحساب اتجاه القبلة','error'); $('locationRetry').hidden=false; },
    {enableHighAccuracy:true,timeout:10000,maximumAge:0});
  }
  $('locationRetry').addEventListener('click',locate);
  locate();
})();
