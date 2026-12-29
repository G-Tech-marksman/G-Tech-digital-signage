package com.signcast.player

import android.net.Uri
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import java.io.File

@Composable
fun PlaybackScreen(items: List<PlaylistItem>) {
    if (items.isEmpty()) {
        Box(Modifier.fillMaxSize().background(Color.Black))
        return
    }

    var index by remember(items) { mutableIntStateOf(0) }
    val current = items[index % items.size]
    val singleItem = items.size == 1

    // Images: keep advancing forever (same slide when playlist has one item).
    LaunchedEffect(items, index, current.id) {
        if (current.type != "image") return@LaunchedEffect
        while (isActive) {
            delay(current.durationMs.coerceAtLeast(1000L))
            if (singleItem) continue
            index = (index + 1) % items.size
            break
        }
    }

    Box(Modifier.fillMaxSize().background(Color.Black)) {
        when (current.type) {
            "image" -> {
                AsyncImage(
                    model = current.localPath ?: current.url,
                    contentDescription = null,
                    modifier = Modifier.fillMaxSize(),
                    contentScale = ContentScale.Fit,
                )
            }
            else -> {
                VideoSlide(
                    path = current.localPath ?: current.url,
                    // One video alone → native loop. Multiple items → advance on end (wraps to start).
                    loop = singleItem,
                    onEnded = { index = (index + 1) % items.size },
                )
            }
        }
    }
}

@Composable
private fun VideoSlide(
    path: String,
    loop: Boolean,
    onEnded: () -> Unit,
) {
    val context = LocalContext.current
    val player = remember(path, loop) {
        ExoPlayer.Builder(context).build().apply {
            val uri = if (path.startsWith("http")) Uri.parse(path) else Uri.fromFile(File(path))
            setMediaItem(MediaItem.fromUri(uri))
            repeatMode = if (loop) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
            prepare()
            playWhenReady = true
        }
    }

    DisposableEffect(player) {
        val listener = object : Player.Listener {
            override fun onPlaybackStateChanged(playbackState: Int) {
                if (playbackState == Player.STATE_ENDED && !loop) {
                    onEnded()
                }
            }
        }
        player.addListener(listener)
        // If we remounted onto an already-ended player, kick it again.
        if (player.playbackState == Player.STATE_ENDED) {
            if (loop) {
                player.seekTo(0)
                player.play()
            } else {
                onEnded()
            }
        } else {
            player.playWhenReady = true
        }
        onDispose {
            player.removeListener(listener)
            player.release()
        }
    }

    AndroidView(
        modifier = Modifier.fillMaxSize(),
        factory = { ctx ->
            PlayerView(ctx).apply {
                useController = false
                resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
                layoutParams = FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT,
                )
                this.player = player
            }
        },
        update = { it.player = player },
    )
}
