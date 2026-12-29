package com.signcast.player

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Bg = Color(0xFF0B1210)
private val Accent = Color(0xFFD4A017)
private val Muted = Color(0xFF8AA396)

@Composable
fun PairingScreen(
    state: UiState,
    onServerEndpointChange: (ServerEndpoint) -> Unit,
    onPair: (String) -> Unit,
    onUnpair: () -> Unit,
    onDownloadUpdate: ((String) -> Unit)? = null,
) {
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
                Brush.verticalGradient(listOf(Color(0xFF101816), Bg, Color(0xFF0D1411)))
            )
            .padding(32.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = "G-Tech",
            color = Color.White,
            fontSize = 40.sp,
            fontWeight = FontWeight.Bold,
        )
        Text(
            text = "Digital Signage",
            color = Accent,
            fontSize = 22.sp,
            fontWeight = FontWeight.SemiBold,
        )
        Text(
            text = if (state.deviceToken == null) "Enter pairing code from the dashboard" else state.status,
            color = Muted,
            fontSize = 16.sp,
            modifier = Modifier.padding(top = 8.dp, bottom = 28.dp),
        )

        Column(
            modifier = Modifier
                .widthIn(max = 520.dp)
                .fillMaxWidth()
                .background(Color(0xF21A2822), RoundedCornerShape(18.dp))
                .padding(22.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Text("Server connection", color = Color.White, fontWeight = FontWeight.SemiBold)

            OutlinedTextField(
                value = host,
                onValueChange = {
                    host = it.filter { ch -> ch.isLetterOrDigit() || ch == '.' || ch == '-' || ch == '_' }
                    publishEndpoint(nextHost = host)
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
                    port = it.filter { ch -> ch.isDigit() }.take(5)
                    publishEndpoint(nextPort = port)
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
                    onCheckedChange = {
                        useHttps = it
                        publishEndpoint(nextHttps = it)
                    },
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = Color(0xFF1A1405),
                        checkedTrackColor = Accent,
                    ),
                )
            }

            Text(
                text = "Connecting to ${ServerEndpoint(host, port.ifBlank { "3000" }, useHttps).toUrl()}",
                color = Muted,
                fontSize = 13.sp,
            )

            if (state.deviceToken == null) {
                OutlinedTextField(
                    value = code,
                    onValueChange = { code = it.uppercase().take(8) },
                    label = { Text("Pairing code") },
                    singleLine = true,
                    keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Characters),
                    modifier = Modifier.fillMaxWidth(),
                    colors = fieldColors(),
                )
                Button(
                    onClick = {
                        publishEndpoint()
                        onPair(code)
                    },
                    enabled = code.length >= 4 && host.isNotBlank() && port.isNotBlank() && !state.pairing,
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Accent, contentColor = Color(0xFF1A1405)),
                ) {
                    Text(if (state.pairing) "Pairing…" else "Pair device", fontWeight = FontWeight.Bold)
                }
            } else {
                Text("Screen: ${state.screenName ?: "Player"}", color = Color.White)
                Text("Waiting for content push…", color = Muted)
                Spacer(Modifier.height(4.dp))
                Button(
                    onClick = { publishEndpoint() },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Accent, contentColor = Color(0xFF1A1405)),
                ) {
                    Text("Save & reconnect", fontWeight = FontWeight.Bold)
                }
                TextButton(onClick = onUnpair) {
                    Text("Unpair", color = Color(0xFFFFB4B4))
                }
            }

            state.availableUpdate?.let { update ->
                Text(
                    text = "Update available: v${update.versionName}",
                    color = Accent,
                    fontWeight = FontWeight.SemiBold,
                )
                if (update.notes.isNotBlank()) {
                    Text(update.notes, color = Muted, fontSize = 13.sp)
                }
                Button(
                    onClick = { onDownloadUpdate?.invoke(update.downloadUrl) },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = Accent, contentColor = Color(0xFF1A1405)),
                ) {
                    Text("Download update", fontWeight = FontWeight.Bold)
                }
            }

            state.error?.let {
                Text(it, color = Color(0xFFFFB4B4))
            }
        }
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
