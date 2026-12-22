package com.elvirainfotech.aicamera

import android.app.Application
import androidx.room.Room
import com.elvirainfotech.aicamera.data.AppDatabase
import com.elvirainfotech.aicamera.data.CaptureRepository
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

class ElviraCameraApp : Application() {
    lateinit var database: AppDatabase
        private set
    lateinit var repository: CaptureRepository
        private set

    private val appScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onCreate() {
        super.onCreate()
        database = Room.databaseBuilder(
            this,
            AppDatabase::class.java,
            "elvira_camera.db",
        ).build()
        repository = CaptureRepository(this, database.cameraDao())
        appScope.launch {
            repository.reconcileOnStartup()
        }
    }
}
