package com.abdelrahmanmohrag.rafeeq;

import android.app.Service;
import android.content.Intent;
import android.os.IBinder;

/**
 * خدمة فاضية شغالة مع التطبيق، وظيفتها الوحيدة إنها تعرف لحظة ما المستخدم
 * يشيل التطبيق من قائمة التطبيقات الأخيرة. ساعتها الصفحة المحفوظة بتتمسح،
 * فأول ما يفتحه تاني يبدأ من الرئيسية زي أي تطبيق.
 */
public class TaskWatchService extends Service {

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_STICKY;
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        try { MainActivity.clearSavedPage(this); } catch (Throwable ignored) {}
        stopSelf();
        super.onTaskRemoved(rootIntent);
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
