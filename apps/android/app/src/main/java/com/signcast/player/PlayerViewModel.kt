package com.signcast.player

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import org.json.JSONObject

data class UiState(
    val serverHost: String = ServerEndpoint.defaults().host,
    val serverPort: String = ServerEndpoint.defaults().port,
    val useHttps: Boolean = false,
    val serverUrl: String = BuildConfig.DEFAULT_SERVER_URL,
    val deviceToken: String? = null,
    val screenName: String? = null,
    val status: String = "Idle",
    val pairing: Boolean = false,
    val error: String? = null,
    val playlist: PlaylistPayload? = null,
    val readyItems: List<PlaylistItem> = emptyList(),
    val availableUpdate: ApkUpdate? = null,
)

class PlayerViewModel(app: Application) : AndroidViewModel(app) {
    private val prefs = Prefs(app)
    private val repo = SignageRepository()
    private val cache = MediaCache(app)
    private val updates = UpdateChecker()

    private val _state = MutableStateFlow(UiState())
    val state: StateFlow<UiState> = _state

    private var connection: PlayerConnection? = null
    private var connectedKey: String? = null

    init {
        viewModelScope.launch {
            combine(prefs.serverEndpoint, prefs.deviceToken, prefs.screenName) { endpoint, token, name ->
                Triple(endpoint, token, name)
            }.collect { (endpoint, token, name) ->
                val url = endpoint.toUrl()
                _state.value = _state.value.copy(
                    serverHost = endpoint.host,
                    serverPort = endpoint.port,
                    useHttps = endpoint.useHttps,
                    serverUrl = url,
                    deviceToken = token,
                    screenName = name,
                )
                checkForUpdate(url)
                if (token != null) {
                    val key = "$url|$token"
                    if (connectedKey != key) {
                        connectedKey = key
                        restartConnection(url, token)
                        maybeLoadCachedPlaylist()
                    }
                } else {
                    connectedKey = null
                    connection?.stop()
                    connection = null
                }
            }
        }
    }

    fun checkForUpdate(serverUrl: String = _state.value.serverUrl) {
        viewModelScope.launch {
            val update = runCatching {
                updates.check(serverUrl, BuildConfig.VERSION_CODE)
            }.getOrNull()
            _state.value = _state.value.copy(availableUpdate = update)
        }
    }

    private suspend fun maybeLoadCachedPlaylist() {
        val json = prefs.lastPlaylistJson.first() ?: return
        runCatching {
            val payload = parsePlaylist(JSONObject(json))
            val ready = cache.ensureAll(payload.items)
            _state.value = _state.value.copy(playlist = payload, readyItems = ready)
        }
    }

    private fun restartConnection(serverUrl: String, token: String) {
        connection?.stop()
        connection = PlayerConnection(
            scope = viewModelScope,
            onStatus = { status ->
                _state.value = _state.value.copy(status = status)
            },
            onPlaylist = { json ->
                viewModelScope.launch {
                    prefs.saveLastPlaylist(json.toString())
                    val payload = parsePlaylist(json)
                    _state.value = _state.value.copy(
                        status = "Downloading media…",
                        playlist = payload,
                    )
                    val ready = runCatching { cache.ensureAll(payload.items) }
                        .onFailure {
                            _state.value = _state.value.copy(
                                status = "Download error",
                                error = it.message,
                            )
                        }
                        .getOrNull() ?: return@launch
                    _state.value = _state.value.copy(
                        readyItems = ready,
                        status = if (ready.isEmpty()) "Waiting for content" else "Playing",
                        error = null,
                    )
                }
            },
        ).also { it.start(serverUrl, token) }
    }

    fun updateServerEndpoint(endpoint: ServerEndpoint) {
        viewModelScope.launch { prefs.saveServerEndpoint(endpoint) }
    }

    fun pair(code: String) {
        viewModelScope.launch {
            _state.value = _state.value.copy(pairing = true, error = null)
            runCatching {
                val endpoint = ServerEndpoint(
                    host = _state.value.serverHost,
                    port = _state.value.serverPort,
                    useHttps = _state.value.useHttps,
                )
                prefs.saveServerEndpoint(endpoint)
                val url = endpoint.toUrl()
                val result = repo.pair(url, code, android.os.Build.MODEL)
                prefs.savePairing(result.deviceToken, result.name)
            }.onFailure {
                _state.value = _state.value.copy(error = it.message ?: "Pairing failed")
            }
            _state.value = _state.value.copy(pairing = false)
        }
    }

    fun unpair() {
        viewModelScope.launch {
            connection?.stop()
            connection = null
            connectedKey = null
            prefs.clearPairing()
            _state.value = _state.value.copy(
                deviceToken = null,
                screenName = null,
                playlist = null,
                readyItems = emptyList(),
                status = "Unpaired",
            )
        }
    }

    override fun onCleared() {
        connection?.stop()
        super.onCleared()
    }
}
