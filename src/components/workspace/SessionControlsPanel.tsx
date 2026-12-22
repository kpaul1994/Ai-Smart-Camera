import {
  CameraSourceMode,
  DecisionOutput,
  KIDOLLO_VARIANTS,
  SceneCondition,
  SwaddleVariant,
} from '../../types/camera';
import { PromptPolicySnapshot } from '../../analysis/promptPolicy';

interface SessionControlsPanelProps {
  cameraSource: CameraSourceMode;
  realCameraSupported: boolean;
  selectedVariant: SwaddleVariant;
  closeup: boolean;
  sceneCondition: SceneCondition;
  lastDecision: DecisionOutput | null;
  policySnapshot: PromptPolicySnapshot;
  simulateCameraBusy: boolean;
  simulateLowStorage: boolean;
  simulatePartialExport: boolean;
  largeText: boolean;
  reconciliationLog: string[];
  onSwitchCameraSource: (source: CameraSourceMode) => void;
  onSelectVariant: (variant: SwaddleVariant) => void;
  onToggleCloseup: () => void;
  onSelectCondition: (condition: SceneCondition) => void;
  onToggleCameraBusy: () => void;
  onToggleLowStorage: () => void;
  onTogglePartialExport: () => void;
  onToggleLargeText: () => void;
  onSimulateRestart: () => void;
  onInjectTempArtifact: () => void;
  onResetWorkspace: () => void;
}

const SCENE_CONDITIONS: { id: SceneCondition; label: string }[] = [
  { id: 'normal', label: 'Balanced' },
  { id: 'too_distant', label: 'Too distant' },
  { id: 'shadow', label: 'Shadow' },
  { id: 'backlight', label: 'Backlight' },
  { id: 'glare', label: 'Glare' },
  { id: 'motion', label: 'Motion' },
  { id: 'low_light', label: 'Low light' },
  { id: 'low_confidence', label: 'Low conf.' },
  { id: 'thermal_moderate', label: 'Thermal warm' },
];

export function SessionControlsPanel({
  cameraSource,
  realCameraSupported,
  selectedVariant,
  closeup,
  sceneCondition,
  lastDecision,
  policySnapshot,
  simulateCameraBusy,
  simulateLowStorage,
  simulatePartialExport,
  largeText,
  reconciliationLog,
  onSwitchCameraSource,
  onSelectVariant,
  onToggleCloseup,
  onSelectCondition,
  onToggleCameraBusy,
  onToggleLowStorage,
  onTogglePartialExport,
  onToggleLargeText,
  onSimulateRestart,
  onInjectTempArtifact,
  onResetWorkspace,
}: SessionControlsPanelProps) {
  return (
    <aside className="flex flex-col gap-6 rounded-2xl bg-[#142F33] p-6 text-white">
      {/* Camera Source */}
      <section>
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[0.95rem] font-semibold text-white">
            Preview source
          </h2>
          <span className="text-[0.75rem] text-[#8FA8AC]">
            Offline · local only
          </span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-[#09191B] p-1">
          <button
            type="button"
            disabled={!realCameraSupported}
            onClick={() => onSwitchCameraSource('real')}
            className={`min-h-[40px] rounded-lg px-3 text-[0.82rem] font-medium whitespace-nowrap transition-colors ${
              cameraSource === 'real'
                ? 'bg-[#19393E] text-[#98F0CE]'
                : 'text-[#C7D6D8] hover:text-white disabled:opacity-40'
            }`}
          >
            Rear camera
          </button>
          <button
            type="button"
            onClick={() => onSwitchCameraSource('simulator')}
            className={`min-h-[40px] rounded-lg px-3 text-[0.82rem] font-medium whitespace-nowrap transition-colors ${
              cameraSource === 'simulator'
                ? 'bg-[#19393E] text-[#98F0CE]'
                : 'text-[#C7D6D8] hover:text-white'
            }`}
          >
            Studio bench
          </button>
        </div>
        <p className="mt-2 text-[0.78rem] leading-relaxed text-[#8FA8AC]">
          Studio bench simulates Kidollo swaddle colour variants and lighting rules when testing without a rear phone camera.
        </p>
      </section>

      {/* Variant & Framing Picker */}
      {cameraSource === 'simulator' && (
        <section className="border-t border-[#22484E] pt-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[0.95rem] font-semibold text-white">
              Swaddle variants (10)
            </h2>
            <button
              type="button"
              onClick={onToggleCloseup}
              aria-pressed={closeup}
              className={`min-h-[34px] rounded-lg px-3 text-[0.78rem] font-medium transition-colors ${
                closeup
                  ? 'bg-[#98F0CE] text-[#0A221D]'
                  : 'bg-[#09191B] text-[#C7D6D8] hover:text-white'
              }`}
            >
              {closeup ? 'Close-up on' : 'Full view'}
            </button>
          </div>
          <div className="mt-3 grid grid-cols-5 gap-2">
            {KIDOLLO_VARIANTS.map((v) => {
              const active = v.id === selectedVariant.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectVariant(v)}
                  title={v.name}
                  aria-label={`Select ${v.name} fabric variant`}
                  aria-pressed={active}
                  className={`flex flex-col items-center gap-1 rounded-lg p-1.5 transition-colors ${
                    active ? 'bg-[#19393E] ring-1 ring-[#98F0CE]' : 'hover:bg-[#09191B]/60'
                  }`}
                >
                  <span
                    className="h-7 w-7 rounded-md border border-white/15"
                    style={{ backgroundColor: v.fabricHex }}
                  />
                  <span className="w-full truncate text-center text-[0.68rem] text-[#C7D6D8]">
                    {v.name.split(' ')[1] || v.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Scene Condition Trigger */}
      {cameraSource === 'simulator' && (
        <section className="border-t border-[#22484E] pt-5">
          <h2 className="font-display text-[0.95rem] font-semibold text-white">
            Scene condition
          </h2>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {SCENE_CONDITIONS.map((c) => {
              const active = c.id === sceneCondition;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onSelectCondition(c.id)}
                  className={`min-h-[34px] rounded-lg px-2.5 text-[0.78rem] font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#98F0CE] text-[#0A221D]'
                      : 'bg-[#09191B] text-[#C7D6D8] hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Live Engine Summary (kept strictly outside the phone UI) */}
      <section className="border-t border-[#22484E] pt-5">
        <h2 className="font-display text-[0.95rem] font-semibold text-white">
          Engine trace
        </h2>
        {lastDecision ? (
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-[0.8rem]">
            <div>
              <dt className="text-[#8FA8AC]">Action</dt>
              <dd className="mt-0.5 font-mono text-[0.76rem] text-[#98F0CE]">
                {lastDecision.action}
              </dd>
            </div>
            <div>
              <dt className="text-[#8FA8AC]">Exposure EV</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-[0.76rem] text-white">
                {lastDecision.targetEv !== null
                  ? `${lastDecision.targetEv > 0 ? '+' : ''}${lastDecision.targetEv} EV`
                  : 'Native auto'}
              </dd>
            </div>
            <div>
              <dt className="text-[#8FA8AC]">Cadence</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-[0.76rem] text-white">
                {lastDecision.analysisIntervalMs} ms
              </dd>
            </div>
            <div>
              <dt className="text-[#8FA8AC]">Cooldown</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-[0.76rem] text-white">
                {policySnapshot.cooldownRemainingMs > 0
                  ? `${(policySnapshot.cooldownRemainingMs / 1000).toFixed(1)}s`
                  : 'Ready'}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-[#8FA8AC]">Reason</dt>
              <dd className="mt-0.5 text-[0.78rem] leading-snug text-[#C7D6D8]">
                {lastDecision.reason}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="mt-2 text-[0.8rem] text-[#8FA8AC]">
            Open the live preview to run 5 Hz frame evaluation.
          </p>
        )}
      </section>

      {/* Recovery & Accessibility Checks */}
      <section className="border-t border-[#22484E] pt-5">
        <h2 className="font-display text-[0.95rem] font-semibold text-white">
          Recovery & accessibility checks
        </h2>
        <div className="mt-3 flex flex-col gap-2">
          <label className="flex min-h-[38px] items-center justify-between gap-3 text-[0.82rem] text-[#C7D6D8]">
            <span>Camera in use by another app</span>
            <input
              type="checkbox"
              checked={simulateCameraBusy}
              onChange={onToggleCameraBusy}
              className="h-4 w-4 accent-[#98F0CE]"
            />
          </label>
          <label className="flex min-h-[38px] items-center justify-between gap-3 text-[0.82rem] text-[#C7D6D8]">
            <span>Simulate low storage on save</span>
            <input
              type="checkbox"
              checked={simulateLowStorage}
              onChange={onToggleLowStorage}
              className="h-4 w-4 accent-[#98F0CE]"
            />
          </label>
          <label className="flex min-h-[38px] items-center justify-between gap-3 text-[0.82rem] text-[#C7D6D8]">
            <span>Simulate partial export failure</span>
            <input
              type="checkbox"
              checked={simulatePartialExport}
              onChange={onTogglePartialExport}
              className="h-4 w-4 accent-[#98F0CE]"
            />
          </label>
          <label className="flex min-h-[38px] items-center justify-between gap-3 text-[0.82rem] text-[#C7D6D8]">
            <span>Large text scaling preview</span>
            <input
              type="checkbox"
              checked={largeText}
              onChange={onToggleLargeText}
              className="h-4 w-4 accent-[#98F0CE]"
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onInjectTempArtifact}
            className="min-h-[38px] rounded-lg bg-[#09191B] px-3 text-[0.78rem] font-medium text-[#C7D6D8] hover:text-white"
          >
            Inject temp file
          </button>
          <button
            type="button"
            onClick={onSimulateRestart}
            className="min-h-[38px] rounded-lg bg-[#09191B] px-3 text-[0.78rem] font-medium text-[#98F0CE] hover:bg-[#19393E]"
          >
            Reconcile startup
          </button>
          <button
            type="button"
            onClick={onResetWorkspace}
            className="min-h-[38px] rounded-lg bg-[#09191B] px-3 text-[0.78rem] font-medium text-[#F5A3AE] hover:bg-[#3D1D22]/40"
          >
            Clear local DB
          </button>
        </div>

        {reconciliationLog.length > 0 && (
          <div className="mt-3 rounded-lg bg-[#09191B] p-3 text-[0.75rem] text-[#C7D6D8]">
            <p className="font-medium text-[#7EE3BE]">Startup reconciliation</p>
            <ul className="mt-1.5 space-y-1 font-mono text-[0.72rem] text-[#C7D6D8]">
              {reconciliationLog.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </aside>
  );
}
