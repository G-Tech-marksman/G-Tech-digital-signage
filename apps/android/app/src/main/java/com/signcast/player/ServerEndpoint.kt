package com.signcast.player

data class ServerEndpoint(
    val host: String,
    val port: String,
    val useHttps: Boolean = false,
) {
    fun toUrl(): String {
        val scheme = if (useHttps) "https" else "http"
        val cleanHost = host.trim().trimEnd('/')
        val cleanPort = port.trim().ifBlank { if (useHttps) "443" else "3000" }
        return "$scheme://$cleanHost:$cleanPort"
    }

    companion object {
        fun fromUrl(url: String): ServerEndpoint {
            val trimmed = url.trim()
            val useHttps = trimmed.startsWith("https://", ignoreCase = true)
            val withoutScheme = trimmed
                .removePrefix("https://")
                .removePrefix("http://")
                .removePrefix("HTTPS://")
                .removePrefix("HTTP://")
                .trimEnd('/')

            val hostPart: String
            val portPart: String
            if (withoutScheme.contains(":")) {
                val idx = withoutScheme.lastIndexOf(':')
                hostPart = withoutScheme.substring(0, idx)
                portPart = withoutScheme.substring(idx + 1).substringBefore('/').ifBlank {
                    if (useHttps) "443" else "3000"
                }
            } else {
                hostPart = withoutScheme.substringBefore('/')
                portPart = if (useHttps) "443" else "3000"
            }

            return ServerEndpoint(
                host = hostPart.trim(),
                port = portPart.filter { it.isDigit() },
                useHttps = useHttps,
            )
        }

        fun defaults(): ServerEndpoint {
            val configured = BuildConfig.DEFAULT_SERVER_URL.trim()
            return if (configured.isBlank()) {
                ServerEndpoint(host = "", port = "", useHttps = false)
            } else {
                fromUrl(configured)
            }
        }
    }
}
