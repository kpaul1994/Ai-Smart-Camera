package com.elvirainfotech.aicamera.ui.screens

import android.content.res.Configuration
import android.graphics.Bitmap
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.semantics.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.elvirainfotech.aicamera.analysis.GuidanceMode
import com.elvirainfotech.aicamera.ui.theme.ElviraColors
import com.elvirainfotech.aicamera.ui.util.BitmapLoader
import kotlin.math.roundToInt

/**
 * Shared live camera screen for F02 (Auto), F03 (Guided), and F05 (Match reference).
 * Adapts to portrait and landscape (176 dp right-hand rail) per DESIGN.md.
 * Reference ghost & outline are strictly drawn in the Compose UI overlay layer and never baked into saved JPEGs.
 */
@Composable
fun LiveCameraScreen(
    mode: GuidanceMode,
    guidanceText: String,
    hasActiveTip: Boolean,
    hasActiveReference: Boolean,
    referenceImagePath: String?,
    ghostAlpha: Float,
    sceneStatusLabel: String,
    sceneIsAlert: Boolean,
    preferSilhouette: Boolean,
    nightSupported: Boolean,
    nightEnabled: Boolean,
    tipsMuted: Boolean,
    captureBusy: Boolean,
    setCount: Int,
    cameraError: String?,
    noticeMessage: String?,
    cameraPreviewContent: @Composable BoxScope.() -> Unit,
    onModeChange: (GuidanceMode) -> Unit,
    onShutter: () -> Unit,
    onOpenSet: () -> Unit,
    onTipsToggle: () -> Unit,
    onDismissTip: () -> Unit,
    onCycleGhostAlpha: () -> Unit,
    onClearReference: () -> Unit,
    onToggleSilhouette: () -> Unit,
    onToggleNight: () -> Unit,
    onRetryCamera: () -> Unit,
) {
    val isLandscape = LocalConfiguration.current.orientation == Configuration.ORIENTATION_LANDSCAPE
    val title = when (mode) {
        GuidanceMode.AUTO -> "Auto"
        GuidanceMode.GUIDED -> "Guided"
        GuidanceMode.MATCH -> "Match reference"
    }

    if (isLandscape) {
        Row(
            modifier = Modifier
                .fillMaxSize()
                .background(ElviraColors.Background)
                .safeDrawingPadding(),
        ) {
            PreviewViewport(
                modifier = Modifier.weight(1f).fillMaxHeight(),
                mode = mode,
                hasActiveReference = hasActiveReference,
                referenceImagePath = referenceImagePath,
                ghostAlpha = ghostAlpha,
                sceneStatusLabel = sceneStatusLabel,
                sceneIsAlert = sceneIsAlert,
                preferSilhouette = preferSilhouette,
                nightSupported = nightSupported,
                nightEnabled = nightEnabled,
                cameraError = cameraError,
                noticeMessage = noticeMessage,
                cameraPreviewContent = cameraPreviewContent,
                onCycleGhostAlpha = onCycleGhostAlpha,
                onClearReference = onClearReference,
                onToggleSilhouette = onToggleSilhouette,
                onToggleNight = onToggleNight,
                onRetryCamera = onRetryCamera,
            )
            Column(
                modifier = Modifier
                    .width(176.dp)
                    .fillMaxHeight()
                    .background(ElviraColors.Background)
                    .padding(horizontal = 12.dp, vertical = 12.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    text = title,
                    color = ElviraColors.TextPrimary,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.semantics { heading() },
                )

                GuidanceBanner(
                    guidanceText = guidanceText,
                    hasActiveTip = hasActiveTip,
                    onDismissTip = onDismissTip,
                )

                ModeSelectorRow(
                    mode = mode,
                    compact = true,
                    onModeChange = onModeChange,
                )

                ShutterButton(
                    captureBusy = captureBusy,
                    onShutter = onShutter,
                )

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    SetButton(setCount = setCount, onOpenSet = onOpenSet)
                    TipsButton(tipsMuted = tipsMuted, onTipsToggle = onTipsToggle)
                }
            }
        }
    } else {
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

            PreviewViewport(
                modifier = Modifier.weight(1f).fillMaxWidth(),
                mode = mode,
                hasActiveReference = hasActiveReference,
                referenceImagePath = referenceImagePath,
                ghostAlpha = ghostAlpha,
                sceneStatusLabel = sceneStatusLabel,
                sceneIsAlert = sceneIsAlert,
                preferSilhouette = preferSilhouette,
                nightSupported = nightSupported,
                nightEnabled = nightEnabled,
                cameraError = cameraError,
                noticeMessage = noticeMessage,
                cameraPreviewContent = cameraPreviewContent,
                onCycleGhostAlpha = onCycleGhostAlpha,
                onClearReference = onClearReference,
                onToggleSilhouette = onToggleSilhouette,
                onToggleNight = onToggleNight,
                onRetryCamera = onRetryCamera,
            )

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(ElviraColors.Background)
                    .padding(horizontal = 20.dp, vertical = 14.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                GuidanceBanner(
                    guidanceText = guidanceText,
                    hasActiveTip = hasActiveTip,
                    onDismissTip = onDismissTip,
                )

                Spacer(modifier = Modifier.height(10.dp))

                ModeSelectorRow(
                    mode = mode,
                    compact = false,
                    onModeChange = onModeChange,
                )

                Spacer(modifier = Modifier.height(12.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceAround,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    SetButton(setCount = setCount, onOpenSet = onOpenSet)
                    ShutterButton(captureBusy = captureBusy, onShutter = onShutter)
                    TipsButton(tipsMuted = tipsMuted, onTipsToggle = onTipsToggle)
                }
            }
        }
    }
}

@Composable
private fun PreviewViewport(
    modifier: Modifier,
    mode: GuidanceMode,
    hasActiveReference: Boolean,
    referenceImagePath: String?,
    ghostAlpha: Float,
    sceneStatusLabel: String,
    sceneIsAlert: Boolean,
    preferSilhouette: Boolean,
    nightSupported: Boolean,
    nightEnabled: Boolean,
    cameraError: String?,
    noticeMessage: String?,
    cameraPreviewContent: @Composable BoxScope.() -> Unit,
    onCycleGhostAlpha: () -> Unit,
    onClearReference: () -> Unit,
    onToggleSilhouette: () -> Unit,
    onToggleNight: () -> Unit,
    onRetryCamera: () -> Unit,
) {
    var refBitmap by remember(referenceImagePath) { mutableStateOf<Bitmap?>(null) }

    LaunchedEffect(referenceImagePath) {
        refBitmap = if (referenceImagePath != null) {
            BitmapLoader.loadScaledBitmap(referenceImagePath, maxDimensionPx = 960)
        } else {
            null
        }
    }

    Box(
        modifier = modifier.background(Color.Black),
    ) {
        cameraPreviewContent()

        // Match reference UI-only overlay: translucent ghost + dashed guide
        if (mode == GuidanceMode.MATCH && hasActiveReference) {
            val loadedRef = refBitmap
            if (loadedRef != null && ghostAlpha > 0.01f) {
                Image(
                    bitmap = loadedRef.asImageBitmap(),
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier
                        .fillMaxSize()
                        .alpha(ghostAlpha),
                )
            }

            Canvas(modifier = Modifier.fillMaxSize()) {
                val ovalW = size.width * 0.72f
                val ovalH = size.height * 0.44f
                drawOval(
                    color = Color.White.copy(alpha = 0.85f),
                    topLeft = Offset((size.width - ovalW) / 2f, (size.height - ovalH) / 2f),
                    size = Size(ovalW, ovalH),
                    style = Stroke(
                        width = 6f,
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(22f, 16f), 0f),
                    ),
                )
            }

            if (loadedRef != null) {
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .padding(12.dp)
                        .size(56.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .border(1.5.dp, ElviraColors.MintAccent, RoundedCornerShape(10.dp)),
                ) {
                    Image(
                        bitmap = loadedRef.asImageBitmap(),
                        contentDescription = "Active reference thumbnail",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize(),
                    )
                    Text(
                        text = "REF",
                        color = ElviraColors.MintInk,
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .fillMaxWidth()
                            .background(ElviraColors.MintAccent)
                            .padding(vertical = 1.dp),
                        textAlign = TextAlign.Center,
                    )
                }
            }

            Row(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(12.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                val ghostPct = (ghostAlpha * 100f).roundToInt()
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(ElviraColors.Surface.copy(alpha = 0.88f))
                        .clickable(onClick = onCycleGhostAlpha)
                        .heightIn(min = 48.dp)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = if (ghostPct == 0) "Ghost off" else "Ghost $ghostPct%",
                        color = ElviraColors.MintText,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                    )
                }

                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(ElviraColors.Surface.copy(alpha = 0.88f))
                        .clickable(onClick = onClearReference)
                        .heightIn(min = 48.dp)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = "Clear",
                        color = ElviraColors.TextPrimary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                    )
                }
            }
        }

        // Live on-device scene intelligence telemetry pill
        Row(
            modifier = Modifier
                .align(Alignment.TopStart)
                .padding(12.dp)
                .clip(RoundedCornerShape(999.dp))
                .background(ElviraColors.Background.copy(alpha = 0.82f))
                .padding(horizontal = 12.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(8.dp)
                    .clip(CircleShape)
                    .background(if (sceneIsAlert) ElviraColors.WarnText else ElviraColors.MintAccent),
            )
            Text(
                text = sceneStatusLabel,
                color = if (sceneIsAlert) ElviraColors.WarnText else ElviraColors.TextPrimary,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
            )
        }

        // Optional scene-specific controls (Night extension & Sunset Silhouette) when not in Match mode
        if (mode != GuidanceMode.MATCH && (nightSupported || preferSilhouette || sceneIsAlert)) {
            Row(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(12.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                if (nightSupported) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(
                                if (nightEnabled) ElviraColors.MintAccent else ElviraColors.Surface.copy(alpha = 0.85f)
                            )
                            .clickable(onClick = onToggleNight)
                            .heightIn(min = 48.dp)
                            .padding(horizontal = 12.dp, vertical = 8.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = if (nightEnabled) "Night ON" else "Night",
                            color = if (nightEnabled) ElviraColors.MintInk else ElviraColors.TextPrimary,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                }
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(
                            if (preferSilhouette) ElviraColors.MintAccent else ElviraColors.Surface.copy(alpha = 0.85f)
                        )
                        .clickable(onClick = onToggleSilhouette)
                        .heightIn(min = 48.dp)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = if (preferSilhouette) "Silhouette ON" else "Silhouette",
                        color = if (preferSilhouette) ElviraColors.MintInk else ElviraColors.TextPrimary,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                    )
                }
            }
        }

        if (noticeMessage != null && cameraError == null) {
            Text(
                text = noticeMessage,
                color = ElviraColors.WarnText,
                fontSize = 13.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .padding(12.dp)
                    .background(ElviraColors.WarnBackground.copy(alpha = 0.92f), RoundedCornerShape(12.dp))
                    .padding(horizontal = 14.dp, vertical = 8.dp),
            )
        }

        if (cameraError != null) {
            Column(
                modifier = Modifier
                    .align(Alignment.Center)
                    .padding(24.dp)
                    .background(ElviraColors.DangerBackground.copy(alpha = 0.95f), RoundedCornerShape(16.dp))
                    .padding(18.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Text(
                    text = cameraError,
                    color = ElviraColors.DangerText,
                    fontSize = 14.sp,
                    textAlign = TextAlign.Center,
                )
                Button(
                    onClick = onRetryCamera,
                    modifier = Modifier.heightIn(min = 48.dp),
                    shape = RoundedCornerShape(999.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = ElviraColors.MintAccent,
                        contentColor = ElviraColors.MintInk,
                    ),
                ) {
                    Text("Retry", fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
private fun GuidanceBanner(
    guidanceText: String,
    hasActiveTip: Boolean,
    onDismissTip: () -> Unit,
) {
    Row(
        modifier = Modifier
            .heightIn(min = 48.dp)
            .then(
                if (hasActiveTip) {
                    Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(ElviraColors.SurfaceRaised)
                        .clickable(onClick = onDismissTip)
                        .padding(horizontal = 14.dp, vertical = 8.dp)
                } else {
                    Modifier
                }
            ),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(
            text = guidanceText,
            color = ElviraColors.MintText,
            fontSize = 16.sp,
            fontWeight = FontWeight.Medium,
            textAlign = TextAlign.Center,
            modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
        )
        if (hasActiveTip) {
            Text(
                text = "Dismiss",
                color = ElviraColors.TextSecondary,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
            )
        }
    }
}

@Composable
private fun ModeSelectorRow(
    mode: GuidanceMode,
    compact: Boolean,
    onModeChange: (GuidanceMode) -> Unit,
) {
    Row(horizontalArrangement = Arrangement.spacedBy(if (compact) 4.dp else 12.dp)) {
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
                    .padding(horizontal = if (compact) 6.dp else 12.dp)
                    .semantics { this.selected = selected; role = Role.Tab },
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = label,
                    fontSize = if (compact) 13.sp else 15.sp,
                    color = if (selected) ElviraColors.TextPrimary else ElviraColors.TextSecondary,
                    fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                    textDecoration = if (selected) TextDecoration.Underline else TextDecoration.None,
                )
            }
        }
    }
}

@Composable
private fun ShutterButton(
    captureBusy: Boolean,
    onShutter: () -> Unit,
) {
    Box(
        modifier = Modifier
            .size(74.dp)
            .clip(CircleShape)
            .border(3.5.dp, Color.White, CircleShape)
            .padding(6.dp)
            .clip(CircleShape)
            .background(if (captureBusy) ElviraColors.TextSecondary else Color.White)
            .clickable(enabled = !captureBusy, onClick = onShutter)
            .semantics {
                role = Role.Button
                contentDescription = if (captureBusy) "Saving photo" else "Take photo"
            },
    )
}

@Composable
private fun SetButton(setCount: Int, onOpenSet: () -> Unit) {
    Box(
        modifier = Modifier
            .sizeIn(minWidth = 56.dp, minHeight = 48.dp)
            .clip(RoundedCornerShape(12.dp))
            .clickable(onClick = onOpenSet)
            .padding(horizontal = 8.dp)
            .semantics {
                role = Role.Button
                contentDescription = "Open photo set with $setCount photos"
            },
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = if (setCount > 0) "Set ($setCount)" else "Set",
            color = ElviraColors.TextPrimary,
            fontSize = 15.sp,
            fontWeight = FontWeight.Medium,
        )
    }
}

@Composable
private fun TipsButton(tipsMuted: Boolean, onTipsToggle: () -> Unit) {
    TextButton(
        onClick = onTipsToggle,
        modifier = Modifier.sizeIn(minWidth = 56.dp, minHeight = 48.dp),
    ) {
        Text(
            text = if (tipsMuted) "Tips off" else "Tips",
            color = if (tipsMuted) ElviraColors.TextSecondary else ElviraColors.MintText,
            fontSize = 15.sp,
        )
    }
}
