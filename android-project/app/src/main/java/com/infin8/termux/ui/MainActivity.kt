package com.infin8.termux.ui

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.DrawerValue
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.ModalDrawerSheet
import androidx.compose.material3.ModalNavigationDrawer
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDrawerState
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.infin8.termux.core.SessionManager
import com.infin8.termux.ui.screens.AboutScreen
import com.infin8.termux.ui.screens.SettingsScreen
import com.infin8.termux.ui.screens.StorageScreen
import com.infin8.termux.ui.screens.TerminalScreen
import com.infin8.termux.ui.theme.Infin8Theme
import kotlinx.coroutines.launch

/**
 * Full-screen Termux-style MainActivity.
 * No dashboard, no permanent bottom navigation bar, maximum screen space for the terminal.
 * Swipe from left edge or tap the subtle menu icon to access sessions, copy/paste, storage, settings, and about.
 */
class MainActivity : ComponentActivity() {
    private lateinit var sessionManager: SessionManager

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        sessionManager = SessionManager(this)
        if (sessionManager.sessions.value.isEmpty()) {
            sessionManager.createSession()
        }

        val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager

        setContent {
            Infin8Theme {
                val drawerState = rememberDrawerState(DrawerValue.Closed)
                val scope = rememberCoroutineScope()

                // 0=Terminal, 1=Storage, 2=Settings, 3=About
                var activeView by remember { mutableIntStateOf(0) }
                var fontSizeSp by remember { mutableIntStateOf(13) }
                var showExtraKeys by remember { mutableStateOf(true) }
                var preferredShell by remember { mutableStateOf("auto") }

                val sessions by sessionManager.sessions.collectAsState()
                val activeId by sessionManager.activeId.collectAsState()
                val activeSession = sessions.firstOrNull { it.id == activeId }

                ModalNavigationDrawer(
                    drawerState = drawerState,
                    drawerContent = {
                        ModalDrawerSheet(
                            modifier = Modifier.width(272.dp),
                            drawerContainerColor = Color(0xFF0D0F12)
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxHeight()
                                    .padding(vertical = 16.dp)
                            ) {
                                Text(
                                    text = "INFIN8 Terminal",
                                    color = Color(0xFFF3F4F6),
                                    fontFamily = FontFamily.Monospace,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 15.sp,
                                    modifier = Modifier.padding(horizontal = 16.dp)
                                )
                                Text(
                                    text = "com.infin8.termux",
                                    color = Color(0xFF6B7280),
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 11.sp,
                                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 2.dp)
                                )

                                Spacer(Modifier.height(12.dp))
                                HorizontalDivider(color = Color(0xFF1F242B))

                                // Sessions list
                                sessions.forEach { session ->
                                    val title by session.title.collectAsState()
                                    val shell by session.shellLabel.collectAsState()
                                    val selected = session.id == activeId && activeView == 0
                                    Row(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .background(if (selected) Color(0xFF171B22) else Color.Transparent)
                                            .clickable {
                                                sessionManager.selectSession(session.id)
                                                activeView = 0
                                                scope.launch { drawerState.close() }
                                            }
                                            .padding(horizontal = 16.dp, vertical = 12.dp),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Column {
                                            Text(title, color = if (selected) Color(0xFF4ADE80) else Color(0xFFE5E7EB), fontFamily = FontFamily.Monospace, fontSize = 13.sp)
                                            Text(shell, color = Color(0xFF6B7280), fontFamily = FontFamily.Monospace, fontSize = 11.sp)
                                        }
                                        if (sessions.size > 1) {
                                            TextButton(onClick = { sessionManager.closeSession(session.id) }) {
                                                Text("✕", color = Color(0xFF9CA3AF))
                                            }
                                        }
                                    }
                                }

                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 12.dp, vertical = 6.dp),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    TextButton(
                                        onClick = {
                                            sessionManager.createSession(preferredShell)
                                            activeView = 0
                                            scope.launch { drawerState.close() }
                                        }
                                    ) {
                                        Text("NEW SESSION", color = Color(0xFF4ADE80), fontFamily = FontFamily.Monospace, fontSize = 12.sp)
                                    }
                                    TextButton(
                                        onClick = {
                                            showExtraKeys = !showExtraKeys
                                            scope.launch { drawerState.close() }
                                        }
                                    ) {
                                        Text("KEYBOARD", color = Color(0xFFD1D5DB), fontFamily = FontFamily.Monospace, fontSize = 12.sp)
                                    }
                                }

                                HorizontalDivider(color = Color(0xFF1F242B))

                                // Clipboard actions
                                DrawerAction("Copy Output") {
                                    activeSession?.let {
                                        clipboard.setPrimaryClip(ClipData.newPlainText("INFIN8 Terminal", it.getPlainText()))
                                    }
                                    scope.launch { drawerState.close() }
                                }
                                DrawerAction("Paste") {
                                    val pasted = clipboard.primaryClip?.getItemAt(0)?.coerceToText(this@MainActivity)?.toString()
                                    if (!pasted.isNullOrEmpty()) activeSession?.write(pasted)
                                    scope.launch { drawerState.close() }
                                }
                                DrawerAction("Clear Screen") {
                                    activeSession?.clearScreen()
                                    scope.launch { drawerState.close() }
                                }

                                HorizontalDivider(color = Color(0xFF1F242B))

                                DrawerAction("Storage & pkg") { activeView = 1; scope.launch { drawerState.close() } }
                                DrawerAction("Settings") { activeView = 2; scope.launch { drawerState.close() } }
                                DrawerAction("About") { activeView = 3; scope.launch { drawerState.close() } }
                            }
                        }
                    }
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .background(Color.Black)
                    ) {
                        when (activeView) {
                            0 -> TerminalScreen(
                                session = activeSession,
                                fontSizeSp = fontSizeSp,
                                showExtraKeys = showExtraKeys,
                                onOpenMenu = { scope.launch { drawerState.open() } }
                            )
                            1 -> Column(Modifier.fillMaxSize()) {
                                SubScreenHeader("Storage & pkg") { activeView = 0 }
                                StorageScreen()
                            }
                            2 -> Column(Modifier.fillMaxSize()) {
                                SubScreenHeader("Settings") { activeView = 0 }
                                SettingsScreen(
                                    fontSizeSp = fontSizeSp,
                                    onFontSizeChange = { fontSizeSp = it },
                                    showExtraKeys = showExtraKeys,
                                    onShowExtraKeysChange = { showExtraKeys = it },
                                    preferredShell = preferredShell,
                                    onPreferredShellChange = { preferredShell = it }
                                )
                            }
                            3 -> Column(Modifier.fillMaxSize()) {
                                SubScreenHeader("About") { activeView = 0 }
                                AboutScreen()
                            }
                        }
                    }
                }
            }
        }
    }

    override fun onDestroy() {
        sessionManager.closeAll()
        super.onDestroy()
    }
}

@androidx.compose.runtime.Composable
private fun DrawerAction(label: String, onClick: () -> Unit) {
    Text(
        text = label,
        color = Color(0xFFE5E7EB),
        fontSize = 13.sp,
        fontFamily = FontFamily.Monospace,
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 16.dp, vertical = 12.dp)
    )
}

@androidx.compose.runtime.Composable
private fun SubScreenHeader(title: String, onBack: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color(0xFF0A0A0A))
            .padding(horizontal = 8.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        TextButton(onClick = onBack) {
            Text("← Terminal", color = Color(0xFF4ADE80), fontFamily = FontFamily.Monospace, fontSize = 13.sp)
        }
        Text(title, color = Color(0xFFF3F4F6), fontSize = 14.sp, modifier = Modifier.padding(start = 8.dp))
    }
}
