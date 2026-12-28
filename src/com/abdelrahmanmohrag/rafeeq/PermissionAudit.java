package com.abdelrahmanmohrag.rafeeq;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * فحص أذونات التطبيق — من غير أي شاشة من عندنا.
 *
 * كل مرة التطبيق يفتح، وكل مرة يرجع للشاشة، بنشوف الأذونات اللي محتاجها فعلاً:
 * - ناقص ولسه ممكن نسأل → بنطلبها، فبتظهر شاشة النظام (سماح/رفض) بنفسها.
 * - أندرويد قفل شاشة السماح بعد رفضين → مش بنعرض أي حاجة خالص.
 *   بدل كده، الزرار اللي محتاج الإذن ده (زرار الأذان، سطر الموقع، ...) بيفتح
 *   إعدادات الإذن نفسه على طول لما المستخدم يدوس عليه.
 *
 * المنبهات الدقيقة (exact alarms) مش إذن عادي: مالهاش شاشة سماح/رفض على أي
 * إصدار، بتتفتح من الإعدادات بس — فبتتعامل معاملة «افتح الإعدادات».
 */
public final class PermissionAudit {

    /** كود الطلب اللي بيرجع في onRequestPermissionsResult. */
    public static final int REQ = 4201;

    public static final String NOTIFICATIONS = "notifications";
    public static final String LOCATION = "location";
    public static final String EXACT_ALARM = "exact_alarm";
    public static final String BATTERY = "battery";

    /** الحالات. */
    public static final int GRANTED = 0;       // ممنوح
    public static final int ASK = 1;           // ناقص ولسه ممكن نسأل بشاشة النظام
    public static final int BLOCKED = 2;       // مرفوض نهائي — شاشة النظام مش هتظهر تاني
    public static final int SETTINGS_ONLY = 3; // إذن خاص: إعدادات بس، مفيش شاشة طلب
    public static final int NOT_NEEDED = 4;    // مش محتاجينه على الإصدار ده

    private static final String PREFS = "rafeeq_permissions";

    /** الأذونات اللي طلبناها في الفتحة الحالية — عشان ما نزنّش مرتين في نفس الفتحة. */
    private static final Set<String> askedThisSession = new HashSet<String>();

    private PermissionAudit() {}

    /** تتنادى أول ما التطبيق يفتح: كل فتحة بتسأل من جديد. */
    static void startSession() {
        askedThisSession.clear();
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** إذن واحد وحالته. */
    public static final class Item {
        public final String key;
        public final int state;
        final String[] perms;

        Item(String key, int state, String[] perms) {
            this.key = key;
            this.state = state;
            this.perms = perms;
        }
    }

    // ---------------------------------------------------------------- الفحص

    /** كل الأذونات اللي التطبيق محتاجها، وحالتها دلوقتي. */
    public static List<Item> audit(Activity a) {
        List<Item> out = new ArrayList<Item>();

        if (Build.VERSION.SDK_INT >= 33) {
            String[] n = new String[]{"android.permission.POST_NOTIFICATIONS"};
            out.add(new Item(NOTIFICATIONS, runtimeState(a, NOTIFICATIONS, n), n));
        } else {
            out.add(new Item(NOTIFICATIONS, NOT_NEEDED, null));
        }

        String[] loc = new String[]{Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION};
        out.add(new Item(LOCATION, runtimeState(a, LOCATION, loc), loc));

        out.add(new Item(EXACT_ALARM, exactAlarmState(a), null));
        out.add(new Item(BATTERY, batteryState(a), null));
        return out;
    }

    /** حالة إذن واحد بالاسم. */
    public static int state(Activity a, String key) {
        for (Item it : audit(a)) {
            if (it.key.equals(key)) return it.state;
        }
        return NOT_NEEDED;
    }

    /**
     * كفاية واحد من الأذونات يكون ممنوح: للموقع، «تقريبي» كفاية لمواقيت
     * الصلاة، فلو المستخدم اختار تقريبي على أندرويد 12+ ما نزنّش عليه تاني.
     */
    private static int runtimeState(Activity a, String key, String[] perms) {
        if (anyGranted(a, perms)) return GRANTED;
        boolean askedBefore = prefs(a).getBoolean("asked_" + key, false);
        boolean canAskAgain = false;
        for (String p : perms) {
            if (a.shouldShowRequestPermissionRationale(p)) { canAskAgain = true; break; }
        }
        if (askedBefore && !canAskAgain) return BLOCKED;
        return ASK;
    }

    private static boolean anyGranted(Context c, String[] perms) {
        if (Build.VERSION.SDK_INT < 23) return true;
        for (String p : perms) {
            if (c.checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED) return true;
        }
        return false;
    }

    private static int exactAlarmState(Context c) {
        if (Build.VERSION.SDK_INT < 31) return NOT_NEEDED;
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return NOT_NEEDED;
            return am.canScheduleExactAlarms() ? GRANTED : SETTINGS_ONLY;
        } catch (Throwable t) {
            return NOT_NEEDED;
        }
    }

    private static int batteryState(Context c) {
        if (Build.VERSION.SDK_INT < 23) return NOT_NEEDED;
        try {
            PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
            if (pm == null) return NOT_NEEDED;
            return pm.isIgnoringBatteryOptimizations(c.getPackageName()) ? GRANTED : SETTINGS_ONLY;
        } catch (Throwable t) {
            return NOT_NEEDED;
        }
    }

    // ---------------------------------------------------------------- الطلب

    /*
     * مفيش أي طلب إذن وقت الفتح. التطبيق مش بيعرض شاشة إذن من نفسه ولا عند الفتح
     * ولا عند الرجوع ليه: كل إذن بيتطلب من الزرار اللي محتاجه (زرار الأذان في
     * صفحة الصلاة، سطر البطارية والمنبهات الدقيقة جوه إعدادات الأذان، سطر
     * الإشعارات في الإعدادات). askIfPossible اتشالت خلاص.
     */

    /**
     * الزرار اللي محتاج إذن: بيطلب بشاشة النظام لو لسه ممكن،
     * وبيفتح إعدادات الإذن نفسه لو أندرويد قفل الشاشة.
     * بيرجع الحالة: granted / ask / settings / not_needed
     */
    public static String ensure(Activity a, String key) {
        int st = state(a, key);
        if (st == GRANTED || st == NOT_NEEDED) return st == GRANTED ? "granted" : "not_needed";
        if (st == ASK) {
            if (!askedThisSession.contains(key)) {
                askedThisSession.add(key);
                for (Item it : audit(a)) {
                    if (it.key.equals(key) && it.perms != null) {
                        try { a.requestPermissions(it.perms, REQ); } catch (Throwable ignored) {}
                        break;
                    }
                }
            }
            return "ask";
        }
        // BLOCKED أو SETTINGS_ONLY: مفيش شاشة نظام، فبنفتح الإعدادات على طول.
        if (BATTERY.equals(key)) return requestBatteryExemption(a);
        openSettings(a, key);
        return "settings";
    }

    /** يتنادى من onRequestPermissionsResult عشان نتذكر إننا سألنا. */
    public static void noteAsked(Activity a, String[] permissions) {
        if (permissions == null) return;
        SharedPreferences.Editor e = prefs(a).edit();
        for (String p : permissions) {
            if (p == null) continue;
            if (p.endsWith("POST_NOTIFICATIONS")) e.putBoolean("asked_" + NOTIFICATIONS, true);
            if (p.endsWith("ACCESS_FINE_LOCATION") || p.endsWith("ACCESS_COARSE_LOCATION")) {
                e.putBoolean("asked_" + LOCATION, true);
            }
        }
        e.apply();
    }

    /**
     * استثناء البطارية: شاشة النظام الواحدة (سماح) بدل ما نرميه في قائمة الإعدادات.
     * لو الجهاز مش عنده الشاشة دي، بندور على شاشة الشركة المصنّعة للسماح بالتشغيل التلقائي.
     * بيرجع: granted / asked / settings / not_needed
     */
    public static String requestBatteryExemption(Activity a) {
        int st = batteryState(a);
        if (st == GRANTED) return "granted";
        if (st == NOT_NEEDED) return "not_needed";

        // ١) شاشة النظام الواحدة. مسموحة على Play لأن منبّه الأذان لازم يشتغل
        //    والجهاز نايم، ومن غيرها Doze بيأجل التنبيه.
        if (Build.VERSION.SDK_INT >= 23) {
            try {
                Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                        Uri.parse("package:" + a.getPackageName()));
                a.startActivity(i);
                return "asked";
            } catch (Throwable ignored) {}
        }

        // ٢) شاشات الشركات المصنّعة (شاومي/أوبو/فيفو/هواوي/سامسونج...).
        if (openVendorPowerScreen(a)) return "settings";

        // ٣) آخر حل: قائمة البطارية في النظام، وبعدها صفحة التطبيق.
        openSettings(a, BATTERY);
        return "settings";
    }

    /** كل شاشة تشغيل-تلقائي/بطارية معروفة عند الشركات المصنّعة، بالترتيب. */
    private static final String[][] VENDOR_POWER = {
            // شاومي / ريدمي / بوكو
            {"xiaomi", "com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
            {"redmi", "com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
            {"poco", "com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
            {"xiaomi", "com.miui.powerkeeper", "com.miui.powerkeeper.ui.HiddenAppsConfigActivity"},
            // أوبو / ريلمي / ون بلس (ColorOS)
            {"oppo", "com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
            {"oppo", "com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"},
            {"oppo", "com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"},
            {"realme", "com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
            {"realme", "com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"},
            {"oneplus", "com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
            // فيفو / آيكو
            {"vivo", "com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
            {"vivo", "com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"},
            {"iqoo", "com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
            // هواوي / هونر
            {"huawei", "com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
            {"honor", "com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
            {"huawei", "com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity"},
            // سامسونج
            {"samsung", "com.samsung.android.lool", "com.samsung.android.sm.ui.battery.BatteryActivity"},
            {"samsung", "com.samsung.android.sm", "com.samsung.android.sm.ui.battery.BatteryActivity"},
            // ميزو
            {"meizu", "com.meizu.safe", "com.meizu.safe.security.PermissionMainActivity"},
            // إنفينكس / تكنو / itel (Transsion): شاشة إدارة الطاقة عندهم
            {"infinix", "com.transsion.phonemaster", "com.transsion.phonemaster.activities.PowerSaverActivity"},
            {"tecno", "com.transsion.phonemaster", "com.transsion.phonemaster.activities.PowerSaverActivity"},
            {"itel", "com.transsion.phonemaster", "com.transsion.phonemaster.activities.PowerSaverActivity"}
    };

    private static boolean openVendorPowerScreen(Activity a) {
        String maker = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.toLowerCase(java.util.Locale.US);
        if (maker.length() == 0) return false;
        for (String[] row : VENDOR_POWER) {
            if (!maker.contains(row[0])) continue;
            try {
                Intent i = new Intent();
                i.setComponent(new android.content.ComponentName(row[1], row[2]));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                a.startActivity(i);
                return true;
            } catch (Throwable ignored) {}
        }
        return false;
    }

    // ---------------------------------------------------------------- الإعدادات

    /** بيفتح مكان الإذن ده بالظبط في إعدادات النظام. */
    public static void openSettings(Activity a, String key) {
        try {
            if (NOTIFICATIONS.equals(key) || LOCATION.equals(key)) {
                a.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:" + a.getPackageName())));
                return;
            }
            if (EXACT_ALARM.equals(key) && Build.VERSION.SDK_INT >= 31) {
                a.startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                        Uri.parse("package:" + a.getPackageName())));
                return;
            }
            if (BATTERY.equals(key)) {
                a.startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS));
                return;
            }        } catch (Throwable ignored) {}
        try {
            a.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + a.getPackageName())));
        } catch (Throwable ignored) {}
    }

    /** حالة مختصرة للموقع، عشان الصفحات تعرف تعرض إيه. */
    public static String stateJson(Activity a) {
        StringBuilder sb = new StringBuilder("{");
        boolean first = true;
        for (Item it : audit(a)) {
            if (!first) sb.append(',');
            first = false;
            sb.append('"').append(it.key).append("\":\"")
              .append(it.state == GRANTED ? "granted"
                    : it.state == ASK ? "ask"
                    : it.state == BLOCKED ? "blocked"
                    : it.state == SETTINGS_ONLY ? "settings"
                    : "not_needed")
              .append('"');
        }
        return sb.append('}').toString();
    }

    /** هل كل حاجة ناقصة اتظبطت. */
    public static boolean allClear(Activity a) {
        for (Item it : audit(a)) {
            if (it.state == ASK || it.state == BLOCKED) return false;
        }
        return true;
    }
}
