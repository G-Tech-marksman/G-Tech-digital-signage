package com.signcast.player

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.util.concurrent.TimeUnit

class MediaCache(context: Context) {
    private val dir = File(context.filesDir, "media-cache").also { it.mkdirs() }
    private val client = OkHttpClient.Builder()
        .connectTimeout(30, TimeUnit.SECONDS)
        .readTimeout(5, TimeUnit.MINUTES)
        .build()

    fun localPathIfCached(item: PlaylistItem): String? {
        val target = File(dir, item.mediaId)
        return if (target.exists() && target.length() > 0L) target.absolutePath else null
    }

    /** Returns items already on disk (skips missing); used for offline playback. */
    fun cachedOnly(items: List<PlaylistItem>): List<PlaylistItem> =
        items.mapNotNull { item ->
            localPathIfCached(item)?.let { item.copy(localPath = it) }
        }

    suspend fun ensureLocal(item: PlaylistItem, allowDownload: Boolean = true): PlaylistItem? =
        withContext(Dispatchers.IO) {
            localPathIfCached(item)?.let { return@withContext item.copy(localPath = it) }
            if (!allowDownload) return@withContext null
            val req = Request.Builder().url(item.url).get().build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) error("Download failed ${resp.code} for ${item.mediaId}")
                val body = resp.body ?: error("Empty body")
                val target = File(dir, item.mediaId)
                target.outputStream().use { out -> body.byteStream().copyTo(out) }
            }
            item.copy(localPath = File(dir, item.mediaId).absolutePath)
        }

    suspend fun ensureAll(
        items: List<PlaylistItem>,
        allowDownload: Boolean = true,
    ): List<PlaylistItem> {
        if (!allowDownload) return cachedOnly(items)
        val ready = mutableListOf<PlaylistItem>()
        for (item in items) {
            val local = runCatching { ensureLocal(item, allowDownload = true) }.getOrNull()
            if (local != null) {
                ready += local
            } else {
                // Keep whatever is already cached for this slot if download failed.
                localPathIfCached(item)?.let { ready += item.copy(localPath = it) }
            }
        }
        return ready
    }
}
