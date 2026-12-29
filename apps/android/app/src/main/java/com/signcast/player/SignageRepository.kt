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
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .build()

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
}

data class PairResult(
    val screenId: String,
    val name: String,
    val deviceToken: String,
)
