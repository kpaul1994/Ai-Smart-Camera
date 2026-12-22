import {
  SceneCondition,
  SceneMetrics,
  SwaddleVariant,
  ThermalStatus,
} from '../types/camera';

export interface StudioRenderOptions {
  variant: SwaddleVariant;
  condition: SceneCondition;
  closeup: boolean;
  timeSec: number;
  orientation: 'portrait' | 'landscape';
  focusX: number;
  focusY: number;
}

/**
 * Renders a procedural Kidollo swaddle textile studio scene onto canvas.
 * Preserves authentic variant colors strictly without applying any reference color transfer.
 * NEVER renders UI guide outlines onto the canvas so saved JPEGs stay clean.
 */
export function renderStudioScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opts: StudioRenderOptions
): void {
  const { variant, condition, closeup, timeSec } = opts;

  // Base tabletop studio background (warm neutral birch wood / studio surface)
  const isBacklit = condition === 'backlight';
  const isLowLight = condition === 'low_light';
  const isShadow = condition === 'shadow';
  const isMoving = condition === 'motion';
  const isDistant = condition === 'too_distant';

  ctx.save();

  // Ambient studio backdrop gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  if (isLowLight) {
    bgGrad.addColorStop(0, '#1D2225');
    bgGrad.addColorStop(0.55, '#161A1C');
    bgGrad.addColorStop(1, '#121517');
  } else if (isBacklit) {
    bgGrad.addColorStop(0, '#FFFFFF');
    bgGrad.addColorStop(0.35, '#F4F2EC');
    bgGrad.addColorStop(0.65, '#B7AEA1');
    bgGrad.addColorStop(1, '#6C645A');
  } else {
    bgGrad.addColorStop(0, '#DFD9CE');
    bgGrad.addColorStop(0.45, '#CFC6B8');
    bgGrad.addColorStop(1, '#B3A897');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle daylight window glow on upper backdrop
  if (!isLowLight) {
    const winGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.08,
      width * 0.05,
      width * 0.5,
      height * 0.14,
      width * 0.75
    );
    winGrad.addColorStop(0, isBacklit ? 'rgba(255,255,255,0.98)' : 'rgba(255,252,244,0.45)');
    winGrad.addColorStop(1, 'rgba(255,252,244,0)');
    ctx.fillStyle = winGrad;
    ctx.fillRect(0, 0, width, height * 0.65);
  }

  // Subtle horizontal wood grain texture bands
  ctx.strokeStyle = isLowLight ? 'rgba(255,255,255,0.03)' : 'rgba(92,76,58,0.08)';
  ctx.lineWidth = 1;
  for (let y = Math.floor(height * 0.3); y < height; y += 14) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y + ((y % 28) === 0 ? 1.5 : -1.2));
    ctx.stroke();
  }

  // Motion displacement when simulating moving subject/hand shake
  const motionOffsetX = isMoving ? Math.sin(timeSec * 14) * width * 0.055 : 0;
  const motionOffsetY = isMoving ? Math.cos(timeSec * 11) * height * 0.028 : 0;

  // Compute swaddle scale based on closeup / distance
  const baseScale = closeup ? 1.38 : isDistant ? 0.52 : 0.94;
  const cx = width * 0.5 + motionOffsetX;
  const cy = height * 0.54 + motionOffsetY;
  const foldW = Math.min(width, height) * 0.62 * baseScale;
  const foldH = Math.min(width, height) * 0.44 * baseScale;

  // Contact shadow beneath folded swaddle
  ctx.save();
  ctx.fillStyle = isLowLight ? 'rgba(0,0,0,0.45)' : 'rgba(32,26,20,0.22)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + foldH * 0.47, foldW * 0.52, foldH * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Motion ghost trails when moving
  const passes = isMoving ? 3 : 1;
  for (let pass = passes - 1; pass >= 0; pass--) {
    ctx.save();
    if (isMoving && pass > 0) {
      ctx.globalAlpha = 0.22;
      ctx.translate(
        Math.sin((timeSec - pass * 0.03) * 14) * 12,
        Math.cos((timeSec - pass * 0.03) * 11) * 6
      );
    }

    drawFoldedSwaddle(ctx, cx, cy, foldW, foldH, variant, isLowLight, isShadow || isBacklit);
    ctx.restore();
  }

  // Specular glare spot when simulating reflective packaging/label glare
  if (condition === 'glare') {
    const gx = cx - foldW * 0.08;
    const gy = cy - foldH * 0.06;
    const glareGrad = ctx.createRadialGradient(gx, gy, 2, gx, gy, foldW * 0.34);
    glareGrad.addColorStop(0, 'rgba(255,255,255,0.98)');
    glareGrad.addColorStop(0.38, 'rgba(255,255,255,0.88)');
    glareGrad.addColorStop(0.7, 'rgba(255,255,255,0.28)');
    glareGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glareGrad;
    ctx.beginPath();
    ctx.ellipse(gx, gy, foldW * 0.38, foldH * 0.34, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft cast shadow across fabric when simulating shadow condition
  if (isShadow) {
    const shadowGrad = ctx.createLinearGradient(0, 0, width * 0.85, height * 0.9);
    shadowGrad.addColorStop(0, 'rgba(10, 18, 20, 0.56)');
    shadowGrad.addColorStop(0.62, 'rgba(10, 18, 20, 0.42)');
    shadowGrad.addColorStop(0.85, 'rgba(10, 18, 20, 0.08)');
    shadowGrad.addColorStop(1, 'rgba(10, 18, 20, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // Overall low-light dim veil
  if (isLowLight) {
    ctx.fillStyle = 'rgba(5, 10, 12, 0.44)';
    ctx.fillRect(0, 0, width, height);
  }

  // Subtle corner lens vignette
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.35,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawFoldedSwaddle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  variant: SwaddleVariant,
  isLowLight: boolean,
  darkenFace: boolean
): void {
  const x = cx - w / 2;
  const y = cy - h / 2;
  const r = Math.min(w, h) * 0.14;

  // Bottom folded layer
  drawRoundedRect(ctx, x - w * 0.03, y + h * 0.12, w * 1.06, h * 0.88, r);
  ctx.fillStyle = variant.shadowHex;
  ctx.fill();

  // Middle folded thickness
  drawRoundedRect(ctx, x - w * 0.01, y + h * 0.05, w * 1.02, h * 0.88, r);
  ctx.fillStyle = variant.stripeHex;
  ctx.fill();

  // Top primary swaddle face (preserves true variant hue)
  drawRoundedRect(ctx, x, y, w, h * 0.86, r);
  const faceGrad = ctx.createLinearGradient(x, y, x + w, y + h * 0.86);
  faceGrad.addColorStop(0, variant.highlightHex);
  faceGrad.addColorStop(0.55, variant.fabricHex);
  faceGrad.addColorStop(1, variant.shadowHex);
  ctx.fillStyle = faceGrad;
  ctx.fill();

  // Clip interior for authentic woven muslin / ribbed / botanical texture
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h * 0.86, r);
  ctx.clip();

  if (variant.weaveStyle === 'muslin') {
    const step = Math.max(8, Math.round(w / 24));
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (let gx = x; gx < x + w; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + h * 0.86);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.06)';
    for (let gy = y; gy < y + h * 0.86; gy += step) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy);
      ctx.stroke();
    }
  } else if (variant.weaveStyle === 'ribbed') {
    const step = Math.max(6, Math.round(w / 32));
    ctx.strokeStyle = 'rgba(0,0,0,0.09)';
    ctx.lineWidth = 2;
    for (let gx = x; gx < x + w; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + h * 0.86);
      ctx.stroke();
    }
  } else {
    // Botanical woven dots
    const step = Math.max(16, Math.round(w / 10));
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    for (let gy = y + step * 0.5; gy < y + h * 0.86; gy += step) {
      for (let gx = x + step * 0.5; gx < x + w; gx += step) {
        ctx.beginPath();
        ctx.arc(gx + (Math.round(gy / step) % 2 === 0 ? 0 : step * 0.5), gy, step * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Soft diagonal drape fold crease
  const foldGrad = ctx.createLinearGradient(x, y + h * 0.2, x + w * 0.7, y + h * 0.75);
  foldGrad.addColorStop(0, 'rgba(255,255,255,0)');
  foldGrad.addColorStop(0.45, 'rgba(0,0,0,0.08)');
  foldGrad.addColorStop(0.54, 'rgba(255,255,255,0.12)');
  foldGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = foldGrad;
  ctx.fillRect(x, y, w, h * 0.86);

  // Subtle woven cotton label tag ("Kidollo" neutral brand mark on product corner)
  const tagW = w * 0.22;
  const tagH = h * 0.11;
  const tagX = x + w * 0.08;
  const tagY = y + h * 0.68;
  drawRoundedRect(ctx, tagX, tagY, tagW, tagH, 3);
  ctx.fillStyle = '#F7F3EA';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#334040';
  ctx.font = `600 ${Math.max(8, Math.round(tagH * 0.48))}px "DM Sans", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Kidollo', tagX + tagW / 2, tagY + tagH / 2 + 0.5);

  // Subtle lighting attenuation when face is in shadow or backlit
  if (darkenFace) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
    ctx.fillRect(x, y, w, h * 0.86);
  } else if (isLowLight) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(x, y, w, h * 0.86);
  }

  ctx.restore();

  // Gentle twill border ribbon tied horizontally
  ctx.save();
  ctx.fillStyle = 'rgba(244, 239, 228, 0.88)';
  ctx.fillRect(x + w * 0.42, y - 1, w * 0.08, h * 0.94);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.strokeRect(x + w * 0.42, y - 1, w * 0.08, h * 0.94);
  ctx.restore();
}

/**
 * Generates deterministic SceneMetrics matching the active studio simulation condition
 * so DecisionEngine & PromptPolicy behave identically to real camera frames.
 */
export function getSimulatedSceneMetrics(
  condition: SceneCondition,
  sessionId: number,
  closeup: boolean
): SceneMetrics {
  const baseArea = closeup ? 0.62 : 0.46;
  const thermal: ThermalStatus = condition === 'thermal_moderate' ? 'MODERATE' : 'NONE';

  switch (condition) {
    case 'too_distant':
      return {
        sessionId,
        subjectLuminance: 0.62,
        backgroundLuminance: 0.68,
        overallBrightness: 0.65,
        highlightClippingPct: 1.2,
        motionDelta: 0.02,
        sharpnessScore: 0.78,
        subjectAreaRatio: 0.16,
        subjectDetectionConfidence: 0.82,
        deviceStable: true,
        thermalStatus: thermal,
      };
    case 'shadow':
      return {
        sessionId,
        subjectLuminance: 0.28,
        backgroundLuminance: 0.42,
        overallBrightness: 0.36,
        highlightClippingPct: 0.4,
        motionDelta: 0.02,
        sharpnessScore: 0.72,
        subjectAreaRatio: baseArea,
        subjectDetectionConfidence: 0.8,
        deviceStable: true,
        thermalStatus: thermal,
      };
    case 'backlight':
      return {
        sessionId,
        subjectLuminance: 0.31,
        backgroundLuminance: 0.84,
        overallBrightness: 0.62,
        highlightClippingPct: 6.5,
        motionDelta: 0.02,
        sharpnessScore: 0.7,
        subjectAreaRatio: baseArea,
        subjectDetectionConfidence: 0.78,
        deviceStable: true,
        thermalStatus: thermal,
      };
    case 'glare':
      return {
        sessionId,
        subjectLuminance: 0.72,
        backgroundLuminance: 0.58,
        overallBrightness: 0.65,
        highlightClippingPct: 21.4,
        motionDelta: 0.02,
        sharpnessScore: 0.74,
        subjectAreaRatio: baseArea,
        subjectDetectionConfidence: 0.85,
        deviceStable: true,
        thermalStatus: thermal,
      };
    case 'motion':
      return {
        sessionId,
        subjectLuminance: 0.58,
        backgroundLuminance: 0.6,
        overallBrightness: 0.59,
        highlightClippingPct: 1.5,
        motionDelta: 0.26,
        sharpnessScore: 0.29,
        subjectAreaRatio: baseArea,
        subjectDetectionConfidence: 0.62,
        deviceStable: false,
        thermalStatus: thermal,
      };
    case 'low_light':
      return {
        sessionId,
        subjectLuminance: 0.19,
        backgroundLuminance: 0.18,
        overallBrightness: 0.18,
        highlightClippingPct: 0,
        motionDelta: 0.01,
        sharpnessScore: 0.48,
        subjectAreaRatio: baseArea,
        subjectDetectionConfidence: 0.68,
        deviceStable: true,
        thermalStatus: thermal,
      };
    case 'low_confidence':
      return {
        sessionId,
        subjectLuminance: 0.32,
        backgroundLuminance: 0.75,
        overallBrightness: 0.54,
        highlightClippingPct: 18,
        motionDelta: 0.02,
        sharpnessScore: 0.42,
        subjectAreaRatio: 0.15,
        subjectDetectionConfidence: 0.32,
        deviceStable: true,
        thermalStatus: thermal,
      };
    case 'thermal_moderate':
    case 'normal':
    default:
      return {
        sessionId,
        subjectLuminance: 0.61,
        backgroundLuminance: 0.66,
        overallBrightness: 0.63,
        highlightClippingPct: 1.1,
        motionDelta: 0.02,
        sharpnessScore: 0.84,
        subjectAreaRatio: baseArea,
        subjectDetectionConfidence: 0.88,
        deviceStable: true,
        thermalStatus: thermal,
      };
  }
}
