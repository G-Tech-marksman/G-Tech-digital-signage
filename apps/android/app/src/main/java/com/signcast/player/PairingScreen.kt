package com.signcast.player

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Bg = Color(0xFF07111F)
private val Accent = Color(0xFF2D9CDB)
private val Muted = Color(0xFF8AA6BF)

private const val ABOUT_BUILT_BY = "Rami Ghabboun"
private const val ABOUT_PHONE = "+972 546836467"
private const val ABOUT_PHONE_TEL = "tel:+972546836467"

private enum class SettingsTab { Connection, Update, About }

@Composable
fun PairingScreen(
    state: UiState,
    onServerEndpointChange: (ServerEndpoint) -> Unit,
    onPair: (String) -> Unit,
    onUnpair: () -> Unit,
    onStopPlaying: (() -> Unit)? = null,
    onStartPlaying: (() -> Unit)? = null,
    onCheckServer: (() -> Unit)? = null,
    onCheckUpdate: (() -> Unit)? = null,
    onInstallUpdate: (() -> Unit)? = null,
) {
    var tab by remember { mutableStateOf(SettingsTab.Connection) }
    var code by remember { mutableStateOf("") }
    var host by remember(state.serverHost) { mutableStateOf(state.serverHost) }
    var port by remember(state.serverPort) { mutableStateOf(state.serverPort) }
    var useHttps by remember(state.useHttps) { mutableStateOf(state.useHttps) }

    fun publishEndpoint(nextHost: String = host, nextPort: String = port, nextHttps: Boolean = useHttps) {
        onServerEndpointChange(
            ServerEndpoint(
                host = nextHost,
                port = nextPort,
                useHttps = nextHttps,
            )
        )
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(listOf(Color(0xFF0C1A2E), Bg, Color(0xFF091525)))
            )
            .padding(horizontal = 24.dp, vertical = 20.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = "Altera Corp",
            color = Color.White,
            fontSize = 32.sp,
            fontWeight = FontWeight.Bold,
        )
        Text(
            text = "Digital Signage",
            color = Accent,
            fontSize = 20.sp,
            fontWeight = FontWeight.SemiBold,
        )
        Text(
            text = if (state.deviceToken == null) {
                "Enter pairing code from the dashboard, then tap Pair"
            } else {
                state.status
            },
            color = Muted,
            fontSize = 15.sp,
            modifier = Modifier.padding(top = 6.dp, bottom = 16.dp),
        )

        Row(
            modifier = Modifier
                .widthIn(max = 520.dp)
                .fillMaxWidth()
                .background(Color(0x331A2838), RoundedCornerShape(12.dp))
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            TabChip(
                label = "Connection",
                selected = tab == SettingsTab.Connection,
                modifier = Modifier.weight(1f),
                onClick = { tab = SettingsTab.Connection },
            )
            TabChip(
                label = "Update",
                selected = tab == SettingsTab.Update,
                modifier = Modifier.weight(1f),
                onClick = { tab = SettingsTab.Update },
            )
            TabChip(
                label = "About",
                selected = tab == SettingsTab.About,
                modifier = Modifier.weight(1f),
                onClick = { tab = SettingsTab.About },
            )
        }

        Spacer(Modifier.height(14.dp))

        Column(
            modifier = Modifier
                .widthIn(max = 520.dp)
                .fillMaxWidth()
                .weight(1f, fill = false)
                .background(Color(0xF21A2822), RoundedCornerShape(18.dp))
                .padding(22.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            when (tab) {
                SettingsTab.Connection -> ConnectionTab(
                    state = state,
                    code = code,
                    host = host,
                    port = port,
                    useHttps = useHttps,
                    onCodeChange = { code = it },
                    onHostChange = {
                        host = it
                        publishEndpoint(nextHost = it)
                    },
                    onPortChange = {
                        port = it
                        publishEndpoint(nextPort = it)
                    },
                    onHttpsChange = {
                        useHttps = it
                        publishEndpoint(nextHttps = it)
                    },
                    onPublish = { publishEndpoint() },
                    onPair = { onPair(code) },
                    onUnpair = onUnpair,
                    onStopPlaying = onStopPlaying,
                    onStartPlaying = onStartPlaying,
                    onCheckServer = onCheckServer,
                )
                SettingsTab.Update -> UpdateTab(
                    state = state,
                    hostBlank = host.isBlank(),
                    onCheckUpdate = {
                        publishEndpoint()
                        onCheckUpdate?.invoke()
                    },
                    onInstallUpdate = onInstallUpdate,
                )
                SettingsTab.About -> AboutTab()
            }

            state.error?.let {
                Text(it, color = Color(0xFFFFB4B4))
            }
        }
    }
}

@Composable
private fun TabChip(
    label: String,
    selected: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(if (selected) Accent else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(vertical = 10.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = label,
            color = if (selected) Color(0xFF061018) else Muted,
            fontWeight = FontWeight.Bold,
            fontSize = 14.sp,
        )
    }
}

@Composable
private fun ConnectionTab(
    state: UiState,
    code: String,
    host: String,
    port: String,
    useHttps: Boolean,
    onCodeChange: (String) -> Unit,
    onHostChange: (String) -> Unit,
    onPortChange: (String) -> Unit,
    onHttpsChange: (Boolean) -> Unit,
    onPublish: () -> Unit,
    onPair: () -> Unit,
    onUnpair: () -> Unit,
    onStopPlaying: (() -> Unit)?,
    onStartPlaying: (() -> Unit)?,
    onCheckServer: (() -> Unit)?,
) {
    Text("Server connection", color = Color.White, fontWeight = FontWeight.SemiBold)

    OutlinedTextField(
        value = host,
        onValueChange = {
            onHostChange(it.filter { ch -> ch.isLetterOrDigit() || ch == '.' || ch == '-' || ch == '_' })
        },
        label = { Text("IP address / hostname") },
        placeholder = { Text("192.168.1.10") },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
        modifier = Modifier.fillMaxWidth(),
        colors = fieldColors(),
    )

    OutlinedTextField(
        value = port,
        onValueChange = {
            onPortChange(it.filter { ch -> ch.isDigit() }.take(5))
        },
        label = { Text("Port") },
        placeholder = { Text("3000") },
        singleLine = true,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        modifier = Modifier.fillMaxWidth(),
        colors = fieldColors(),
    )

    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
        modifier = Modifier.fillMaxWidth(),
    ) {
        Text("Use HTTPS", color = Muted)
        Switch(
            checked = useHttps,
            onCheckedChange = onHttpsChange,
            colors = SwitchDefaults.colors(
                checkedThumbColor = Color(0xFF061018),
                checkedTrackColor = Accent,
            ),
        )
    }

    if (host.isNotBlank()) {
        Text(
            text = ServerEndpoint(host, port, useHttps).toUrl(),
            color = Muted,
            fontSize = 13.sp,
        )
    }

    ConnectionStatusRow(
        checking = state.serverChecking,
        reachable = state.serverReachable,
        pairedConnected = state.deviceToken != null && state.connected,
        hasHost = host.isNotBlank(),
    )
    Button(
        onClick = {
            onPublish()
            onCheckServer?.invoke()
        },
        enabled = host.isNotBlank() && !state.serverChecking,
        modifier = Modifier.fillMaxWidth().height(44.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = Color(0xFF1B3350),
            contentColor = Color.White,
        ),
    ) {
        Text(
            text = if (state.serverChecking) "Checking server…" else "Check connection",
            fontWeight = FontWeight.Bold,
        )
    }

    if (state.deviceToken == null) {
        // Pairing is explicit only: typing the code never submits. Apply via Pair
        // button (or keyboard Done when the same enable rules pass). Shared by
        // standard + T982 flavors — there is no separate T982 pairing UI.
        val canPair = state.serverReachable &&
            code.length >= 4 &&
            host.isNotBlank() &&
            port.isNotBlank() &&
            !state.pairing
        val keyboard = LocalSoftwareKeyboardController.current
        fun applyPair() {
            if (!canPair) return
            keyboard?.hide()
            onPublish()
            onPair()
        }
        OutlinedTextField(
            value = code,
            onValueChange = { onCodeChange(it.uppercase().take(8)) },
            label = { Text("Pairing code") },
            enabled = state.serverReachable,
            singleLine = true,
            keyboardOptions = KeyboardOptions(
                capitalization = KeyboardCapitalization.Characters,
                imeAction = ImeAction.Done,
            ),
            keyboardActions = KeyboardActions(onDone = { applyPair() }),
            modifier = Modifier.fillMaxWidth(),
            colors = fieldColors(),
        )
        if (!state.serverReachable) {
            Text(
                text = "Connect to the server first, then enter the pairing code",
                color = Color(0xFFFFB4B4),
                fontSize = 13.sp,
            )
        } else {
            Text(
                text = "Enter the code, then tap Pair to apply",
                color = Muted,
                fontSize = 13.sp,
            )
        }
        Button(
            onClick = { applyPair() },
            enabled = canPair,
            modifier = Modifier.fillMaxWidth().height(52.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Accent, contentColor = Color(0xFF061018)),
        ) {
            Text(if (state.pairing) "Pairing…" else "Pair", fontWeight = FontWeight.Bold)
        }
    } else {
        Text("Screen: ${state.screenName ?: "Player"}", color = Color.White)
        Text(
            text = when {
                state.stopped -> "Playback stopped"
                state.readyItems.isNotEmpty() -> "Playing · ${state.status}"
                else -> "Waiting for content push…"
            },
            color = Muted,
        )
        Spacer(Modifier.height(4.dp))
        if (state.stopped) {
            Button(
                onClick = { onStartPlaying?.invoke() },
                modifier = Modifier.fillMaxWidth().height(48.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = Accent,
                    contentColor = Color(0xFF061018),
                ),
            ) {
                Text("Start playing", fontWeight = FontWeight.Bold)
            }
        } else if (state.readyItems.isNotEmpty() || state.playlist != null) {
            Button(
                onClick = { onStopPlaying?.invoke() },
                modifier = Modifier.fillMaxWidth().height(48.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = Color(0xFF5C2B2B),
                    contentColor = Color.White,
                ),
            ) {
                Text("Stop playing", fontWeight = FontWeight.Bold)
            }
        }
        Button(
            onClick = onPublish,
            modifier = Modifier.fillMaxWidth().height(48.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Accent, contentColor = Color(0xFF061018)),
        ) {
            Text("Save & reconnect", fontWeight = FontWeight.Bold)
        }
        TextButton(onClick = onUnpair) {
            Text("Unpair", color = Color(0xFFFFB4B4))
        }
    }
}

@Composable
private fun UpdateTab(
    state: UiState,
    hostBlank: Boolean,
    onCheckUpdate: () -> Unit,
    onInstallUpdate: (() -> Unit)?,
) {
    Text("App update", color = Color.White, fontWeight = FontWeight.SemiBold)
    Text(
        text = "Installed v${BuildConfig.VERSION_NAME} (code ${BuildConfig.VERSION_CODE})",
        color = Muted,
        fontSize = 13.sp,
    )

    Button(
        onClick = onCheckUpdate,
        enabled = !state.updateBusy && !state.updateChecking && !hostBlank,
        modifier = Modifier.fillMaxWidth().height(48.dp),
        colors = ButtonDefaults.buttonColors(
            containerColor = Color(0xFF1B3350),
            contentColor = Color.White,
        ),
    ) {
        Text(
            text = if (state.updateChecking) "Checking…" else "Check for update",
            fontWeight = FontWeight.Bold,
        )
    }

    if (hostBlank) {
        Text(
            text = "Set server IP/port in the Connection tab first",
            color = Color(0xFFFFB4B4),
            fontSize = 13.sp,
        )
    }

    state.updateMessage?.let { msg ->
        Text(msg, color = Muted, fontSize = 13.sp)
    }

    state.availableUpdate?.let { update ->
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0x331B3350), RoundedCornerShape(12.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(
                text = "Update confirmed",
                color = Color(0xFF3ECF8E),
                fontWeight = FontWeight.Bold,
            )
            Text(
                text = "v${update.versionName} (code ${update.versionCode})",
                color = Accent,
                fontWeight = FontWeight.SemiBold,
            )
            if (update.notes.isNotBlank()) {
                Text(update.notes, color = Muted, fontSize = 13.sp)
            }
            Text(
                text = "Download and install this update in-app.",
                color = Muted,
                fontSize = 13.sp,
            )
        }

        if (state.updateBusy || state.updateProgress != null) {
            val progress = state.updateProgress
            Text(
                text = when {
                    progress == null -> "Downloading…"
                    progress >= 1f -> "Opening installer…"
                    else -> "Downloading… ${(progress * 100).toInt()}%"
                },
                color = Accent,
                fontSize = 13.sp,
                fontWeight = FontWeight.SemiBold,
            )
            if (progress != null && progress in 0f..1f) {
                LinearProgressIndicator(
                    progress = { progress },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(10.dp)
                        .clip(RoundedCornerShape(999.dp)),
                    color = Accent,
                    trackColor = Color(0x331A2822),
                )
            } else {
                LinearProgressIndicator(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(10.dp)
                        .clip(RoundedCornerShape(999.dp)),
                    color = Accent,
                    trackColor = Color(0x331A2822),
                )
            }
        }

        Button(
            onClick = { onInstallUpdate?.invoke() },
            enabled = !state.updateBusy,
            modifier = Modifier.fillMaxWidth().height(52.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Accent, contentColor = Color(0xFF061018)),
        ) {
            Text(
                text = when {
                    state.updateBusy -> "Downloading & installing…"
                    else -> "Download & install"
                },
                fontWeight = FontWeight.Bold,
            )
        }
    }
}

@Composable
private fun AboutTab() {
    val uriHandler = LocalUriHandler.current
    Text("About", color = Color.White, fontWeight = FontWeight.SemiBold)
    Text(
        text = "Altera Corp Digital Signage",
        color = Muted,
        fontSize = 13.sp,
    )
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Built by", color = Muted, fontSize = 13.sp)
        Text(
            text = ABOUT_BUILT_BY,
            color = Color.White,
            fontSize = 18.sp,
            fontWeight = FontWeight.Bold,
        )
        Text("Phone", color = Muted, fontSize = 13.sp)
        Text(
            text = ABOUT_PHONE,
            color = Accent,
            fontSize = 17.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.clickable { uriHandler.openUri(ABOUT_PHONE_TEL) },
        )
    }
}

@Composable
private fun ConnectionStatusRow(
    checking: Boolean,
    reachable: Boolean,
    pairedConnected: Boolean,
    hasHost: Boolean,
) {
    val (label, color) = when {
        !hasHost -> "Enter server IP and port" to Muted
        checking -> "Checking server…" to Color(0xFFE0B12A)
        pairedConnected -> "Connected to server" to Color(0xFF3ECF8E)
        reachable -> "Connected to server" to Color(0xFF3ECF8E)
        else -> "Not connected to server" to Color(0xFFFF8A8A)
    }
    Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        modifier = Modifier.fillMaxWidth(),
    ) {
        Box(
            modifier = Modifier
                .size(10.dp)
                .background(color, CircleShape),
        )
        Text(label, color = color, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
    }
}

@Composable
private fun fieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = Accent,
    unfocusedBorderColor = Color(0x338AA396),
    focusedLabelColor = Accent,
    unfocusedLabelColor = Muted,
    cursorColor = Accent,
    focusedTextColor = Color.White,
    unfocusedTextColor = Color.White,
    focusedPlaceholderColor = Muted,
    unfocusedPlaceholderColor = Muted,
)
