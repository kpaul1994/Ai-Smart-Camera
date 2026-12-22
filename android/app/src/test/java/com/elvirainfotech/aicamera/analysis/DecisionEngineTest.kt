package com.elvirainfotech.aicamera.analysis

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DecisionEngineTest {
    private fun baseMetrics(
        sessionId: Long = 1L,
        subjectLuminance: Float = 0.6f,
        backgroundLuminance: Float = 0.62f,
        overallBrightness: Float = 0.6f,
        highlightClippingPct: Float = 1f,
        motionDelta: Float = 0.02f,
        sharpnessScore: Float = 0.8f,
        subjectAreaRatio: Float = 0.45f,
        subjectDetectionConfidence: Float = 0.85f,
        deviceStable: Boolean = true,
        thermalLevel: ThermalLevel = ThermalLevel.NONE,
        harshShadowScore: Float = 0f,
        backgroundClutterScore: Float = 0f,
    ) = SceneMetrics(
        sessionId, subjectLuminance, backgroundLuminance, overallBrightness,
        highlightClippingPct, motionDelta, sharpnessScore, subjectAreaRatio,
        subjectDetectionConfidence, deviceStable, thermalLevel,
        harshShadowScore, backgroundClutterScore,
    )

    private fun baseCaps(
        manual: Boolean = true,
        night: Boolean = true,
        rejected: Set<CameraActionType> = emptySet(),
    ) = LensCapabilities(-2, 2, manual, night, true, rejected)

    @Test
    fun motionSuppressesTipsAndShortensExposure() {
        val out = DecisionEngine.evaluate(
            SceneInput(GuidanceMode.GUIDED, baseMetrics(motionDelta = 0.25f), baseCaps(), 0, null, false, 1L)
        )
        assertTrue(out.suppressGuidance)
        assertEquals(TipCode.NONE, out.suggestedTip)
        assertEquals(CameraActionType.SHORTEN_EXPOSURE, out.action)
    }

    @Test
    fun restrictedLensFallsBackToNativeAuto() {
        val out = DecisionEngine.evaluate(
            SceneInput(GuidanceMode.GUIDED, baseMetrics(motionDelta = 0.25f), baseCaps(manual = false, night = false), 0, null, false, 1L)
        )
        assertEquals(CameraActionType.KEEP_AUTO, out.action)
        assertNull(out.targetEv)
    }

    @Test
    fun thermalModerateThrottlesAndCancelsTips() {
        val out = DecisionEngine.evaluate(
            SceneInput(GuidanceMode.GUIDED, baseMetrics(thermalLevel = ThermalLevel.MODERATE, subjectAreaRatio = 0.14f), baseCaps(), 0, null, false, 1L)
        )
        assertEquals(CameraActionType.THROTTLE_ANALYSIS, out.action)
        assertTrue(out.suppressGuidance)
        assertTrue(out.analysisIntervalMs >= 800L)
    }

    @Test
    fun lowConfidenceHidesUnreliableTips() {
        val out = DecisionEngine.evaluate(
            SceneInput(GuidanceMode.GUIDED, baseMetrics(subjectDetectionConfidence = 0.3f, subjectAreaRatio = 0.12f, highlightClippingPct = 20f), baseCaps(), 0, null, false, 1L)
        )
        assertEquals(TipCode.NONE, out.suggestedTip)
    }

    @Test
    fun harshSplitShadowSuggestsMoveFabric() {
        val out = DecisionEngine.evaluate(
            SceneInput(GuidanceMode.GUIDED, baseMetrics(subjectLuminance = 0.50f, harshShadowScore = 0.45f), baseCaps(), 0, null, false, 1L)
        )
        assertEquals(TipCode.MOVE_FABRIC_SHADOW, out.suggestedTip)
    }

    @Test
    fun clutteredBackgroundSuggestsSimplify() {
        val out = DecisionEngine.evaluate(
            SceneInput(GuidanceMode.GUIDED, baseMetrics(backgroundClutterScore = 0.22f), baseCaps(), 0, null, false, 1L)
        )
        assertEquals(TipCode.SIMPLIFY_BACKGROUND, out.suggestedTip)
    }

    @Test
    fun silhouetteModePreservesSkyWithoutTip() {
        val out = DecisionEngine.evaluate(
            SceneInput(
                GuidanceMode.GUIDED,
                baseMetrics(subjectLuminance = 0.25f, backgroundLuminance = 0.80f),
                baseCaps(),
                0,
                null,
                false,
                1L,
                preferSilhouette = true,
            )
        )
        assertTrue(out.suppressGuidance)
        assertEquals(TipCode.NONE, out.suggestedTip)
        assertEquals(CameraActionType.REDUCE_HIGHLIGHT_EXPOSURE, out.action)
    }
}
