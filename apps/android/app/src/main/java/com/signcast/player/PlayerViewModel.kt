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
    val orientation: String = "horizontal",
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
    private var playlistPollJob: Job? = null
    private var applyingRevision: Int = -1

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
                        // Restore cached playlist first so playback continues while WS connects.
                        maybeLoadCachedPlaylist()
                        restartConnection(url, token)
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
        if (_state.value.stopped) return
        val json = prefs.lastPlaylistJson.first() ?: return
        runCatching {
            val payload = parsePlaylist(JSONObject(json), _state.value.serverUrl)
            // Offline-safe: only use files already on disk (no network download).
            val ready = cache.ensureAll(payload.items, allowDownload = false)
            if (ready.isEmpty()) return@runCatching
            applyingRevision = payload.revision
            _state.value = _state.value.copy(
                playlist = payload,
                readyItems = ready,
                orientation = payload.orientation,
                stopped = false,
                status = if (_state.value.connected) "Playing" else "Playing (offline cache)",
                error = null,
            )
        }
    }

    private fun applyPlaylistJson(json: JSONObject) {
        viewModelScope.launch {
            val revision = json.optInt("revision", -1)
            val incomingOrientation = parsePlaylist(json, _state.value.serverUrl).orientation
            if (
                revision >= 0 &&
                revision == applyingRevision &&
                _state.value.readyItems.isNotEmpty() &&
                incomingOrientation == _state.value.orientation
            ) {
                return@launch
            }
            applyingRevision = revision
            prefs.saveLastPlaylist(json.toString())
            val payload = parsePlaylist(json, _state.value.serverUrl)
            if (payload.items.isEmpty()) {
                _state.value = _state.value.copy(
                    playlist = payload,
                    readyItems = emptyList(),
                    orientation = payload.orientation,
                    stopped = false,
                    status = "Waiting for content",
                    error = null,
                )
                return@launch
            }
            _state.value = _state.value.copy(
                status = "Downloading media…",
                playlist = payload,
                orientation = payload.orientation,
                stopped = false,
            )
            val ready = runCatching { cache.ensureAll(payload.items, allowDownload = true) }
                .onFailure {
                    // Keep currently playing cache if a download fails mid-update.
                    val fallback = cache.cachedOnly(payload.items).ifEmpty { _state.value.readyItems }
                    if (fallback.isNotEmpty()) {
                        _state.value = _state.value.copy(
                            readyItems = fallback,
                            orientation = payload.orientation,
                            stopped = false,
                            status = "Playing (cached)",
                            error = it.message,
                        )
                    } else {
                        _state.value = _state.value.copy(
                            status = "Download error",
                            error = it.message,
                        )
                    }
                }
                .getOrNull() ?: return@launch
            if (ready.isEmpty()) {
                val fallback = _state.value.readyItems
                _state.value = _state.value.copy(
                    readyItems = fallback,
                    orientation = payload.orientation,
                    stopped = false,
                    status = if (fallback.isNotEmpty()) "Playing (cached)" else "Waiting for content",
                    error = null,
                )
                return@launch
            }
            _state.value = _state.value.copy(
                readyItems = ready,
                orientation = payload.orientation,
                stopped = false,
                status = "Playing",
                error = null,
            )
        }
    }

    private fun startPlaylistPolling(serverUrl: String, token: String) {
        playlistPollJob?.cancel()
        playlistPollJob = viewModelScope.launch {
            // Catch missed WebSocket pushes (and empty → filled playlists).
            while (true) {
                delay(8_000)
                if (_state.value.stopped) continue
                val json = runCatching { repo.fetchPlaylist(serverUrl, token) }.getOrNull() ?: continue
                val revision = json.optInt("revision", -1)
                val itemCount = json.optJSONArray("items")?.length() ?: 0
                val current = _state.value.playlist
                val orientationRaw = json.optString("orientation", "horizontal").lowercase()
                val orientation = if (orientationRaw == "vertical" || orientationRaw == "portrait") {
                    "vertical"
                } else {
                    "horizontal"
                }
                val needsApply =
                    revision != applyingRevision ||
                        (itemCount > 0 && _state.value.readyItems.isEmpty()) ||
                        (current != null && itemCount != current.items.size) ||
                        orientation != _state.value.orientation
                if (needsApply) applyPlaylistJson(json)
            }
        }
    }

    private fun restartConnection(serverUrl: String, token: String) {
        connection?.stop()
        playlistPollJob?.cancel()
        connection = PlayerConnection(
            scope = viewModelScope,
            onStatus = { status ->
                val playingCached = _state.value.readyItems.isNotEmpty() && !_state.value.stopped
                // Keep playback status meaningful while reconnecting in the background.
                val nextStatus = when {
                    playingCached && (
                        status.startsWith("Connecting") ||
                            status.startsWith("Reconnecting") ||
                            status == "Disconnected"
                        ) -> "Playing (offline cache)"
                    else -> status
                }
                _state.value = _state.value.copy(status = nextStatus)
            },
            onPlaylist = { json -> applyPlaylistJson(json) },
            onStop = { stopPlayback() },
            onConnectedChanged = { connected ->
                val cur = _state.value
                _state.value = cur.copy(
                    connected = connected,
                    status = when {
                        !connected && cur.readyItems.isNotEmpty() && !cur.stopped ->
                            "Playing (offline cache)"
                        connected && cur.readyItems.isNotEmpty() && !cur.stopped &&
                            cur.status.contains("offline", ignoreCase = true) ->
                            "Playing"
                        else -> cur.status
                    },
                )
                if (!connected && cur.readyItems.isEmpty() && !cur.stopped) {
                    viewModelScope.launch { maybeLoadCachedPlaylist() }
                }
            },
        ).also { it.start(serverUrl, token) }
        startPlaylistPolling(serverUrl, token)
    }

    fun stopPlayback() {
        viewModelScope.launch {
            applyingRevision = -1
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

    /**
     * After reboot / cold start: play from disk cache immediately (no user tap), then keep
     * reconnecting via the existing WebSocket + poll loop. Does not clear cache.
     */
    fun onBootOrColdStartResume() {
        viewModelScope.launch {
            val token = _state.value.deviceToken ?: return@launch
            _state.value = _state.value.copy(stopped = false, error = null)
            if (_state.value.readyItems.isEmpty()) {
                maybeLoadCachedPlaylist()
            }
            val url = _state.value.serverUrl
            if (url.isBlank()) return@launch
            val key = "$url|$token"
            if (connectedKey != key) {
                connectedKey = key
                restartConnection(url, token)
            } else if (_state.value.readyItems.isEmpty()) {
                // Already connecting; still try cache once more if UI came up first.
                maybeLoadCachedPlaylist()
            }
        }
    }

    /** Resume after a local stop: prefer server playlist, else last offline cache. */
    fun startPlayback() {
        viewModelScope.launch {
            val token = _state.value.deviceToken
            val serverUrl = _state.value.serverUrl
            if (token.isNullOrBlank() || serverUrl.isBlank()) {
                _state.value = _state.value.copy(error = "Pair the device before starting playback")
                return@launch
            }
            _state.value = _state.value.copy(
                stopped = false,
                status = "Starting…",
                error = null,
            )
            val json = runCatching { repo.fetchPlaylist(serverUrl, token) }.getOrNull()
            if (json != null) {
                applyPlaylistJson(json)
                return@launch
            }
            // Server unreachable: resume from last cached playlist/media if available.
            maybeLoadCachedPlaylist()
            if (_state.value.readyItems.isEmpty()) {
                _state.value = _state.value.copy(
                    status = "Waiting for content",
                    error = "Could not load playlist from server or cache",
                )
            }
        }
    }

    fun updateServerEndpoint(endpoint: ServerEndpoint) {
        viewModelScope.launch { prefs.saveServerEndpoint(endpoint) }
    }

    fun pair(code: String) {
        viewModelScope.launch {
            val trimmed = code.trim()
            // Explicit submit only (Pair button / IME Done). Do not call from code-entry.
            if (trimmed.length < 4) {
                _state.value = _state.value.copy(error = "Enter a pairing code, then tap Pair")
                return@launch
            }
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
                val result = repo.pair(url, trimmed, android.os.Build.MODEL)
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
            playlistPollJob?.cancel()
            playlistPollJob = null
            applyingRevision = -1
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
        playlistPollJob?.cancel()
        connection?.stop()
        super.onCleared()
    }
}
