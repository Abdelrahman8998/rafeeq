package com.abdelrahmanmohrag.rafeeq;

import android.app.Notification;
import android.app.Service;
import android.content.Intent;
import android.content.res.AssetFileDescriptor;
import android.database.ContentObserver;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;

/** يشغّل صوت الأذان في الخلفية ويطلّع إشعار فيه زرار إيقاف. */
public class AdhanService extends Service {

    private MediaPlayer player;
    private PowerManager.WakeLock lock;
    private AudioManager audio;
    private ContentObserver volumeObserver;
    private int lastAlarmVol = -1;
    private int lastMusicVol = -1;
    private boolean focused = false;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "stop".equals(intent.getAction())) {
            stopEverything();
            return START_NOT_STICKY;
        }

        String type = intent != null ? intent.getStringExtra("type") : "adhan";
        String sound = intent != null ? intent.getStringExtra("sound") : "minshawi";
        String prayer = intent != null ? intent.getStringExtra("prayer") : "";
        String label = prayerName(prayer);

        // خط دفاع إضافي: الخدمة نفسها بتتأكد من الإعداد قبل ما تشغّل الصوت.
        if (!AdhanAlarm.allows(this, "adhan", prayer, null)) {
            stopSelf();
            return START_NOT_STICKY;
        }

        Notifier.ensureChannels(this);

        // لو فيه أذان شغّال بالفعل، نقفله الأول بدل ما نركب صوتين فوق بعض.
        stopPlaybackOnly();

        Notification n = Notifier.buildAdhan(this, "حان وقت صلاة " + label, "الله أكبر");
        startForegroundCompat(n);
        play(sound);

        // عدّاد الإقامة: إشعار صامت بيعدّ تنازليًا لحد الإقامة، بيتحط مع الأذان
        // نفسه عشان يبان على شاشة القفل طول الوقت.
        try {
            int iqama = AdhanAlarm.settings(this).optInt("iqama", 0);
            if (iqama > 0) Notifier.postIqamaCountdown(this, prayer, System.currentTimeMillis() + iqama * 60000L);
        } catch (Exception ignored) {}
        return START_STICKY;
    }

    private void startForegroundCompat(Notification n) {
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(1, n, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(1, n);
        }
    }

    static String prayerName(String key) {
        if ("fajr".equals(key)) return "الفجر";
        if ("dhuhr".equals(key)) return "الظهر";
        if ("asr".equals(key)) return "العصر";
        if ("maghrib".equals(key)) return "المغرب";
        if ("isha".equals(key)) return "العشاء";
        return "الصلاة";
    }

    private void play(String sound) {
        try {
            if (sound == null || sound.isEmpty()) sound = "minshawi";
            String path = "site/audio/adhan/adhan-" + sound + ".mp3";
            AssetFileDescriptor afd;
            try { afd = getAssets().openFd(path); }
            catch (Exception missing) { afd = getAssets().openFd("site/audio/adhan/adhan-minshawi.mp3"); }

            player = new MediaPlayer();
            if (Build.VERSION.SDK_INT >= 21) {
                player.setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_ALARM)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build());
            } else {
                player.setAudioStreamType(AudioManager.STREAM_ALARM);
            }
            player.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            afd.close();
            player.setOnCompletionListener(new MediaPlayer.OnCompletionListener() {
                @Override public void onCompletion(MediaPlayer mp) { stopEverything(); }
            });
            player.setOnErrorListener(new MediaPlayer.OnErrorListener() {
                @Override public boolean onError(MediaPlayer mp, int what, int extra) { stopEverything(); return true; }
            });
            player.prepare();
            requestFocus();
            player.start();
            watchVolumeKeys();

            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null) {
                lock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "rafeeq:adhan");
                lock.acquire(20 * 60 * 1000L);
            }
        } catch (Exception e) {
            stopEverything();
        }
    }

    /** طلب تركيز الصوت، ونرجّعه لما الأذان يتوقف. */
    private void requestFocus() {
        try {
            if (audio == null) audio = (AudioManager) getSystemService(AUDIO_SERVICE);
            if (audio == null) return;
            int res = audio.requestAudioFocus(null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
            focused = (res == AudioManager.AUDIOFOCUS_REQUEST_GRANTED);
        } catch (Throwable ignored) {}
    }

    private void abandonFocus() {
        try {
            if (audio != null && focused) {
                audio.abandonAudioFocus(null);
            }
        } catch (Throwable ignored) {}
        focused = false;
    }

    /**
     * ضغطة واحدة على زر خفض الصوت بتوقف الأذان: بنراقب تغيّر مستوى صوت
     * المنبّه والميديا، وأول تغيير والأذان شغّال = إيقاف. من غير أي صلاحية.
     */
    private void watchVolumeKeys() {
        try {
            if (audio == null) audio = (AudioManager) getSystemService(AUDIO_SERVICE);
            if (audio == null) return;
            lastAlarmVol = audio.getStreamVolume(AudioManager.STREAM_ALARM);
            lastMusicVol = audio.getStreamVolume(AudioManager.STREAM_MUSIC);
            volumeObserver = new ContentObserver(new Handler(Looper.getMainLooper())) {
                @Override public void onChange(boolean self) { onVolumeChanged(); }
                @Override public void onChange(boolean self, android.net.Uri uri) { onVolumeChanged(); }
            };
            getContentResolver().registerContentObserver(Settings.System.CONTENT_URI, true, volumeObserver);
        } catch (Throwable ignored) {}
    }

    private void onVolumeChanged() {
        try {
            if (audio == null || player == null) return;
            int a = audio.getStreamVolume(AudioManager.STREAM_ALARM);
            int m = audio.getStreamVolume(AudioManager.STREAM_MUSIC);
            if (a != lastAlarmVol || m != lastMusicVol) {
                stopEverything();
            }
        } catch (Throwable ignored) {}
    }

    private void unwatchVolume() {
        try {
            if (volumeObserver != null) getContentResolver().unregisterContentObserver(volumeObserver);
        } catch (Throwable ignored) {}
        volumeObserver = null;
    }

    /** يقفل الصوت والتركيز والمراقبة، من غير ما يقفل الخدمة نفسها. */
    private void stopPlaybackOnly() {
        try {
            if (player != null) {
                if (player.isPlaying()) player.stop();
                player.release();
            }
        } catch (Exception ignored) {}
        player = null;
        unwatchVolume();
        abandonFocus();
    }

    private void stopEverything() {
        stopPlaybackOnly();
        try {
            if (lock != null && lock.isHeld()) lock.release();
        } catch (Exception ignored) {}
        lock = null;
        if (Build.VERSION.SDK_INT >= 24) {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } else {
            stopForeground(true);
        }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        stopPlaybackOnly();
        try {
            if (lock != null && lock.isHeld()) lock.release();
        } catch (Exception ignored) {}
        lock = null;
        super.onDestroy();
    }
}
