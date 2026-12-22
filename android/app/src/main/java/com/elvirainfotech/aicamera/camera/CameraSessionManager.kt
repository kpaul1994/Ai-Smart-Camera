package com.elvirainfotech.aicamera.camera

import android.content.Context
import android.os.Build
import android.os.PowerManager
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.FocusMeteringAction
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.Preview
import androidx.camera.extensions.ExtensionMode
import androidx.camera.extensions.ExtensionsManager
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import androidx.lifecycle.LifecycleOwner
import com.elvirainfotech.aicamera.analysis.ThermalLevel
import java.io.File
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicLong

/**
 * Single owner for the active rear camera session.
 * Shutter calls execute directly using the last stable configuration without waiting for analysis.
 */
class CameraSessionManager(
    private val context: Context,
) {
    private val analysisExecutor: ExecutorService = Executors.newSingleThreadExecutor()
    private val sessionCounter = AtomicLong(0L)
    private var cameraProvider: ProcessCameraProvider? = null
    private var activeCamera: Camera? = null
    private var imageCapture: ImageCapture? = null

    val currentSessionId: Long
        get() = sessionCounter.get()

    fun currentThermalLevel(): ThermalLevel {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return ThermalLevel.NONE
        val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
        return when (pm.currentThermalStatus) {
            PowerManager.THERMAL_STATUS_LIGHT -> ThermalLevel.LIGHT
            PowerManager.THERMAL_STATUS_MODERATE -> ThermalLevel.MODERATE
            PowerManager.THERMAL_STATUS_SEVERE -> ThermalLevel.SEVERE
            PowerManager.THERMAL_STATUS_CRITICAL,
            PowerManager.THERMAL_STATUS_EMERGENCY,
            PowerManager.THERMAL_STATUS_SHUTDOWN -> ThermalLevel.CRITICAL
            else -> ThermalLevel.NONE
        }
    }

    fun bindRearCamera(
        lifecycleOwner: LifecycleOwner,
        previewView: PreviewView,
        enableNightExtension: Boolean = false,
        analyzer: ImageAnalysis.Analyzer,
        onNightSupportDetected: (Boolean) -> Unit = {},
        onError: (String) -> Unit,
    ) {
        val sessionId = sessionCounter.incrementAndGet()
        val future = ProcessCameraProvider.getInstance(context)
        future.addListener({
            runCatching {
                val provider = future.get()
                provider.unbindAll()
                cameraProvider = provider

                val baseSelector = CameraSelector.DEFAULT_BACK_CAMERA
                var finalSelector = baseSelector

                runCatching {
                    val extManager = ExtensionsManager.getInstanceAsync(context, provider).get()
                    val nightSupported = extManager.isExtensionAvailable(baseSelector, ExtensionMode.NIGHT)
                    onNightSupportDetected(nightSupported)
                    if (enableNightExtension && nightSupported) {
                        finalSelector = extManager.getExtensionEnabledCameraSelector(baseSelector, ExtensionMode.NIGHT)
                    }
                }.onFailure {
                    onNightSupportDetected(false)
                }

                val preview = Preview.Builder().build().also {
                    it.setSurfaceProvider(previewView.surfaceProvider)
                }

                val capture = ImageCapture.Builder()
                    .setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY)
                    .build()
                imageCapture = capture

                val analysis = ImageAnalysis.Builder()
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .build()
                    .also {
                        it.setAnalyzer(analysisExecutor) { proxy ->
                            try {
                                if (sessionId == sessionCounter.get()) {
                                    analyzer.analyze(proxy)
                                }
                            } finally {
                                proxy.close()
                            }
                        }
                    }

                activeCamera = provider.bindToLifecycle(
                    lifecycleOwner,
                    finalSelector,
                    preview,
                    capture,
                    analysis,
                )
            }.onFailure {
                onError("Camera unavailable. Close the other app and try again.")
            }
        }, ContextCompat.getMainExecutor(context))
    }

    @androidx.annotation.OptIn(androidx.camera.camera2.interop.ExperimentalCamera2Interop::class)
    fun applyExposureCompensation(targetEv: Int): Boolean {
        val camera = activeCamera ?: return false
        return Camera2CapabilityAdapter.applyExposureCompensationSafely(camera, targetEv)
    }

    fun currentEvIndex(): Int {
        val camera = activeCamera ?: return 0
        return runCatching { camera.cameraInfo.exposureState.exposureCompensationIndex }.getOrDefault(0)
    }

    fun tapToFocus(previewView: PreviewView, x: Float, y: Float) {
        val camera = activeCamera ?: return
        val point = previewView.meteringPointFactory.createPoint(x, y)
        val action = FocusMeteringAction.Builder(point, FocusMeteringAction.FLAG_AF or FocusMeteringAction.FLAG_AE)
            .build()
        camera.cameraControl.startFocusAndMetering(action)
    }

    fun captureToTempFile(
        outputFile: File,
        onSuccess: () -> Unit,
        onFailure: (Throwable) -> Unit,
    ) {
        val capture = imageCapture ?: run {
            onFailure(IllegalStateException("Camera not ready."))
            return
        }
        val output = ImageCapture.OutputFileOptions.Builder(outputFile).build()
        capture.takePicture(
            output,
            ContextCompat.getMainExecutor(context),
            object : ImageCapture.OnImageSavedCallback {
                override fun onImageSaved(outputFileResults: ImageCapture.OutputFileResults) = onSuccess()
                override fun onError(exception: ImageCaptureException) = onFailure(exception)
            },
        )
    }

    fun release() {
        cameraProvider?.unbindAll()
        activeCamera = null
        imageCapture = null
        analysisExecutor.shutdown()
    }
}
