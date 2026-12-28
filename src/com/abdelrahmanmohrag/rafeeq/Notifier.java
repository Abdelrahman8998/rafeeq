package com.abdelrahmanmohrag.rafeeq;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

/**
 * قنوات الإشعارات + بناء الإشعارات.
 *
 * خريطة القنوات (كل نوع إشعار ليه قناته، وصوت القناة بيتثبت وقت إنشائها
 * ومش بيتغيّر بعد كده، فأي تغيير في الصوت لازم معرّف جديد):
 *
 *   adhan_playback    الأذان نفسه        صامتة — الصوت من AdhanService (MediaPlayer)
 *   adhan_alert_v3    تنبيه قبل الوقت     صوت الإشعار الافتراضي
 *   adhkar_v3         أذكار الصباح/المساء وبعد الصلاة   صوت الإشعار الافتراضي
 *   reminders_v3      الكهف، الضحى، الوتر، الصيام، الأيام البيض   صوت الإشعار الافتراضي
 *   salawat_v1        الصلاة على النبي    صامتة — الصوت من SalawatService (MediaPlayer)
 *
 * صوت الصلاة على النبي (res/raw/salawat.mp3) مبقى على قناة واحدة بس، وكل
 * الإشعارات التانية بقت على صوت الإشعار العادي، عشان مبقاش كل تذكير بيشغّل
 * صوت الصلاة على النبي.
 */
final class Notifier {

    static final String CH_ADHAN = "adhan_playback";
    static final String CH_ALERT = "adhan_alert_v3";
    static final String CH_ADHKAR = "adhkar_v3";
    static final String CH_REMIND = "reminders_v3";
    static final String CH_SALAWAT = "salawat_v1";
    static final String CH_IQAMA = "iqama_v1";

    // معرّفات قديمة بنشيلها عشان إعدادات الإشعارات مايبقاش فيها قنوات ميتة.
    private static final String[] OLD_CHANNELS = {
            "adhan_alert", "adhan_alert_v2",
            "reminders_v1", "reminders_v2", "adhkar_after"
    };

    private Notifier() {}

    private static AudioAttributes notificationAttrs() {
        return new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
    }

    static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        // الأذان: القناة صامتة، الخدمة هي اللي بتشغّل الصوت.
        NotificationChannel adhan = new NotificationChannel(CH_ADHAN, "الأذان", NotificationManager.IMPORTANCE_HIGH);
        adhan.setDescription("صوت الأذان عند دخول وقت الصلاة");
        adhan.setSound(null, null);
        nm.createNotificationChannel(adhan);

        // تنبيه قبل الوقت: صوت الإشعار العادي مش صوت الصلاة على النبي.
        NotificationChannel alert = new NotificationChannel(CH_ALERT, "تنبيهات المواقيت", NotificationManager.IMPORTANCE_HIGH);
        alert.setDescription("تنبيه قبل دخول وقت الصلاة");
        try { alert.setSound(Settings.System.DEFAULT_NOTIFICATION_URI, notificationAttrs()); } catch (Throwable ignored) {}
        nm.createNotificationChannel(alert);

        // الأذكار: قناة مستقلة بصوت الإشعار العادي.
        NotificationChannel adhkar = new NotificationChannel(CH_ADHKAR, "أذكار", NotificationManager.IMPORTANCE_DEFAULT);
        adhkar.setDescription("أذكار الصباح والمساء وأذكار ما بعد الصلاة");
        try { adhkar.setSound(Settings.System.DEFAULT_NOTIFICATION_URI, notificationAttrs()); } catch (Throwable ignored) {}
        nm.createNotificationChannel(adhkar);

        // تذكيرات العبادة: قناة مستقلة بصوت الإشعار العادي.
        NotificationChannel remind = new NotificationChannel(CH_REMIND, "تذكيرات العبادة", NotificationManager.IMPORTANCE_DEFAULT);
        remind.setDescription("سورة الكهف، الضحى، الوتر، الصيام، الأيام البيض");
        try { remind.setSound(Settings.System.DEFAULT_NOTIFICATION_URI, notificationAttrs()); } catch (Throwable ignored) {}
        nm.createNotificationChannel(remind);

        // الصلاة على النبي: القناة صامتة، وSalawatService هي اللي بتشغّل الصوت
        // لحد آخره، عشان سحب شريط الإشعارات ميقصّوش.
        NotificationChannel salawat = new NotificationChannel(CH_SALAWAT, "الصلاة على النبي ﷺ", NotificationManager.IMPORTANCE_HIGH);
        salawat.setDescription("تذكير الصلاة على النبي ﷺ بصوته");
        salawat.setSound(null, null);
        nm.createNotificationChannel(salawat);

        for (String id : OLD_CHANNELS) {
            try { nm.deleteNotificationChannel(id); } catch (Throwable ignored) {}
        }
    }

    static Notification build(Context ctx, String title, String text, String channel) {
        return build(ctx, title, text, channel, null);
    }

    static Notification build(Context ctx, String title, String text, String channel, String url) {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;

        Intent open = new Intent(ctx, MainActivity.class);
        if (url != null) {
            open.setData(Uri.parse(url));
            open.putExtra("url", url);
        }
        PendingIntent openPi = PendingIntent.getActivity(ctx, url == null ? 0 : 3, open, flags);

        Intent stop = new Intent(ctx, AdhanService.class);
        stop.setAction("stop");
        PendingIntent stopPi = PendingIntent.getService(ctx, 1, stop, flags);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(ctx, channel)
                : new Notification.Builder(ctx);
        b.setContentTitle(title)
                .setContentText(text)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentIntent(openPi)
                .setAutoCancel(true);
        return b.build();
    }

    /**
     * إشعار الأذان: زرار «إيقاف الأذان» واضح، والضغط على الإشعار نفسه بيوقف
     * الأذان كمان، والاتنين شغالين من شاشة القفل.
     */
    static Notification buildAdhan(Context ctx, String title, String text) {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;

        Intent stop = new Intent(ctx, AdhanService.class);
        stop.setAction("stop");
        // requestCode مختلف عن بتاع زرار الإيقاف في build() عشان مش يبقوا نفس الـ PendingIntent
        PendingIntent stopPi = PendingIntent.getService(ctx, 11, stop, flags);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(ctx, CH_ADHAN)
                : new Notification.Builder(ctx);
        b.setContentTitle(title)
                .setContentText(text)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentIntent(stopPi)          // لمس الإشعار نفسه = إيقاف
                .setAutoCancel(false)
                .setOngoing(true)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setCategory(Notification.CATEGORY_ALARM)
                .addAction(new Notification.Action.Builder(
                        android.R.drawable.ic_media_pause, "إيقاف الأذان", stopPi).build());
        if (Build.VERSION.SDK_INT < 26) {
            b.setPriority(Notification.PRIORITY_MAX);
        }
        return b.build();
    }

    /**
     * عدّاد الإقامة: إشعار صامت بيعدّ تنازليًا لحد وقت الإقامة، ظاهر على شاشة
     * القفل. العداد نفسه من عند أندرويد (chronometer) فمش بيفضل يستهلك بطارية.
     */
    static void postIqamaCountdown(Context ctx, String prayer, long iqamaAt) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CH_IQAMA) == null) {
            NotificationChannel ch = new NotificationChannel(CH_IQAMA, "الإقامة", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("عدّاد الإقامة بعد الأذان");
            ch.setSound(null, null);
            ch.enableVibration(false);
            nm.createNotificationChannel(ch);
        }

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        Intent open = new Intent(ctx, MainActivity.class);
        PendingIntent openPi = PendingIntent.getActivity(ctx, 21, open, flags);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(ctx, CH_IQAMA)
                : new Notification.Builder(ctx);
        b.setContentTitle("الإقامة بعد قليل")
                .setContentText("صلاة " + AdhanService.prayerName(prayer) + " — العدّاد شغّال")
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentIntent(openPi)
                .setWhen(iqamaAt)
                .setShowWhen(true)
                .setUsesChronometer(true)
                .setAutoCancel(true)
                .setVisibility(Notification.VISIBILITY_PUBLIC);
        if (Build.VERSION.SDK_INT >= 24) b.setChronometerCountDown(true);
        try { nm.notify(6, b.build()); } catch (Exception ignored) {}
    }

    /** إشعار خدمة الصلاة على النبي: صامت، بيحمل نص التذكير وزرار إيقاف. */
    static Notification buildChime(Context ctx, String title, String text) {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;

        Intent stop = new Intent(ctx, SalawatService.class);
        stop.setAction("stop");
        PendingIntent stopPi = PendingIntent.getService(ctx, 12, stop, flags);

        Intent open = new Intent(ctx, MainActivity.class);
        PendingIntent openPi = PendingIntent.getActivity(ctx, 13, open, flags);

        Notification.Builder b = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(ctx, CH_SALAWAT)
                : new Notification.Builder(ctx);
        b.setContentTitle(title)
                .setContentText(text)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentIntent(openPi)
                .setAutoCancel(false)
                .setOngoing(true)
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .addAction(new Notification.Action.Builder(
                        android.R.drawable.ic_media_pause, "إيقاف الصوت", stopPi).build());
        return b.build();
    }

    static void post(Context ctx, int id, String title, String text, String channel) {
        post(ctx, id, title, text, channel, null);
    }

    static void post(Context ctx, int id, String title, String text, String channel, String url) {
        ensureChannels(ctx);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        try { nm.notify(id, build(ctx, title, text, channel, url)); } catch (Exception ignored) {}
    }
}
