package com.abdelrahmanmohrag.rafeeq;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * يحوّل الخطة + الإعدادات الحالية إلى قائمة المنبهات اللي المفروض تكون محجوزة دلوقتي.
 * من غير أندرويد، عشان ينفع يتفحص لوحده: لو الإعدادات مقفولة، القائمة تطلع فاضية
 * حتى لو الخطة القديمة لسه مكتوب فيها on=true.
 */
final class NotifyPlan {

    private NotifyPlan() {}

    static JSONArray arms(JSONArray plan, JSONArray reminders, JSONObject settings, long now) {
        JSONArray out = new JSONArray();
        if (plan != null) {
            for (int i = 0; i < plan.length(); i++) {
                JSONObject item = plan.optJSONObject(i);
                if (item == null) continue;
                long at = item.optLong("at", 0L);
                if (at <= now) continue;
                String prayer = item.optString("prayer", "");
                String sound = item.optString("sound", "azan1");
                int pre = item.optInt("pre", 0);

                if (item.optBoolean("on", false) && NotifyPolicy.allows(settings, "adhan", prayer, null)) {
                    out.put(entry("adhan", at, prayer, sound, null));
                }
                if (pre > 0 && NotifyPolicy.allows(settings, "pre", prayer, null)) {
                    out.put(entry("pre", at - pre * 60000L, prayer, "", null));
                }
                int iqama = settings == null ? 0 : settings.optInt("iqama", 0);
                if (iqama > 0 && NotifyPolicy.allows(settings, "iqama", prayer, null)) {
                    out.put(entry("iqama", at + iqama * 60000L, prayer, "", null));
                }
                // الصامت التلقائي: بنحجز وقت الرجوع زي ما كان، حتى لو عدّاد الإقامة مقفول.
                if (NotifyPolicy.allows(settings, "quiet", prayer, null)) {
                    out.put(entry("quiet", at + QuietDuringPrayer.quietMinutes(settings) * 60000L, prayer, "", null));
                }
                if (item.optBoolean("adhkar", false) && NotifyPolicy.allows(settings, "adhkar", prayer, null)) {
                    out.put(entry("adhkar", at + 10 * 60000L, prayer, "", null));
                }
                if (item.optBoolean("me", false) && NotifyPolicy.allows(settings, "me", prayer, null)) {
                    out.put(entry("me", at + 20 * 60000L, prayer, "", null));
                }
            }
        }
        if (reminders != null) {
            for (int i = 0; i < reminders.length(); i++) {
                JSONObject r = reminders.optJSONObject(i);
                if (r == null) continue;
                long at = r.optLong("at", 0L);
                if (at <= now) continue;
                String kind = r.optString("kind", "");
                if (!NotifyPolicy.allows(settings, "reminder", null, kind)) continue;
                JSONObject e = entry("reminder", at, "", "", kind);
                try {
                    e.put("title", r.optString("title", "تذكير"));
                    e.put("body", r.optString("body", ""));
                } catch (Exception ignored) {}
                out.put(e);
            }
        }
        return out;
    }

    private static JSONObject entry(String type, long at, String prayer, String sound, String kind) {
        JSONObject o = new JSONObject();
        try {
            o.put("type", type);
            o.put("at", at);
            o.put("prayer", prayer == null ? "" : prayer);
            o.put("sound", sound == null ? "" : sound);
            if (kind != null) o.put("kind", kind);
        } catch (Exception ignored) {}
        return o;
    }
}
