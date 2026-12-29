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

    suspend fun ensureLocal(item: PlaylistItem): PlaylistItem = withContext(Dispatchers.IO) {
        val target = File(dir, item.mediaId)
        if (target.exists() && target.length() > 0L) {
            return@withContext item.copy(localPath = target.absolutePath)
        }
        val req = Request.Builder().url(item.url).get().build()
        client.newCall(req).execute().use { resp ->
            if (!resp.isSuccessful) error("Download failed ${resp.code} for ${item.mediaId}")
            val body = resp.body ?: error("Empty body")
            target.outputStream().use { out -> body.byteStream().copyTo(out) }
        }
        item.copy(localPath = target.absolutePath)
    }

    suspend fun ensureAll(items: List<PlaylistItem>): List<PlaylistItem> =
        items.map { ensureLocal(it) }
}
