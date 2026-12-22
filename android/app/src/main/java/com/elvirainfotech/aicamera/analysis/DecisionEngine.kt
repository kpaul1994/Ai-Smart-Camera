package com.elvirainfotech.aicamera.analysis

enum class GuidanceMode { AUTO, GUIDED, MATCH }

enum class ThermalLevel { NONE, LIGHT, MODERATE, SEVERE, CRITICAL }

enum class CameraActionType {
    KEEP_AUTO,
    SHORTEN_EXPOSURE,
    BOOST_SUBJECT_EXPOSURE,
    REDUCE_HIGHLIGHT_EXPOSURE,
    LOW_LIGHT_LONG_EXPOSURE,
    DISABLE_FLASH,
    THROTTLE_ANALYSIS,
}

enum class TipCode(val message: String?) {
    NONE(null),
    HOLD_STEADY("Hold steady"),
    TURN_BOTTLE_SLIGHTLY("Turn the bottle slightly."),
    MOVE_FABRIC_SHADOW("Move the fabric out of the shadow."),
    TURN_TOWARDS_LIGHT("Turn towards the light."),
    MOVE_CLOSER("Move closer."),
    SIMPLIFY_BACKGROUND("Simplify the background."),
}

data class SceneMetrics(
    val sessionId: Long,
    val subjectLuminance: Float,
    val backgroundLuminance: Float,
    val overallBrightness: Float,
    val highlightClippingPct: Float,
    val motionDelta: Float,
    val sharpnessScore: Float,
    val subjectAreaRatio: Float,
    val subjectDetectionConfidence: Float,
    val deviceStable: Boolean,
    val thermalLevel: ThermalLevel = ThermalLevel.NONE,
    val harshShadowScore: Float = 0f,
    val backgroundClutterScore: Float = 0f,
)

data class LensCapabilities(
    val exposureMinEv: Int,
    val exposureMaxEv: Int,
    val supportsManualExposure: Boolean,
    val supportsNightExtension: Boolean,
    val supportsContinuousAf: Boolean,
    val rejectedActionsThisSession: Set<CameraActionType> = emptySet(),
)

data class ReferenceTarget(
    val captureId: String,
    val targetAreaRatio: Float,
    val orientationDegrees: Int,
)

data class SceneInput(
    val mode: GuidanceMode,
    val metrics: SceneMetrics,
    val capabilities: LensCapabilities,
    val currentEv: Int,
    val activeReference: ReferenceTarget?,
    val captureBusy: Boolean,
    val lastStableSessionId: Long,
    val preferSilhouette: Boolean = false,
)

data class DecisionOutput(
    val action: CameraActionType,
    val targetEv: Int?,
    val preferContinuousAf: Boolean,
    val disableFlash: Boolean,
    val analysisIntervalMs: Long,
    val suggestedTip: TipCode,
    val tipPriority: Int,
    val sceneSignature: String,
    val reason: String,
    val suppressGuidance: Boolean,
    val fallbackToAuto: Boolean,
)

/**
 * Pure Kotlin decision engine with zero Android framework dependencies.
 * Evaluated alongside preview without ever blocking the shutter.
 */
object DecisionEngine {
    fun evaluate(input: SceneInput): DecisionOutput {
        val m = input.metrics
        val caps = input.capabilities
        val sig = buildSignature(input)

        if (m.sessionId != input.lastStableSessionId) {
            return keepAuto(sig, caps, "Stale frame from prior camera session ignored.", suppress = true)
        }
        if (input.captureBusy) {
            return keepAuto(sig, caps, "Capture busy; suppressing stale tips.", suppress = true, intervalMs = 500L)
        }
        if (m.thermalLevel >= ThermalLevel.MODERATE) {
            val interval = if (m.thermalLevel == ThermalLevel.CRITICAL) 1200L else 800L
            return DecisionOutput(
                action = CameraActionType.THROTTLE_ANALYSIS,
                targetEv = null,
                preferContinuousAf = caps.supportsContinuousAf,
                disableFlash = false,
                analysisIntervalMs = interval,
                suggestedTip = TipCode.NONE,
                tipPriority = 0,
                sceneSignature = sig,
                reason = "Thermal level ${m.thermalLevel}: throttling analysis to protect capture.",
                suppressGuidance = true,
                fallbackToAuto = true,
            )
        }

        if (m.motionDelta >= 0.14f) {
            val canShorten = canApply(CameraActionType.SHORTEN_EXPOSURE, caps)
            val targetEv = if (canShorten) (input.currentEv - 1).coerceIn(caps.exposureMinEv, caps.exposureMaxEv) else null
            return DecisionOutput(
                action = if (canShorten) CameraActionType.SHORTEN_EXPOSURE else CameraActionType.KEEP_AUTO,
                targetEv = targetEv,
                preferContinuousAf = caps.supportsContinuousAf,
                disableFlash = false,
                analysisIntervalMs = 200L,
                suggestedTip = TipCode.NONE,
                tipPriority = 100,
                sceneSignature = sig,
                reason = if (canShorten) "Motion detected: shortening exposure and suppressing tips." else "Motion detected: falling back to native auto.",
                suppressGuidance = true,
                fallbackToAuto = !canShorten,
            )
        }

        val reliable = m.subjectDetectionConfidence >= 0.55f

        if (reliable && m.highlightClippingPct >= 14f) {
            val canReduce = canApply(CameraActionType.REDUCE_HIGHLIGHT_EXPOSURE, caps)
            val targetEv = if (canReduce) (input.currentEv - 1).coerceIn(caps.exposureMinEv, caps.exposureMaxEv) else null
            return DecisionOutput(
                action = if (canReduce) CameraActionType.REDUCE_HIGHLIGHT_EXPOSURE else CameraActionType.DISABLE_FLASH,
                targetEv = targetEv,
                preferContinuousAf = caps.supportsContinuousAf,
                disableFlash = true,
                analysisIntervalMs = 200L,
                suggestedTip = TipCode.TURN_BOTTLE_SLIGHTLY,
                tipPriority = 90,
                sceneSignature = sig,
                reason = "Specular glare (${m.highlightClippingPct}%) detected.",
                suppressGuidance = false,
                fallbackToAuto = !canReduce,
            )
        }

        if (m.overallBrightness < 0.28f) {
            val canLow = canApply(CameraActionType.LOW_LIGHT_LONG_EXPOSURE, caps) && m.deviceStable
            val targetEv = if (canLow) (input.currentEv + 1).coerceIn(caps.exposureMinEv, caps.exposureMaxEv) else null
            return DecisionOutput(
                action = if (canLow) CameraActionType.LOW_LIGHT_LONG_EXPOSURE else CameraActionType.KEEP_AUTO,
                targetEv = targetEv,
                preferContinuousAf = caps.supportsContinuousAf,
                disableFlash = false,
                analysisIntervalMs = 250L,
                suggestedTip = TipCode.HOLD_STEADY,
                tipPriority = 85,
                sceneSignature = sig,
                reason = if (canLow) "Static low light: bounded long exposure/Night." else "Low light fallback to native auto.",
                suppressGuidance = false,
                fallbackToAuto = !canLow,
            )
        }

        val backlit = m.subjectLuminance < 0.38f && (m.backgroundLuminance - m.subjectLuminance) >= 0.24f
        if (reliable && backlit) {
            if (input.preferSilhouette) {
                val canReduce = canApply(CameraActionType.REDUCE_HIGHLIGHT_EXPOSURE, caps)
                val targetEv = if (canReduce) (input.currentEv - 1).coerceIn(caps.exposureMinEv, caps.exposureMaxEv) else null
                return DecisionOutput(
                    action = if (canReduce) CameraActionType.REDUCE_HIGHLIGHT_EXPOSURE else CameraActionType.KEEP_AUTO,
                    targetEv = targetEv,
                    preferContinuousAf = caps.supportsContinuousAf,
                    disableFlash = true,
                    analysisIntervalMs = 200L,
                    suggestedTip = TipCode.NONE,
                    tipPriority = 0,
                    sceneSignature = sig,
                    reason = "Silhouette mode: exposing for bright sky.",
                    suppressGuidance = true,
                    fallbackToAuto = !canReduce,
                )
            }
            val safeBoost = canApply(CameraActionType.BOOST_SUBJECT_EXPOSURE, caps) && m.highlightClippingPct < 8f
            val targetEv = if (safeBoost) (input.currentEv + 1).coerceIn(caps.exposureMinEv, caps.exposureMaxEv) else null
            return DecisionOutput(
                action = if (safeBoost) CameraActionType.BOOST_SUBJECT_EXPOSURE else CameraActionType.KEEP_AUTO,
                targetEv = targetEv,
                preferContinuousAf = caps.supportsContinuousAf,
                disableFlash = false,
                analysisIntervalMs = 200L,
                suggestedTip = TipCode.TURN_TOWARDS_LIGHT,
                tipPriority = 80,
                sceneSignature = sig,
                reason = "Backlit subject detected.",
                suppressGuidance = false,
                fallbackToAuto = !safeBoost,
            )
        }

        if (reliable && (m.subjectLuminance < 0.36f || m.harshShadowScore >= 0.30f)) {
            val safeBoost = canApply(CameraActionType.BOOST_SUBJECT_EXPOSURE, caps) && m.highlightClippingPct < 6f
            val targetEv = if (safeBoost) (input.currentEv + 1).coerceIn(caps.exposureMinEv, caps.exposureMaxEv) else null
            return DecisionOutput(
                action = if (safeBoost) CameraActionType.BOOST_SUBJECT_EXPOSURE else CameraActionType.KEEP_AUTO,
                targetEv = targetEv,
                preferContinuousAf = caps.supportsContinuousAf,
                disableFlash = false,
                analysisIntervalMs = 200L,
                suggestedTip = TipCode.MOVE_FABRIC_SHADOW,
                tipPriority = 75,
                sceneSignature = sig,
                reason = if (m.harshShadowScore >= 0.30f) "Harsh split shadow across subject." else "Subject appears in shadow.",
                suppressGuidance = false,
                fallbackToAuto = !safeBoost,
            )
        }

        if (reliable && m.backgroundClutterScore >= 0.14f) {
            return DecisionOutput(
                action = CameraActionType.KEEP_AUTO,
                targetEv = null,
                preferContinuousAf = caps.supportsContinuousAf,
                disableFlash = false,
                analysisIntervalMs = 250L,
                suggestedTip = TipCode.SIMPLIFY_BACKGROUND,
                tipPriority = 60,
                sceneSignature = sig,
                reason = "Busy cluttered background around subject.",
                suppressGuidance = false,
                fallbackToAuto = true,
            )
        }

        if (reliable) {
            val targetArea = input.activeReference?.targetAreaRatio ?: 0.42f
            val threshold = if (input.activeReference != null) targetArea * 0.68f else 0.24f
            if (m.subjectAreaRatio < threshold) {
                return DecisionOutput(
                    action = CameraActionType.KEEP_AUTO,
                    targetEv = null,
                    preferContinuousAf = caps.supportsContinuousAf,
                    disableFlash = false,
                    analysisIntervalMs = 200L,
                    suggestedTip = TipCode.MOVE_CLOSER,
                    tipPriority = 50,
                    sceneSignature = sig,
                    reason = "Subject smaller than ideal framing target.",
                    suppressGuidance = false,
                    fallbackToAuto = true,
                )
            }
        }

        return keepAuto(sig, caps, "Balanced scene; retaining native auto.", suppress = false, intervalMs = 350L)
    }

    private fun canApply(action: CameraActionType, caps: LensCapabilities): Boolean {
        if (action in caps.rejectedActionsThisSession) return false
        return when (action) {
            CameraActionType.SHORTEN_EXPOSURE,
            CameraActionType.BOOST_SUBJECT_EXPOSURE,
            CameraActionType.REDUCE_HIGHLIGHT_EXPOSURE -> caps.supportsManualExposure
            CameraActionType.LOW_LIGHT_LONG_EXPOSURE -> caps.supportsNightExtension || caps.supportsManualExposure
            else -> true
        }
    }

    private fun buildSignature(input: SceneInput): String {
        val m = input.metrics
        return "${input.mode}:${(m.subjectLuminance * 5).toInt()}:${(m.backgroundLuminance * 5).toInt()}:" +
            "${if (m.highlightClippingPct >= 14f) "G1" else "G0"}:" +
            "${if (m.motionDelta >= 0.14f) "M1" else "M0"}:" +
            "${if (m.subjectAreaRatio < 0.24f) "D0" else "D1"}"
    }

    private fun keepAuto(
        sig: String,
        caps: LensCapabilities,
        reason: String,
        suppress: Boolean,
        intervalMs: Long = 200L,
    ) = DecisionOutput(
        action = CameraActionType.KEEP_AUTO,
        targetEv = null,
        preferContinuousAf = caps.supportsContinuousAf,
        disableFlash = false,
        analysisIntervalMs = intervalMs,
        suggestedTip = TipCode.NONE,
        tipPriority = 0,
        sceneSignature = sig,
        reason = reason,
        suppressGuidance = suppress,
        fallbackToAuto = true,
    )
}
