package com.signcast.player

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat

/**
 * Lightweight foreground service used after reboot to satisfy Android 15+ background-start
 * constraints, then open [MainActivity] so offline cache + WebSocket reconnect can run.
 */
class PlayerBootService : Service() {
    private val handler = Handler(Looper.getMainLooper())
    private val stopRunnable = Runnable { stopSelfSafely() }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val launchUi = intent?.getBooleanExtra(EXTRA_LAUNCH_UI, true) != false
        startAsForeground()

        if (launchUi) {
            launchMainActivity()
        }

        // Activity (or HOME) should take over; don't keep this FGS forever.
        handler.removeCallbacks(stopRunnable)
        handler.postDelayed(stopRunnable, STOP_AFTER_MS)
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacks(stopRunnable)
        super.onDestroy()
    }

    private fun startAsForeground() {
        ensureChannel()
        val open = PendingIntent.getActivity(
            this,
            0,
            MainActivity.bootLaunchIntent(this),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
        val notification: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle(getString(R.string.boot_notification_title))
            .setContentText(getString(R.string.boot_notification_text))
            .setSmallIcon(R.drawable.ic_stat_play)
            .setContentIntent(open)
            .setOngoing(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK,
            )
        } else {
            @Suppress("DEPRECATION")
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun launchMainActivity() {
        runCatching {
            startActivity(MainActivity.bootLaunchIntent(this))
            Log.i(TAG, "Requested MainActivity after boot")
        }.onFailure {
            Log.w(TAG, "Could not start MainActivity from FGS (BAL may block on stock Android 15+)", it)
        }
    }

    private fun ensureChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val mgr = getSystemService(NotificationManager::class.java) ?: return
        val channel = NotificationChannel(
            CHANNEL_ID,
            getString(R.string.boot_notification_channel),
            NotificationManager.IMPORTANCE_LOW,
        ).apply {
            description = getString(R.string.boot_notification_channel_desc)
            setShowBadge(false)
        }
        mgr.createNotificationChannel(channel)
    }

    private fun stopSelfSafely() {
        runCatching { stopForeground(STOP_FOREGROUND_REMOVE) }
        stopSelf()
    }

    companion object {
        private const val TAG = "SigncastBoot"
        private const val CHANNEL_ID = "signcast_boot"
        private const val NOTIFICATION_ID = 1001
        private const val STOP_AFTER_MS = 15_000L
        private const val EXTRA_LAUNCH_UI = "launch_ui"

        fun start(context: Context, launchUi: Boolean = true) {
            val intent = Intent(context, PlayerBootService::class.java)
                .putExtra(EXTRA_LAUNCH_UI, launchUi)
            ContextCompat.startForegroundService(context, intent)
        }

        fun stop(context: Context) {
            context.stopService(Intent(context, PlayerBootService::class.java))
        }
    }
}
