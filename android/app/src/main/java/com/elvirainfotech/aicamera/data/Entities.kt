package com.elvirainfotech.aicamera.data

import androidx.room.Entity
import androidx.room.PrimaryKey

enum class CaptureStatus { WRITING_TEMP, READY, FAILED, DELETED }

enum class ExportStatus { PENDING, SUCCEEDED, FAILED }

@Entity(tableName = "device_profiles")
data class DeviceProfileEntity(
    @PrimaryKey val profileKey: String,
    val model: String,
    val osVersion: String,
    val cameraId: String,
    val lensFacing: String,
    val exposureRangeJson: String,
    val supportedModesJson: String,
    val verifiedExceptionsJson: String,
    val updatedAt: Long,
)

@Entity(tableName = "photo_sets")
data class PhotoSetEntity(
    @PrimaryKey val setId: String,
    val title: String,
    val createdAt: Long,
    val updatedAt: Long,
    val activeReferenceId: String? = null,
    val isArchived: Boolean = false,
)

@Entity(tableName = "captures")
data class CaptureEntity(
    @PrimaryKey val captureId: String,
    val parentSetId: String,
    val orderIndex: Int,
    val tempFilePath: String,
    val finalFilePath: String,
    val orientationDegrees: Int,
    val widthPx: Int,
    val heightPx: Int,
    val capturedAt: Long,
    val requestedExposureJson: String? = null,
    val actualExposureJson: String? = null,
    val blurFlagged: Boolean = false,
    val status: String = CaptureStatus.WRITING_TEMP.name,
)

@Entity(tableName = "preferences")
data class PreferencesEntity(
    @PrimaryKey val id: Int = 1,
    val lastGuidanceMode: String = "AUTO",
    val tipsMuted: Boolean = false,
    val timingsConfigJson: String = "{\"sampleIntervalMs\":200,\"showThresholdMs\":800,\"clearThresholdMs\":500,\"cooldownMs\":4000}",
    val sharedTrainingConsent: Boolean = false, // Strictly false in MVP
)

@Entity(tableName = "export_receipts")
data class ExportReceiptEntity(
    @PrimaryKey val receiptId: String,
    val exportBatchId: String,
    val captureId: String,
    val mediaStoreUri: String? = null,
    val status: String = ExportStatus.PENDING.name,
    val errorMessage: String? = null,
    val exportedAt: Long,
)
