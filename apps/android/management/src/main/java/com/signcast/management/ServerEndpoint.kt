package com.signcast.management

data class ServerEndpoint(
    val host: String,
    val port: String,
    val useHttps: Boolean = false,
) {
    fun toUrl(): String {
        val scheme = if (useHttps) "https" else "http"
        val cleanHost = host.trim().trimEnd('/')
        val cleanPort = port.trim().ifBlank { if (useHttps) "443" else "80" }
        return "$scheme://$cleanHost:$cleanPort"
    }

    fun dashboardUrl(): String = "${toUrl().trimEnd('/')}/dashboard"
    fun loginUrl(): String = "${toUrl().trimEnd('/')}/login"
    fun aboutUrl(): String = "${toUrl().trimEnd('/')}/dashboard/about"
}
