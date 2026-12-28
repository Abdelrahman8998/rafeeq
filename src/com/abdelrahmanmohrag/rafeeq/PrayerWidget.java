package com.abdelrahmanmohrag.rafeeq;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** ويدجت الشاشة الرئيسية: الصلاة القادمة + مواقيت النهارده. */
public class PrayerWidget extends AppWidgetProvider {

    static final String PREFS = "rafiq_widget";
    static final String KEY_DATA = "days";
    static final String ACTION_REFRESH = "com.abdelrahmanmohrag.rafeeq.WIDGET_REFRESH";
    /** تكتكة الساعة: منبّه على حدود كل دقيقة عشان الوقت الكبير يتجدد لوحده. */
    static final String ACTION_TICK = "com.abdelrahmanmohrag.rafeeq.WIDGET_TICK";

    private static final String[] KEYS = {"fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"};
    /** أسماء الأيام بالحركات لطبقة الخط الكبير (الأحد أولاً). */
    private static final String[] WD_NAMES = {
            "الأَحَد", "الإثْنَيْن", "الثُّلَاثَاء", "الأَرْبِعَاء", "الخَمِيس", "الجُمُعَة", "السَّبْت"};
    private static final String WD_LONGEST = "الثُّلَاثَاء";


    private static final String[] NAMES = {"الفجر", "الشروق", "الظهر", "العصر", "المغرب", "العشاء"};

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        // أي استثناء هنا بيقتل عملية التطبيق واللانشر بيعرض «حدثت مشكلة أثناء
        // تحميل الأداة»، فكل خطوة معزولة، ولو حصل خطأ بنكتبه على الأداة نفسها.
        for (int id : ids) {
            try { render(ctx, mgr, id); }
            catch (Throwable t) { showError(ctx, mgr, id, t); }
        }
        try { armTick(ctx); } catch (Throwable ignored) {}
    }

    /** بيعرض نص الخطأ جوه الأداة — للتشخيص على جهاز حقيقي. */
    private static void showError(Context ctx, AppWidgetManager mgr, int id, Throwable t) {
        try {
            RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_simple);
            String m = t.getClass().getSimpleName();
            if (t.getMessage() != null) m += ": " + t.getMessage();
            if (m.length() > 160) m = m.substring(0, 160);
            v.setTextViewText(R.id.w_simple, m);
            mgr.updateAppWidget(id, v);
        } catch (Throwable ignored) {}
    }

    @Override
    public void onAppWidgetOptionsChanged(Context ctx, AppWidgetManager mgr, int id, android.os.Bundle newOptions) {
        try { render(ctx, mgr, id); } catch (Throwable t) { showError(ctx, mgr, id, t); }
    }

    private static boolean isCompact(Context ctx, AppWidgetManager mgr, int id) {
        try {
            android.os.Bundle opts = mgr.getAppWidgetOptions(id);
            int minH = opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
            return minH > 0 && minH < 170;
        } catch (Throwable t) {
            return false;
        }
    }

    @Override
    public void onEnabled(Context ctx) {
        scheduleRefresh(ctx);
    }

    @Override
    public void onDisabled(Context ctx) {
        cancelRefresh(ctx);
        cancelTick(ctx);
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        super.onReceive(ctx, intent);
        if (intent == null) return;
        String action = intent.getAction();
        if (ACTION_REFRESH.equals(action)) {
            refreshAll(ctx);
        } else if (ACTION_TICK.equals(action)) {
            refreshAll(ctx);
        } else if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            // بعد تحديث التطبيق اللانشر بيفضل ماسك RemoteViews قديم بأرقام موارد قديمة،
            // ولو اتطبق على الريسورس الجديد بيرمي استثناء ويطلع مربع الخطأ مكان الأداة.
            // فبنعيد الرسم فورًا بعد التحديث عشان يستبدله بنسخة متوافقة.
            refreshAll(ctx);
        }
    }

    @Override
    public void onRestored(Context ctx, int[] oldWidgetIds, int[] newWidgetIds) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        if (mgr == null || newWidgetIds == null) return;
        for (int id : newWidgetIds) render(ctx, mgr, id);
    }

    static void scheduleRefresh(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(ctx, PrayerWidget.class);
        i.setAction(ACTION_REFRESH);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(ctx, 900, i, flags);
        try {
            am.setInexactRepeating(AlarmManager.RTC, System.currentTimeMillis() + 60000L,
                    15 * 60 * 1000L, pi);
        } catch (Exception ignored) {}
    }

    /**
     * منبّه الدقيقة: الوقت الكبير بقى ساعة، فلازم يتجدد كل دقيقة من غير ما حد يفتح
     * التطبيق. بنستخدم منبّه مضبوط لو مسموح، وإلا نافذة ثانيتين. في وضع النوم
     * العميق أندرويد بيأجّله لحد ما التليفون يصحى، فالساعة بتتظبط أول ما تشوفه.
     */
    static void armTick(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        long now = System.currentTimeMillis();
        long next = now - (now % 60000L) + 60300L;
        try {
            boolean exact = true;
            if (Build.VERSION.SDK_INT >= 31) {
                try { exact = am.canScheduleExactAlarms(); } catch (Throwable ignored) {}
            }
            if (exact) am.setExact(AlarmManager.RTC, next, tickIntent(ctx));
            else am.setWindow(AlarmManager.RTC, next, 3000L, tickIntent(ctx));
        } catch (Throwable t) {
            try { am.setWindow(AlarmManager.RTC, next, 5000L, tickIntent(ctx)); } catch (Throwable ignored) {}
        }
    }

    private static PendingIntent tickIntent(Context ctx) {
        Intent i = new Intent(ctx, PrayerWidget.class);
        i.setAction(ACTION_TICK);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(ctx, 901, i, flags);
    }

    static void cancelTick(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        try { am.cancel(tickIntent(ctx)); } catch (Throwable ignored) {}
    }

    static void cancelRefresh(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(ctx, PrayerWidget.class);
        i.setAction(ACTION_REFRESH);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(ctx, 900, i, flags);
        try { am.cancel(pi); } catch (Exception ignored) {}
    }

    static void refreshAll(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        if (mgr == null) return;
        // تلات أحجام في قايمة الأدوات، وكلهم بيرسموا بنفس الكود. بنجمع
        // الـ ids من كل المكوّنات عشان اللي عنده الأداة المصغّرة مثلًا
        // يتحدّث عنده الوقت زي الكبيرة بالظبط.
        Class<?>[] comps = {PrayerWidget.class, PrayerWidgetCompact.class, PrayerWidgetTall.class};
        int total = 0;
        for (Class<?> c : comps) {
            int[] ids;
            try { ids = mgr.getAppWidgetIds(new ComponentName(ctx, c)); } catch (Throwable t) { ids = null; }
            if (ids == null) continue;
            for (int id : ids) {
                try { render(ctx, mgr, id); total++; } catch (Throwable ignored) {}
            }
        }
        if (total == 0) { cancelTick(ctx); return; }
        armTick(ctx);
    }

    private static void render(Context ctx, AppWidgetManager mgr, int widgetId) {
        try {
            renderReal(ctx, mgr, widgetId);
        } catch (Throwable t) {
            showError(ctx, mgr, widgetId, t);
        }
    }

    private static void renderReal(Context ctx, AppWidgetManager mgr, int widgetId) {
        // تخطيط واحد لكل المقاسات: اللانشرات بتدّي ارتفاعات مختلفة جدًا لنفس عدد الصفوف،
        // فبدل ما نخمّن «مصغّر ولا كامل» من ارتفاع الخلية، التخطيط نفسه بيتوسّط محتواه.
        boolean compact = false;
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_DATA, "");
        String city = prefs.getString("city", "");
        String hijri = prefs.getString("hijri", "");
        // ألوان واحدة على طول: نص فاتح وظل غامق. الأداة شفافة والخلفية هي خلفية
        // الشاشة، ولون الخلفية مالوش علاقة بوضع النظام — تليفونه وضع فاتح وخلفيته
        // سودا، فأي نص غامق بيختفي. الفاتح بظل غامق بيتقري على السودا والبيضا.
        int[] dim = dims(ctx, mgr, widgetId);
        // الخانة الطويلة (٢٣٠dp وأكتر) ليها تخطيط متكدّس: الكلمة سطر والساعة تحتها.
        boolean tall = !compact && dim[1] >= 230;
        int layout = compact ? R.layout.widget_compact
                : (tall ? R.layout.widget_rafeeq_tall : R.layout.widget_rafeeq);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), layout);

        int pill = R.drawable.widget_pill_dark;

        // نفس ألوان التخطيط بالظبط، بنقراها من نفس ملف الألوان.
        int cHead = col(ctx, R.color.w_head);
        int cName = col(ctx, R.color.w_name);
        int cTime = col(ctx, R.color.w_time);
        int cNextName = col(ctx, R.color.w_next_name);
        int cBig = col(ctx, R.color.w_time);
        int cPill = 0xFFA8E6CF;
        int cOnGold = col(ctx, R.color.w_on_gold);

        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        long now = System.currentTimeMillis();

        JSONObject dayTimes = null;
        JSONObject tomorrow = null;
        try {
            if (raw != null && raw.length() > 2) {
                JSONArray days = new JSONArray(raw);
                for (int i = 0; i < days.length(); i++) {
                    JSONObject d = days.optJSONObject(i);
                    if (d == null) continue;
                    if (today.equals(d.optString("date"))) dayTimes = d.optJSONObject("times");
                    if (isTomorrow(d.optString("date"), today) && tomorrow == null) tomorrow = d.optJSONObject("times");
                }
            }
        } catch (Exception ignored) {}

        if (dayTimes == null) {
            if (compact) {
                v.setTextViewText(R.id.wc_next, "رفيق المسلم");
                v.setTextViewText(R.id.wc_time, "افتح التطبيق");
                v.setTextViewText(R.id.wc_remaining, "لتحديث المواقيت");
                v.setTextColor(R.id.wc_remaining, cPill);
                v.setInt(R.id.wc_remaining, "setBackgroundResource", pill);
                for (int i = 1; i <= 6; i++) {
                    v.setTextViewText(compactTimeId(i), "—");
                    v.setTextColor(compactTimeId(i), cName);
                }
            } else {
                v.setTextViewText(R.id.w_head_date, "");
                v.setTextViewText(R.id.w_head_sep, "");
                v.setViewVisibility(R.id.w_wday, android.view.View.GONE);
                v.setTextViewText(R.id.w_head_hijri, "");
                v.setTextViewText(R.id.w_next_time, "—");
                v.setTextColor(R.id.w_head_date, cHead);
                v.setTextColor(R.id.w_head_hijri, cHead);
                v.setTextColor(R.id.w_next_time, cBig);
                for (int i = 1; i <= 6; i++) {
                    v.setTextViewText(cellNameId(i), NAMES[i - 1]);
                    v.setTextViewText(cellTimeId(i), "—");
                    v.setTextColor(cellNameId(i), cName);
                    v.setTextColor(cellTimeId(i), cTime);
                }
            }
            if (tall) v.setTextViewText(R.id.w_count, "");
            setClick(ctx, v, compact);
            mgr.updateAppWidget(widgetId, v);
            return;
        }

        // الصلاة القادمة، ووقت اللي قبلها لحساب شريط التقدم
        // الصلاة الجاية = أقرب وقت لسه مجاش من مواقيت النهارده وبكرة مع بعض،
        // مش أول خانة في الترتيب. لو في وقت غلط أو مكرر في البيانات، الترتيب
        // بيدّي صلاة قديمة «جايّة» والوقت اللي فات يفضل معلّم بالأصفر.
        String nextKey = null;
        long nextAt = 0, prevAt = 0;
        long limit = now + 30L * 60L * 60L * 1000L;
        for (int pass = 0; pass < 2; pass++) {
            JSONObject set = (pass == 0) ? dayTimes : tomorrow;
            if (set == null) continue;
            for (int i = 0; i < KEYS.length; i++) {
                // الشروق مش صلاة: بيظهر في صف المواقيت بس، وعمره ما يبقى «الصلاة القادمة».
                if ("sunrise".equals(KEYS[i])) continue;
                long at = set.optLong(KEYS[i], 0L);
                if (at <= now || at > limit) continue;
                if (nextAt == 0 || at < nextAt) { nextAt = at; nextKey = KEYS[i]; }
            }
        }
        for (int i = 0; i < KEYS.length; i++) {
            long at = dayTimes.optLong(KEYS[i], 0L);
            if (at > 0 && at <= now && at > prevAt) prevAt = at;
        }
        int pct = 0;
        if (nextAt > 0 && prevAt > 0 && nextAt > prevAt) {
            pct = (int) Math.max(0, Math.min(100, (now - prevAt) * 100 / (nextAt - prevAt)));
        }

        if (compact) {
            v.setTextViewText(R.id.wc_next, nextKey != null ? nameOf(nextKey) : "—");
            v.setTextViewText(R.id.wc_time, nextKey != null ? clock(nextAt) : "—");
            v.setTextViewText(R.id.wc_remaining, remaining(now, nextAt));
            v.setTextColor(R.id.wc_next, cNextName);
            v.setTextColor(R.id.wc_time, cBig);
            v.setTextColor(R.id.wc_remaining, cPill);
            v.setInt(R.id.wc_remaining, "setBackgroundResource", pill);
            for (int i = 0; i < 6; i++) {
                long at = dayTimes.optLong(KEYS[i], 0L);
                v.setTextViewText(compactTimeId(i + 1), at > 0 ? clock(at) : "—");
                boolean isNext = KEYS[i].equals(nextKey);
                v.setTextColor(compactTimeId(i + 1), isNext ? 0xFF8EE0BE : cName);
            }
            setClick(ctx, v, true);
            mgr.updateAppWidget(widgetId, v);
            return;
        }

        // ===== الويدجت الكبير =====
        // سطر التاريخ اتقسم ناحيتين: الميلادي في أول السطر (يمين) جنبه أيقونة تقويم،
        // والهجري في آخره (شمال) جنبه هلال، والفراغ بينهم في النص.
        // يوم الأسبوع بقى طبقة خطية كبيرة، فبنكتبه من جدول محلي بالحركات بدل
        // SimpleDateFormat (اللي بيرجّع الكلمة من غير تشكيل وممكن يختلف شكله).
        String dayName = "";
        int dowIdx = 0;
        try {
            java.util.Calendar cal = java.util.Calendar.getInstance();
            int dow = cal.get(java.util.Calendar.DAY_OF_WEEK); // 1 = الأحد
            if (dow >= 1 && dow <= 7) { dowIdx = dow; dayName = WD_NAMES[dow - 1]; }
        } catch (Exception ignored) {}
        String greg = "";
        try {
            SimpleDateFormat g = new SimpleDateFormat("d MMMM yyyy", new Locale("ar", "EG"));
            greg = ar(g.format(new Date()));
        } catch (Exception ignored) {}
        // يوم الأسبوع في خانة بعرض ثابت (بيتحسب من مقاس الخط) عشان السطر
        // مايتحركش ولا يتغير شكله من يوم ليوم لما الكلمة تطول أو تقصر.
        // التاريخ الهجري كامل (يوم + شهر + سنة) من تقويم أم القرى على الجهاز نفسه.
        // القيمة القديمة في prefs كانت رقم اليوم بس، فبنسيبها كخطة احتياطية لو
        // التقويم مالوش اسم شهر عربي على الجهاز.
        String hj = "";
        try {
            java.time.chrono.HijrahDate hd = java.time.chrono.HijrahDate.now(java.time.ZoneId.systemDefault());
            java.time.format.DateTimeFormatter hf = java.time.format.DateTimeFormatter
                    .ofPattern("d MMMM yyyy", new Locale("ar", "SA"))
                    .withChronology(java.time.chrono.HijrahChronology.INSTANCE);
            hj = ar(hf.format(hd));
        } catch (Throwable ignored) {}
        if (hj.length() < 4) hj = (hijri == null) ? "" : hijri;

        float[] f = fit(dim[1]);

        float innerW = dim[0] > 0 ? dim[0] - 20f : 220f;
        // سطر التاريخ لازم يفضل سطر واحد مهما كان عرض الخانة: بنقيس النصوص
        // بخط Cairo الحقيقي (نفس اللي بيتعرض) وننزّل المقاس لحد ما اليوم +
        // الميلادي + الهجري يدخلوا في العرض المتاح. لو حتى عند 8sp مادخلوش،
        // بيفضل 8sp والنص بيتقص بدل ما ينزل سطر تاني (الارتفاع ثابت).
        String wdLong = "الثلاثاء";
        float density = ctx.getResources().getDisplayMetrics().scaledDensity;
        android.graphics.Paint pm = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        try { pm.setTypeface(ctx.getResources().getFont(R.font.cairo_bold)); } catch (Throwable ignored) {}
        // الفاصل بين التاريخين واخد حيزه من العرض قبل ما نقسم النصين.
        float sepW = dp(ctx, 12f);
        float dateSp = 8f;
        if (f[1] > 0f) {
            // الشرط مش إن المجموع يدخل بس: الميلادي والهجري بيقتسموا الفاضي بنسبة
            // الوزن (1.35 : 1.0)، فكل واحد لازم يدخل في نصيبه هو كمان، وإلا بيتقص
            // عنده حتى لو المجموع كله كان داخل.
            // سطر التاريخ بقى نصين بس (هجري | ميلادي) واليوم نزل سطر لوحده،
            // فالسقف بقى العرض: بنكبر لحد ما أطول نص يدخل في نصيبه (نص العرض
            // بعد الفاصل). لو حتى عند 8sp مادخلش، بيفضل 8sp والنص بيتقص
            // بدل ما ينزل سطر تاني.
            float capSp = tall ? Math.min(f[1] * 1.85f, 26f) : Math.min(f[1] * 1.30f, 17f);
            // السطر بقى نصين متوسّطين (هجري | ميلادي) وعرض كل واحد على قد كلامه،
            // فالمقاس بيتحدد بالمجموع كله مقابل العرض المتاح، مش بنص العرض لكل
            // ناحية: كده ولا ناحية بتتقص ولا في فراغ مهدور.
            float avail = innerW - 4f;
            for (float s = capSp; s >= 10f; s -= 0.25f) {
                pm.setTextSize(s * density);
                float total = pm.measureText(hj) + pm.measureText("|") + sepW + pm.measureText(greg);
                if (total <= avail) { dateSp = s; break; }
                dateSp = s;
            }
        }
        // سقف الساعة: أقصى عرض تسمح بيه الخانة (نفس اللي بيتحسب تحتها).
        float heroSpCap = f[0];
        if (dim[0] > 0) heroSpCap = Math.min(heroSpCap, (dim[0] - 26f) / 3.0f);

        // يوم الأسبوع: صورة جاهزة لكل يوم، فيها التدرّج والظل الناعم والمسافة
        // الصغيرة فوق الحركات عشان تبقى قريبة من الساعة من غير ما تتلاصق.
        // الصورة بتتحط كل تحديث، والـRemoteViews بتحتفظ بيها لو الخانة اتعملت
        // من غير ما تتغير.
        if (dowIdx >= 1 && dowIdx <= 7) {
            v.setTextViewText(R.id.w_wday, WD_NAMES[dowIdx - 1]);
            v.setTextColor(R.id.w_wday, cNextName);
        }
        v.setTextViewText(R.id.w_head_date, greg);
        v.setTextColor(R.id.w_head_date, cHead);
        v.setTextViewText(R.id.w_head_hijri, hj);
        v.setTextColor(R.id.w_head_hijri, cHead);
        int headVis = f[1] > 0f ? android.view.View.VISIBLE : android.view.View.GONE;
        v.setViewVisibility(R.id.w_head_row, headVis);

        // الوقت الجاي لوحده وكبير في النص: مفيش اسم جنبه ولا عدّاد تحته،
        // والصف تحت هو اللي بيقول الصلاة دي إيه.
        // البطل بقى الساعة نفسها: الوقت الحالي بيتجدد كل دقيقة بمنبّه (armTick)،
        // مش وقت الصلاة الجاية. الصلاة الجاية علامتها الدهبي في الصف تحت.
        v.setTextViewText(R.id.w_next_time, clock(now));
        v.setTextColor(R.id.w_next_time, cBig);

        // ===== صف المواقيت =====
        // سِت خانات في صف واحد. المقاس بيتحسب من عرض الخانة الفعلي وبالقياس
        // الحقيقي بخط Cairo: أطول اسم وأطول وقت لازم يدخلوا في الخانة،
        // وإلا الوقت بيتقص جوّه الحبّة الدهبي زي ما كان بيحصل مع الفجر.
        // المقاس زاد درجة عن الأول: الاسم والوقت +٢sp، والقياس على أطول نص حقيقي.
        float grow = Math.min(1f, Math.max(0f, (dim[1] - 170f) / 250f));
        float padVdp = 10f + 6f * grow;
        float cols = tall ? 2f : 6f;
        float cellW = dim[0] > 0 ? (dim[0] - 20f) / cols : 40f;
        float pillPadDp = Math.max(1.5f, Math.min(6f, cellW * 0.06f));
        float pillPadV = tall ? 5f : 2.5f;
        String widestName = "الشروق";
        String widestTime = "١١:٥٩ ص";
        float nameCap = tall ? Math.min(f[2] + 13f, 26f) : Math.min(f[2] + 2f, 22f);
        float timeCap = tall ? Math.min(f[3] + 11f, 26f) : Math.min(f[3] + 2f, 22f);
        float nameSp = 8f;
        for (float s = nameCap; s >= 8f; s -= 0.2f) {
            pm.setTextSize(s * density);
            if (pm.measureText(widestName) <= cellW - 1.5f) { nameSp = s; break; }
        }
        float timeSp = 8f;
        for (float s = timeCap; s >= 8f; s -= 0.2f) {
            pm.setTextSize(s * density);
            if (pm.measureText(widestTime) <= cellW - 1.5f - 2f * pillPadDp) { timeSp = s; break; }
        }

        // الاسم والوقت قريبين من بعض في المقاس، عشان الصف يتقري كوحدة واحدة.
        nameSp = Math.min(nameSp, timeSp + 2f);

        // الخانة الطويلة: المواقيت عمودين على تلات سطور، فلو الخانة قصيرة
        // الارتفاع لازم الصف يصغر معاها — وإلا بيتزق تحت ويتقص. بننزل بالمقاس
        // (الاسم والوقت والحشو مع بعض) لحد ما الصف يدخل في الارتفاع المتاح
        // ويفضل فوقه مساحة كفاية للبطل وسطر العدّاد.
        if (tall) {
            float availH = dim[1] > 0 ? dim[1] - 2f * padVdp : 300f;
            float budget = availH - (dateSp * 1.30f + 2f) - 30f - 6f - 46f;
            float baseName = nameSp, baseTime = timeSp;
            for (float k = 1f; k > 0.4f; k -= 0.02f) {
                float ns = baseName * k;
                float ts = Math.min(baseTime * k, ns + 2f);
                float pv = Math.max(2.5f, 5f * k);
                float one = ns * 1.30f + 2f + ts * 1.30f + 2f * pv + 3f;
                nameSp = ns; timeSp = ts; pillPadV = pv;
                if (one * 3f + 16f <= budget) break;
            }
        }

        // ارتفاع الصف: سطر الاسم + مسافة + سطر الوقت + حشو الحبّة فوق وتحت.
        // بيتثبت على الصف كحد أدنى، والبطل (اللي وزنه ١) بياخد الباقي،
        // فمهما كانت الخانة قصيرة الصف مش بيتقص — البطل هو اللي بيصغر.
        float oneRowH = nameSp * 1.30f + 2f + timeSp * 1.30f + 2f * pillPadV + 3f;
        float rowHdp = tall ? oneRowH * 3f + 16f : oneRowH;
        v.setInt(R.id.w_row, "setMinimumHeight", dp(ctx, rowHdp));

        // ===== البطل: يوم الأسبوع والساعة بنفس مقاس الخط في سطر واحد =====
        // الكلمة بقت نص بخط كتيبة مش صورة، فبتفضل على سطرها وبتاخد نفس مقاس
        // الساعة بالظبط. المقاس الواحد بيتحسب بالقياس الحقيقي للاتنين (نفس
        // البوينت) وبننزّله لحد ما السطر كله يدخل في عرض الخانة وارتفاعها.
        float countHdp = tall ? 30f : 0f;   // سطر العدّاد: ٢٦dp ارتفاع ثابت + ٤dp مسافة
        float bandHdp = dim[1] > 0
                ? dim[1] - 2f * padVdp - (dateSp * 1.30f + 2f) - (rowHdp + 6f) - countHdp
                : 120f;
        if (bandHdp < 30f) bandHdp = 30f;
        int wdIdx = Math.max(0, Math.min(6, dowIdx - 1));
        String wdText = WD_NAMES[wdIdx];
        String clockTxt = clock(now);
        // المقاس بيتحسب على أعرض ساعة ممكنة («١٢:٥٩ م») مش على الوقت الحالي،
        // وإلا الساعة بتكبر لما الوقت يبقى رقم واحد وبتصغر لما يبقى رقمين،
        // والقفزة دي بتبان على الشاشة كل ساعة. الارتفاع بيتقاس على نفس النص.
        String clockFit = "١٢:٥٩ م";
        android.graphics.Paint pw = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        try { pw.setTypeface(ctx.getResources().getFont(R.font.katibeh)); } catch (Throwable ignored) {}
        android.graphics.Paint pc = new android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG);
        try { pc.setTypeface(ctx.getResources().getFont(R.font.cairo_black)); } catch (Throwable ignored) {}
        android.graphics.Rect rb = new android.graphics.Rect();
        float gapDp = 10f;
        float sp = 80f;
        for (int i = 0; i < 160; i++) {
            pw.setTextSize(sp * density);
            pc.setTextSize(sp * density);
            float wW = pw.measureText(wdText) / density;
            pc.getTextBounds(clockFit, 0, clockFit.length(), rb);
            // عرض الحبر مش عرض التقدّم: «ص» في Cairo بتخرج بره صندوق النص.
            float cW = Math.max(pc.measureText(clockFit), rb.right - rb.left) / density;
            float inkH = (rb.bottom - rb.top) / density;
            if (wW + gapDp + cW + 12f <= innerW && inkH <= bandHdp * 0.85f && sp <= 72f) break;
            sp *= 0.97f;
            if (sp < 9f) { sp = 9f; break; }
        }
        if (sp > 72f) sp = 72f;
        v.setTextViewTextSize(R.id.w_wday, android.util.TypedValue.COMPLEX_UNIT_SP, sp);
        v.setTextViewTextSize(R.id.w_next_time, android.util.TypedValue.COMPLEX_UNIT_SP, sp);
        v.setViewPadding(R.id.w_next_time, dp(ctx, 3f), 0, dp(ctx, 3f), 0);

        // ===== سطر العدّاد (الخانة الطويلة بس) =====
        // «باقي ٢س ١٥د على المغرب» — نفس صياغة التطبيق، تحت البطل على طول.
        // ارتفاعه ثابت في التخطيط، وعرضه متوسّط، فمن غير ما الأرقام تتغير
        // البطل أو صف المواقيت بيتزحزحوا.
        if (tall) {
            String countTxt = "";
            if (nextKey != null && nextAt > now) {
                boolean nextDay = false;
                try {
                    String nd = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(nextAt));
                    nextDay = nd != null && !nd.equals(today);
                } catch (Exception ignored) {}
                countTxt = remainingShort(now, nextAt) + " على " + nameOf(nextKey) + (nextDay ? " (بكرة)" : "");
            }
            float countSp = Math.min(Math.max(12f, sp * 0.33f), 20f);
            for (float s = countSp; s >= 9f; s -= 0.25f) {
                pm.setTextSize(s * density);
                if (pm.measureText(countTxt) <= innerW) { countSp = s; break; }
                countSp = s;
            }
            v.setTextViewText(R.id.w_count, countTxt);
            v.setTextColor(R.id.w_count, col(ctx, R.color.w_sep));
            v.setTextViewTextSize(R.id.w_count, android.util.TypedValue.COMPLEX_UNIT_SP, countSp);
        }

        v.setTextViewTextSize(R.id.w_head_date, android.util.TypedValue.COMPLEX_UNIT_SP, dateSp);
        v.setTextViewTextSize(R.id.w_head_hijri, android.util.TypedValue.COMPLEX_UNIT_SP, dateSp);
        v.setTextViewTextSize(R.id.w_head_sep, android.util.TypedValue.COMPLEX_UNIT_SP, dateSp);
        v.setTextColor(R.id.w_head_sep, col(ctx, R.color.w_sep));
        for (int i = 1; i <= 6; i++) {
            v.setTextViewTextSize(cellNameId(i), android.util.TypedValue.COMPLEX_UNIT_SP, nameSp);
            v.setTextViewTextSize(cellTimeId(i), android.util.TypedValue.COMPLEX_UNIT_SP, timeSp);
            int ph = dp(ctx, pillPadDp);
            int pv = dp(ctx, pillPadV);
            v.setViewPadding(cellTimeId(i), ph, pv, ph, pv);
        }

        for (int i = 0; i < 6; i++) {
            long at = dayTimes.optLong(KEYS[i], 0L);
            boolean isNext = KEYS[i].equals(nextKey);
            v.setTextViewText(cellNameId(i + 1), NAMES[i]);
            v.setTextViewText(cellTimeId(i + 1), at > 0 ? clock(at) : "—");
            v.setTextColor(cellNameId(i + 1), isNext ? cNextName : cName);
            // الصلاة اللي بنعدّ لها وقتها في خلفية دهبي مليانة، ونصها بلون يبان عليها.
            v.setTextColor(cellTimeId(i + 1), isNext ? cOnGold : cTime);
            v.setInt(cellTimeId(i + 1), "setBackgroundResource",
                    isNext ? R.drawable.widget_pill_gold : 0);
        }

        int side = dp(ctx, 10f);
        int vert = dp(ctx, padVdp);
        v.setViewPadding(R.id.w_root, side, vert, side, vert);

        setClick(ctx, v, false);
        mgr.updateAppWidget(widgetId, v);
    }

    /**
     * مقاس الخلية الحالي بالـdp: العرض والارتفاع.
     * اللانشر بيدّي مقاس الوضع الرأسي في MIN ومقاس الأفقي في MAX،
     * فبناخد الزوج اللي على وضع الشاشة الحالي، وإلا بنقع على أي قيمة متاحة.
     */
    private static int[] dims(Context ctx, AppWidgetManager mgr, int widgetId) {
        int w = 0, h = 0;
        try {
            android.os.Bundle o = mgr.getAppWidgetOptions(widgetId);
            int minW = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
            int maxW = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH, 0);
            int minH = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
            int maxH = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
            boolean land = false;
            try {
                land = ctx.getResources().getConfiguration().orientation
                        == android.content.res.Configuration.ORIENTATION_LANDSCAPE;
            } catch (Throwable ignored) {}
            w = land ? maxW : minW;
            h = land ? maxH : minH;
            if (w <= 0) w = minW > 0 ? minW : maxW;
            if (h <= 0) h = minH > 0 ? minH : maxH;
        } catch (Throwable ignored) {}
        return new int[]{w, h};
    }

    /**
     * مقاسات الخط حسب ارتفاع الخلية: الوقت الكبير، اسم الصلاة، الخط الصغير، العدّاد،
     * اسم الخانة ووقتها، وبعدين علامات إظهار التاريخ والعنوان والعدّاد.
     * الخلية القصيرة بتشيل الزيادة، والطويلة بتكبّر الوقت عشان يفضل هو البطل.
     */
    private static float[] fit(int h) {
        if (h <= 0)   return new float[]{56, 12, 11, 12};
        if (h >= 300) return new float[]{68, 13, 13, 14};
        if (h >= 240) return new float[]{58, 12, 12, 13};
        if (h >= 200) return new float[]{50, 11, 11, 12};
        if (h >= 170) return new float[]{44, 11, 10, 11};
        if (h >= 140) return new float[]{36, 10, 10, 11};
        return new float[]{30, 0, 9, 10};
    }

    private static int dp(Context ctx, float v) {
        return (int) (v * ctx.getResources().getDisplayMetrics().density + 0.5f);
    }

    /** لون من ملفات الألوان (النهاري/الليلي بيتحلوا لوحدهم حسب وضع الشاشة). */
    private static int col(Context ctx, int id) {
        try { return ctx.getResources().getColor(id); } catch (Throwable t) { return 0xFFFFFFFF; }
    }

    /** «باقي ٢ س ١٥ د» أو «باقي ٤٥ د». */
    private static String remaining(long now, long nextAt) {
        if (nextAt <= 0 || nextAt <= now) return "";
        long mins = (nextAt - now + 59999L) / 60000L;
        long h = mins / 60, m = mins % 60;
        if (h > 0) return "باقي " + ar(h) + " س " + ar(m) + " د";
        return "باقي " + ar(m) + " د";
    }

    /** «باقي ٢س ١٥د» — نفس صياغة التطبيق بالظبط. */
    private static String remainingShort(long now, long nextAt) {
        if (nextAt <= 0 || nextAt <= now) return "";
        long mins = (nextAt - now + 59999L) / 60000L;
        long h = mins / 60, m = mins % 60;
        if (h > 0) return "باقي " + ar(h) + "س " + ar(m) + "د";
        return "باقي " + ar(m) + "د";
    }

    private static String ar(long n) {
        String s = String.valueOf(n);
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            b.append(c >= '0' && c <= '9' ? (char) ('٠' + (c - '0')) : c);
        }
        return b.toString();
    }

    private static String ar(String s) {
        if (s == null) return "";
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            b.append(c >= '0' && c <= '9' ? (char) ('٠' + (c - '0')) : c);
        }
        return b.toString();
    }

    private static boolean isTomorrow(String date, String today) {
        return date != null && today != null && date.compareTo(today) > 0;
    }

    private static String nameOf(String key) {
        for (int i = 0; i < KEYS.length; i++) if (KEYS[i].equals(key)) return NAMES[i];
        return "الصلاة";
    }

    /** الساعة بأرقام عربية و«ص/م» زي باقي التطبيق. */
    private static String clock(long at) {
        try {
            SimpleDateFormat f = new SimpleDateFormat("h:mm", Locale.US);
            String hm = ar(f.format(new Date(at)));
            SimpleDateFormat ap = new SimpleDateFormat("a", Locale.US);
            String suffix = ap.format(new Date(at)).toUpperCase(Locale.US).startsWith("P") ? "م" : "ص";
            return hm + " " + suffix;
        } catch (Exception e) {
            return "";
        }
    }

    private static void setClick(Context ctx, RemoteViews v, boolean compact) {
        Intent open = new Intent(ctx, MainActivity.class);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(ctx, 800, open, flags);
        v.setOnClickPendingIntent(compact ? R.id.wc_root : R.id.w_root, pi);
    }

    private static int cellId(int i) {
        switch (i) {
            case 1: return R.id.w_cell1;
            case 2: return R.id.w_cell2;
            case 3: return R.id.w_cell3;
            case 4: return R.id.w_cell4;
            case 5: return R.id.w_cell5;
            default: return R.id.w_cell6;
        }
    }

    private static int cellDotId(int i) {
        switch (i) {
            case 1: return R.id.w_dot1;
            case 2: return R.id.w_dot2;
            case 3: return R.id.w_dot3;
            case 4: return R.id.w_dot4;
            case 5: return R.id.w_dot5;
            default: return R.id.w_dot6;
        }
    }

    private static int cellNameId(int i) {
        switch (i) {
            case 1: return R.id.w_name1;
            case 2: return R.id.w_name2;
            case 3: return R.id.w_name3;
            case 4: return R.id.w_name4;
            case 5: return R.id.w_name5;
            default: return R.id.w_name6;
        }
    }

    private static int cellTimeId(int i) {
        switch (i) {
            case 1: return R.id.w_time1;
            case 2: return R.id.w_time2;
            case 3: return R.id.w_time3;
            case 4: return R.id.w_time4;
            case 5: return R.id.w_time5;
            default: return R.id.w_time6;
        }
    }

    private static int compactTimeId(int i) {
        switch (i) {
            case 1: return R.id.wc_t1;
            case 2: return R.id.wc_t2;
            case 3: return R.id.wc_t3;
            case 4: return R.id.wc_t4;
            case 5: return R.id.wc_t5;
            default: return R.id.wc_t6;
        }
    }
}
