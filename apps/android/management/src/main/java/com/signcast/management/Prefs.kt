package com.signcast.management

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore("altera_management")

class Prefs(private val context: Context) {
    private val hostKey = stringPreferencesKey("server_host")
    private val portKey = stringPreferencesKey("server_port")
    private val httpsKey = booleanPreferencesKey("server_https")

    val serverEndpoint: Flow<ServerEndpoint> = context.dataStore.data.map { prefs ->
        ServerEndpoint(
            host = prefs[hostKey].orEmpty(),
            port = prefs[portKey].orEmpty(),
            useHttps = prefs[httpsKey] ?: false,
        )
    }

    suspend fun saveServerEndpoint(endpoint: ServerEndpoint) {
        context.dataStore.edit {
            it[hostKey] = endpoint.host.trim()
            it[portKey] = endpoint.port.trim()
            it[httpsKey] = endpoint.useHttps
        }
    }
}
