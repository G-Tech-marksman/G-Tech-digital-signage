package com.signcast.player

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.util.concurrent.TimeUnit

class SignageRepository {
    private val client = OkHttpClient.Builder()
        .connectTimeout(8, TimeUnit.SECONDS)
        .readTimeout(12, TimeUnit.SECONDS)
        .callTimeout(15, TimeUnit.SECONDS)
        .build()

    /** Returns true when the signage server responds (any HTTP status under network success). */
    suspend fun ping(serverUrl: String): Boolean =
        withContext(Dispatchers.IO) {
            val base = serverUrl.trimEnd('/')
            if (base.isBlank() || base.contains("://:")) return@withContext false
            val urls = listOf("$base/api/branding", "$base/login", base)
            for (url in urls) {
                val ok = runCatching {
                    val req = Request.Builder().url(url).get().header("Accept", "*/*").build()
                    client.newCall(req).execute().use { resp ->
                        // Any HTTP response means the host is reachable
                        resp.code in 100..599
                    }
                }.getOrDefault(false)
                if (ok) return@withContext true
            }
            false
        }

    suspend fun pair(serverUrl: String, code: String, deviceName: String): PairResult =
        withContext(Dispatchers.IO) {
            val body = JSONObject()
                .put("code", code.trim().uppercase())
                .put("deviceName", deviceName)
                .toString()
                .toRequestBody("application/json".toMediaType())
            val req = Request.Builder()
                .url("${serverUrl.trimEnd('/')}/api/device/pair")
                .post(body)
                .build()
            client.newCall(req).execute().use { resp ->
                val text = resp.body?.string().orEmpty()
                val json = runCatching { JSONObject(text) }.getOrNull()
                if (!resp.isSuccessful) {
                    error(json?.optString("error") ?: "Pairing failed (${resp.code})")
                }
                PairResult(
                    screenId = json!!.getString("screenId"),
                    name = json.getString("name"),
                    deviceToken = json.getString("deviceToken"),
                )
            }
        }

    suspend fun fetchPlaylist(serverUrl: String, deviceToken: String): JSONObject? =
        withContext(Dispatchers.IO) {
            val req = Request.Builder()
                .url("${serverUrl.trimEnd('/')}/api/device/playlist?token=${java.net.URLEncoder.encode(deviceToken, "UTF-8")}")
                .get()
                .build()
            client.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return@withContext null
                val text = resp.body?.string().orEmpty()
                runCatching { JSONObject(text) }.getOrNull()
            }
        }
}

data class PairResult(
    val screenId: String,
    val name: String,
    val deviceToken: String,
)
