package com.infin8.termux.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.infin8.termux.core.SessionManager
import com.infin8.termux.ui.theme.GraphiteSurface
import com.infin8.termux.ui.theme.HairlineBorder
import com.infin8.termux.ui.theme.ObsidianBg
import com.infin8.termux.ui.theme.PewterMuted
import com.infin8.termux.ui.theme.SilverPrimary
import com.infin8.termux.ui.theme.SteelAccent

@Composable
fun SessionsScreen(
    sessionManager: SessionManager,
    preferredShell: String,
    onSelectSession: () -> Unit
) {
    val sessions by sessionManager.sessions.collectAsState()
    val activeId by sessionManager.activeId.collectAsState()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Sessions", color = SilverPrimary, fontSize = 20.sp)
            Button(
                onClick = {
                    sessionManager.createSession(preferredShell)
                    onSelectSession()
                },
                colors = ButtonDefaults.buttonColors(containerColor = SteelAccent, contentColor = ObsidianBg)
            ) {
                Text("New Session")
            }
        }

        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(sessions, key = { it.id }) { session ->
                val title by session.title.collectAsState()
                val shell by session.shellLabel.collectAsState()
                val running by session.running.collectAsState()
                val isActive = session.id == activeId

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(if (isActive) GraphiteSurface else ObsidianBg, RoundedCornerShape(8.dp))
                        .border(1.dp, if (isActive) SteelAccent else HairlineBorder, RoundedCornerShape(8.dp))
                        .clickable {
                            sessionManager.selectSession(session.id)
                            onSelectSession()
                        }
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text(title, color = SilverPrimary, fontSize = 15.sp)
                        Text(
                            "$shell · ${if (running) "Running" else "Stopped"}",
                            color = PewterMuted,
                            fontSize = 12.sp,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                    TextButton(onClick = { sessionManager.closeSession(session.id) }) {
                        Text("Close", color = PewterMuted)
                    }
                }
            }
        }
    }
}
