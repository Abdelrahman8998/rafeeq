package com.abdelrahmanmohrag.rafeeq;

import android.app.NotificationManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.media.AudioManager;

/**
 * الصامت التلقائي وقت الصلاة: بيحوّل رنّة الموبايل لصامت لما الأذان يضرب،
 * ويرجّعها زي ما كانت بعد مدة الإقامة (أو ٢٠ دقيقة لو مفيش عدّاد إقامة).
 *
 * محتاج صلاحية «الوصول إلى وضع عدم الإزعاج» اللي المستخدم بيدّيها بنفسه من
 * إعدادات النظام. من غيرها الدالة allowed() بترجع false ومفيش أي تحويل بيحصل،
 * فالتطبيق مش بيحاول يغيّر حاجة من غير إذن.
 */
final class QuietDuringPrayer {

    private static final String PREFS = "rafeeq_quiet";
    private static final String KEY_PREV = "prev_mode";
    private static final String KEY_UNTIL = "until";

    private QuietDuringPrayer() {}

    /** هل المستخدم دّى صلاحية عدم الإزعاج للتطبيق؟ */
    static boolean allowed(Context ctx) {
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            return nm != null && nm.isNotificationPolicyAccessGranted();
        } catch (Throwable t) {
            return false;
        }
    }

    /** بيسجّل الوضع الحالي ويحوّل لصامت. بيرجّع true لو التحويل حصل فعلاً. */
    static boolean silence(Context ctx, long until) {
        if (!allowed(ctx)) return false;
        AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return false;
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!p.contains(KEY_PREV)) {
            // بنسجّل الوضع الأصلي مرة واحدة بس، عشان لو أذانين ورا بعض
            // منرجّعش الوضع لصامت بدل الطبيعي.
            p.edit().putInt(KEY_PREV, am.getRingerMode()).putLong(KEY_UNTIL, until).apply();
        } else {
            p.edit().putLong(KEY_UNTIL, until).apply();
        }
        try {
            am.setRingerMode(AudioManager.RINGER_MODE_SILENT);
        } catch (Throwable t) {
            p.edit().remove(KEY_PREV).remove(KEY_UNTIL).apply();
            return false;
        }
        return true;
    }

    /** بيرجّع الوضع اللي كان قبل الصلاة. آمن لو اتنادى أكتر من مرة. */
    static void restore(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        if (!p.contains(KEY_PREV)) return;
        int prev = p.getInt(KEY_PREV, AudioManager.RINGER_MODE_NORMAL);
        p.edit().remove(KEY_PREV).remove(KEY_UNTIL).apply();
        AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return;
        try {
            am.setRingerMode(prev);
        } catch (Throwable ignored) {}
    }

    /** المدة اللي الموبايل يفضل فيها صامت: مدة الإقامة، وإلا ٢٠ دقيقة. */
    static int quietMinutes(org.json.JSONObject settings) {
        int iqama = settings == null ? 0 : settings.optInt("iqama", 0);
        return iqama > 0 ? iqama : 20;
    }
}
