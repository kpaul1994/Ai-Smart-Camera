package com.elvirainfotech.aicamera.analysis

data class PromptTimingsConfig(
    val sampleIntervalMs: Long = 200L, // 5 Hz
    val showThresholdMs: Long = 800L,
    val clearThresholdMs: Long = 500L,
    val cooldownMs: Long = 4_000L,
)

fun interface MonotonicClock {
    fun nowMs(): Long
}

data class PromptPolicyState(
    val visibleTip: TipCode = TipCode.NONE,
    val announcement: String? = null,
    val cooldownRemainingMs: Long = 0L,
)

/**
 * Deterministic, clock-injectable prompt timing policy.
 * Enforces single-tip display, 800 ms show delay, 500 ms clear delay,
 * 4,000 ms cooldown, and suppression of dismissed advice in unchanged scenes.
 */
class PromptPolicy(
    private val config: PromptTimingsConfig = PromptTimingsConfig(),
    private val clock: MonotonicClock = MonotonicClock { System.nanoTime() / 1_000_000L },
) {
    private var visibleTip = TipCode.NONE
    private var visiblePriority = 0
    private var pendingTip = TipCode.NONE
    private var pendingPriority = 0
    private var pendingSinceMs: Long? = null
    private var clearSinceMs: Long? = null
    private var cooldownUntilMs = 0L
    private var suppressedTip: TipCode? = null
    private var suppressedSignature: String? = null

    fun dismissCurrent(sceneSignature: String): PromptPolicyState {
        val now = clock.nowMs()
        var announce: String? = null
        if (visibleTip != TipCode.NONE) {
            suppressedTip = visibleTip
            suppressedSignature = sceneSignature
            visibleTip = TipCode.NONE
            visiblePriority = 0
            clearSinceMs = null
            cooldownUntilMs = now + config.cooldownMs
            announce = "Suggestion dismissed."
        }
        pendingTip = TipCode.NONE
        pendingSinceMs = null
        return PromptPolicyState(visibleTip, announce, (cooldownUntilMs - now).coerceAtLeast(0L))
    }

    fun onDecision(
        decision: DecisionOutput,
        guidanceEnabled: Boolean,
        tipsMuted: Boolean,
    ): PromptPolicyState {
        val now = clock.nowMs()
        if (!guidanceEnabled || tipsMuted || decision.suppressGuidance) {
            if (visibleTip != TipCode.NONE && decision.suppressGuidance) {
                cooldownUntilMs = now + config.cooldownMs
            }
            visibleTip = TipCode.NONE
            visiblePriority = 0
            pendingTip = TipCode.NONE
            pendingSinceMs = null
            clearSinceMs = null
            return PromptPolicyState(visibleTip, null, (cooldownUntilMs - now).coerceAtLeast(0L))
        }

        if (suppressedSignature != null && suppressedSignature != decision.sceneSignature) {
            suppressedTip = null
            suppressedSignature = null
        }

        val candidate = decision.suggestedTip
        val isSuppressed = candidate != TipCode.NONE &&
            suppressedTip == candidate &&
            suppressedSignature == decision.sceneSignature

        if (visibleTip != TipCode.NONE) {
            if (candidate == visibleTip && !isSuppressed) {
                clearSinceMs = null
            } else {
                if (clearSinceMs == null) clearSinceMs = now
                if (now - clearSinceMs!! >= config.clearThresholdMs) {
                    visibleTip = TipCode.NONE
                    visiblePriority = 0
                    clearSinceMs = null
                    cooldownUntilMs = now + config.cooldownMs
                    return PromptPolicyState(visibleTip, "Framing improved.", config.cooldownMs)
                }
            }
            return PromptPolicyState(visibleTip, null, 0L)
        }

        if (now < cooldownUntilMs || candidate == TipCode.NONE || isSuppressed) {
            pendingTip = TipCode.NONE
            pendingSinceMs = null
            return PromptPolicyState(visibleTip, null, (cooldownUntilMs - now).coerceAtLeast(0L))
        }

        if (pendingTip != candidate) {
            pendingTip = candidate
            pendingPriority = decision.tipPriority
            pendingSinceMs = now
        }

        var announce: String? = null
        if (pendingSinceMs != null && now - pendingSinceMs!! >= config.showThresholdMs) {
            visibleTip = pendingTip
            visiblePriority = pendingPriority
            pendingTip = TipCode.NONE
            pendingSinceMs = null
            announce = visibleTip.message
        }
        return PromptPolicyState(visibleTip, announce, 0L)
    }
}
