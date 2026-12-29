package com.signcast.player

import android.util.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

class PlayerConnection(
    private val scope: CoroutineScope,
    private val onStatus: (String) -> Unit,
    private val onPlaylist: (JSONObject) -> Unit,
    private val onStop: () -> Unit = {},
    private val onConnectedChanged: (Boolean) -> Unit = {},
) {
    private val client = OkHttpClient.Builder()
        .pingInterval(20, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .build()

    private var socket: WebSocket? = null
    private var heartbeatJob: Job? = null
    private var reconnectJob: Job? = null
    private val shouldRun = AtomicBoolean(false)
    private var serverUrl: String = ""
    private var deviceToken: String = ""

    fun start(serverUrl: String, deviceToken: String) {
        this.serverUrl = serverUrl.trimEnd('/')
        this.deviceToken = deviceToken
        shouldRun.set(true)
        connect()
    }

    fun stop() {
        shouldRun.set(false)
        heartbeatJob?.cancel()
        reconnectJob?.cancel()
        socket?.close(1000, "stop")
        socket = null
        onConnectedChanged(false)
    }

    private fun connect() {
        if (!shouldRun.get()) return
        socket?.cancel()
        onConnectedChanged(false)
        onStatus("Connecting…")
        val wsUrl = serverUrl
            .replace("https://", "wss://")
            .replace("http://", "ws://") + "/ws"
        val req = Request.Builder().url(wsUrl).build()
        socket = client.newWebSocket(req, listener)
    }

    private val listener = object : WebSocketListener() {
        override fun onOpen(webSocket: WebSocket, response: Response) {
            onConnectedChanged(true)
            onStatus("Online")
            webSocket.send(
                JSONObject()
                    .put("type", "screen_hello")
                    .put("deviceToken", deviceToken)
                    .toString()
            )
            heartbeatJob?.cancel()
            heartbeatJob = scope.launch(Dispatchers.IO) {
                while (isActive && shouldRun.get()) {
                    delay(15_000)
                    webSocket.send(JSONObject().put("type", "heartbeat").toString())
                }
            }
        }

        override fun onMessage(webSocket: WebSocket, text: String) {
            val json = runCatching { JSONObject(text) }.getOrNull() ?: return
            when (json.optString("type")) {
                "playlist" -> onPlaylist(json)
                "stop" -> onStop()
                "error" -> onStatus(json.optString("error", "Server error"))
                "screen_ack" -> onStatus("Paired · ${json.optString("name")}")
            }
        }

        override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
            webSocket.close(code, reason)
        }

        override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
            scheduleReconnect("Disconnected")
        }

        override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
            Log.w("Signcast", "WS failure", t)
            scheduleReconnect("Reconnecting…")
        }
    }

    private fun scheduleReconnect(status: String) {
        if (!shouldRun.get()) return
        onConnectedChanged(false)
        onStatus(status)
        heartbeatJob?.cancel()
        reconnectJob?.cancel()
        reconnectJob = scope.launch {
            delay(3_000)
            if (shouldRun.get()) connect()
        }
    }
}
