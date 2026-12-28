# مصادر ملفات الأذان

كل ملف بيتشحن في التطبيق له سطر هنا: الناشر، الرابط اللي اتحمّل منه، تاريخ التحميل،
بصمة الملف (sha256)، والمدة المقاسة. مفيش ملف بيتشحن من غير سطر.

## تسجيلات من أرشيف موقع إسلام ويب (islamweb.net)

الناشر: موقع إسلام ويب — صوتيات إسلام ويب (audio.islamweb.net)، والمكتبة مستضافة على
النطاق `quran-fjamfcbbeybteyat.z01.azurefd.net` (Azure Front Door) التابع لهم.
تاريخ التحميل: 2026-12-28. الملفات مش مُعاد ترميزها: اللي في التطبيق هو اللي اتحمّل بالظبط.

| الملف | التسجيل | صفحة المصدر | رابط الملف | المدة | البِت ريت | sha256 |
|---|---|---|---|---|---|---|
| `adhan-refat.mp3` | أذان القاهرة — الشيخ محمد رفعت | https://audio.islamweb.net/audio/info/122665 | https://quran-fjamfcbbeybteyat.z01.azurefd.net/Audio3/Adan/1027.mp3 | 3:23.7 | 16 kbps mono | `39964e1b6df88cfc30e66ca18cbc8efe5829fbf82d24210ebddc3d435eebd96c` |
| `adhan-husary.mp3` | أذان القاهرة — الشيخ محمود خليل الحصري | https://audio.islamweb.net/audio/info/122667 | https://quran-fjamfcbbeybteyat.z01.azurefd.net/Audio3/Adan/1030.mp3 | 2:07.5 | 16 kbps mono | `3866a11de8d78f42c4e563ffb398b670f6483bb12768e21ec567b527ca15e8e3` |
| `adhan-minshawi.mp3` | أذان مصر — الشيخ محمد صديق المنشاوي | https://audio.islamweb.net/audio/info/88639 | https://quran-fjamfcbbeybteyat.z01.azurefd.net/Audio3/Adan/4032.mp3 | 4:11.6 | 16 kbps mono | `95b48f013fa9f611922cc9edabc576734fc7e0cf0fce0ccf86c53960b975233a` |

ملاحظة على الجودة: التسجيلات دي أرشيفية (آخر تعديل على السيرفر 2006) و 16 كيلوبت أحادي،
يعني صوتها زي تسجيل إذاعة قديم مش زي تسجيل استوديو. الحقوق لأصحاب الأصوات وللناشر.

## تسجيلات من مجموعة aladhan.com المنشورة

الناشر: Islamic Network — صفحة التحميل المنشورة https://aladhan.com/download-adhans
تاريخ التحميل: 2026-12-28. الملفات زي ما هي بدون إعادة ترميز (128 kbps ستيريو).

| الملف | التسجيل | رابط الملف | المدة | sha256 |
|---|---|---|---|---|
| `adhan-alafasy.mp3` | Yet Another Adhan by Mishary Rashid Alafasy | https://cdn.aladhan.com/audio/adhans/a9.mp3 | 4:17.1 | `f75249b8ebd4ec8c31cacbdf8ea9dc9dd3bbbf992cb9e10903e0c0a5fe486abf` |
| `adhan-nafees.mp3` | Adhan by Ahmad al-Nafees | https://cdn.aladhan.com/audio/adhans/a1.mp3 | 3:33.7 | `68c460c82eb977d914738917069d714d3e94eecc648c38e038683b40c79e98ae` |
| `adhan-ozcan.mp3` | Adhan by Hafiz Mustafa Özcan from Turkey | https://cdn.aladhan.com/audio/adhans/a2.mp3 | 3:57.8 | `b0cb4f5d0f1b1e7f0c44112b168ba7c8274ef6a127f2955d335a869f93540c05` |

## فحص النهايات (كل ملف اتقاس، مش مفترض)

كل ملف فُكّ ترميزه بالكامل من غير أخطاء، واتقاس آخره: آخر صوت مسموع ثم صمت خلفه.

- refat: آخر صوت 202.4 من 203.7 — صمت 1.3 ثانية.
- husary: آخر صوت 126.7 من 127.5 — صمت 0.8 ثانية.
- minshawi: آخر صوت 245.6 من 251.6 — صمت 6 ثوان.
- alafasy: آخر صوت 252.6 من 257.1 — صمت 4.5 ثانية.
- nafees: آخر صوت 210.7 من 213.7 — صمت 3 ثوان.
- ozcan: آخر صوت 230.8 من 237.8 — صمت 7 ثوان.

مفيش ملف بينتهي وهو على أقصى مستوى صوت (اللي كان بيحصل في تسجيل طوبار القديم، اللي اتشال).

## اللي اتشال في 2.9.75

ستة ملفات قديمة (husary, ismail, minshawi, naqshabandy, refat, toubar) كان مفيش أي سجل
لمصدرها ولا لترخيصها، وواحد منهم (طوبار) كان مقطوع في آخره. اتشالوا كلهم.
