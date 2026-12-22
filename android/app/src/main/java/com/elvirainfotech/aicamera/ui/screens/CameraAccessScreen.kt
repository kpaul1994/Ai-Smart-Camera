package com.elvirainfotech.aicamera.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.elvirainfotech.aicamera.ui.theme.ElviraColors

@Composable
fun CameraAccessScreen(
    isDenied: Boolean,
    isPermanentlyDenied: Boolean,
    onContinue: () -> Unit,
    onMaybeLater: () -> Unit,
    onOpenSettings: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ElviraColors.Background)
            .safeDrawingPadding()
            .padding(horizontal = 24.dp, vertical = 20.dp),
        verticalArrangement = Arrangement.SpaceBetween,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = "Camera access",
            color = ElviraColors.TextPrimary,
            fontSize = 18.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier.semantics { heading() },
        )

        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(
                text = if (isDenied) "Camera permission needed" else "Take product photos",
                color = ElviraColors.TextPrimary,
                fontSize = 26.sp,
                fontWeight = FontWeight.SemiBold,
                textAlign = TextAlign.Center,
            )
            Spacer(modifier = Modifier.height(16.dp))
            Text(
                text = if (isPermanentlyDenied) {
                    "Camera access is blocked in settings. Enable it to return to the live preview."
                } else {
                    "Allow camera access to see the live preview."
                },
                color = ElviraColors.TextSecondary,
                fontSize = 16.sp,
                textAlign = TextAlign.Center,
            )
            if (!isDenied) {
                Spacer(modifier = Modifier.height(12.dp))
                Text(
                    text = "Photos stay on this phone.",
                    color = ElviraColors.TextSecondary,
                    fontSize = 16.sp,
                    textAlign = TextAlign.Center,
                )
            }
        }

        Column(
            modifier = Modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            if (isPermanentlyDenied) {
                Button(
                    onClick = onOpenSettings,
                    modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp),
                    shape = RoundedCornerShape(999.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = ElviraColors.MintAccent,
                        contentColor = ElviraColors.MintInk,
                    ),
                ) {
                    Text("Open Settings", fontWeight = FontWeight.SemiBold)
                }
            } else {
                Button(
                    onClick = onContinue,
                    modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp),
                    shape = RoundedCornerShape(999.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = ElviraColors.MintAccent,
                        contentColor = ElviraColors.MintInk,
                    ),
                ) {
                    Text(if (isDenied) "Retry" else "Continue", fontWeight = FontWeight.SemiBold)
                }
                if (isDenied) {
                    TextButton(
                        onClick = onOpenSettings,
                        modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
                    ) {
                        Text("Open Settings", color = ElviraColors.MintText)
                    }
                }
            }

            TextButton(
                onClick = onMaybeLater,
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
            ) {
                Text("Maybe later", color = ElviraColors.TextPrimary)
            }
        }
    }
}
