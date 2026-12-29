package com.signcast.management

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.launch

data class MgmtUiState(
    val host: String = "",
    val port: String = "",
    val useHttps: Boolean = false,
    val browsing: Boolean = false,
    val browseUrl: String = "",
)

class ManagementViewModel(app: Application) : AndroidViewModel(app) {
    private val prefs = Prefs(app)
    private val _state = MutableStateFlow(MgmtUiState())
    val state: StateFlow<MgmtUiState> = _state

    init {
        viewModelScope.launch {
            prefs.serverEndpoint.collectLatest { endpoint ->
                _state.value = _state.value.copy(
                    host = endpoint.host,
                    port = endpoint.port,
                    useHttps = endpoint.useHttps,
                )
            }
        }
    }

    fun updateEndpoint(host: String, port: String, useHttps: Boolean) {
        viewModelScope.launch {
            prefs.saveServerEndpoint(ServerEndpoint(host, port, useHttps))
        }
    }

    fun openDashboard() {
        val endpoint = ServerEndpoint(
            host = _state.value.host,
            port = _state.value.port,
            useHttps = _state.value.useHttps,
        )
        if (endpoint.host.isBlank()) return
        _state.value = _state.value.copy(
            browsing = true,
            browseUrl = endpoint.dashboardUrl(),
        )
    }

    fun openLogin() {
        val endpoint = ServerEndpoint(
            host = _state.value.host,
            port = _state.value.port,
            useHttps = _state.value.useHttps,
        )
        if (endpoint.host.isBlank()) return
        _state.value = _state.value.copy(
            browsing = true,
            browseUrl = endpoint.loginUrl(),
        )
    }

    fun openAbout() {
        val endpoint = ServerEndpoint(
            host = _state.value.host,
            port = _state.value.port,
            useHttps = _state.value.useHttps,
        )
        if (endpoint.host.isBlank()) return
        _state.value = _state.value.copy(
            browsing = true,
            browseUrl = endpoint.aboutUrl(),
        )
    }

    fun closeBrowser() {
        _state.value = _state.value.copy(browsing = false)
    }
}
