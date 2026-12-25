package com.infin8.termux.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

data class ExtraKey(val label: String, val sequence: String, val isModifier: Boolean = false)

private val ROW_ONE = listOf(
    ExtraKey("ESC", "\u001b"),
    ExtraKey("CTRL", "", isModifier = true),
    ExtraKey("ALT", "", isModifier = true),
    ExtraKey("TAB", "\t"),
    ExtraKey("-", "-"),
    ExtraKey("|", "|"),
    ExtraKey("↑", "\u001b[A")
)

private val ROW_TWO = listOf(
    ExtraKey("←", "\u001b[D"),
    ExtraKey("↓", "\u001b[B"),
    ExtraKey("→", "\u001b[C"),
    ExtraKey("HOME", "\u001b[H"),
    ExtraKey("END", "\u001b[F"),
    ExtraKey("PGUP", "\u001b[5~"),
    ExtraKey("PGDN", "\u001b[6~")
)

/**
 * Compact 2-row Termux-style extra-keys toolbar sending real ANSI/xterm sequences.
 */
@Composable
fun ExtraKeysBar(
    ctrlActive: Boolean,
    altActive: Boolean,
    onToggleCtrl: () -> Unit,
    onToggleAlt: () -> Unit,
    onSendSequence: (String) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color(0xFF0A0A0A))
            .padding(horizontal = 2.dp, vertical = 2.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        ExtraKeyRow(ROW_ONE, ctrlActive, altActive, onToggleCtrl, onToggleAlt, onSendSequence)
        ExtraKeyRow(ROW_TWO, ctrlActive, altActive, onToggleCtrl, onToggleAlt, onSendSequence)
    }
}

@Composable
private fun ExtraKeyRow(
    keys: List<ExtraKey>,
    ctrlActive: Boolean,
    altActive: Boolean,
    onToggleCtrl: () -> Unit,
    onToggleAlt: () -> Unit,
    onSendSequence: (String) -> Unit
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(2.dp)
    ) {
        keys.forEach { key ->
            val isActive = (key.label == "CTRL" && ctrlActive) || (key.label == "ALT" && altActive)
            Box(
                modifier = Modifier
                    .weight(1f)
                    .height(38.dp)
                    .background(
                        color = if (isActive) Color(0xFF22C55E) else Color(0xFF141414),
                        shape = RoundedCornerShape(3.dp)
                    )
                    .border(0.5.dp, Color(0xFF242424), RoundedCornerShape(3.dp))
                    .clickable {
                        when (key.label) {
                            "CTRL" -> onToggleCtrl()
                            "ALT" -> onToggleAlt()
                            else -> onSendSequence(key.sequence)
                        }
                    },
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = key.label,
                    color = if (isActive) Color.Black else Color(0xFFE6EDF3),
                    fontFamily = FontFamily.Monospace,
                    fontWeight = if (isActive) FontWeight.Bold else FontWeight.Medium,
                    fontSize = 11.sp
                )
            }
        }
    }
}
