package com.abdelrahmanmohrag.rafeeq;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/** يخزّن خطة الأذان اللي جاية من صفحة المواقيت ويضبط منبهات دقيقة عليها. */
public final class AdhanAlarm {

    private static final String PREFS = "rafeeq_adhan";
    private static final String KEY_PLAN = "plan";
    private static final String KEY_REMINDERS = "reminders";
    private static final String KEY_SETTINGS = "settings";
    private static final String KEY_ARMED = "armed_list";
    private static final String ACTION = "com.abdelrahmanmohrag.rafeeq.ALARM";

    private AdhanAlarm() {}

    static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** إعدادات المستخدم زي ما الصفحة شايفاها: master/on/pre/adhkar/me/prayers... */
    static JSONObject settings(Context ctx) {
        try { return new JSONObject(prefs(ctx).getString(KEY_SETTINGS, "{}")); }
        catch (Exception e) { return new JSONObject(); }
    }

    /**
     * هل الإشعار ده مسموح دلوقتي؟ بتتقرأ لحظة الإطلاق نفسها، مش وقت الجدولة،
     * عشان لو المستخدم قفل الإشعارات بعد ما اتحجزت تبقى مفيش حاجة بتطلع.
     */
    static boolean allows(Context ctx, String type, String prayer, String kind) {
        return NotifyPolicy.allows(settings(ctx), type, prayer, kind);
    }

    static void saveSettings(Context ctx, String json) {
        if (json == null) json = "{}";
        if (json.equals(prefs(ctx).getString(KEY_SETTINGS, ""))) return;
        prefs(ctx).edit().putString(KEY_SETTINGS, json).apply();
        // الإعدادات اتغيرت: نشيل كل اللي محجوز ونعيد جدولة اللي لسه مسموح بس.
        scheduleAll(ctx);
    }

    static void savePlan(Context ctx, String json) {
        if (json == null) json = "[]";
        if (json.equals(prefs(ctx).getString(KEY_PLAN, ""))) return;
        prefs(ctx).edit().putString(KEY_PLAN, json).apply();
        scheduleAll(ctx);
    }

    static void saveReminders(Context ctx, String json) {
        if (json == null) json = "[]";
        if (json.equals(prefs(ctx).getString(KEY_REMINDERS, ""))) return;
        prefs(ctx).edit().putString(KEY_REMINDERS, json).apply();
        scheduleAll(ctx);
    }

    /** يلغي كل منبه محجوز فعلاً عند AlarmManager. */
    private static void cancelArmed(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        JSONArray arr;
        try { arr = new JSONArray(prefs(ctx).getString(KEY_ARMED, "[]")); }
        catch (Exception e) { arr = new JSONArray(); }
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) continue;
            Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
            intent.setAction(ACTION);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
            PendingIntent pi = PendingIntent.getBroadcast(ctx, o.optInt("code", 0), intent, flags);
            try { if (am != null) am.cancel(pi); } catch (Exception ignored) {}
            try { pi.cancel(); } catch (Exception ignored) {}
        }
        prefs(ctx).edit().putString(KEY_ARMED, "[]").apply();
    }

    static void scheduleAll(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        // أول حاجة: نفك كل اللي كان محجوز، عشان الإعدادات الحالية هي المصدر الوحيد.
        cancelArmed(ctx);

        JSONArray plan;
        JSONArray reminders;
        try { plan = new JSONArray(prefs(ctx).getString(KEY_PLAN, "[]")); }
        catch (Exception e) { plan = new JSONArray(); }
        try { reminders = new JSONArray(prefs(ctx).getString(KEY_REMINDERS, "[]")); }
        catch (Exception e) { reminders = new JSONArray(); }

        JSONArray arms = NotifyPlan.arms(plan, reminders, settings(ctx), System.currentTimeMillis());
        JSONArray armedList = new JSONArray();
        int armed = 0;
        for (int i = 0; i < arms.length(); i++) {
            JSONObject a = arms.optJSONObject(i);
            if (a == null) continue;
            String type = a.optString("type", "");
            long at = a.optLong("at", 0L);
            if (at <= System.currentTimeMillis()) continue;

            Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
            intent.setAction(ACTION);
            intent.putExtra("type", type);
            intent.putExtra("sound", a.optString("sound", ""));
            intent.putExtra("prayer", a.optString("prayer", ""));
            if (a.has("kind")) intent.putExtra("kind", a.optString("kind", ""));
            if ("reminder".equals(type)) {
                intent.putExtra("title", a.optString("title", "تذكير"));
                intent.putExtra("body", a.optString("body", ""));
            }
            int code = (type + at + a.optString("prayer", "") + a.optString("kind", "")).hashCode();
            armIntent(ctx, am, at, intent, code);
            record(armedList, code, at, type, a.optString("prayer", ""));
            armed++;
        }

        prefs(ctx).edit().putString(KEY_ARMED, armedList.toString()).putInt("armed", armed).apply();
    }

    private static void record(JSONArray armedList, int code, long at, String type, String prayer) {
        try {
            JSONObject o = new JSONObject();
            o.put("code", code);
            o.put("at", at);
            o.put("type", type);
            o.put("prayer", prayer == null ? "" : prayer);
            armedList.put(o);
        } catch (Exception ignored) {}
    }

    private static void armIntent(Context ctx, AlarmManager am, long triggerAt, Intent intent, int code) {
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getBroadcast(ctx, code, intent, flags);

        Intent open = new Intent(ctx, MainActivity.class);
        int oflags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) oflags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent show = PendingIntent.getActivity(ctx, code + 7, open, oflags);

        try {
            if (Build.VERSION.SDK_INT >= 21) {
                am.setAlarmClock(new AlarmManager.AlarmClockInfo(triggerAt, show), pi);
            } else {
                am.setExact(AlarmManager.RTC_WAKEUP, triggerAt, pi);
            }
        } catch (SecurityException se) {
            try { am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi); } catch (Exception ignored) {}
        }
    }

    /** إلغاء كامل: كل منبه محجوز + الخطة + التذكيرات. */
    static void cancelAll(Context ctx) {
        cancelArmed(ctx);
        prefs(ctx).edit()
                .putString(KEY_PLAN, "[]")
                .putString(KEY_REMINDERS, "[]")
                .putInt("armed", 0)
                .apply();
    }
}
