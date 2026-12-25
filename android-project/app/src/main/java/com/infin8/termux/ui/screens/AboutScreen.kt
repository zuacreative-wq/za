package com.infin8.termux.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.infin8.termux.BuildConfig
import com.infin8.termux.ui.theme.GraphiteSurface
import com.infin8.termux.ui.theme.HairlineBorder
import com.infin8.termux.ui.theme.ObsidianBg
import com.infin8.termux.ui.theme.PewterMuted
import com.infin8.termux.ui.theme.SilverPrimary

@Composable
fun AboutScreen() {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("About", color = SilverPrimary, fontSize = 20.sp)

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(GraphiteSurface, RoundedCornerShape(8.dp))
                .border(1.dp, HairlineBorder, RoundedCornerShape(8.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text("INFIN8 Terminal Hub", color = SilverPrimary, fontSize = 17.sp)
            Text("Application ID: ${BuildConfig.APPLICATION_ID}", color = PewterMuted, fontSize = 12.sp, fontFamily = FontFamily.Monospace)
            Text("Version: ${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})", color = PewterMuted, fontSize = 12.sp, fontFamily = FontFamily.Monospace)
            Text("ABI Target: arm64-v8a · Android 17 compatible", color = PewterMuted, fontSize = 12.sp, fontFamily = FontFamily.Monospace)
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(GraphiteSurface, RoundedCornerShape(8.dp))
                .border(1.dp, HairlineBorder, RoundedCornerShape(8.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text("Open-Source Notices", color = SilverPrimary, fontSize = 15.sp)
            Text(
                "Compatible with upstream Termux ARM64 bootstrap packages (GPL-3.0). See LICENSE and THIRD_PARTY_NOTICES.md in the repository.",
                color = PewterMuted,
                fontSize = 13.sp
            )
        }
    }
}
