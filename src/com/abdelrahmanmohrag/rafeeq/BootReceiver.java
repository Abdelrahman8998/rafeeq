package com.abdelrahmanmohrag.rafeeq;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** بعد إعادة تشغيل الموبايل أو تحديث التطبيق: يعيد ضبط منبهات الأذان. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context ctx, Intent intent) {
        // لو الموبايل اتقفل وهو صامت وقت الصلاة، نرجّع الرنّة الأولى.
        QuietDuringPrayer.restore(ctx);
        AdhanAlarm.scheduleAll(ctx);
    }
}
