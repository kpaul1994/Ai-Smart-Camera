import {
  CameraActionType,
  DecisionOutput,
  SceneInput,
  TipCode,
} from '../types/camera';

export const TIP_MESSAGES: Record<TipCode, string | null> = {
  NONE: null,
  HOLD_STEADY: 'Hold steady',
  TURN_BOTTLE_SLIGHTLY: 'Turn the bottle slightly.',
  MOVE_FABRIC_SHADOW: 'Move the fabric out of the shadow.',
  TURN_TOWARDS_LIGHT: 'Turn towards the light.',
  MOVE_CLOSER: 'Move closer.',
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function makeSceneSignature(input: SceneInput): string {
  const m = input.metrics;
  const lumBucket = Math.round(m.subjectLuminance * 5);
  const bgBucket = Math.round(m.backgroundLuminance * 5);
  const glareBucket = m.highlightClippingPct >= 14 ? 'G1' : 'G0';
  const motionBucket = m.motionDelta >= 0.14 ? 'M1' : 'M0';
  const distBucket = m.subjectAreaRatio < 0.24 ? 'D0' : 'D1';
  const mode = input.mode;
  return `${mode}:${lumBucket}:${bgBucket}:${glareBucket}:${motionBucket}:${distBucket}`;
}

function canApply(action: CameraActionType, input: SceneInput): boolean {
  if (input.capabilities.rejectedActionsThisSession.includes(action)) {
    return false;
  }
  switch (action) {
    case 'SHORTEN_EXPOSURE':
    case 'BOOST_SUBJECT_EXPOSURE':
    case 'REDUCE_HIGHLIGHT_EXPOSURE':
      return input.capabilities.supportsManualExposure;
    case 'LOW_LIGHT_LONG_EXPOSURE':
      return (
        input.capabilities.supportsNightExtension ||
        input.capabilities.supportsManualExposure
      );
    case 'DISABLE_FLASH':
    case 'THROTTLE_ANALYSIS':
    case 'KEEP_AUTO':
      return true;
  }
}

/**
 * Pure deterministic decision engine with zero framework dependencies.
 * Direct TypeScript mirror of Kotlin DecisionEngine.evaluate().
 *
 * Priority order:
 * 1. Stale session / capture busy
 * 2. Thermal pressure (preserve preview & capture)
 * 3. Severe motion / blur (suppress coaching tips, prefer short exposure)
 * 4. Specular glare / lost highlight detail
 * 5. Low light / shadow / backlight
 * 6. Reference / product framing mismatch (only when detection confidence is reliable)
 */
export function evaluateScene(input: SceneInput): DecisionOutput {
  const { metrics, capabilities, currentEv, activeReference, captureBusy } = input;
  const signature = makeSceneSignature(input);

  // 1. Ignore stale session frames or while capture is busy
  if (metrics.sessionId !== input.lastStableSessionId) {
    return {
      action: 'KEEP_AUTO',
      targetEv: null,
      preferContinuousAf: capabilities.supportsContinuousAf,
      disableFlash: false,
      analysisIntervalMs: 200,
      suggestedTip: 'NONE',
      tipMessage: null,
      tipPriority: 0,
      sceneSignature: signature,
      reason: 'Stale frame from previous camera session ignored.',
      suppressGuidance: true,
      fallbackToAuto: true,
    };
  }

  if (captureBusy) {
    return {
      action: 'KEEP_AUTO',
      targetEv: null,
      preferContinuousAf: capabilities.supportsContinuousAf,
      disableFlash: false,
      analysisIntervalMs: 500,
      suggestedTip: 'NONE',
      tipMessage: null,
      tipPriority: 0,
      sceneSignature: signature,
      reason: 'Capture in progress; stale tips suppressed.',
      suppressGuidance: true,
      fallbackToAuto: true,
    };
  }

  // 2. Thermal throttling — drop optional processing, keep basic capture safe
  const isHot =
    metrics.thermalStatus === 'MODERATE' ||
    metrics.thermalStatus === 'SEVERE' ||
    metrics.thermalStatus === 'CRITICAL';
  if (isHot) {
    const throttledMs = metrics.thermalStatus === 'CRITICAL' ? 1200 : 800;
    return {
      action: 'THROTTLE_ANALYSIS',
      targetEv: null,
      preferContinuousAf: capabilities.supportsContinuousAf,
      disableFlash: false,
      analysisIntervalMs: throttledMs,
      suggestedTip: 'NONE',
      tipMessage: null,
      tipPriority: 0,
      sceneSignature: signature,
      reason: `Thermal status ${metrics.thermalStatus}: reducing analysis frequency to protect capture.`,
      suppressGuidance: true,
      fallbackToAuto: true,
    };
  }

  // 3. Motion detected — suppress coaching tips and prefer shorter exposure
  if (metrics.motionDelta >= 0.14) {
    const shortSupported = canApply('SHORTEN_EXPOSURE', input);
    const evTarget = shortSupported
      ? clamp(currentEv - 1, capabilities.exposureMinEv, capabilities.exposureMaxEv)
      : null;
    return {
      action: shortSupported ? 'SHORTEN_EXPOSURE' : 'KEEP_AUTO',
      targetEv: evTarget,
      preferContinuousAf: capabilities.supportsContinuousAf,
      disableFlash: false,
      analysisIntervalMs: 200,
      suggestedTip: 'NONE',
      tipMessage: null,
      tipPriority: 100,
      sceneSignature: signature,
      reason: shortSupported
        ? 'Subject or camera motion detected: suppressing tips and preferring shorter exposure with CAF.'
        : 'Motion detected, manual exposure unavailable: suppressing tips and falling back to native auto + CAF.',
      suppressGuidance: true,
      fallbackToAuto: !shortSupported,
    };
  }

  // Low detection confidence: keep auto and avoid unreliable tips
  const reliable = metrics.subjectDetectionConfidence >= 0.55;

  // 4. Specular glare / blown highlights on subject label
  if (reliable && metrics.highlightClippingPct >= 14) {
    const canReduce = canApply('REDUCE_HIGHLIGHT_EXPOSURE', input);
    const evTarget = canReduce
      ? clamp(currentEv - 1, capabilities.exposureMinEv, capabilities.exposureMaxEv)
      : null;
    return {
      action: canReduce ? 'REDUCE_HIGHLIGHT_EXPOSURE' : 'DISABLE_FLASH',
      targetEv: evTarget,
      preferContinuousAf: capabilities.supportsContinuousAf,
      disableFlash: true,
      analysisIntervalMs: 200,
      suggestedTip: 'TURN_BOTTLE_SLIGHTLY',
      tipMessage: TIP_MESSAGES.TURN_BOTTLE_SLIGHTLY,
      tipPriority: 90,
      sceneSignature: signature,
      reason: `Highlight clipping ${metrics.highlightClippingPct.toFixed(1)}% detected: disabling auto flash and nudging exposure down.`,
      suppressGuidance: false,
      fallbackToAuto: !canReduce,
    };
  }

  // 5. Low light / dark static scene
  if (metrics.overallBrightness < 0.28) {
    const canLowLight = canApply('LOW_LIGHT_LONG_EXPOSURE', input) && metrics.deviceStable;
    const evTarget = canLowLight
      ? clamp(currentEv + 1, capabilities.exposureMinEv, capabilities.exposureMaxEv)
      : null;
    return {
      action: canLowLight ? 'LOW_LIGHT_LONG_EXPOSURE' : 'KEEP_AUTO',
      targetEv: evTarget,
      preferContinuousAf: capabilities.supportsContinuousAf,
      disableFlash: false,
      analysisIntervalMs: 250,
      suggestedTip: 'HOLD_STEADY',
      tipMessage: TIP_MESSAGES.HOLD_STEADY,
      tipPriority: 85,
      sceneSignature: signature,
      reason: canLowLight
        ? 'Low-light static scene: using bounded longer exposure/Night path and requesting stability.'
        : 'Low-light scene without supported Night/manual control or unstable phone: keeping native auto.',
      suppressGuidance: false,
      fallbackToAuto: !canLowLight,
    };
  }

  // 6. Uneven lighting / Backlight (subject dark relative to bright background)
  const backlit =
    metrics.subjectLuminance < 0.38 &&
    metrics.backgroundLuminance - metrics.subjectLuminance >= 0.24;
  if (reliable && backlit) {
    const canBoost = canApply('BOOST_SUBJECT_EXPOSURE', input);
    const safeBoost = metrics.highlightClippingPct < 8;
    const applyBoost = canBoost && safeBoost;
    const evTarget = applyBoost
      ? clamp(currentEv + 1, capabilities.exposureMinEv, capabilities.exposureMaxEv)
      : null;
    return {
      action: applyBoost ? 'BOOST_SUBJECT_EXPOSURE' : 'KEEP_AUTO',
      targetEv: evTarget,
      preferContinuousAf: capabilities.supportsContinuousAf,
      disableFlash: false,
      analysisIntervalMs: 200,
      suggestedTip: 'TURN_TOWARDS_LIGHT',
      tipMessage: TIP_MESSAGES.TURN_TOWARDS_LIGHT,
      tipPriority: 80,
      sceneSignature: signature,
      reason: applyBoost
        ? 'Backlit subject detected: applying bounded +EV without clipping critical highlights.'
        : 'Backlit subject with restricted control or highlight risk: keeping auto and guiding user toward light.',
      suppressGuidance: false,
      fallbackToAuto: !applyBoost,
    };
  }

  // 7. Fabric in shadow (soft uneven subject illumination)
  if (reliable && metrics.subjectLuminance < 0.36) {
    const canBoost = canApply('BOOST_SUBJECT_EXPOSURE', input) && metrics.highlightClippingPct < 6;
    const evTarget = canBoost
      ? clamp(currentEv + 1, capabilities.exposureMinEv, capabilities.exposureMaxEv)
      : null;
    return {
      action: canBoost ? 'BOOST_SUBJECT_EXPOSURE' : 'KEEP_AUTO',
      targetEv: evTarget,
      preferContinuousAf: capabilities.supportsContinuousAf,
      disableFlash: false,
      analysisIntervalMs: 200,
      suggestedTip: 'MOVE_FABRIC_SHADOW',
      tipMessage: TIP_MESSAGES.MOVE_FABRIC_SHADOW,
      tipPriority: 75,
      sceneSignature: signature,
      reason: canBoost
        ? 'Subject is in shadow: boosting exposure safely while preserving white balance.'
        : 'Subject is in shadow: guiding seller to diffuse natural light.',
      suppressGuidance: false,
      fallbackToAuto: !canBoost,
    };
  }

  // 8. Blur / poor sharpness on static shot
  if (metrics.sharpnessScore < 0.34) {
    return {
      action: 'KEEP_AUTO',
      targetEv: null,
      preferContinuousAf: capabilities.supportsContinuousAf,
      disableFlash: false,
      analysisIntervalMs: 200,
      suggestedTip: 'HOLD_STEADY',
      tipMessage: TIP_MESSAGES.HOLD_STEADY,
      tipPriority: 88,
      sceneSignature: signature,
      reason: 'Low edge sharpness score detected: advising steadiness while CAF locks.',
      suppressGuidance: false,
      fallbackToAuto: true,
    };
  }

  // 9. Small / distant product or reference scale mismatch (only when detection is reliable)
  if (reliable) {
    const targetArea = activeReference ? activeReference.targetAreaRatio : 0.42;
    const ratioThreshold = activeReference ? targetArea * 0.68 : 0.24;
    if (metrics.subjectAreaRatio < ratioThreshold) {
      return {
        action: 'KEEP_AUTO',
        targetEv: null,
        preferContinuousAf: capabilities.supportsContinuousAf,
        disableFlash: false,
        analysisIntervalMs: 200,
        suggestedTip: 'MOVE_CLOSER',
        tipMessage: TIP_MESSAGES.MOVE_CLOSER,
        tipPriority: 50,
        sceneSignature: signature,
        reason: activeReference
          ? 'Subject appears smaller than active reference outline; suggesting moving closer.'
          : 'Subject covers small portion of preview; suggesting moving closer.',
        suppressGuidance: false,
        fallbackToAuto: true,
      };
    }
  }

  // Balanced scene — keep native auto silently
  return {
    action: 'KEEP_AUTO',
    targetEv: null,
    preferContinuousAf: capabilities.supportsContinuousAf,
    disableFlash: false,
    analysisIntervalMs: 350, // gently relax cadence on calm scenes
    suggestedTip: 'NONE',
    tipMessage: null,
    tipPriority: 0,
    sceneSignature: signature,
    reason: 'Scene is balanced and well-framed; retaining native auto.',
    suppressGuidance: false,
    fallbackToAuto: true,
  };
}
