package com.abdelrahmanmohrag.rafeeq;

import org.json.JSONObject;

/**
 * قرار واحد بس: هل الإشعار ده مسموح بالإعدادات الحالية؟
 * من غير أي اعتماد على أندرويد، عشان ينفع يتفحص لوحده.
 */
final class NotifyPolicy {

    private NotifyPolicy() {}

    static boolean allows(JSONObject s, String type, String prayer, String kind) {
        if (s == null) s = new JSONObject();
        if (!s.optBoolean("master", true)) return false;
        if ("adhan".equals(type)) {
            if (!s.optBoolean("on", false)) return false;
            JSONObject p = s.optJSONObject("prayers");
            return p == null || p.optBoolean(prayer == null ? "" : prayer, true);
        }
        if ("pre".equals(type)) return s.optInt("pre", 0) > 0;
        if ("iqama".equals(type)) {
            if (!s.optBoolean("on", false)) return false;
            if (s.optInt("iqama", 0) <= 0) return false;
            JSONObject piq = s.optJSONObject("prayers");
            return piq == null || piq.optBoolean(prayer == null ? "" : prayer, true);
        }
        if ("adhkar".equals(type)) return s.optBoolean("adhkar", true);
        if ("me".equals(type)) return s.optBoolean("me", true);
        if ("reminder".equals(type)) return kind == null || s.optBoolean(kind, false);
        if ("quiet".equals(type)) return s.optBoolean("silent", false);
        return true;
    }
}
