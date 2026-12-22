package com.elvirainfotech.aicamera.ui.screens

import android.graphics.Bitmap
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.elvirainfotech.aicamera.data.CaptureEntity
import com.elvirainfotech.aicamera.data.PhotoSetEntity
import com.elvirainfotech.aicamera.ui.theme.ElviraColors
import com.elvirainfotech.aicamera.ui.util.BitmapLoader

@Composable
fun PhotoSetScreen(
    allSets: List<PhotoSetEntity>,
    activeSetId: String?,
    captures: List<CaptureEntity>,
    selectedIds: Set<String>,
    activeReferenceId: String?,
    exportBusy: Boolean,
    exportStatusMessage: String?,
    failedCount: Int,
    onSelectSet: (String) -> Unit,
    onCreateNewSet: () -> Unit,
    onToggleSelect: (String) -> Unit,
    onSelectAll: () -> Unit,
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
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 52.dp)
                .padding(horizontal = 16.dp),
        ) {
            Text(
                text = "Set of ${captures.size}",
                color = ElviraColors.TextPrimary,
                fontSize = 18.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .align(Alignment.Center)
                    .semantics { heading() },
            )
            if (captures.isNotEmpty() && selectedIds.size < captures.size) {
                TextButton(
                    onClick = onSelectAll,
                    modifier = Modifier
                        .align(Alignment.CenterEnd)
                        .heightIn(min = 48.dp),
                ) {
                    Text("Select all", color = ElviraColors.MintText, fontSize = 13.sp)
                }
            }
        }

        // Multiple product sets switcher + New set action
        LazyRow(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            items(allSets, key = { it.setId }) { set ->
                val isCurrent = set.setId == activeSetId
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(if (isCurrent) ElviraColors.MintAccent else ElviraColors.Surface)
                        .clickable { onSelectSet(set.setId) }
                        .heightIn(min = 48.dp)
                        .padding(horizontal = 14.dp, vertical = 8.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = set.title,
                        color = if (isCurrent) ElviraColors.MintInk else ElviraColors.TextPrimary,
                        fontSize = 13.sp,
                        fontWeight = if (isCurrent) FontWeight.SemiBold else FontWeight.Normal,
                    )
                }
            }
            item {
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .border(1.dp, ElviraColors.MintText, RoundedCornerShape(999.dp))
                        .clickable(onClick = onCreateNewSet)
                        .heightIn(min = 48.dp)
                        .padding(horizontal = 14.dp, vertical = 8.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = "+ New set",
                        color = ElviraColors.MintText,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                    )
                }
            }
        }

        if (captures.isEmpty()) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(32.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = "No photos in this set yet.\nTap 'Add another photo' to start shooting.",
                    color = ElviraColors.TextSecondary,
                    fontSize = 15.sp,
                    textAlign = TextAlign.Center,
                )
            }
        } else {
            LazyVerticalGrid(
                columns = GridCells.Fixed(2),
                modifier = Modifier.weight(1f).padding(horizontal = 16.dp),
                horizontalArrangement = Arrangement.spacedBy(12.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                items(captures, key = { it.captureId }) { capture ->
                    CaptureThumbnailTile(
                        capture = capture,
                        isSelected = capture.captureId in selectedIds,
                        isRef = capture.captureId == activeReferenceId,
                        onClick = { onToggleSelect(capture.captureId) },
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
                    textAlign = TextAlign.Center,
                )
            }

            Button(
                onClick = if (failedCount > 0) onRetryFailed else onSaveCopies,
                enabled = !exportBusy && (selectedIds.isNotEmpty() || failedCount > 0),
                modifier = Modifier.fillMaxWidth().heightIn(min = 52.dp),
                shape = RoundedCornerShape(999.dp),
                colors = ButtonDefaults.buttonColors(
                    containerColor = ElviraColors.MintAccent,
                    contentColor = ElviraColors.MintInk,
                ),
            ) {
                Text(
                    text = when {
                        exportBusy -> "Saving..."
                        failedCount > 0 -> "Retry $failedCount"
                        else -> "Save copies"
                    },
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
                    modifier = Modifier.fillMaxWidth().heightIn(min = 48.dp),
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
            title = { Text("Delete selected photos?", color = ElviraColors.TextPrimary) },
            text = {
                Text(
                    "This removes the selected originals from this app. Any copies already saved to your gallery stay untouched.",
                    color = ElviraColors.TextSecondary,
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    showDeleteDialog = false
                    onDeleteSelected()
                }) {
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

@Composable
private fun CaptureThumbnailTile(
    capture: CaptureEntity,
    isSelected: Boolean,
    isRef: Boolean,
    onClick: () -> Unit,
) {
    var thumb by remember(capture.finalFilePath) { mutableStateOf<Bitmap?>(null) }

    LaunchedEffect(capture.finalFilePath) {
        thumb = BitmapLoader.loadScaledBitmap(capture.finalFilePath, maxDimensionPx = 420)
    }

    Box(
        modifier = Modifier
            .aspectRatio(1f)
            .clip(RoundedCornerShape(10.dp))
            .background(ElviraColors.Surface)
            .border(
                width = if (isSelected) 2.5.dp else 1.dp,
                color = if (isSelected) ElviraColors.MintAccent else ElviraColors.SurfaceRaised,
                shape = RoundedCornerShape(10.dp),
            )
            .clickable(onClick = onClick)
            .semantics { selected = isSelected },
    ) {
        val loaded = thumb
        if (loaded != null) {
            Image(
                bitmap = loaded.asImageBitmap(),
                contentDescription = "Photo ${capture.orderIndex + 1}",
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
            )
        }

        if (isRef) {
            Text(
                text = "Reference",
                color = ElviraColors.MintInk,
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .padding(8.dp)
                    .background(ElviraColors.MintAccent, RoundedCornerShape(999.dp))
                    .padding(horizontal = 8.dp, vertical = 3.dp),
            )
        }

        Text(
            text = if (isSelected) "Selected" else "#${capture.orderIndex + 1}",
            color = if (isSelected) ElviraColors.MintInk else Color.White,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(8.dp)
                .background(
                    if (isSelected) ElviraColors.MintAccent else Color.Black.copy(alpha = 0.65f),
                    RoundedCornerShape(999.dp),
                )
                .padding(horizontal = 8.dp, vertical = 3.dp),
        )
    }
}
