import {
  DEFAULT_PROMPT_TIMINGS,
  DecisionOutput,
  PromptTimingsConfig,
  TipCode,
} from '../types/camera';

export interface PromptPolicySnapshot {
  visibleTip: TipCode;
  visibleMessage: string | null;
  pendingTip: TipCode;
  pendingElapsedMs: number;
  cooldownRemainingMs: number;
  suppressedTip: TipCode | null;
  suppressedSignature: string | null;
  announcement: string | null;
}

/**
 * Deterministic, clock-injectable prompt timing state machine.
 * Enforces:
 * - Single tip at a time (never stack)
 * - 800 ms sustained evidence before showing
 * - 500 ms sustained improvement before clearing
 * - 4,000 ms cooldown after clearing or dismissing
 * - Dismissal suppression until scene changes significantly
 * - Immediate cancellation on motion, busy capture, or low confidence
 */
export class PromptPolicy {
  private config: PromptTimingsConfig;
  private visibleTip: TipCode = 'NONE';
  private visibleMessage: string | null = null;
  private visiblePriority = 0;

  private pendingTip: TipCode = 'NONE';
  private pendingMessage: string | null = null;
  private pendingPriority = 0;
  private pendingSinceMs: number | null = null;

  private clearSinceMs: number | null = null;
  private cooldownUntilMs = 0;

  private suppressedTip: TipCode | null = null;
  private suppressedSignature: string | null = null;

  private lastNowMs = 0;
  private lastAnnouncement: string | null = null;

  constructor(config: PromptTimingsConfig = DEFAULT_PROMPT_TIMINGS) {
    this.config = { ...config };
  }

  public updateConfig(config: Partial<PromptTimingsConfig>): void {
    this.config = { ...this.config, ...config };
  }

  public getConfig(): PromptTimingsConfig {
    return { ...this.config };
  }

  public reset(): void {
    this.visibleTip = 'NONE';
    this.visibleMessage = null;
    this.visiblePriority = 0;
    this.pendingTip = 'NONE';
    this.pendingMessage = null;
    this.pendingPriority = 0;
    this.pendingSinceMs = null;
    this.clearSinceMs = null;
    this.cooldownUntilMs = 0;
    this.suppressedTip = null;
    this.suppressedSignature = null;
    this.lastAnnouncement = null;
  }

  public dismissCurrent(nowMs: number, sceneSignature: string): PromptPolicySnapshot {
    this.lastNowMs = nowMs;
    if (this.visibleTip !== 'NONE') {
      this.suppressedTip = this.visibleTip;
      this.suppressedSignature = sceneSignature;
      this.visibleTip = 'NONE';
      this.visibleMessage = null;
      this.visiblePriority = 0;
      this.clearSinceMs = null;
      this.cooldownUntilMs = nowMs + this.config.cooldownMs;
      this.lastAnnouncement = 'Suggestion dismissed.';
    }
    this.pendingTip = 'NONE';
    this.pendingMessage = null;
    this.pendingSinceMs = null;
    return this.snapshot(nowMs);
  }

  public tick(
    decision: DecisionOutput,
    nowMs: number,
    options: { guidanceEnabled: boolean; tipsMuted: boolean }
  ): PromptPolicySnapshot {
    this.lastNowMs = nowMs;
    this.lastAnnouncement = null;

    // If guidance disabled (e.g. Auto mode) or muted, clear immediately
    if (!options.guidanceEnabled || options.tipsMuted) {
      this.visibleTip = 'NONE';
      this.visibleMessage = null;
      this.visiblePriority = 0;
      this.pendingTip = 'NONE';
      this.pendingSinceMs = null;
      this.clearSinceMs = null;
      return this.snapshot(nowMs);
    }

    // Immediate cancellation on motion, busy capture, thermal throttle, or stale session
    if (decision.suppressGuidance) {
      if (this.visibleTip !== 'NONE') {
        this.visibleTip = 'NONE';
        this.visibleMessage = null;
        this.visiblePriority = 0;
        this.cooldownUntilMs = nowMs + this.config.cooldownMs;
      }
      this.pendingTip = 'NONE';
      this.pendingSinceMs = null;
      this.clearSinceMs = null;
      return this.snapshot(nowMs);
    }

    // Release suppression when scene signature changes meaningfully
    if (
      this.suppressedSignature !== null &&
      this.suppressedSignature !== decision.sceneSignature
    ) {
      this.suppressedTip = null;
      this.suppressedSignature = null;
    }

    const candidateTip = decision.suggestedTip;
    const isSuppressed =
      candidateTip !== 'NONE' &&
      this.suppressedTip === candidateTip &&
      this.suppressedSignature === decision.sceneSignature;

    // Handle active visible tip
    if (this.visibleTip !== 'NONE') {
      // Allow immediate preemption ONLY if a strictly higher-priority urgent issue arrives
      const isUrgentPreempt =
        !isSuppressed &&
        candidateTip !== 'NONE' &&
        candidateTip !== this.visibleTip &&
        decision.tipPriority > this.visiblePriority + 15;

      if (isUrgentPreempt) {
        this.visibleTip = candidateTip;
        this.visibleMessage = decision.tipMessage;
        this.visiblePriority = decision.tipPriority;
        this.clearSinceMs = null;
        this.pendingTip = 'NONE';
        this.pendingSinceMs = null;
        this.lastAnnouncement = decision.tipMessage;
        return this.snapshot(nowMs);
      }

      if (candidateTip === this.visibleTip && !isSuppressed) {
        // Issue persists; keep showing
        this.clearSinceMs = null;
        return this.snapshot(nowMs);
      }

      // Issue improved (or changed to none); apply clearThresholdMs
      if (this.clearSinceMs === null) {
        this.clearSinceMs = nowMs;
      }
      if (nowMs - this.clearSinceMs >= this.config.clearThresholdMs) {
        this.visibleTip = 'NONE';
        this.visibleMessage = null;
        this.visiblePriority = 0;
        this.clearSinceMs = null;
        this.cooldownUntilMs = nowMs + this.config.cooldownMs;
        this.lastAnnouncement = 'Framing improved.';
      }
      return this.snapshot(nowMs);
    }

    // No tip visible right now: check cooldown and candidate
    if (nowMs < this.cooldownUntilMs || candidateTip === 'NONE' || isSuppressed) {
      this.pendingTip = 'NONE';
      this.pendingMessage = null;
      this.pendingPriority = 0;
      this.pendingSinceMs = null;
      return this.snapshot(nowMs);
    }

    // Accumulate stable duration for candidate tip
    if (this.pendingTip !== candidateTip) {
      this.pendingTip = candidateTip;
      this.pendingMessage = decision.tipMessage;
      this.pendingPriority = decision.tipPriority;
      this.pendingSinceMs = nowMs;
    }

    if (
      this.pendingSinceMs !== null &&
      nowMs - this.pendingSinceMs >= this.config.showThresholdMs
    ) {
      this.visibleTip = this.pendingTip;
      this.visibleMessage = this.pendingMessage;
      this.visiblePriority = this.pendingPriority;
      this.pendingTip = 'NONE';
      this.pendingMessage = null;
      this.pendingPriority = 0;
      this.pendingSinceMs = null;
      this.clearSinceMs = null;
      this.lastAnnouncement = this.visibleMessage;
    }

    return this.snapshot(nowMs);
  }

  public snapshot(nowMs: number = this.lastNowMs): PromptPolicySnapshot {
    return {
      visibleTip: this.visibleTip,
      visibleMessage: this.visibleMessage,
      pendingTip: this.pendingTip,
      pendingElapsedMs:
        this.pendingSinceMs !== null ? Math.max(0, nowMs - this.pendingSinceMs) : 0,
      cooldownRemainingMs: Math.max(0, this.cooldownUntilMs - nowMs),
      suppressedTip: this.suppressedTip,
      suppressedSignature: this.suppressedSignature,
      announcement: this.lastAnnouncement,
    };
  }
}
