package com.signcast.player

import org.json.JSONObject

data class PlaylistItem(
    val id: String,
    val mediaId: String,
    val type: String,
    val mime: String,
    val durationMs: Long,
    val url: String,
    val filename: String,
    val localPath: String? = null,
)

data class PlaylistPayload(
    val revision: Int,
    val playlistId: String?,
    val playlistName: String?,
    val orientation: String = "horizontal",
    val items: List<PlaylistItem>,
)

fun parsePlaylist(json: JSONObject, serverUrl: String = ""): PlaylistPayload {
    val base = serverUrl.trimEnd('/')
    val arr = json.optJSONArray("items")
    val items = mutableListOf<PlaylistItem>()
    if (arr != null) {
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            val rawUrl = o.optString("url")
            val path = o.optString("path").ifBlank {
                runCatching {
                    val uri = java.net.URI(rawUrl)
                    buildString {
                        append(uri.rawPath ?: "")
                        if (!uri.rawQuery.isNullOrBlank()) append('?').append(uri.rawQuery)
                    }
                }.getOrDefault("")
            }
            val url = when {
                base.isNotBlank() && path.startsWith("/") -> base + path
                rawUrl.isNotBlank() -> rawUrl
                else -> path
            }
            items += PlaylistItem(
                id = o.getString("id"),
                mediaId = o.getString("mediaId"),
                type = o.getString("type"),
                mime = o.optString("mime"),
                durationMs = o.optLong("durationMs", 10_000L),
                url = url,
                filename = o.optString("filename"),
            )
        }
    }
    val orientationRaw = json.optString("orientation", "horizontal").lowercase()
    val orientation = if (orientationRaw == "vertical" || orientationRaw == "portrait") {
        "vertical"
    } else {
        "horizontal"
    }
    return PlaylistPayload(
        revision = json.optInt("revision"),
        playlistId = if (json.isNull("playlistId")) null else json.optString("playlistId"),
        playlistName = if (json.isNull("playlistName")) null else json.optString("playlistName"),
        orientation = orientation,
        items = items,
    )
}
