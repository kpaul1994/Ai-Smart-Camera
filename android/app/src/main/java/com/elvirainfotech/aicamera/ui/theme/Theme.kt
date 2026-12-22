package com.elvirainfotech.aicamera.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

object ElviraColors {
    val Background = Color(0xFF0E2427)
    val Surface = Color(0xFF142F33)
    val SurfaceRaised = Color(0xFF19393E)
    val MintAccent = Color(0xFF98F0CE)
    val MintText = Color(0xFF7EE3BE)
    val MintInk = Color(0xFF0A221D)
    val TextPrimary = Color(0xFFFFFFFF)
    val TextSecondary = Color(0xFFC7D6D8)
    val WarnBackground = Color(0xFF3D2E14)
    val WarnText = Color(0xFFF7D488)
    val DangerBackground = Color(0xFF3D1D22)
    val DangerText = Color(0xFFF5A3AE)
}

private val ElviraDarkScheme = darkColorScheme(
    primary = ElviraColors.MintAccent,
    onPrimary = ElviraColors.MintInk,
    background = ElviraColors.Background,
    onBackground = ElviraColors.TextPrimary,
    surface = ElviraColors.Surface,
    onSurface = ElviraColors.TextPrimary,
    surfaceVariant = ElviraColors.SurfaceRaised,
    onSurfaceVariant = ElviraColors.TextSecondary,
)

@Composable
fun ElviraCameraTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = ElviraDarkScheme,
        content = content,
    )
}
