/* رفيق المسلم: آخر موضع قراءة. تخزين صغير في المتصفح، أقل من كيلوبايت. */
(function () {
  'use strict';
  var LAST = 'rafeeq:lastRead';
  var MARKS = 'rafeeq:readMarks';
  var NAMES = ["ٱلْفَاتِحَةِ", "البَقَرَةِ", "آلِ عِمۡرَانَ", "النِّسَاءِ", "المَائـِدَةِ", "الأَنۡعَامِ", "الأَعۡرَافِ", "الأَنفَالِ", "التَّوۡبَةِ", "يُونُسَ", "هُودٍ", "يُوسُفَ", "الرَّعۡدِ", "إِبۡرَاهِيمَ", "الحِجۡرِ", "النَّحۡلِ", "الإِسۡرَاءِ", "الكَهۡفِ", "مَرۡيَمَ", "طه", "الأَنبِيَاءِ", "الحَجِّ", "المُؤۡمِنُونَ", "النُّورِ", "الفُرۡقَانِ", "الشُّعَرَاءِ", "النَّمۡلِ", "القَصَصِ", "العَنكَبُوتِ", "الرُّومِ", "لُقۡمَانَ", "السَّجۡدَةِ", "الأَحۡزَابِ", "سَبَإٍ", "فَاطِرٍ", "يسٓ", "الصَّافَّاتِ", "صٓ", "الزُّمَرِ", "غَافِرٍ", "فُصِّلَتۡ", "الشُّورَىٰ", "الزُّخۡرُفِ", "الدُّخَانِ", "الجَاثِيَةِ", "الأَحۡقَافِ", "مُحَمَّدٍ", "الفَتۡحِ", "الحُجُرَاتِ", "قٓ", "الذَّارِيَاتِ", "الطُّورِ", "النَّجۡمِ", "القَمَرِ", "الرَّحۡمَٰن", "الوَاقِعَةِ", "الحَدِيدِ", "المُجَادلَةِ", "الحَشۡرِ", "المُمۡتَحنَةِ", "الصَّفِّ", "الجُمُعَةِ", "المُنَافِقُونَ", "التَّغَابُنِ", "الطَّلَاقِ", "التَّحۡرِيمِ", "المُلۡكِ", "القَلَمِ", "الحَاقَّةِ", "المَعَارِجِ", "نُوحٍ", "الجِنِّ", "المُزَّمِّلِ", "المُدَّثِّرِ", "القِيَامَةِ", "الإِنسَانِ", "المُرۡسَلَاتِ", "النَّبَإِ", "النَّازِعَاتِ", "عَبَسَ", "التَّكۡوِيرِ", "الانفِطَارِ", "المُطَفِّفِينَ", "الانشِقَاقِ", "البُرُوجِ", "الطَّارِقِ", "الأَعۡلَىٰ", "الغَاشِيَةِ", "الفَجۡرِ", "البَلَدِ", "الشَّمۡسِ", "اللَّيۡلِ", "الضُّحَىٰ", "الشَّرۡحِ", "التِّينِ", "العَلَقِ", "القَدۡرِ", "البَيِّنَةِ", "الزَّلۡزَلَةِ", "العَادِيَاتِ", "القَارِعَةِ", "التَّكَاثُرِ", "العَصۡرِ", "الهُمَزَةِ", "الفِيلِ", "قُرَيۡشٍ", "المَاعُونِ", "الكَوۡثَرِ", "الكَافِرُونَ", "النَّصۡرِ", "المَسَدِ", "الإِخۡلَاصِ", "الفَلَقِ", "النَّاسِ"];

  function getRaw(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function setRaw(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function marks() {
    var out = {};
    var raw = getRaw(MARKS) || '';
    raw.split('|').forEach(function (part) {
      var bits = part.split('.');
      var s = parseInt(bits[0], 10), a = parseInt(bits[1], 10);
      if (s >= 1 && s <= 114 && a >= 1) out[s] = a;
    });
    return out;
  }

  function get() {
    var raw = getRaw(LAST);
    if (!raw) return null;
    try {
      var v = JSON.parse(raw);
      if (v && v.s >= 1 && v.s <= 114 && v.a >= 1) return v;
    } catch (e) {}
    return null;
  }

  function set(surah, ayah, offset, page) {
    var s = parseInt(surah, 10), a = parseInt(ayah, 10);
    if (!(s >= 1 && s <= 114 && a >= 1)) return;
    var o = (typeof offset === 'number' && isFinite(offset)) ? Math.round(offset) : null;
    var p = (typeof page === 'number' && page >= 1 && page <= 604) ? Math.round(page) : null;
    var prev = get();
    if (prev && prev.s === s && prev.a === a && (o === null || prev.o === o) && (p === null || prev.p === p)) return;
    var rec = { s: s, a: a, t: Date.now() };
    if (p !== null) rec.p = p;
    if (o !== null) rec.o = o;
    setRaw(LAST, JSON.stringify(rec));
    var m = marks();
    m[s] = a;
    var parts = [];
    for (var k in m) if (Object.prototype.hasOwnProperty.call(m, k)) parts.push(k + '.' + m[k]);
    setRaw(MARKS, parts.join('|'));
  }

  // علامة السورة تتحدث دائمًا، وموضع الفتح لا يتحدث إلا بقراءة مقصودة.
  function markOnly(surah, ayah) {
    var s = parseInt(surah, 10), a = parseInt(ayah, 10);
    if (!(s >= 1 && s <= 114 && a >= 1)) return;
    var m = marks();
    if (m[s] === a) return;
    m[s] = a;
    var parts = [];
    for (var k in m) if (Object.prototype.hasOwnProperty.call(m, k)) parts.push(k + '.' + m[k]);
    setRaw(MARKS, parts.join('|'));
  }

  function forSurah(s) { return marks()[parseInt(s, 10)] || 0; }
  function name(s) { return NAMES[parseInt(s, 10) - 1] || ''; }
  function clear() { try { localStorage.removeItem(LAST); localStorage.removeItem(MARKS); } catch (e) {} }

  window.RafeeqReading = { get: get, set: set, markOnly: markOnly, forSurah: forSurah, name: name, marks: marks, clear: clear };
})();
