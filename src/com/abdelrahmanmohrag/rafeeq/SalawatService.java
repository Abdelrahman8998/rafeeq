package com.abdelrahmanmohrag.rafeeq;

import android.app.Notification;
import android.app.Service;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/**
 * بيشغّل صوت الصلاة على النبي ﷺ لحد آخره.
 *
 * السبب إنه مش صوت قناة إشعار: صوت القناة بيتشغّل من النظام وبيتقطع لما
 * المستخدم يسحب شريط الإشعارات. هنا الصوت من MediaPlayer جوّه الخدمة،
 * فسحب الشريط أو فتح التطبيق مش بيأثر عليه.
 */
public class SalawatService extends Service {

    private MediaPlayer player;
    private PowerManager.WakeLock lock;
    private AudioManager audio;
    private boolean focused = false;

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "stop".equals(intent.getAction())) {
            stopEverything();
            return START_NOT_STICKY;
        }

        String title = intent != null ? intent.getStringExtra("title") : null;
        String text = intent != null ? intent.getStringExtra("text") : null;
        if (title == null || title.isEmpty()) title = "الصلاة على النبي ﷺ";
        if (text == null || text.isEmpty()) text = "اللهم صل وسلم وبارك على سيدنا محمد.";

        Notifier.ensureChannels(this);
        stopPlaybackOnly();

        Notification n = Notifier.buildChime(this, title, text);
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(5, n, android.content.pm.ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(5, n);
        }
        play();
        return START_NOT_STICKY;
    }

    private void play() {
        try {
            player = new MediaPlayer();
            player.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build());
            player.setDataSource(this, android.net.Uri.parse("android.resource://" + getPackageName() + "/" + R.raw.salawat));
            player.setOnCompletionListener(new MediaPlayer.OnCompletionListener() {
                @Override public void onCompletion(MediaPlayer mp) { stopEverything(); }
            });
            player.setOnErrorListener(new MediaPlayer.OnErrorListener() {
                @Override public boolean onError(MediaPlayer mp, int what, int extra) { stopEverything(); return true; }
            });
            player.prepare();
            requestFocus();
            player.start();

            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null) {
                lock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "rafeeq:salawat");
                lock.acquire(5 * 60 * 1000L);
            }
        } catch (Throwable e) {
            stopEverything();
        }
    }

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
            if (audio != null && focused) audio.abandonAudioFocus(null);
        } catch (Throwable ignored) {}
        focused = false;
    }

    private void stopPlaybackOnly() {
        try {
            if (player != null) {
                if (player.isPlaying()) player.stop();
                player.release();
            }
        } catch (Exception ignored) {}
        player = null;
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
