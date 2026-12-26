/* أرقام الواجهة. خط Cairo بيرسم الصفر (٠) مربع صغير، وبيبان كأنه خطأ في
   العدّادات الكبيرة. هنا بنحوّل أي صفر لدايرة مقفولة بتتقري كصفر، وباقي
   الأرقام بتفضل عربية. أي مكان بيعدّ (التسبيح، تقدّم الأذكار، المفضلة)
   بيستخدم rafeeqNum بدل ما يحوّل الأرقام لوحده. */
(function () {
    'use strict';
    var ZERO = '<span class="num-zero" role="img" aria-label="٠"></span>';
    window.rafeeqNum = function (value) {
        var s = String(value);
        var out = '';
        for (var i = 0; i < s.length; i++) {
            var c = s.charAt(i);
            if (c === '0' || c === '٠') out += ZERO;
            else if (c >= '0' && c <= '9') out += String.fromCharCode(0x0660 + Number(c));
            else out += c;
        }
        return out;
    };
})();
