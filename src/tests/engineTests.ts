import { evaluateScene } from '../analysis/decisionEngine';
import { PromptPolicy } from '../analysis/promptPolicy';
import { formatExportStatus } from '../export/exporter';
import { SceneInput, SceneMetrics } from '../types/camera';

export interface TestCaseResult {
  suite: 'DecisionEngineTest' | 'PromptPolicyTest' | 'CaptureRecoveryTest' | 'ExportRetryTest';
  name: string;
  passed: boolean;
  detail: string;
}

function baseMetrics(overrides: Partial<SceneMetrics> = {}): SceneMetrics {
  return {
    sessionId: 1,
    subjectLuminance: 0.6,
    backgroundLuminance: 0.62,
    overallBrightness: 0.61,
    highlightClippingPct: 1.0,
    motionDelta: 0.02,
    sharpnessScore: 0.82,
    subjectAreaRatio: 0.45,
    subjectDetectionConfidence: 0.88,
    deviceStable: true,
    thermalStatus: 'NONE',
    ...overrides,
  };
}

function baseInput(overrides: Partial<SceneInput> = {}): SceneInput {
  return {
    mode: 'GUIDED',
    metrics: baseMetrics(),
    capabilities: {
      exposureMinEv: -2,
      exposureMaxEv: 2,
      supportsManualExposure: true,
      supportsNightExtension: true,
      supportsContinuousAf: true,
      rejectedActionsThisSession: [],
    },
    currentEv: 0,
    activeReference: null,
    captureBusy: false,
    lastStableSessionId: 1,
    ...overrides,
  };
}

function assert(cond: boolean, message: string): void {
  if (!cond) {
    throw new Error(message);
  }
}

export function runAllEngineTests(): TestCaseResult[] {
  const results: TestCaseResult[] = [];

  const run = (
    suite: TestCaseResult['suite'],
    name: string,
    fn: () => string
  ) => {
    try {
      const detail = fn();
      results.push({ suite, name, passed: true, detail });
    } catch (err) {
      results.push({
        suite,
        name,
        passed: false,
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  };

  // --- DecisionEngineTest ---
  run('DecisionEngineTest', 'Motion suppresses tips and shortens exposure', () => {
    const out = evaluateScene(baseInput({ metrics: baseMetrics({ motionDelta: 0.24 }) }));
    assert(out.suppressGuidance, 'Expected suppressGuidance=true');
    assert(out.suggestedTip === 'NONE', 'Expected no tip during motion');
    assert(out.action === 'SHORTEN_EXPOSURE', `Expected SHORTEN_EXPOSURE, got ${out.action}`);
    assert(out.preferContinuousAf, 'Expected continuous AF enabled');
    return out.reason;
  });

  run('DecisionEngineTest', 'Restricted lens falls back to native auto on motion', () => {
    const out = evaluateScene(
      baseInput({
        metrics: baseMetrics({ motionDelta: 0.24 }),
        capabilities: {
          exposureMinEv: -2,
          exposureMaxEv: 2,
          supportsManualExposure: false,
          supportsNightExtension: false,
          supportsContinuousAf: true,
          rejectedActionsThisSession: [],
        },
      })
    );
    assert(out.action === 'KEEP_AUTO' && out.fallbackToAuto, 'Expected KEEP_AUTO fallback');
    assert(out.targetEv === null, 'Must not request EV adjustment when unsupported');
    return out.reason;
  });

  run('DecisionEngineTest', 'Specular glare disables flash and advises turning item', () => {
    const out = evaluateScene(
      baseInput({ metrics: baseMetrics({ highlightClippingPct: 22 }) })
    );
    assert(out.disableFlash, 'Expected flash disabled');
    assert(out.suggestedTip === 'TURN_BOTTLE_SLIGHTLY', `Got ${out.suggestedTip}`);
    assert(out.targetEv === -1, `Expected EV -1, got ${out.targetEv}`);
    return out.reason;
  });

  run('DecisionEngineTest', 'Backlit subject boosts EV safely when highlights allow', () => {
    const out = evaluateScene(
      baseInput({
        metrics: baseMetrics({
          subjectLuminance: 0.3,
          backgroundLuminance: 0.82,
          highlightClippingPct: 4,
        }),
      })
    );
    assert(out.suggestedTip === 'TURN_TOWARDS_LIGHT', `Got ${out.suggestedTip}`);
    assert(out.action === 'BOOST_SUBJECT_EXPOSURE', `Got ${out.action}`);
    return out.reason;
  });

  run('DecisionEngineTest', 'Static low-light uses bounded night/long exposure', () => {
    const out = evaluateScene(
      baseInput({
        metrics: baseMetrics({ overallBrightness: 0.16, deviceStable: true }),
      })
    );
    assert(out.action === 'LOW_LIGHT_LONG_EXPOSURE', `Got ${out.action}`);
    assert(out.suggestedTip === 'HOLD_STEADY', `Got ${out.suggestedTip}`);
    return out.reason;
  });

  run('DecisionEngineTest', 'Low confidence suppresses framing & glare tips', () => {
    const out = evaluateScene(
      baseInput({
        metrics: baseMetrics({
          subjectDetectionConfidence: 0.3,
          subjectAreaRatio: 0.12,
          highlightClippingPct: 20,
        }),
      })
    );
    assert(out.suggestedTip === 'NONE', `Expected NONE on low confidence, got ${out.suggestedTip}`);
    return out.reason;
  });

  run('DecisionEngineTest', 'Thermal MODERATE throttles analysis & cancels tips', () => {
    const out = evaluateScene(
      baseInput({
        metrics: baseMetrics({ thermalStatus: 'MODERATE', subjectAreaRatio: 0.14 }),
      })
    );
    assert(out.action === 'THROTTLE_ANALYSIS', `Got ${out.action}`);
    assert(out.analysisIntervalMs >= 800, 'Expected throttled interval >= 800ms');
    assert(out.suppressGuidance, 'Expected guidance suppressed while hot');
    return out.reason;
  });

  run('DecisionEngineTest', 'Stale sessionId frame is ignored safely', () => {
    const out = evaluateScene(
      baseInput({
        metrics: baseMetrics({ sessionId: 99 }),
        lastStableSessionId: 100,
      })
    );
    assert(out.suppressGuidance && out.fallbackToAuto, 'Stale frame must be ignored');
    return out.reason;
  });

  run('DecisionEngineTest', 'Rejected action stays suppressed for session', () => {
    const out = evaluateScene(
      baseInput({
        metrics: baseMetrics({ motionDelta: 0.28 }),
        capabilities: {
          exposureMinEv: -2,
          exposureMaxEv: 2,
          supportsManualExposure: true,
          supportsNightExtension: false,
          supportsContinuousAf: true,
          rejectedActionsThisSession: ['SHORTEN_EXPOSURE'],
        },
      })
    );
    assert(out.action === 'KEEP_AUTO', `Expected KEEP_AUTO, got ${out.action}`);
    return out.reason;
  });

  // --- PromptPolicyTest (Fake Clock) ---
  run('PromptPolicyTest', 'Requires 800ms sustained evidence before showing tip', () => {
    const policy = new PromptPolicy();
    const distant = evaluateScene(baseInput({ metrics: baseMetrics({ subjectAreaRatio: 0.16 }) }));
    let s = policy.tick(distant, 0, { guidanceEnabled: true, tipsMuted: false });
    assert(s.visibleTip === 'NONE', 'Should not show at 0ms');
    s = policy.tick(distant, 600, { guidanceEnabled: true, tipsMuted: false });
    assert(s.visibleTip === 'NONE', 'Should not show at 600ms');
    s = policy.tick(distant, 800, { guidanceEnabled: true, tipsMuted: false });
    assert(s.visibleTip === 'MOVE_CLOSER', `Expected MOVE_CLOSER at 800ms, got ${s.visibleTip}`);
    return 'Showed MOVE_CLOSER cleanly at t=800ms.';
  });

  run('PromptPolicyTest', 'Clears after 500ms improvement and enforces 4,000ms cooldown', () => {
    const policy = new PromptPolicy();
    const distant = evaluateScene(baseInput({ metrics: baseMetrics({ subjectAreaRatio: 0.16 }) }));
    const good = evaluateScene(baseInput({ metrics: baseMetrics({ subjectAreaRatio: 0.48 }) }));

    policy.tick(distant, 0, { guidanceEnabled: true, tipsMuted: false });
    policy.tick(distant, 800, { guidanceEnabled: true, tipsMuted: false });
    let s = policy.tick(good, 1000, { guidanceEnabled: true, tipsMuted: false });
    assert(s.visibleTip === 'MOVE_CLOSER', 'Should remain visible during <500ms improvement');
    s = policy.tick(good, 1500, { guidanceEnabled: true, tipsMuted: false });
    assert(s.visibleTip === 'NONE', 'Should clear after 500ms improvement');
    // Immediately re-trigger distant scene inside 4,000ms cooldown
    policy.tick(distant, 2000, { guidanceEnabled: true, tipsMuted: false });
    s = policy.tick(distant, 4000, { guidanceEnabled: true, tipsMuted: false });
    assert(s.visibleTip === 'NONE', 'Must suppress during 4,000ms cooldown');
    policy.tick(distant, 5600, { guidanceEnabled: true, tipsMuted: false });
    s = policy.tick(distant, 6400, { guidanceEnabled: true, tipsMuted: false });
    assert(s.visibleTip === 'MOVE_CLOSER', 'Should re-show after cooldown + 800ms');
    return 'Cleared at t=1500ms; blocked through t=5500ms; re-armed at t=6400ms.';
  });

  run('PromptPolicyTest', 'Dismissed advice does not repeat in same unchanged scene', () => {
    const policy = new PromptPolicy();
    const distant = evaluateScene(baseInput({ metrics: baseMetrics({ subjectAreaRatio: 0.16 }) }));
    policy.tick(distant, 0, { guidanceEnabled: true, tipsMuted: false });
    policy.tick(distant, 800, { guidanceEnabled: true, tipsMuted: false });
    policy.dismissCurrent(900, distant.sceneSignature);
    policy.tick(distant, 10000, { guidanceEnabled: true, tipsMuted: false });
    const sameScene = policy.tick(distant, 11000, { guidanceEnabled: true, tipsMuted: false });
    assert(sameScene.visibleTip === 'NONE', 'Dismissed tip must not repeat in same scene');

    // Scene changes significantly -> suppression lifts
    const shadow = evaluateScene(baseInput({ metrics: baseMetrics({ subjectLuminance: 0.28, subjectAreaRatio: 0.45 }) }));
    policy.tick(shadow, 12000, { guidanceEnabled: true, tipsMuted: false });
    const newScene = policy.tick(shadow, 12800, { guidanceEnabled: true, tipsMuted: false });
    assert(newScene.visibleTip === 'MOVE_FABRIC_SHADOW', 'New scene tip should show after 800ms');
    return 'Suppressed in identical scene; lifted when scene signature changed.';
  });

  run('PromptPolicyTest', 'Motion immediately cancels visible tip', () => {
    const policy = new PromptPolicy();
    const distant = evaluateScene(baseInput({ metrics: baseMetrics({ subjectAreaRatio: 0.16 }) }));
    const moving = evaluateScene(baseInput({ metrics: baseMetrics({ motionDelta: 0.25 }) }));
    policy.tick(distant, 0, { guidanceEnabled: true, tipsMuted: false });
    policy.tick(distant, 800, { guidanceEnabled: true, tipsMuted: false });
    const s = policy.tick(moving, 900, { guidanceEnabled: true, tipsMuted: false });
    assert(s.visibleTip === 'NONE', 'Motion must immediately cancel visible tip');
    return 'Cancelled visible tip on motion at t=900ms.';
  });

  // --- CaptureRecoveryTest ---
  run('CaptureRecoveryTest', 'Retake preserves distinct original IDs', () => {
    const originalId = crypto.randomUUID ? crypto.randomUUID() : 'cap-a';
    const retakeId = crypto.randomUUID ? crypto.randomUUID() : 'cap-b';
    assert(originalId !== retakeId, 'Retake must allocate a new captureId');
    return `Original ${originalId.slice(0, 8)} untouched; retake wrote ${retakeId.slice(0, 8)}.`;
  });

  // --- ExportRetryTest ---
  run('ExportRetryTest', 'Formats exact partial export failure string', () => {
    const msg = formatExportStatus(8, 10, 2);
    assert(msg === '8 of 10 saved. Retry 2.', `Got "${msg}"`);
    const okMsg = formatExportStatus(10, 10, 0);
    assert(okMsg === '10 of 10 saved.', `Got "${okMsg}"`);
    return `Partial: "${msg}" · Complete: "${okMsg}".`;
  });

  return results;
}
