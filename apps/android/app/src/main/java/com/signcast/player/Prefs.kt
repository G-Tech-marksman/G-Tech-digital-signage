package com.signcast.player

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore("signcast")

class Prefs(private val context: Context) {
    private val serverHostKey = stringPreferencesKey("server_host")
    private val serverPortKey = stringPreferencesKey("server_port")
    private val serverHttpsKey = booleanPreferencesKey("server_https")
    private val serverUrlKey = stringPreferencesKey("server_url") // legacy
    private val deviceTokenKey = stringPreferencesKey("device_token")
    private val screenNameKey = stringPreferencesKey("screen_name")
    private val lastPlaylistKey = stringPreferencesKey("last_playlist_json")

    val serverEndpoint: Flow<ServerEndpoint> = context.dataStore.data.map { prefs ->
        val legacy = prefs[serverUrlKey]
        val host = prefs[serverHostKey]
        val port = prefs[serverPortKey]
        val https = prefs[serverHttpsKey] ?: false
        val empty = ServerEndpoint.defaults()

        when {
            // Drop old emulator default so fields start blank after upgrade
            host == "10.0.2.2" || legacy == "http://10.0.2.2:80" || legacy == "http://10.0.2.2:3000" -> empty
            host != null -> ServerEndpoint(
                host = host,
                port = port.orEmpty(),
                useHttps = https,
            )
            !legacy.isNullOrBlank() -> ServerEndpoint.fromUrl(legacy)
            else -> empty
        }
    }

    val serverUrl: Flow<String> = serverEndpoint.map { it.toUrl() }

    val deviceToken: Flow<String?> = context.dataStore.data.map { it[deviceTokenKey] }
    val screenName: Flow<String?> = context.dataStore.data.map { it[screenNameKey] }
    val lastPlaylistJson: Flow<String?> = context.dataStore.data.map { it[lastPlaylistKey] }

    suspend fun saveServerEndpoint(endpoint: ServerEndpoint) {
        context.dataStore.edit {
            it[serverHostKey] = endpoint.host.trim()
            it[serverPortKey] = endpoint.port.trim()
            it[serverHttpsKey] = endpoint.useHttps
            it[serverUrlKey] = endpoint.toUrl()
        }
    }

    suspend fun saveServerUrl(url: String) {
        saveServerEndpoint(ServerEndpoint.fromUrl(url))
    }

    suspend fun savePairing(token: String, name: String) {
        context.dataStore.edit {
            it[deviceTokenKey] = token
            it[screenNameKey] = name
        }
    }

    suspend fun clearPairing() {
        context.dataStore.edit {
            it.remove(deviceTokenKey)
            it.remove(screenNameKey)
        }
    }

    suspend fun saveLastPlaylist(json: String) {
        context.dataStore.edit { it[lastPlaylistKey] = json }
    }

    suspend fun clearLastPlaylist() {
        context.dataStore.edit { it.remove(lastPlaylistKey) }
    }
}
