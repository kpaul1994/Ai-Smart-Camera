package com.elvirainfotech.aicamera.data

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

@Dao
interface CameraDao {
    @Query("SELECT * FROM photo_sets WHERE isArchived = 0 ORDER BY updatedAt DESC")
    fun observeActiveSets(): Flow<List<PhotoSetEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertSet(set: PhotoSetEntity)

    @Query("SELECT * FROM photo_sets WHERE setId = :setId LIMIT 1")
    suspend fun getSetById(setId: String): PhotoSetEntity?

    @Query("SELECT * FROM photo_sets")
    suspend fun getAllSets(): List<PhotoSetEntity>

    @Query("SELECT * FROM captures WHERE parentSetId = :setId AND status = 'READY' ORDER BY orderIndex ASC, capturedAt ASC")
    fun observeReadyCaptures(setId: String): Flow<List<CaptureEntity>>

    @Query("SELECT * FROM captures WHERE status = 'WRITING_TEMP'")
    suspend fun getPendingTempCaptures(): List<CaptureEntity>

    @Query("SELECT * FROM captures WHERE captureId = :captureId LIMIT 1")
    suspend fun getCaptureById(captureId: String): CaptureEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertCapture(capture: CaptureEntity)

    @Query("DELETE FROM captures WHERE captureId = :captureId")
    suspend fun deleteCaptureById(captureId: String)

    @Query("SELECT * FROM preferences WHERE id = 1 LIMIT 1")
    suspend fun getPreferences(): PreferencesEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertPreferences(prefs: PreferencesEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertDeviceProfile(profile: DeviceProfileEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertExportReceipt(receipt: ExportReceiptEntity)

    @Query("SELECT * FROM export_receipts WHERE exportBatchId = :batchId")
    suspend fun getReceiptsForBatch(batchId: String): List<ExportReceiptEntity>
}

@Database(
    entities = [
        DeviceProfileEntity::class,
        PhotoSetEntity::class,
        CaptureEntity::class,
        PreferencesEntity::class,
        ExportReceiptEntity::class,
    ],
    version = 1,
    exportSchema = false,
)
abstract class AppDatabase : RoomDatabase() {
    abstract fun cameraDao(): CameraDao
}
