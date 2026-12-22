package com.elvirainfotech.aicamera.export

import android.content.ContentValues
import android.content.Context
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import com.elvirainfotech.aicamera.data.CameraDao
import com.elvirainfotech.aicamera.data.CaptureEntity
import com.elvirainfotech.aicamera.data.ExportReceiptEntity
import com.elvirainfotech.aicamera.data.ExportStatus
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.util.UUID

data class ExportBatchSummary(
    val exportBatchId: String,
    val total: Int,
    val succeeded: Int,
    val failed: Int,
    val firstError: String? = null,
) {
    val statusMessage: String
        get() = if (failed == 0) {
            if (total == 1) "1 copy saved to Gallery (DCIM/ElviraAICamera)." else "$succeeded of $total saved to Gallery (DCIM/ElviraAICamera)."
        } else {
            val reason = if (!firstError.isNullOrBlank()) " ($firstError)" else ""
            "$succeeded of $total saved. Retry $failed.$reason"
        }
}

/**
 * Exports selected unmodified original JPEGs to Pictures/ElviraAICamera via MediaStore.
 * Tracks per-item ExportReceiptEntity rows so retries only retry failed items without duplicates.
 */
class MediaStoreExporter(
    private val context: Context,
    private val dao: CameraDao,
) {
    suspend fun exportBatch(
        captures: List<CaptureEntity>,
        existingBatchId: String? = null,
    ): ExportBatchSummary = withContext(Dispatchers.IO) {
        val batchId = existingBatchId ?: UUID.randomUUID().toString()
        val existingByCapture = dao.getReceiptsForBatch(batchId).associateBy { it.captureId }

        var succeeded = 0
        var failed = 0
        var firstError: String? = null

        for (capture in captures) {
            val prev = existingByCapture[capture.captureId]
            if (prev?.status == ExportStatus.SUCCEEDED.name) {
                succeeded++
                continue
            }

            val sourceFile = File(capture.finalFilePath)
            if (!sourceFile.exists() || sourceFile.length() == 0L) {
                dao.upsertExportReceipt(
                    ExportReceiptEntity(
                        receiptId = prev?.receiptId ?: UUID.randomUUID().toString(),
                        exportBatchId = batchId,
                        captureId = capture.captureId,
                        mediaStoreUri = null,
                        status = ExportStatus.FAILED.name,
                        errorMessage = "Original JPEG missing.",
                        exportedAt = System.currentTimeMillis(),
                    )
                )
                failed++
                continue
            }

            val resolver = context.contentResolver
            var insertedUri: Uri? = null
            try {
                val collection = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                } else {
                    MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                }
                val nowMs = System.currentTimeMillis()
                val values = ContentValues().apply {
                    put(MediaStore.Images.Media.DISPLAY_NAME, "elvira_${capture.captureId.take(8)}.jpg")
                    put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg")
                    put(MediaStore.Images.Media.DATE_ADDED, nowMs / 1000L)
                    put(MediaStore.Images.Media.DATE_MODIFIED, nowMs / 1000L)
                    put(MediaStore.Images.Media.DATE_TAKEN, nowMs)
                    put(MediaStore.Images.Media.SIZE, sourceFile.length())
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        put(MediaStore.Images.Media.RELATIVE_PATH, "${Environment.DIRECTORY_DCIM}/ElviraAICamera")
                        put(MediaStore.Images.Media.IS_PENDING, 1)
                    }
                }
                insertedUri = resolver.insert(collection, values)
                    ?: throw IllegalStateException("MediaStore insert returned null")

                resolver.openOutputStream(insertedUri)?.use { out ->
                    sourceFile.inputStream().use { input -> input.copyTo(out) }
                } ?: throw IllegalStateException("Could not open output stream")

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val doneValues = ContentValues().apply { put(MediaStore.Images.Media.IS_PENDING, 0) }
                    resolver.update(insertedUri, doneValues, null, null)
                } else {
                    MediaScannerConnection.scanFile(context, arrayOf(sourceFile.absolutePath), arrayOf("image/jpeg"), null)
                }

                dao.upsertExportReceipt(
                    ExportReceiptEntity(
                        receiptId = prev?.receiptId ?: UUID.randomUUID().toString(),
                        exportBatchId = batchId,
                        captureId = capture.captureId,
                        mediaStoreUri = insertedUri.toString(),
                        status = ExportStatus.SUCCEEDED.name,
                        errorMessage = null,
                        exportedAt = System.currentTimeMillis(),
                    )
                )
                succeeded++
            } catch (e: Exception) {
                // Cleanup incomplete gallery copy on failure
                if (insertedUri != null) {
                    runCatching { resolver.delete(insertedUri, null, null) }
                }
                dao.upsertExportReceipt(
                    ExportReceiptEntity(
                        receiptId = prev?.receiptId ?: UUID.randomUUID().toString(),
                        exportBatchId = batchId,
                        captureId = capture.captureId,
                        mediaStoreUri = null,
                        status = ExportStatus.FAILED.name,
                        errorMessage = e.message,
                        exportedAt = System.currentTimeMillis(),
                    )
                )
                failed++
                if (firstError == null) firstError = e.message
            }
        }

        ExportBatchSummary(batchId, captures.size, succeeded, failed, firstError)
    }
}
