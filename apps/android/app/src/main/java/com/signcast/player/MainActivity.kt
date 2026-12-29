package com.signcast.player

import android.os.Bundle
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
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
                            onDownloadUpdate = { UpdateChecker.openDownload(this@MainActivity, it) },
                        )
                    }
                    state.readyItems.isNotEmpty() -> {
                        PlaybackScreen(state.readyItems)
                        TextButton(
                            onClick = { showSettings = true },
                            modifier = Modifier.align(Alignment.TopEnd).padding(12.dp),
                        ) {
                            Text(state.status, color = Color(0x88FFFFFF))
                        }
                    }
                    else -> {
                        PairingScreen(
                            state = state,
                            onServerEndpointChange = vm::updateServerEndpoint,
                            onPair = vm::pair,
                            onUnpair = vm::unpair,
                            onDownloadUpdate = { UpdateChecker.openDownload(this@MainActivity, it) },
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
