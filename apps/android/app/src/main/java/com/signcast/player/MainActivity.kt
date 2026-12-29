package com.signcast.player

import android.content.pm.ActivityInfo
import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

class MainActivity : ComponentActivity() {
    private val vm: PlayerViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        hideSystemUi()

        setContent {
            val state by vm.state.collectAsState()
            var showSettings by remember { mutableStateOf(false) }
            val activity = LocalContext.current as ComponentActivity

            LaunchedEffect(state.orientation, state.readyItems.isNotEmpty(), showSettings) {
                val target = when {
                    showSettings || state.deviceToken == null -> ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR
                    state.orientation == "vertical" -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
                    else -> ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                }
                if (activity.requestedOrientation != target) {
                    activity.requestedOrientation = target
                }
            }

            // Leave settings once playback is running again after Start.
            LaunchedEffect(state.stopped, state.readyItems.isNotEmpty()) {
                if (!state.stopped && state.readyItems.isNotEmpty() && showSettings) {
                    showSettings = false
                }
            }

            Box(Modifier.fillMaxSize().background(Color.Black)) {
                when {
                    state.deviceToken == null || showSettings -> {
                        PairingScreen(
                            state = state,
                            onServerEndpointChange = vm::updateServerEndpoint,
                            onPair = {
                                vm.pair(it)
                                showSettings = false
                            },
                            onUnpair = {
                                vm.unpair()
                                showSettings = false
                            },
                            onStopPlaying = {
                                vm.stopPlayback()
                                showSettings = false
                            },
                            onStartPlaying = {
                                vm.startPlayback()
                            },
                            onCheckServer = vm::checkServerConnection,
                            onCheckUpdate = { vm.checkForUpdate(manual = true) },
                            onInstallUpdate = vm::installAvailableUpdate,
                        )
                    }
                    state.readyItems.isNotEmpty() -> {
                        PlaybackScreen(state.readyItems)
                        if (state.connected) {
                            TextButton(
                                onClick = { showSettings = true },
                                modifier = Modifier.align(Alignment.TopEnd).padding(12.dp),
                            ) {
                                Text(state.status, color = Color(0x88FFFFFF))
                            }
                        } else {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(10.dp)
                                    .size(28.dp)
                                    .clip(CircleShape)
                                    .background(Color(0x66000000))
                                    .clickable {
                                        vm.stopPlayback()
                                        showSettings = true
                                    },
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = "✕",
                                    color = Color(0xCCFFFFFF),
                                    fontSize = 12.sp,
                                    textAlign = TextAlign.Center,
                                )
                            }
                        }
                    }
                    state.stopped -> {
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .background(Color.Black)
                                .padding(24.dp),
                            verticalArrangement = Arrangement.Center,
                            horizontalAlignment = Alignment.CenterHorizontally,
                        ) {
                            Text(
                                text = "Stopped",
                                color = Color(0x66FFFFFF),
                                fontSize = 18.sp,
                            )
                            Button(
                                onClick = { vm.startPlayback() },
                                modifier = Modifier
                                    .padding(top = 20.dp)
                                    .widthIn(min = 220.dp)
                                    .height(48.dp),
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = Color(0xFF2D9CDB),
                                    contentColor = Color(0xFF061018),
                                ),
                            ) {
                                Text("Start playing", fontWeight = FontWeight.Bold)
                            }
                            TextButton(onClick = { showSettings = true }) {
                                Text("Settings", color = Color(0x88FFFFFF))
                            }
                        }
                    }
                    state.deviceToken != null -> {
                        Box(
                            Modifier
                                .fillMaxSize()
                                .background(Color.Black)
                                .clickable { showSettings = true },
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = state.status,
                                color = Color(0x66FFFFFF),
                                fontSize = 18.sp,
                            )
                        }
                        if (!state.connected) {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(10.dp)
                                    .size(28.dp)
                                    .clip(CircleShape)
                                    .background(Color(0x66000000))
                                    .clickable {
                                        vm.stopPlayback()
                                        showSettings = true
                                    },
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = "✕",
                                    color = Color(0xCCFFFFFF),
                                    fontSize = 12.sp,
                                    textAlign = TextAlign.Center,
                                )
                            }
                        }
                    }
                    else -> {
                        PairingScreen(
                            state = state,
                            onServerEndpointChange = vm::updateServerEndpoint,
                            onPair = vm::pair,
                            onUnpair = vm::unpair,
                            onStopPlaying = vm::stopPlayback,
                            onStartPlaying = vm::startPlayback,
                            onCheckServer = vm::checkServerConnection,
                            onCheckUpdate = { vm.checkForUpdate(manual = true) },
                            onInstallUpdate = vm::installAvailableUpdate,
                        )
                    }
                }
            }
        }
    }

    private fun hideSystemUi() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, window.decorView).let { controller ->
            controller.hide(WindowInsetsCompat.Type.systemBars())
            controller.systemBarsBehavior =
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }
    }

    override fun onResume() {
        super.onResume()
        hideSystemUi()
    }
}
