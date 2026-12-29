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
    val items: List<PlaylistItem>,
)

fun parsePlaylist(json: JSONObject): PlaylistPayload {
    val arr = json.optJSONArray("items")
    val items = mutableListOf<PlaylistItem>()
    if (arr != null) {
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i)
            items += PlaylistItem(
                id = o.getString("id"),
                mediaId = o.getString("mediaId"),
                type = o.getString("type"),
                mime = o.optString("mime"),
                durationMs = o.optLong("durationMs", 10_000L),
                url = o.getString("url"),
                filename = o.optString("filename"),
            )
        }
    }
    return PlaylistPayload(
        revision = json.optInt("revision"),
        playlistId = if (json.isNull("playlistId")) null else json.optString("playlistId"),
        playlistName = if (json.isNull("playlistName")) null else json.optString("playlistName"),
        items = items,
    )
}
