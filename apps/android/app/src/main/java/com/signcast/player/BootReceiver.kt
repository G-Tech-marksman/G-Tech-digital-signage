package com.signcast.player

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.UserManager
import android.util.Log

/**
 * Starts the player after device reboot so signage can resume from cache and reconnect.
 *
 * On Android 15+, background activity starts are restricted; [PlayerBootService] runs as a
 * media-playback FGS first, then attempts to bring [MainActivity] to the foreground.
 * Default-home / kiosk / device-owner setups are the most reliable path on stock AOSP.
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action ?: return
        if (action !in ACTIONS) return

        val lockedBoot = action == Intent.ACTION_LOCKED_BOOT_COMPLETED
        if (lockedBoot && !isUserUnlocked(context)) {
            // Credential-encrypted prefs/cache are unavailable until unlock; hold a FGS only.
            Log.i(TAG, "LOCKED_BOOT_COMPLETED — starting boot service (deferred restore)")
            PlayerBootService.start(context, launchUi = false)
            return
        }

        Log.i(TAG, "$action — starting boot service + UI restore")
        PlayerBootService.start(context, launchUi = true)
    }

    private fun isUserUnlocked(context: Context): Boolean {
        val um = context.getSystemService(UserManager::class.java) ?: return true
        return um.isUserUnlocked
    }

    companion object {
        private const val TAG = "SigncastBoot"

        private val ACTIONS = setOf(
            Intent.ACTION_BOOT_COMPLETED,
            Intent.ACTION_LOCKED_BOOT_COMPLETED,
            Intent.ACTION_MY_PACKAGE_REPLACED,
            "android.intent.action.QUICKBOOT_POWERON",
            "com.htc.intent.action.QUICKBOOT_POWERON",
        )
    }
}
