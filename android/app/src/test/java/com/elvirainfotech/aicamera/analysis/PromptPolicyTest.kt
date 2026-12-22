package com.elvirainfotech.aicamera.analysis

import org.junit.Assert.assertEquals
import org.junit.Test

class PromptPolicyTest {
    private var nowMs = 0L

    private fun distantDecision(): DecisionOutput = DecisionOutput(
        action = CameraActionType.KEEP_AUTO,
        targetEv = null,
        preferContinuousAf = true,
        disableFlash = false,
        analysisIntervalMs = 200L,
        suggestedTip = TipCode.MOVE_CLOSER,
        tipPriority = 50,
        sceneSignature = "GUIDED:3:3:G0:M0:D0",
        reason = "Too distant",
        suppressGuidance = false,
        fallbackToAuto = true,
    )

    private fun balancedDecision(): DecisionOutput = distantDecision().copy(
        suggestedTip = TipCode.NONE,
        tipPriority = 0,
        sceneSignature = "GUIDED:3:3:G0:M0:D1",
    )

    @Test
    fun showsAfter800msAndClearsAfter500msWith4sCooldown() {
        nowMs = 0L
        val policy = PromptPolicy(clock = { nowMs })

        assertEquals(TipCode.NONE, policy.onDecision(distantDecision(), true, false).visibleTip)
        nowMs = 600L
        assertEquals(TipCode.NONE, policy.onDecision(distantDecision(), true, false).visibleTip)
        nowMs = 800L
        assertEquals(TipCode.MOVE_CLOSER, policy.onDecision(distantDecision(), true, false).visibleTip)

        nowMs = 1000L
        assertEquals(TipCode.MOVE_CLOSER, policy.onDecision(balancedDecision(), true, false).visibleTip)
        nowMs = 1500L
        assertEquals(TipCode.NONE, policy.onDecision(balancedDecision(), true, false).visibleTip)

        // Within 4,000ms cooldown
        nowMs = 2000L
        policy.onDecision(distantDecision(), true, false)
        nowMs = 4000L
        assertEquals(TipCode.NONE, policy.onDecision(distantDecision(), true, false).visibleTip)
    }

    @Test
    fun dismissedTipDoesNotRepeatInUnchangedScene() {
        nowMs = 0L
        val policy = PromptPolicy(clock = { nowMs })
        policy.onDecision(distantDecision(), true, false)
        nowMs = 800L
        assertEquals(TipCode.MOVE_CLOSER, policy.onDecision(distantDecision(), true, false).visibleTip)

        nowMs = 900L
        policy.dismissCurrent(distantDecision().sceneSignature)
        nowMs = 10_000L
        policy.onDecision(distantDecision(), true, false)
        nowMs = 11_000L
        assertEquals(TipCode.NONE, policy.onDecision(distantDecision(), true, false).visibleTip)
    }
}
