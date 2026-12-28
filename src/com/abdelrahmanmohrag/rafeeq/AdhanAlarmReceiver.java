package com.abdelrahmanmohrag.rafeeq;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

public class AdhanAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        String type = intent.getStringExtra("type");
        String prayer = intent.getStringExtra("prayer");
        String kind = intent.getStringExtra("kind");

        // خط الدفاع الثاني: نتأكد من الإعداد الحالي لحظة الإطلاق نفسها.
        // لو المستخدم قفل التنبيه بعد ما اتحجز، مفيش حاجة بتطلع.
        if (!AdhanAlarm.allows(ctx, type, prayer, kind)) return;

        if ("reminder".equals(type)) {
            String title = intent.getStringExtra("title");
            String body = intent.getStringExtra("body");
            if ("salawat".equals(kind)) {
                // الصلاة على النبي: قناة صامتة + خدمة بتشغّل الصوت لحد آخره.
                Notifier.post(ctx, 5, title, body, Notifier.CH_SALAWAT);
                Intent svc = new Intent(ctx, SalawatService.class);
                svc.putExtra("title", title);
                svc.putExtra("text", body);
                if (Build.VERSION.SDK_INT >= 26) {
                    ctx.startForegroundService(svc);
                } else {
                    ctx.startService(svc);
                }
                return;
            }
            Notifier.post(ctx, 5, title, body, Notifier.CH_REMIND);
            return;
        }
        if ("me".equals(type)) {
            boolean morning = "fajr".equals(prayer);
            Notifier.post(ctx, 4, morning ? "أذكار الصباح" : "أذكار المساء",
                    morning ? "ابدأ يومك بأذكار الصباح." : "اقفل يومك بأذكار المساء.",
                    Notifier.CH_ADHKAR, "https://abdelrahman8998.github.io/rafeeq/azkar.html?tab=" + (morning ? "morning" : "evening"));
            return;
        }
        if ("adhkar".equals(type)) {
            Notifier.post(ctx, 3, "أذكار بعد الصلاة", "ما تنساش أذكار ما بعد صلاة " + AdhanService.prayerName(prayer) + ".",
                    Notifier.CH_ADHKAR, "https://abdelrahman8998.github.io/rafeeq/azkar.html?section=2&chapter=25");
            return;
        }
        if ("pre".equals(type)) {
            // تنبيه قبل الوقت: إشعار عادي بدون خدمة.
            Notifier.post(ctx, 2, "قرب وقت " + AdhanService.prayerName(prayer), "فاضل شوية على الأذان. استعد للصلاة.", Notifier.CH_ALERT);
            return;
        }
        if ("iqama".equals(type)) {
            // وقت الإقامة: إشعار بصوت، وبيستبدل عدّاد الإقامة اللي كان ظاهر.
            Notifier.post(ctx, 6, "الإقامة الآن", "حان وقت إقامة صلاة " + AdhanService.prayerName(prayer) + ".", Notifier.CH_ALERT);
            return;
        }
        // الصامت التلقائي: بنحوّل قبل ما الأذان يبدأ، وبنرجّع بعد المدة المحجوزة.
        if (AdhanAlarm.settings(ctx).optBoolean("silent", false)) {
            QuietDuringPrayer.silence(ctx, System.currentTimeMillis()
                    + QuietDuringPrayer.quietMinutes(AdhanAlarm.settings(ctx)) * 60000L);
        }
        if ("quiet".equals(type)) {
            // نهاية وقت الصلاة: نرجّع رنّة الموبايل زي ما كانت.
            QuietDuringPrayer.restore(ctx);
            return;
        }
        Intent svc = new Intent(ctx, AdhanService.class);
        svc.putExtra("type", intent.getStringExtra("type"));
        svc.putExtra("sound", intent.getStringExtra("sound"));
        svc.putExtra("prayer", intent.getStringExtra("prayer"));
        if (Build.VERSION.SDK_INT >= 26) {
            ctx.startForegroundService(svc);
        } else {
            ctx.startService(svc);
        }
    }
}
