package com.elvirainfotech.aicamera.camera

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.os.Build
import androidx.camera.camera2.interop.Camera2CameraControl
import androidx.camera.camera2.interop.ExperimentalCamera2Interop
import androidx.camera.core.Camera
import com.elvirainfotech.aicamera.analysis.LensCapabilities
import com.elvirainfotech.aicamera.data.DeviceProfileEntity

/**
 * Isolated Camera2 adapter for per-lens capability probing and safe bounded adjustments.
 * Falls back cleanly to native automatic control if any lens rejects a command.
 */
object Camera2CapabilityAdapter {

    fun probeRearLens(context: Context): Pair<LensCapabilities, DeviceProfileEntity> {
        val manager = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager
        val rearId = manager.cameraIdList.firstOrNull { id ->
            val chars = manager.getCameraCharacteristics(id)
            chars.get(CameraCharacteristics.LENS_FACING) == CameraCharacteristics.LENS_FACING_BACK
        } ?: manager.cameraIdList.first()

        val chars = manager.getCameraCharacteristics(rearId)
        val evRange = chars.get(CameraCharacteristics.CONTROL_AE_COMPENSATION_RANGE)
        val evMin = evRange?.lower ?: 0
        val evMax = evRange?.upper ?: 0
        val afModes = chars.get(CameraCharacteristics.CONTROL_AF_AVAILABLE_MODES) ?: intArrayOf()
        val supportsCaf = afModes.contains(CameraCharacteristics.CONTROL_AF_MODE_CONTINUOUS_PICTURE)
        val capabilitiesArr = chars.get(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES) ?: intArrayOf()
        val supportsManual = capabilitiesArr.contains(CameraCharacteristics.REQUEST_AVAILABLE_CAPABILITIES_MANUAL_SENSOR)

        val caps = LensCapabilities(
            exposureMinEv = evMin,
            exposureMaxEv = evMax,
            supportsManualExposure = supportsManual || (evMax > evMin),
            supportsNightExtension = false, // Confirmed separately via CameraX ExtensionsManager
            supportsContinuousAf = supportsCaf,
        )

        val profileKey = "${Build.MODEL}_${Build.VERSION.SDK_INT}_$rearId"
        val profile = DeviceProfileEntity(
            profileKey = profileKey,
            model = Build.MODEL,
            osVersion = "Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})",
            cameraId = rearId,
            lensFacing = "BACK",
            exposureRangeJson = "{\"min\":$evMin,\"max\":$evMax}",
            supportedModesJson = "{\"manual\":$supportsManual,\"caf\":$supportsCaf}",
            verifiedExceptionsJson = "[]",
            updatedAt = System.currentTimeMillis(),
        )
        return caps to profile
    }

    @ExperimentalCamera2Interop
    fun applyExposureCompensationSafely(camera: Camera, targetEv: Int): Boolean {
        return try {
            val state = camera.cameraInfo.exposureState
            if (!state.isExposureCompensationSupported) return false
            val clamped = targetEv.coerceIn(
                state.exposureCompensationRange.lower,
                state.exposureCompensationRange.upper
            )
            camera.cameraControl.setExposureCompensationIndex(clamped)
            // Keep Camera2CameraControl accessible for verified future manual overrides
            Camera2CameraControl.from(camera.cameraControl)
            true
        } catch (_: Exception) {
            false
        }
    }
}
