import { SceneMetrics, ThermalStatus } from '../types/camera';

let previousGray: Float32Array | null = null;
let previousSize = 0;

/**
 * Lightweight frame metrics analyzer operating on a reduced-resolution ImageData buffer.
 * Separates the subject ROI (centre or last tap-to-focus coordinate) from background.
 */
export function analyzeImageData(
  imageData: ImageData,
  options: {
    sessionId: number;
    focusX?: number; // normalized 0..1
    focusY?: number; // normalized 0..1
    deviceStable?: boolean;
    thermalStatus?: ThermalStatus;
  }
): SceneMetrics {
  const { width, height, data } = imageData;
  const totalPixels = width * height;
  if (totalPixels === 0) {
    return {
      sessionId: options.sessionId,
      subjectLuminance: 0.5,
      backgroundLuminance: 0.5,
      overallBrightness: 0.5,
      highlightClippingPct: 0,
      motionDelta: 0,
      sharpnessScore: 0.5,
      subjectAreaRatio: 0.4,
      subjectDetectionConfidence: 0.4,
      deviceStable: options.deviceStable ?? true,
      thermalStatus: options.thermalStatus ?? 'NONE',
    };
  }

  const fx = options.focusX ?? 0.5;
  const fy = options.focusY ?? 0.5;
  const roiHalfW = width * 0.22;
  const roiHalfH = height * 0.24;
  const cx = fx * width;
  const cy = fy * height;

  const gray = new Float32Array(totalPixels);

  let sumAll = 0;
  let sumSubject = 0;
  let countSubject = 0;
  let sumBg = 0;
  let countBg = 0;
  let clippedSubject = 0;
  let edgeSum = 0;
  let edgeCount = 0;
  let subjectEdgePixels = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      // ITU-R BT.709 relative luminance
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      gray[idx] = lum;
      sumAll += lum;

      const inSubject =
        Math.abs(x - cx) <= roiHalfW && Math.abs(y - cy) <= roiHalfH;
      if (inSubject) {
        sumSubject += lum;
        countSubject++;
        if (r >= 247 && g >= 247 && b >= 247) {
          clippedSubject++;
        }
      } else {
        sumBg += lum;
        countBg++;
      }

      if (x > 0 && y > 0 && x < width - 1 && y < height - 1) {
        const dx = Math.abs(gray[idx] - gray[idx - 1]);
        const dy = Math.abs(gray[idx] - gray[idx - width]);
        const grad = dx + dy;
        if (inSubject) {
          edgeSum += grad;
          edgeCount++;
        }
        if (grad > 0.09) {
          subjectEdgePixels++;
        }
      }
    }
  }

  let motionDelta = 0;
  if (previousGray && previousSize === totalPixels) {
    let diff = 0;
    for (let i = 0; i < totalPixels; i++) {
      diff += Math.abs(gray[i] - previousGray[i]);
    }
    motionDelta = Math.min(1, diff / totalPixels);
  }
  previousGray = gray;
  previousSize = totalPixels;

  const subjectLuminance = countSubject > 0 ? sumSubject / countSubject : sumAll / totalPixels;
  const backgroundLuminance = countBg > 0 ? sumBg / countBg : subjectLuminance;
  const overallBrightness = sumAll / totalPixels;
  const highlightClippingPct = countSubject > 0 ? (clippedSubject / countSubject) * 100 : 0;
  const avgGrad = edgeCount > 0 ? edgeSum / edgeCount : 0;
  const sharpnessScore = Math.min(1, avgGrad * 7.5);
  const edgeDensity = subjectEdgePixels / totalPixels;
  const subjectAreaRatio = Math.min(0.85, Math.max(0.14, edgeDensity * 2.1 + 0.16));
  const confidence = Math.min(0.95, Math.max(0.35, sharpnessScore * 0.7 + 0.3));

  return {
    sessionId: options.sessionId,
    subjectLuminance,
    backgroundLuminance,
    overallBrightness,
    highlightClippingPct,
    motionDelta,
    sharpnessScore,
    subjectAreaRatio,
    subjectDetectionConfidence: confidence,
    deviceStable: options.deviceStable ?? motionDelta < 0.08,
    thermalStatus: options.thermalStatus ?? 'NONE',
  };
}

export function resetAnalyzerHistory(): void {
  previousGray = null;
  previousSize = 0;
}
