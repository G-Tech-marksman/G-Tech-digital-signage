package com.signcast.management

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch

data class MgmtUiState(
    val host: String = "",
    val port: String = "",
    val useHttps: Boolean = false,
    val email: String = "",
    val password: String = "",
    val rememberLogin: Boolean = false,
    val browsing: Boolean = false,
    val browseUrl: String = "",
)

class ManagementViewModel(app: Application) : AndroidViewModel(app) {
    private val prefs = Prefs(app)
    private val _state = MutableStateFlow(MgmtUiState())
    val state: StateFlow<MgmtUiState> = _state

    init {
        viewModelScope.launch {
            combine(prefs.serverEndpoint, prefs.credentials) { endpoint, creds ->
                endpoint to creds
            }.collectLatest { (endpoint, creds) ->
                _state.value = _state.value.copy(
                    host = endpoint.host,
                    port = endpoint.port,
                    useHttps = endpoint.useHttps,
                    email = creds.email,
                    password = creds.password,
                    rememberLogin = creds.remember,
                )
            }
        }
    }

    fun updateEndpoint(host: String, port: String, useHttps: Boolean) {
        viewModelScope.launch {
            prefs.saveServerEndpoint(ServerEndpoint(host, port, useHttps))
        }
    }

    fun updateCredentials(email: String, password: String, remember: Boolean) {
        viewModelScope.launch {
            prefs.saveCredentials(email, password, remember)
            _state.value = _state.value.copy(
                email = if (remember) email else email,
                password = if (remember) password else password,
                rememberLogin = remember,
            )
        }
    }

    fun openDashboard() {
        val endpoint = currentEndpoint() ?: return
        _state.value = _state.value.copy(
            browsing = true,
            browseUrl = endpoint.dashboardUrl(),
        )
    }

    fun openLogin() {
        val endpoint = currentEndpoint() ?: return
        _state.value = _state.value.copy(
            browsing = true,
            browseUrl = endpoint.loginUrl(),
        )
    }

    fun openAbout() {
        val endpoint = currentEndpoint() ?: return
        _state.value = _state.value.copy(
            browsing = true,
            browseUrl = endpoint.aboutUrl(),
        )
    }

    fun closeBrowser() {
        _state.value = _state.value.copy(browsing = false)
    }

    private fun currentEndpoint(): ServerEndpoint? {
        val endpoint = ServerEndpoint(
            host = _state.value.host,
            port = _state.value.port,
            useHttps = _state.value.useHttps,
        )
        return endpoint.takeIf { it.host.isNotBlank() }
    }
}
