package com.elvirainfotech.aicamera.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.elvirainfotech.aicamera.data.CaptureEntity
import com.elvirainfotech.aicamera.ui.theme.ElviraColors

@Composable
fun PhotoSetScreen(
    captures: List<CaptureEntity>,
    selectedIds: Set<String>,
    activeReferenceId: String?,
    exportStatusMessage: String?,
    failedCount: Int,
    onToggleSelect: (String) -> Unit,
    onSaveCopies: () -> Unit,
    onRetryFailed: () -> Unit,
    onAddAnotherPhoto: () -> Unit,
    onDeleteSelected: () -> Unit,
) {
    var showDeleteDialog by remember { mutableStateOf(false) }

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
                text = "Set of ${captures.size}",
                color = ElviraColors.TextPrimary,
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold,
            )
        }

        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            modifier = Modifier.weight(1f).padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            items(captures, key = { it.captureId }) { capture ->
                val isSelected = capture.captureId in selectedIds
                val isRef = capture.captureId == activeReferenceId
                Box(
                    modifier = Modifier
                        .aspectRatio(1f)
                        .background(ElviraColors.Surface, RoundedCornerShape(10.dp))
                        .border(
                            width = if (isSelected) 2.dp else 1.dp,
                            color = if (isSelected) ElviraColors.MintAccent else ElviraColors.SurfaceRaised,
                            shape = RoundedCornerShape(10.dp),
                        )
                        .clickable { onToggleSelect(capture.captureId) }
                        .semantics { selected = isSelected }
                        .padding(10.dp),
                ) {
                    if (isRef) {
                        Text(
                            text = "Reference",
                            color = ElviraColors.MintAccent,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.align(Alignment.BottomStart),
                        )
                    }
                    Text(
                        text = if (isSelected) "Selected" else "Shot ${capture.orderIndex + 1}",
                        color = ElviraColors.TextSecondary,
                        fontSize = 12.sp,
                        modifier = Modifier.align(Alignment.TopEnd),
                    )
                }
            }
        }

        Column(
            modifier = Modifier.fillMaxWidth().padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(
                text = if (selectedIds.size == 1) "1 photo selected" else "${selectedIds.size} photos selected",
                color = ElviraColors.TextPrimary,
                fontWeight = FontWeight.Medium,
            )
            Text(
                text = "Originals stay unchanged.",
                color = ElviraColors.TextSecondary,
                fontSize = 14.sp,
            )
            if (exportStatusMessage != null) {
                Text(
                    text = exportStatusMessage,
                    color = if (failedCount > 0) ElviraColors.WarnText else ElviraColors.MintText,
                    fontSize = 14.sp,
                )
            }

            Button(
                onClick = if (failedCount > 0) onRetryFailed else onSaveCopies,
                enabled = selectedIds.isNotEmpty() || failedCount > 0,
                modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp),
                shape = RoundedCornerShape(999.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = ElviraColors.MintAccent,
                    contentColor = ElviraColors.MintInk,
                ),
            ) {
                Text(
                    text = if (failedCount > 0) "Retry $failedCount" else "Save copies",
                    fontWeight = FontWeight.SemiBold,
                )
            }

            TextButton(
                onClick = onAddAnotherPhoto,
                modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
            ) {
                Text("Add another photo", color = ElviraColors.TextPrimary)
            }

            if (selectedIds.isNotEmpty()) {
                TextButton(
                    onClick = { showDeleteDialog = true },
                    modifier = Modifier.fillMaxWidth().heightIn(min = 44.dp),
                ) {
                    Text("Delete selected", color = ElviraColors.DangerText)
                }
            }
        }
    }

    if (showDeleteDialog) {
        AlertDialog(
            onDismissRequest = { showDeleteDialog = false },
            containerColor = ElviraColors.Surface,
            title = { Text("Delete local originals?", color = ElviraColors.TextPrimary) },
            text = {
                Text(
                    "Previously exported gallery copies remain intact after local deletion.",
                    color = ElviraColors.TextSecondary,
                )
            },
            confirmButton = {
                TextButton(onClick = { showDeleteDialog = false; onDeleteSelected() }) {
                    Text("Delete", color = ElviraColors.DangerText)
                }
            },
            dismissButton = {
                TextButton(onClick = { showDeleteDialog = false }) {
                    Text("Cancel", color = ElviraColors.TextPrimary)
                }
            },
        )
    }
}
