package com.signcast.player

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.io.File
import java.util.concurrent.TimeUnit

data class ApkUpdate(
    val versionName: String,
    val versionCode: Int,
    val notes: String,
    val downloadUrl: String,
)

class UpdateChecker {
    private val client = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(5, TimeUnit.MINUTES)
        .build()

    suspend fun check(serverUrl: String, currentVersionCode: Int): ApkUpdate? =
        withContext(Dispatchers.IO) {
            val base = serverUrl.trimEnd('/')
            if (base.isBlank()) return@withContext null
            val req = Request.Builder()
                .url("$base/api/apk/latest?kind=${BuildConfig.APK_KIND}")
                .get()
                .build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return@withContext null
                val json = JSONObject(resp.body?.string().orEmpty())
                val remoteCode = json.optInt("versionCode", 0)
                val remoteName = json.optString("versionName")
                val localName = BuildConfig.VERSION_NAME
                // Same release name → already up to date (ignore legacy 10011-style codes).
                if (remoteName == localName) return@withContext null
                val newerByName = isNewerVersionName(remoteName, localName)
                val newerByCode = remoteCode > currentVersionCode
                if (!newerByName && !newerByCode) return@withContext null
                // Always download from the player's configured server (not PUBLIC_BASE_URL tunnel).
                val downloadUrl = rewriteToServer(base, json.optString("downloadUrl"), json.optString("id"))
                if (downloadUrl.isBlank()) return@withContext null
                ApkUpdate(
                    versionName = remoteName,
                    versionCode = remoteCode,
                    notes = json.optString("notes"),
                    downloadUrl = downloadUrl,
                )
            }
        }

    suspend fun download(
        context: Context,
        update: ApkUpdate,
        onProgress: (Float) -> Unit,
    ): File = withContext(Dispatchers.IO) {
        val dir = File(context.cacheDir, "updates").apply { mkdirs() }
        val dest = File(dir, "altera-${update.versionCode}.apk")
        if (dest.exists()) dest.delete()
        val partial = File(dir, "altera-${update.versionCode}.apk.part")
        if (partial.exists()) partial.delete()

        val req = Request.Builder().url(update.downloadUrl).get().build()
        client.newCall(req).execute().use { resp ->
            if (!resp.isSuccessful) error("Download failed (${resp.code})")
            val body = resp.body ?: error("Empty APK response")
            val total = body.contentLength()
            body.byteStream().use { input ->
                partial.outputStream().use { output ->
                    val buf = ByteArray(64 * 1024)
                    var read = 0L
                    while (true) {
                        val n = input.read(buf)
                        if (n < 0) break
                        output.write(buf, 0, n)
                        read += n
                        if (total > 0L) {
                            onProgress((read.toFloat() / total.toFloat()).coerceIn(0f, 1f))
                        } else {
                            onProgress(-1f)
                        }
                    }
                    output.flush()
                }
            }
        }
        if (!partial.renameTo(dest)) {
            partial.copyTo(dest, overwrite = true)
            partial.delete()
        }
        onProgress(1f)
        dest
    }

    companion object {
        private fun rewriteToServer(serverBase: String, downloadUrl: String, apkId: String): String {
            val base = serverBase.trimEnd('/')
            if (apkId.isNotBlank()) return "$base/api/apk/$apkId/download"
            if (downloadUrl.isBlank()) return ""
            if (downloadUrl.startsWith("/")) return base + downloadUrl
            return runCatching {
                val uri = java.net.URI(downloadUrl)
                val path = buildString {
                    append(uri.rawPath ?: "")
                    if (!uri.rawQuery.isNullOrBlank()) append('?').append(uri.rawQuery)
                }
                if (path.startsWith("/")) base + path else downloadUrl
            }.getOrDefault(downloadUrl)
        }

        /** Semver-ish compare: true when remote is strictly newer than local. */
        fun isNewerVersionName(remote: String, local: String): Boolean {
            fun parts(v: String) =
                v.trim().removePrefix("v").split('.', '-', '_')
                    .mapNotNull { it.toIntOrNull() }
            val r = parts(remote)
            val l = parts(local)
            if (r.isEmpty() || l.isEmpty()) return false
            val n = maxOf(r.size, l.size)
            for (i in 0 until n) {
                val a = r.getOrElse(i) { 0 }
                val b = l.getOrElse(i) { 0 }
                if (a != b) return a > b
            }
            return false
        }

        fun canInstallPackages(context: Context): Boolean =
            context.packageManager.canRequestPackageInstalls()

        fun openInstallPermissionSettings(context: Context) {
            val intent = Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:${context.packageName}"),
            ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
        }

        fun installApk(context: Context, apkFile: File) {
            val uri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.fileprovider",
                apkFile,
            )
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP)
                }
            }
            context.startActivity(intent)
        }
    }
}
