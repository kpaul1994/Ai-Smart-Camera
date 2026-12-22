package com.elvirainfotech.aicamera.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.elvirainfotech.aicamera.ui.theme.ElviraColors

@Composable
fun ReviewShotScreen(
    blurFlagged: Boolean,
    previewContent: @Composable BoxScope.() -> Unit,
    onUseAsReference: () -> Unit,
    onKeepPhoto: () -> Unit,
    onRetake: () -> Unit,
) {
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
            )
        }

        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
            previewContent()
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
