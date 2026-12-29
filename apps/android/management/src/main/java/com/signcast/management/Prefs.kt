package com.signcast.management

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore("altera_management")

data class SavedCredentials(
    val email: String = "",
    val password: String = "",
    val remember: Boolean = false,
)

class Prefs(private val context: Context) {
    private val hostKey = stringPreferencesKey("server_host")
    private val portKey = stringPreferencesKey("server_port")
    private val httpsKey = booleanPreferencesKey("server_https")
    private val emailKey = stringPreferencesKey("login_email")
    private val passwordKey = stringPreferencesKey("login_password")
    private val rememberKey = booleanPreferencesKey("login_remember")

    val serverEndpoint: Flow<ServerEndpoint> = context.dataStore.data.map { prefs ->
        ServerEndpoint(
            host = prefs[hostKey].orEmpty(),
            port = prefs[portKey].orEmpty(),
            useHttps = prefs[httpsKey] ?: false,
        )
    }

    val credentials: Flow<SavedCredentials> = context.dataStore.data.map { prefs ->
        val remember = prefs[rememberKey] ?: false
        SavedCredentials(
            email = if (remember) prefs[emailKey].orEmpty() else "",
            password = if (remember) prefs[passwordKey].orEmpty() else "",
            remember = remember,
        )
    }

    suspend fun saveServerEndpoint(endpoint: ServerEndpoint) {
        context.dataStore.edit {
            it[hostKey] = endpoint.host.trim()
            it[portKey] = endpoint.port.trim()
            it[httpsKey] = endpoint.useHttps
        }
    }

    suspend fun saveCredentials(email: String, password: String, remember: Boolean) {
        context.dataStore.edit {
            it[rememberKey] = remember
            if (remember) {
                it[emailKey] = email.trim()
                it[passwordKey] = password
            } else {
                it.remove(emailKey)
                it.remove(passwordKey)
            }
        }
    }
}
