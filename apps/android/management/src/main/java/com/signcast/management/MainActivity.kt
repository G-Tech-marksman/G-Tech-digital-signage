package com.signcast.management

import android.annotation.SuppressLint
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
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
import androidx.compose.foundation.shape.RoundedCornerShape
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
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import org.json.JSONObject

private val Bg = Color(0xFF07111F)
private val Accent = Color(0xFF2D9CDB)
private val Muted = Color(0xFF8AA6BF)

class MainActivity : ComponentActivity() {
    private val vm: ManagementViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val state by vm.state.collectAsState()
            if (state.browsing) {
                DashboardBrowser(
                    url = state.browseUrl,
                    email = state.email,
                    password = state.password,
                    onClose = vm::closeBrowser,
                )
            } else {
                ConnectionScreen(
                    state = state,
                    onSaveEndpoint = vm::updateEndpoint,
                    onSaveCredentials = vm::updateCredentials,
                    onOpenDashboard = vm::openDashboard,
                    onOpenLogin = vm::openLogin,
                    onOpenAbout = vm::openAbout,
                )
            }
        }
    }
}

@Composable
private fun ConnectionScreen(
    state: MgmtUiState,
    onSaveEndpoint: (String, String, Boolean) -> Unit,
    onSaveCredentials: (String, String, Boolean) -> Unit,
    onOpenDashboard: () -> Unit,
    onOpenLogin: () -> Unit,
    onOpenAbout: () -> Unit,
) {
    var host by remember(state.host) { mutableStateOf(state.host) }
    var port by remember(state.port) { mutableStateOf(state.port) }
    var useHttps by remember(state.useHttps) { mutableStateOf(state.useHttps) }
    var email by remember(state.email) { mutableStateOf(state.email) }
    var password by remember(state.password) { mutableStateOf(state.password) }
    var rememberLogin by remember(state.rememberLogin) { mutableStateOf(state.rememberLogin) }

    fun publishEndpoint() = onSaveEndpoint(host, port, useHttps)
    fun publishCredentials() = onSaveCredentials(email, password, rememberLogin)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(listOf(Color(0xFF0C1A2E), Bg, Color(0xFF091525))))
            .verticalScroll(rememberScrollState())
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Image(
            painter = painterResource(R.drawable.ic_launcher_foreground),
            contentDescription = "Altera",
            modifier = Modifier
                .size(96.dp)
                .background(Color(0xFF07111F), RoundedCornerShape(20.dp))
                .padding(10.dp),
        )
        Spacer(Modifier.height(16.dp))
        Text("Altera Corp", color = Color.White, fontSize = 32.sp, fontWeight = FontWeight.Bold)
        Text("Signage Manager", color = Accent, fontSize = 20.sp, fontWeight = FontWeight.SemiBold)
        Text(
            text = "Set server + login, then open the dashboard",
            color = Muted,
            fontSize = 14.sp,
            modifier = Modifier.padding(top = 8.dp, bottom = 24.dp),
        )

        Column(
            modifier = Modifier
                .widthIn(max = 520.dp)
                .fillMaxWidth()
                .background(Color(0xF21A2838), RoundedCornerShape(18.dp))
                .padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
        ) {
            Text("Server connection", color = Color.White, fontWeight = FontWeight.SemiBold)

            OutlinedTextField(
                value = host,
                onValueChange = {
                    host = it.filter { ch -> ch.isLetterOrDigit() || ch == '.' || ch == '-' || ch == '_' }
                    publishEndpoint()
                },
                label = { Text("IP address / hostname") },
                placeholder = { Text("192.168.1.71") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                modifier = Modifier.fillMaxWidth(),
                colors = fieldColors(),
            )

            OutlinedTextField(
                value = port,
                onValueChange = {
                    port = it.filter { ch -> ch.isDigit() }.take(5)
                    publishEndpoint()
                },
                label = { Text("Port") },
                placeholder = { Text("80") },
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
                        publishEndpoint()
                    },
                    colors = SwitchDefaults.colors(
                        checkedThumbColor = Color(0xFF061018),
                        checkedTrackColor = Accent,
                    ),
                )
            }

            Text("Saved login", color = Color.White, fontWeight = FontWeight.SemiBold)

            OutlinedTextField(
                value = email,
                onValueChange = {
                    email = it
                    if (rememberLogin) publishCredentials()
                },
                label = { Text("Email / username") },
                placeholder = { Text("you@company.com") },
                singleLine = true,
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                modifier = Modifier.fillMaxWidth(),
                colors = fieldColors(),
            )

            OutlinedTextField(
                value = password,
                onValueChange = {
                    password = it
                    if (rememberLogin) publishCredentials()
                },
                label = { Text("Password") },
                singleLine = true,
                visualTransformation = PasswordVisualTransformation(),
                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                modifier = Modifier.fillMaxWidth(),
                colors = fieldColors(),
            )

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("Save username & password", color = Muted)
                Switch(
                    checked = rememberLogin,
                    onCheckedChange = {
                        rememberLogin = it
                        publishCredentials()
                    },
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

            Button(
                onClick = {
                    publishEndpoint()
                    publishCredentials()
                    onOpenLogin()
                },
                enabled = host.isNotBlank(),
                modifier = Modifier.fillMaxWidth().height(52.dp),
                colors = ButtonDefaults.buttonColors(containerColor = Accent, contentColor = Color(0xFF061018)),
            ) {
                Text("Open login", fontWeight = FontWeight.Bold)
            }

            Button(
                onClick = {
                    publishEndpoint()
                    publishCredentials()
                    onOpenDashboard()
                },
                enabled = host.isNotBlank(),
                modifier = Modifier.fillMaxWidth().height(48.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = Color(0xFF1B3350),
                    contentColor = Color.White,
                ),
            ) {
                Text("Open dashboard", fontWeight = FontWeight.Bold)
            }

            TextButton(
                onClick = {
                    publishEndpoint()
                    onOpenAbout()
                },
                enabled = host.isNotBlank(),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Text("About", color = Muted)
            }
        }

        Text(
            text = "Built by Rami Ghabboun",
            color = Color(0x668AA6BF),
            fontSize = 12.sp,
            modifier = Modifier.padding(top = 28.dp),
        )
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun DashboardBrowser(
    url: String,
    email: String,
    password: String,
    onClose: () -> Unit,
) {
    var progress by remember { mutableFloatStateOf(0f) }
    var webView by remember { mutableStateOf<WebView?>(null) }

    BackHandler {
        val wv = webView
        if (wv != null && wv.canGoBack()) wv.goBack() else onClose()
    }

    fun fillLogin(view: WebView) {
        if (email.isBlank() && password.isBlank()) return
        val emailJson = JSONObject.quote(email)
        val passwordJson = JSONObject.quote(password)
        val js = """
            (function(){
              var emailEl = document.getElementById('login-email') || document.querySelector('input[type=email], input[name=email]');
              var passEl = document.getElementById('login-password') || document.querySelector('input[type=password], input[name=password]');
              if (emailEl) {
                emailEl.focus();
                emailEl.value = $emailJson;
                emailEl.dispatchEvent(new Event('input', { bubbles: true }));
                emailEl.dispatchEvent(new Event('change', { bubbles: true }));
              }
              if (passEl) {
                passEl.focus();
                passEl.value = $passwordJson;
                passEl.dispatchEvent(new Event('input', { bubbles: true }));
                passEl.dispatchEvent(new Event('change', { bubbles: true }));
              }
              try {
                localStorage.setItem('altera.signage.rememberLogin', '1');
                localStorage.setItem('altera.signage.savedEmail', $emailJson);
                localStorage.setItem('altera.signage.savedPassword', $passwordJson);
              } catch (e) {}
            })();
        """.trimIndent()
        view.evaluateJavascript(js, null)
    }

    Column(Modifier.fillMaxSize().background(Bg)) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0C1A2E))
                .padding(horizontal = 8.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            TextButton(onClick = onClose) {
                Text("← Server", color = Accent)
            }
            Text(
                text = "Manager",
                color = Color.White,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.weight(1f),
            )
            TextButton(onClick = { webView?.reload() }) {
                Text("Refresh", color = Muted)
            }
        }
        if (progress in 0f..<1f) {
            LinearProgressIndicator(
                progress = { progress },
                modifier = Modifier.fillMaxWidth(),
                color = Accent,
                trackColor = Color(0x331A2822),
            )
        }
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                WebView(ctx).apply {
                    settings.javaScriptEnabled = true
                    settings.domStorageEnabled = true
                    settings.cacheMode = WebSettings.LOAD_DEFAULT
                    settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                    settings.userAgentString = settings.userAgentString + " AlteraSignageManager/1.0"
                    webChromeClient = object : WebChromeClient() {
                        override fun onProgressChanged(view: WebView?, newProgress: Int) {
                            progress = newProgress / 100f
                        }
                    }
                    webViewClient = object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(
                            view: WebView?,
                            request: WebResourceRequest?,
                        ): Boolean = false

                        override fun onPageFinished(view: WebView?, finishedUrl: String?) {
                            if (view != null && finishedUrl?.contains("/login") == true) {
                                fillLogin(view)
                            }
                        }
                    }
                    loadUrl(url)
                    webView = this
                }
            },
            update = { view ->
                if (view.url != url) view.loadUrl(url)
                webView = view
            },
        )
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
