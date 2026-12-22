package com.elvirainfotech.aicamera.ui.screens

import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.elvirainfotech.aicamera.ui.theme.ElviraColors
import com.elvirainfotech.aicamera.ui.util.BitmapLoader

@Composable
fun ReviewShotScreen(
    imagePath: String?,
    blurFlagged: Boolean,
    onUseAsReference: () -> Unit,
    onKeepPhoto: () -> Unit,
    onRetake: () -> Unit,
) {
    var bitmap by remember(imagePath) { mutableStateOf<Bitmap?>(null) }

    LaunchedEffect(imagePath) {
        bitmap = if (imagePath != null) {
            BitmapLoader.loadScaledBitmap(imagePath, maxDimensionPx = 1440)
        } else {
            null
        }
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
                text = "Review shot",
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
            contentAlignment = Alignment.Center,
        ) {
            val loaded = bitmap
            if (loaded != null) {
                Image(
                    bitmap = loaded.asImageBitmap(),
                    contentDescription = "Captured product photo",
                    contentScale = ContentScale.Fit,
                    modifier = Modifier.fillMaxSize(),
                )
            } else {
                CircularProgressIndicator(color = ElviraColors.MintAccent)
            }

            if (blurFlagged) {
                Text(
                    text = "This shot looks slightly soft. You can keep it or retake without losing it.",
                    color = ElviraColors.WarnText,
                    fontSize = 13.sp,
                    modifier = Modifier
                        .align(Alignment.BottomCenter)
                        .padding(12.dp)
                        .background(ElviraColors.WarnBackground, RoundedCornerShape(12.dp))
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                )
            }
        }

        Column(
            modifier = Modifier.fillMaxWidth().padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Button(
                onClick = onUseAsReference,
                modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp),
                shape = RoundedCornerShape(999.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = ElviraColors.MintAccent,
                    contentColor = ElviraColors.MintInk,
                ),
            ) {
                Text("Use as reference", fontWeight = FontWeight.SemiBold)
            }
            TextButton(
                onClick = onKeepPhoto,
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
            ) {
                Text("Keep photo", color = ElviraColors.TextPrimary)
            }
            TextButton(
                onClick = onRetake,
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
            ) {
                Text("Retake", color = ElviraColors.TextPrimary)
            }
        }
    }
}
