export type ScreenId = 'access' | 'auto' | 'guided' | 'review' | 'match' | 'set';

export type GuidanceMode = 'AUTO' | 'GUIDED' | 'MATCH';

export type OrientationMode = 'portrait' | 'landscape';

export type PermissionState = 'unknown' | 'granted' | 'denied' | 'permanently_denied' | 'maybe_later';

export type CameraSourceMode = 'real' | 'simulator';

export type CaptureStatus = 'WRITING_TEMP' | 'READY' | 'FAILED' | 'DELETED';

export type ExportStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED';

export type ThermalStatus = 'NONE' | 'LIGHT' | 'MODERATE' | 'SEVERE' | 'CRITICAL';

export type SceneCondition =
  | 'normal'
  | 'too_distant'
  | 'shadow'
  | 'backlight'
  | 'glare'
  | 'motion'
  | 'low_light'
  | 'thermal_moderate'
  | 'low_confidence';

export type TipCode =
  | 'NONE'
  | 'HOLD_STEADY'
  | 'TURN_BOTTLE_SLIGHTLY'
  | 'MOVE_FABRIC_SHADOW'
  | 'TURN_TOWARDS_LIGHT'
  | 'MOVE_CLOSER';

export type CameraActionType =
  | 'KEEP_AUTO'
  | 'SHORTEN_EXPOSURE'
  | 'BOOST_SUBJECT_EXPOSURE'
  | 'REDUCE_HIGHLIGHT_EXPOSURE'
  | 'LOW_LIGHT_LONG_EXPOSURE'
  | 'DISABLE_FLASH'
  | 'THROTTLE_ANALYSIS';

export interface ExposureMetadata {
  evStep: number;
  iso?: number | null;
  shutterNs?: number | null;
  source: 'NATIVE_AUTO' | 'BOUNDED_CAMERA2';
}

export interface DeviceProfile {
  profileKey: string;
  model: string;
  osVersion: string;
  cameraId: string;
  lensFacing: 'BACK' | 'FRONT';
  exposureMinEv: number;
  exposureMaxEv: number;
  supportsManualExposure: boolean;
  supportsNightExtension: boolean;
  supportsBurst: boolean;
  supportsContinuousAf: boolean;
  updatedAt: number;
}

export interface PhotoSet {
  setId: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  activeReferenceId: string | null;
  isArchived: boolean;
}

export interface CaptureRecord {
  captureId: string;
  parentSetId: string;
  orderIndex: number;
  tempFilePath: string;
  finalFilePath: string;
  orientationDegrees: number;
  widthPx: number;
  heightPx: number;
  capturedAt: number;
  requestedExposure: ExposureMetadata | null;
  actualExposure: ExposureMetadata | null;
  blurFlagged: boolean;
  exposureFlagged: boolean;
  status: CaptureStatus;
  variantLabel?: string;
}

export interface Preferences {
  id: 'singleton';
  lastGuidanceMode: GuidanceMode;
  tipsMuted: boolean;
  timingsConfig: PromptTimingsConfig;
  sharedTrainingConsent: false;
}

export interface ExportReceipt {
  receiptId: string;
  exportBatchId: string;
  captureId: string;
  mediaStoreUri: string | null;
  status: ExportStatus;
  errorMessage: string | null;
  exportedAt: number;
}

export interface SceneMetrics {
  sessionId: number;
  subjectLuminance: number; // 0..1
  backgroundLuminance: number; // 0..1
  overallBrightness: number; // 0..1
  highlightClippingPct: number; // 0..100
  motionDelta: number; // 0..1
  sharpnessScore: number; // 0..1 (higher = sharper)
  subjectAreaRatio: number; // 0..1 fraction of frame
  subjectDetectionConfidence: number; // 0..1
  deviceStable: boolean;
  thermalStatus: ThermalStatus;
}

export interface ReferenceTarget {
  captureId: string;
  targetAreaRatio: number;
  orientationDegrees: number;
  aspectRatio: number;
  outlineStyle: 'oval' | 'fabric_rect' | 'closeup';
}

export interface SceneInput {
  mode: GuidanceMode;
  metrics: SceneMetrics;
  capabilities: {
    exposureMinEv: number;
    exposureMaxEv: number;
    supportsManualExposure: boolean;
    supportsNightExtension: boolean;
    supportsContinuousAf: boolean;
    rejectedActionsThisSession: CameraActionType[];
  };
  currentEv: number;
  activeReference: ReferenceTarget | null;
  captureBusy: boolean;
  lastStableSessionId: number;
}

export interface DecisionOutput {
  action: CameraActionType;
  targetEv: number | null;
  preferContinuousAf: boolean;
  disableFlash: boolean;
  analysisIntervalMs: number;
  suggestedTip: TipCode;
  tipMessage: string | null;
  tipPriority: number; // higher = more urgent (blur/motion/glare > framing)
  sceneSignature: string;
  reason: string;
  suppressGuidance: boolean;
  fallbackToAuto: boolean;
}

export interface PromptTimingsConfig {
  sampleIntervalMs: number; // default 200 (5 Hz)
  showThresholdMs: number; // default 800
  clearThresholdMs: number; // default 500
  cooldownMs: number; // default 4000
}

export const DEFAULT_PROMPT_TIMINGS: PromptTimingsConfig = {
  sampleIntervalMs: 200,
  showThresholdMs: 800,
  clearThresholdMs: 500,
  cooldownMs: 4000,
};

export interface SwaddleVariant {
  id: string;
  name: string;
  fabricHex: string;
  shadowHex: string;
  highlightHex: string;
  stripeHex: string;
  weaveStyle: 'muslin' | 'ribbed' | 'botanical';
}

export const KIDOLLO_VARIANTS: SwaddleVariant[] = [
  { id: 'cream', name: 'Natural Cream', fabricHex: '#EFE8DA', shadowHex: '#CFC5B2', highlightHex: '#FAF7F0', stripeHex: '#D8CEBA', weaveStyle: 'muslin' },
  { id: 'navy', name: 'Deep Navy', fabricHex: '#22364E', shadowHex: '#132030', highlightHex: '#354F6E', stripeHex: '#2B425E', weaveStyle: 'muslin' },
  { id: 'sage', name: 'Eucalyptus Sage', fabricHex: '#8EA192', shadowHex: '#697B6D', highlightHex: '#A9B9AC', stripeHex: '#7B8F7F', weaveStyle: 'muslin' },
  { id: 'terracotta', name: 'Warm Clay', fabricHex: '#B86E56', shadowHex: '#8E4E3B', highlightHex: '#CE866E', stripeHex: '#A55E47', weaveStyle: 'ribbed' },
  { id: 'mustard', name: 'Turmeric Gold', fabricHex: '#CFA049', shadowHex: '#A37A2D', highlightHex: '#DFB668', stripeHex: '#BA8D3A', weaveStyle: 'muslin' },
  { id: 'dusty_rose', name: 'Petal Rose', fabricHex: '#C99696', shadowHex: '#A16F6F', highlightHex: '#DBB0B0', stripeHex: '#B58383', weaveStyle: 'botanical' },
  { id: 'slate', name: 'Monsoon Slate', fabricHex: '#5B6973', shadowHex: '#3F4B53', highlightHex: '#74838D', stripeHex: '#4C5A64', weaveStyle: 'ribbed' },
  { id: 'teal', name: 'Peacock Teal', fabricHex: '#2E6A6D', shadowHex: '#1E4A4D', highlightHex: '#458386', stripeHex: '#26595C', weaveStyle: 'muslin' },
  { id: 'lilac', name: 'Soft Lilac', fabricHex: '#A59BB3', shadowHex: '#7E748C', highlightHex: '#BDB4C9', stripeHex: '#9288A0', weaveStyle: 'botanical' },
  { id: 'charcoal', name: 'Ink Charcoal', fabricHex: '#32363A', shadowHex: '#1D2023', highlightHex: '#484D52', stripeHex: '#282B2F', weaveStyle: 'muslin' },
];
