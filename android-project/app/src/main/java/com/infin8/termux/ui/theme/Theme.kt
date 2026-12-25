package com.infin8.termux.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val ObsidianBg = Color(0xFF060708)
val GraphiteSurface = Color(0xFF0E1013)
val HairlineBorder = Color(0xFF1F2227)
val SilverPrimary = Color(0xFFF1F3F5)
val PewterMuted = Color(0xFF8E95A2)
val SteelAccent = Color(0xFFE2E8F0)

private val Infin8ColorScheme = darkColorScheme(
    primary = SteelAccent,
    onPrimary = ObsidianBg,
    background = ObsidianBg,
    onBackground = SilverPrimary,
    surface = GraphiteSurface,
    onSurface = SilverPrimary,
    surfaceVariant = GraphiteSurface,
    onSurfaceVariant = PewterMuted,
    outline = HairlineBorder
)

@Composable
fun Infin8Theme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = Infin8ColorScheme,
        content = content
    )
}
