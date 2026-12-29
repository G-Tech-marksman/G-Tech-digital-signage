package com.signcast.player

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import org.json.JSONObject

data class UiState(
    val serverHost: String = "",
    val serverPort: String = "",
    val useHttps: Boolean = false,
    val serverUrl: String = "",
    val deviceToken: String? = null,
    val screenName: String? = null,
    val status: String = "Idle",
    val pairing: Boolean = false,
    val error: String? = null,
    val playlist: PlaylistPayload? = null,
    val readyItems: List<PlaylistItem> = emptyList(),
    val stopped: Boolean = false,
    val connected: Boolean = false,
    val serverReachable: Boolean = false,
    val serverChecking: Boolean = false,
    val availableUpdate: ApkUpdate? = null,
    val updateChecking: Boolean = false,
    val updateBusy: Boolean = false,
    val updateProgress: Float? = null,
    val updateMessage: String? = null,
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
    private var reachabilityJob: Job? = null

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
                scheduleServerReachabilityCheck(endpoint)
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
                    _state.value = _state.value.copy(connected = false)
                }
            }
        }
    }

    fun checkServerConnection() {
        val endpoint = ServerEndpoint(
            host = _state.value.serverHost,
            port = _state.value.serverPort,
            useHttps = _state.value.useHttps,
        )
        scheduleServerReachabilityCheck(endpoint, immediate = true)
    }

    private fun scheduleServerReachabilityCheck(
        endpoint: ServerEndpoint,
        immediate: Boolean = false,
    ) {
        reachabilityJob?.cancel()
        if (endpoint.host.isBlank()) {
            _state.value = _state.value.copy(
                serverReachable = false,
                serverChecking = false,
            )
            return
        }
        reachabilityJob = viewModelScope.launch {
            if (!immediate) delay(450)
            _state.value = _state.value.copy(serverChecking = true)
            val ok = runCatching { repo.ping(endpoint.toUrl()) }.getOrDefault(false)
            _state.value = _state.value.copy(
                serverReachable = ok,
                serverChecking = false,
            )
        }
    }

    fun checkForUpdate(serverUrl: String = _state.value.serverUrl, manual: Boolean = false) {
        viewModelScope.launch {
            if (_state.value.serverHost.isBlank()) {
                _state.value = _state.value.copy(
                    availableUpdate = null,
                    updateChecking = false,
                    updateMessage = if (manual) "Enter server IP/port first" else null,
                )
                return@launch
            }
            if (manual) {
                _state.value = _state.value.copy(
                    updateChecking = true,
                    updateMessage = "Checking server for APK…",
                    error = null,
                )
            }
            val previousMessage = _state.value.updateMessage
            val update = runCatching {
                updates.check(serverUrl, BuildConfig.VERSION_CODE)
            }.getOrNull()
            _state.value = _state.value.copy(
                availableUpdate = update,
                updateChecking = false,
                updateMessage = when {
                    !manual -> previousMessage
                    update != null -> "Update found: v${update.versionName}"
                    else -> "You are on the latest version"
                },
            )
        }
    }

    fun installAvailableUpdate() {
        val update = _state.value.availableUpdate ?: return
        if (_state.value.updateBusy) return
        val app = getApplication<Application>()

        if (!UpdateChecker.canInstallPackages(app)) {
            _state.value = _state.value.copy(
                updateMessage = "Allow install from this app, then tap Install again",
            )
            UpdateChecker.openInstallPermissionSettings(app)
            return
        }

        viewModelScope.launch {
            _state.value = _state.value.copy(
                updateBusy = true,
                updateProgress = 0f,
                updateMessage = "Downloading update…",
                error = null,
            )
            runCatching {
                val apk = updates.download(app, update) { progress ->
                    _state.value = _state.value.copy(
                        updateProgress = if (progress < 0f) null else progress,
                        updateMessage = if (progress < 0f) {
                            "Downloading update…"
                        } else {
                            "Downloading… ${(progress * 100).toInt()}%"
                        },
                    )
                }
                _state.value = _state.value.copy(
                    updateProgress = 1f,
                    updateMessage = "Opening installer…",
                )
                UpdateChecker.installApk(app, apk)
                _state.value = _state.value.copy(
                    updateBusy = false,
                    updateMessage = "Confirm install in the system prompt",
                )
            }.onFailure {
                _state.value = _state.value.copy(
                    updateBusy = false,
                    updateProgress = null,
                    updateMessage = null,
                    error = it.message ?: "Update failed",
                )
            }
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
                        stopped = false,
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
                        stopped = false,
                        status = if (ready.isEmpty()) "Waiting for content" else "Playing",
                        error = null,
                    )
                }
            },
            onStop = { stopPlayback() },
            onConnectedChanged = { connected ->
                _state.value = _state.value.copy(connected = connected)
            },
        ).also { it.start(serverUrl, token) }
    }

    fun stopPlayback() {
        viewModelScope.launch {
            prefs.clearLastPlaylist()
            _state.value = _state.value.copy(
                playlist = null,
                readyItems = emptyList(),
                stopped = true,
                status = "Stopped",
                error = null,
            )
        }
    }

    fun updateServerEndpoint(endpoint: ServerEndpoint) {
        viewModelScope.launch { prefs.saveServerEndpoint(endpoint) }
    }

    fun pair(code: String) {
        viewModelScope.launch {
            if (!_state.value.serverReachable) {
                _state.value = _state.value.copy(error = "Connect to the server before pairing")
                checkServerConnection()
                return@launch
            }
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
                _state.value = _state.value.copy(
                    error = it.message ?: "Pairing failed",
                    serverReachable = false,
                )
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
            prefs.clearLastPlaylist()
            _state.value = _state.value.copy(
                deviceToken = null,
                screenName = null,
                playlist = null,
                readyItems = emptyList(),
                stopped = false,
                connected = false,
                status = "Unpaired",
            )
            checkServerConnection()
        }
    }

    override fun onCleared() {
        connection?.stop()
        super.onCleared()
    }
}
