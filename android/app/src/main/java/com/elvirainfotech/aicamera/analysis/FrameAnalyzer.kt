package com.elvirainfotech.aicamera.analysis

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.camera.core.ImageProxy
import java.io.File
import kotlin.math.abs

/**
 * Lightweight Y-plane frame analyzer for CameraX ImageAnalysis.
 * Computes brightness, highlight clipping, edge sharpness, and frame-to-frame motion
 * without allocating full bitmaps on every frame.
 */
class FrameAnalyzer {
    private var previousCenterSamples: FloatArray? = null

    fun analyze(
        image: ImageProxy,
        sessionId: Long,
        thermalLevel: ThermalLevel,
    ): SceneMetrics {
        val plane = image.planes.firstOrNull()
            ?: return SceneMetrics(
                sessionId = sessionId,
                subjectLuminance = 0.5f,
                backgroundLuminance = 0.5f,
                overallBrightness = 0.5f,
                highlightClippingPct = 0f,
                motionDelta = 0f,
                sharpnessScore = 0.5f,
                subjectAreaRatio = 0.45f,
                subjectDetectionConfidence = 0.6f,
                deviceStable = true,
                thermalLevel = thermalLevel,
            )

        val width = image.width
        val height = image.height
        val rowStride = plane.rowStride
        val buffer = plane.buffer
        val step = 8

        var centerSum = 0f
        var centerCount = 0
        var centerDarkCount = 0
        var centerBrightCount = 0
        var borderSum = 0f
        var borderCount = 0
        var borderGradSum = 0f
        var borderGradCount = 0
        var clipped = 0
        var totalSamples = 0
        var gradientSum = 0f
        var gradientCount = 0

        val centerSamples = ArrayList<Float>((width / step) * (height / step) / 3 + 16)

        val xMin = width / 4
        val xMax = (width * 3) / 4
        val yMin = height / 4
        val yMax = (height * 3) / 4

        var y = 0
        while (y < height) {
            val rowOffset = y * rowStride
            var x = 0
            while (x < width) {
                val idx = rowOffset + x
                if (idx < buffer.limit()) {
                    val luma = (buffer.get(idx).toInt() and 0xFF) / 255f
                    totalSamples++
                    if (luma >= 0.96f) clipped++

                    val inCenter = x in xMin..xMax && y in yMin..yMax
                    if (inCenter) {
                        centerSum += luma
                        centerCount++
                        if (luma < 0.25f) centerDarkCount++
                        if (luma > 0.62f) centerBrightCount++
                        centerSamples.add(luma)
                        if (x + step < width && idx + step < buffer.limit()) {
                            val right = (buffer.get(idx + step).toInt() and 0xFF) / 255f
                            gradientSum += abs(luma - right)
                            gradientCount++
                        }
                    } else {
                        borderSum += luma
                        borderCount++
                        if (x + step < width && idx + step < buffer.limit()) {
                            val right = (buffer.get(idx + step).toInt() and 0xFF) / 255f
                            borderGradSum += abs(luma - right)
                            borderGradCount++
                        }
                    }
                }
                x += step
            }
            y += step
        }

        val subjectLum = if (centerCount > 0) centerSum / centerCount else 0.5f
        val bgLum = if (borderCount > 0) borderSum / borderCount else subjectLum
        val overall = if (totalSamples > 0) (centerSum + borderSum) / totalSamples else 0.5f
        val clipPct = if (totalSamples > 0) (clipped.toFloat() / totalSamples) * 100f else 0f
        val sharpness = if (gradientCount > 0) (gradientSum / gradientCount) * 4f else 0.5f

        val currentArr = centerSamples.toFloatArray()
        val prev = previousCenterSamples
        val motion = if (prev != null && prev.size == currentArr.size && prev.isNotEmpty()) {
            var diffSum = 0f
            for (i in currentArr.indices) {
                diffSum += abs(currentArr[i] - prev[i])
            }
            diffSum / currentArr.size
        } else {
            0f
        }
        previousCenterSamples = currentArr

        // Heuristic subject confidence from center-vs-background separation and sharpness
        val separation = abs(subjectLum - bgLum)
        val confidence = (0.45f + separation * 1.2f + (sharpness.coerceAtMost(0.5f) * 0.4f)).coerceIn(0.2f, 0.95f)
        val areaRatio = (0.28f + separation * 0.55f).coerceIn(0.18f, 0.72f)
        val darkRatio = if (centerCount > 0) centerDarkCount.toFloat() / centerCount else 0f
        val brightRatio = if (centerCount > 0) centerBrightCount.toFloat() / centerCount else 0f
        val harshShadow = if (darkRatio >= 0.15f && brightRatio >= 0.15f) (darkRatio + brightRatio).coerceIn(0f, 1f) else 0f
        val bgClutter = if (borderGradCount > 0) (borderGradSum / borderGradCount) * 2.5f else 0f

        return SceneMetrics(
            sessionId = sessionId,
            subjectLuminance = subjectLum,
            backgroundLuminance = bgLum,
            overallBrightness = overall,
            highlightClippingPct = clipPct,
            motionDelta = motion,
            sharpnessScore = sharpness.coerceIn(0f, 1f),
            subjectAreaRatio = areaRatio,
            subjectDetectionConfidence = confidence,
            deviceStable = motion < 0.08f,
            thermalLevel = thermalLevel,
            harshShadowScore = harshShadow,
            backgroundClutterScore = bgClutter.coerceIn(0f, 1f),
        )
    }

    companion object {
        /**
         * Post-capture sharpness check on a downsampled saved JPEG.
         * Flags likely blur without forcing a retake.
         */
        fun isLikelyBlurry(file: File): Boolean {
            return runCatching {
                val opts = BitmapFactory.Options().apply { inSampleSize = 8 }
                val bmp: Bitmap = BitmapFactory.decodeFile(file.absolutePath, opts) ?: return false
                val w = bmp.width
                val h = bmp.height
                if (w < 8 || h < 8) {
                    bmp.recycle()
                    return false
                }
                var grad = 0f
                var count = 0
                for (y in h / 4 until (h * 3) / 4 step 2) {
                    for (x in w / 4 until (w * 3) / 4 - 2 step 2) {
                        val c1 = bmp.getPixel(x, y)
                        val c2 = bmp.getPixel(x + 2, y)
                        val l1 = ((c1 shr 16 and 0xFF) + (c1 shr 8 and 0xFF) + (c1 and 0xFF)) / 765f
                        val l2 = ((c2 shr 16 and 0xFF) + (c2 shr 8 and 0xFF) + (c2 and 0xFF)) / 765f
                        grad += abs(l1 - l2)
                        count++
                    }
                }
                bmp.recycle()
                val avgGrad = if (count > 0) grad / count else 0.1f
                avgGrad < 0.022f
            }.getOrDefault(false)
        }
    }
}
