package com.signcast.player

import android.content.Intent
import android.net.Uri
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.util.concurrent.TimeUnit

data class ApkUpdate(
    val versionName: String,
    val versionCode: Int,
    val notes: String,
    val downloadUrl: String,
)

class UpdateChecker {
    private val client = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .build()

    suspend fun check(serverUrl: String, currentVersionCode: Int): ApkUpdate? =
        withContext(Dispatchers.IO) {
            val req = Request.Builder()
                .url("${serverUrl.trimEnd('/')}/api/apk/latest")
                .get()
                .build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return@withContext null
                val json = JSONObject(resp.body?.string().orEmpty())
                val remoteCode = json.optInt("versionCode", 0)
                if (remoteCode <= currentVersionCode) return@withContext null
                ApkUpdate(
                    versionName = json.optString("versionName"),
                    versionCode = remoteCode,
                    notes = json.optString("notes"),
                    downloadUrl = json.optString("downloadUrl"),
                )
            }
        }

    companion object {
        fun openDownload(context: android.content.Context, url: String) {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
        }
    }
}
