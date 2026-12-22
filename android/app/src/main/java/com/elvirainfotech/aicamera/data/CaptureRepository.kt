package com.elvirainfotech.aicamera.data

import android.content.Context
import android.graphics.BitmapFactory
import androidx.exifinterface.media.ExifInterface
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.util.UUID

/**
 * Owns atomic private-storage JPEG persistence and startup crash reconciliation.
 * Never overwrites an existing original on retake or failed capture.
 */
class CaptureRepository(
    context: Context,
    private val dao: CameraDao,
) {
    private val tmpDir = File(context.filesDir, "captures_tmp").apply { mkdirs() }
    private val finalDir = File(context.filesDir, "captures").apply { mkdirs() }

    fun createTempCaptureTarget(): Pair<String, File> {
        val id = UUID.randomUUID().toString()
        val file = File(tmpDir, "$id.tmp.jpg")
        return id to file
    }

    suspend fun beginTempRecord(captureId: String, setId: String, orderIndex: Int, tempFile: File) {
        dao.upsertCapture(
            CaptureEntity(
                captureId = captureId,
                parentSetId = setId,
                orderIndex = orderIndex,
                tempFilePath = tempFile.absolutePath,
                finalFilePath = File(finalDir, "$captureId.jpg").absolutePath,
                orientationDegrees = 0,
                widthPx = 0,
                heightPx = 0,
                capturedAt = System.currentTimeMillis(),
                status = CaptureStatus.WRITING_TEMP.name,
            )
        )
    }

    /**
     * Verifies decode bounds + EXIF orientation before atomically promoting the temp JPEG to READY.
     */
    suspend fun verifyAndCommit(
        captureId: String,
        tempFile: File,
        requestedExposureJson: String? = null,
        actualExposureJson: String? = null,
        blurFlagged: Boolean = false,
    ): Result<CaptureEntity> = withContext(Dispatchers.IO) {
        runCatching {
            val existing = dao.getCaptureById(captureId)
                ?: throw IOException("Missing temp database record for capture.")
            val (w, h, orient) = verifyJpeg(tempFile)
            val finalFile = File(finalDir, "$captureId.jpg")
            if (!tempFile.renameTo(finalFile)) {
                tempFile.copyTo(finalFile, overwrite = false)
                tempFile.delete()
            }
            val ready = existing.copy(
                finalFilePath = finalFile.absolutePath,
                widthPx = w,
                heightPx = h,
                orientationDegrees = orient,
                requestedExposureJson = requestedExposureJson,
                actualExposureJson = actualExposureJson,
                blurFlagged = blurFlagged,
                status = CaptureStatus.READY.name,
            )
            dao.upsertCapture(ready)
            ready
        }.onFailure {
            runCatching { tempFile.delete() }
            runCatching { dao.deleteCaptureById(captureId) }
        }
    }

    /**
     * Reconciles interrupted writes on application startup.
     * - Valid readable temp JPEGs are recovered to READY.
     * - Corrupt/incomplete temp artifacts and orphaned temp files are deleted.
     * - Dangling activeReferenceId pointers are cleared safely.
     */
    suspend fun reconcileOnStartup() = withContext(Dispatchers.IO) {
        val pending = dao.getPendingTempCaptures()
        val trackedTempPaths = mutableSetOf<String>()

        for (record in pending) {
            val tmp = File(record.tempFilePath)
            trackedTempPaths += tmp.absolutePath
            if (tmp.exists() && tmp.length() > 0L) {
                val recovered = runCatching {
                    val (w, h, orient) = verifyJpeg(tmp)
                    val dest = File(finalDir, "${record.captureId}.jpg")
                    if (!tmp.renameTo(dest)) {
                        tmp.copyTo(dest, overwrite = false)
                        tmp.delete()
                    }
                    dao.upsertCapture(
                        record.copy(
                            finalFilePath = dest.absolutePath,
                            widthPx = w,
                            heightPx = h,
                            orientationDegrees = orient,
                            status = CaptureStatus.READY.name,
                        )
                    )
                }
                if (recovered.isFailure) {
                    tmp.delete()
                    dao.deleteCaptureById(record.captureId)
                }
            } else {
                dao.deleteCaptureById(record.captureId)
            }
        }

        // Remove any unindexed orphan temp files
        tmpDir.listFiles()?.forEach { file ->
            if (file.absolutePath !in trackedTempPaths) {
                file.delete()
            }
        }

        // Ensure activeReferenceId points to an existing READY capture
        dao.getAllSets().forEach { set ->
            val refId = set.activeReferenceId
            if (refId != null) {
                val ref = dao.getCaptureById(refId)
                if (ref == null || ref.status != CaptureStatus.READY.name || !File(ref.finalFilePath).exists()) {
                    dao.upsertSet(set.copy(activeReferenceId = null, updatedAt = System.currentTimeMillis()))
                }
            }
        }
    }

    private fun verifyJpeg(file: File): Triple<Int, Int, Int> {
        if (!file.exists() || file.length() < 256L) {
            throw IOException("Photo could not be saved. Free up space and try again.")
        }
        val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.absolutePath, opts)
        if (opts.outWidth <= 0 || opts.outHeight <= 0) {
            throw IOException("Captured JPEG failed decode verification.")
        }
        val exif = ExifInterface(file.absolutePath)
        val orientation = when (exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)) {
            ExifInterface.ORIENTATION_ROTATE_90 -> 90
            ExifInterface.ORIENTATION_ROTATE_180 -> 180
            ExifInterface.ORIENTATION_ROTATE_270 -> 270
            else -> 0
        }
        return Triple(opts.outWidth, opts.outHeight, orientation)
    }
}
