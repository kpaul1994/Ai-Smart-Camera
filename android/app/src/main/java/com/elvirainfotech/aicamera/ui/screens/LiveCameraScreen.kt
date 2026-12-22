package com.elvirainfotech.aicamera.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.elvirainfotech.aicamera.analysis.GuidanceMode
import com.elvirainfotech.aicamera.ui.theme.ElviraColors

/**
 * Shared live camera screen for F02 (Auto), F03 (Guided), and F05 (Match reference).
 * Reference outline is strictly drawn in the Compose Canvas overlay layer and never baked into saved JPEGs.
 */
@Composable
fun LiveCameraScreen(
    mode: GuidanceMode,
    guidanceText: String,
    hasActiveReference: Boolean,
    tipsMuted: Boolean,
    captureBusy: Boolean,
    cameraPreviewContent: @Composable BoxScope.() -> Unit,
    onModeChange: (GuidanceMode) -> Unit,
    onShutter: () -> Unit,
    onOpenSet: () -> Unit,
    onTipsToggle: () -> Unit,
) {
    val title = when (mode) {
        GuidanceMode.AUTO -> "Auto"
        GuidanceMode.GUIDED -> "Guided"
        GuidanceMode.MATCH -> "Match reference"
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ElviraColors.Background)
            .safeDrawingPadding(),
    ) {
        Box(
            modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                text = title,
                color = ElviraColors.TextPrimary,
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.semantics { heading() },
            )
        }

        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .background(Color.Black),
        ) {
            cameraPreviewContent()

            if (mode == GuidanceMode.MATCH && hasActiveReference) {
                Canvas(modifier = Modifier.fillMaxSize()) {
                    val ovalW = size.width * 0.72f
                    val ovalH = size.height * 0.44f
                    drawOval(
                        color = Color.White,
                        topLeft = Offset((size.width - ovalW) / 2f, (size.height - ovalH) / 2f),
                        size = Size(ovalW, ovalH),
                        style = Stroke(
                            width = 6f,
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(22f, 16f), 0f),
                        ),
                    )
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(ElviraColors.Background)
                .padding(horizontal = 20.dp, vertical = 16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text(
                text = guidanceText,
                color = ElviraColors.MintText,
                fontSize = 18.sp,
                fontWeight = FontWeight.Medium,
                modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
            )

            Spacer(modifier = Modifier.height(12.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                GuidanceMode.entries.forEach { item ->
                    val selected = item == mode
                    val label = when (item) {
                        GuidanceMode.AUTO -> "Auto"
                        GuidanceMode.GUIDED -> "Guided"
                        GuidanceMode.MATCH -> "Match"
                    }
                    Box(
                        modifier = Modifier
                            .heightIn(min = 48.dp)
                            .clickable { onModeChange(item) }
                            .padding(horizontal = 12.dp)
                            .semantics { this.selected = selected; role = Role.Tab },
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = label,
                            color = if (selected) ElviraColors.TextPrimary else ElviraColors.TextSecondary,
                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                            textDecoration = if (selected) TextDecoration.Underline else TextDecoration.None,
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceAround,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    modifier = Modifier
                        .sizeIn(minWidth = 56.dp, minHeight = 48.dp)
                        .clickable(onClick = onOpenSet),
                    contentAlignment = Alignment.Center,
                ) {
                    Text("Set", color = ElviraColors.TextPrimary, fontSize = 15.sp)
                }

                Box(
                    modifier = Modifier
                        .size(74.dp)
                        .clip(CircleShape)
                        .border(3.5.dp, Color.White, CircleShape)
                        .padding(6.dp)
                        .clip(CircleShape)
                        .background(if (captureBusy) ElviraColors.TextSecondary else Color.White)
                        .clickable(enabled = !captureBusy, onClick = onShutter)
                        .semantics { contentDescription = "Take photo"; role = Role.Button },
                )

                Box(
                    modifier = Modifier
                        .sizeIn(minWidth = 56.dp, minHeight = 48.dp)
                        .clickable(onClick = onTipsToggle),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = if (tipsMuted) "Tips off" else "Tips",
                        color = ElviraColors.TextPrimary,
                        fontSize = 15.sp,
                    )
                }
            }
        }
    }
}
