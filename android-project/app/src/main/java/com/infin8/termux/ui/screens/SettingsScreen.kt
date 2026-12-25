package com.infin8.termux.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.infin8.termux.ui.theme.GraphiteSurface
import com.infin8.termux.ui.theme.HairlineBorder
import com.infin8.termux.ui.theme.ObsidianBg
import com.infin8.termux.ui.theme.PewterMuted
import com.infin8.termux.ui.theme.SilverPrimary

@Composable
fun SettingsScreen(
    fontSizeSp: Int,
    onFontSizeChange: (Int) -> Unit,
    showExtraKeys: Boolean,
    onShowExtraKeysChange: (Boolean) -> Unit,
    preferredShell: String,
    onPreferredShellChange: (String) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Settings", color = SilverPrimary, fontSize = 20.sp)

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(GraphiteSurface, RoundedCornerShape(8.dp))
                .border(1.dp, HairlineBorder, RoundedCornerShape(8.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text("Terminal Font Size: ${fontSizeSp}sp", color = SilverPrimary, fontSize = 14.sp, fontFamily = FontFamily.Monospace)
            Slider(
                value = fontSizeSp.toFloat(),
                onValueChange = { onFontSizeChange(it.toInt()) },
                valueRange = 11f..20f
            )
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(GraphiteSurface, RoundedCornerShape(8.dp))
                .border(1.dp, HairlineBorder, RoundedCornerShape(8.dp))
                .padding(16.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column {
                Text("Extra-Keys Toolbar", color = SilverPrimary, fontSize = 14.sp)
                Text("Display ESC, TAB, CTRL, ALT, and arrow keys", color = PewterMuted, fontSize = 12.sp)
            }
            Switch(checked = showExtraKeys, onCheckedChange = onShowExtraKeysChange)
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(GraphiteSurface, RoundedCornerShape(8.dp))
                .border(1.dp, HairlineBorder, RoundedCornerShape(8.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text("Preferred Shell (auto checks bash → zsh → fish → sh)", color = SilverPrimary, fontSize = 14.sp)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("auto", "bash", "zsh", "fish", "sh").forEach { option ->
                    OutlinedButton(onClick = { onPreferredShellChange(option) }) {
                        Text(
                            if (option == preferredShell) "*$option" else option,
                            color = SilverPrimary,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 12.sp
                        )
                    }
                }
            }
        }
    }
}
