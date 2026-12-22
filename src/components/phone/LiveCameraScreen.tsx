import React, { useEffect, useRef, useState } from 'react';
import {
  CameraSourceMode,
  CaptureRecord,
  GuidanceMode,
  OrientationMode,
  SceneCondition,
  SwaddleVariant,
} from '../../types/camera';
import { renderStudioScene } from '../../camera/studioSceneRenderer';
import { analyzeImageData } from '../../analysis/frameAnalyzer';

interface LiveCameraScreenProps {
  mode: GuidanceMode;
  orientation: OrientationMode;
  cameraSource: CameraSourceMode;
  mediaStream: MediaStream | null;
  cameraUnavailable: boolean;
  captureBusy: boolean;
  captureError: string | null;
  activeTipMessage: string | null;
  tipsMuted: boolean;
  activeReference: CaptureRecord | null;
  referencePreviewUrl: string | null;
  variant: SwaddleVariant;
  sceneCondition: SceneCondition;
  closeup: boolean;
  largeText: boolean;
  sessionId: number;
  shutterFlash: boolean;
  onModeChange: (mode: GuidanceMode) => void;
  onOpenSet: () => void;
  onTipsAction: () => void;
  onShutterCapture: (blob: Blob, dims: { width: number; height: number }) => void;
  onTapFocus: (nx: number, ny: number) => void;
  onRetryCamera: () => void;
  onDismissCameraError: () => void;
  onClearReference: () => void;
  onReplaceReference: () => void;
  onRealFrameMetrics?: (metrics: ReturnType<typeof analyzeImageData>) => void;
  focusPoint: { x: number; y: number } | null;
}

export function LiveCameraScreen({
  mode,
  orientation,
  cameraSource,
  mediaStream,
  cameraUnavailable,
  captureBusy,
  captureError,
  activeTipMessage,
  tipsMuted,
  activeReference,
  referencePreviewUrl,
  variant,
  sceneCondition,
  closeup,
  largeText,
  sessionId,
  shutterFlash,
  onModeChange,
  onOpenSet,
  onTipsAction,
  onShutterCapture,
  onTapFocus,
  onRetryCamera,
  onDismissCameraError,
  onClearReference,
  onReplaceReference,
  onRealFrameMetrics,
  focusPoint,
}: LiveCameraScreenProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const simCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showFocusRing, setShowFocusRing] = useState(false);
  const focusTimerRef = useRef<number | null>(null);

  const isLandscape = orientation === 'landscape';
  const headerTitle =
    mode === 'AUTO' ? 'Auto' : mode === 'GUIDED' ? 'Guided' : 'Match reference';

  // Attach real camera MediaStream when available
  useEffect(() => {
    const video = videoRef.current;
    if (!video || cameraSource !== 'real' || !mediaStream) return;
    video.srcObject = mediaStream;
    void video.play().catch(() => {
      // Ignore autoplay promise rejections until user gesture
    });
    return () => {
      video.srcObject = null;
    };
  }, [cameraSource, mediaStream]);

  // Run real lightweight 5 Hz pixel analysis on real camera stream
  useEffect(() => {
    if (cameraSource !== 'real' || !mediaStream || !onRealFrameMetrics) return;
    const interval = window.setInterval(() => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      let canvas = analysisCanvasRef.current;
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.width = 96;
        canvas.height = 72;
        analysisCanvasRef.current = canvas;
      }
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const metrics = analyzeImageData(imageData, {
        sessionId,
        focusX: focusPoint?.x ?? 0.5,
        focusY: focusPoint?.y ?? 0.5,
      });
      onRealFrameMetrics(metrics);
    }, 200);
    return () => window.clearInterval(interval);
  }, [cameraSource, mediaStream, onRealFrameMetrics, sessionId, focusPoint]);

  // Animate procedural studio canvas when in simulator mode
  useEffect(() => {
    if (cameraSource !== 'simulator') return;
    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const canvas = simCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderStudioScene(ctx, canvas.width, canvas.height, {
            variant,
            condition: sceneCondition,
            closeup,
            timeSec: (now - start) / 1000,
            orientation,
            focusX: focusPoint?.x ?? 0.5,
            focusY: focusPoint?.y ?? 0.5,
          });
        }
      }
      if (sceneCondition === 'motion') {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [cameraSource, variant, sceneCondition, closeup, orientation, focusPoint]);

  // Clear focus ring briefly after tap
  useEffect(() => {
    if (!focusPoint) return;
    setShowFocusRing(true);
    if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
    focusTimerRef.current = window.setTimeout(() => {
      setShowFocusRing(false);
    }, 1100);
    return () => {
      if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
    };
  }, [focusPoint]);

  const handlePreviewTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    onTapFocus(nx, ny);
  };

  // Non-blocking shutter: reads current frame immediately without waiting for analysis
  const handleShutterClick = () => {
    if (captureBusy || cameraUnavailable) return;

    const captureCanvas = document.createElement('canvas');
    if (cameraSource === 'real' && videoRef.current && videoRef.current.videoWidth > 0) {
      const video = videoRef.current;
      captureCanvas.width = video.videoWidth;
      captureCanvas.height = video.videoHeight;
      const ctx = captureCanvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height);
      }
    } else {
      const w = isLandscape ? 1280 : 960;
      const h = isLandscape ? 960 : 1280;
      captureCanvas.width = w;
      captureCanvas.height = h;
      const ctx = captureCanvas.getContext('2d');
      if (ctx) {
        // Render clean original frame WITHOUT any dashed reference overlay
        renderStudioScene(ctx, w, h, {
          variant,
          condition: sceneCondition,
          closeup,
          timeSec: performance.now() / 1000,
          orientation,
          focusX: focusPoint?.x ?? 0.5,
          focusY: focusPoint?.y ?? 0.5,
        });
      }
    }

    const width = captureCanvas.width;
    const height = captureCanvas.height;
    captureCanvas.toBlob(
      (blob) => {
        if (blob) {
          onShutterCapture(blob, { width, height });
        }
      },
      'image/jpeg',
      0.92
    );
  };

  // Determine the single text line shown below preview (never stacks multiple tips)
  const guidanceText =
    mode === 'MATCH'
      ? activeTipMessage && !tipsMuted
        ? activeTipMessage
        : activeReference
          ? 'Match the outline'
          : 'No reference set'
      : mode === 'GUIDED'
        ? activeTipMessage && !tipsMuted
          ? activeTipMessage
          : tipsMuted
            ? 'Tips muted'
            : '1×'
        : '1×';

  const modes: { id: GuidanceMode; label: string }[] = [
    { id: 'AUTO', label: 'Auto' },
    { id: 'GUIDED', label: 'Guided' },
    { id: 'MATCH', label: 'Match' },
  ];

  const tipsButtonLabel =
    mode === 'GUIDED' && activeTipMessage && !tipsMuted
      ? 'Dismiss'
      : tipsMuted
        ? 'Tips off'
        : 'Tips';

  const previewNode = (
    <div
      role="button"
      tabIndex={0}
      aria-label="Camera preview. Tap to focus."
      onClick={handlePreviewTap}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onTapFocus(0.5, 0.5);
        }
      }}
      className="relative flex-1 overflow-hidden bg-[#09191B] select-none"
    >
      {cameraUnavailable ? (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#09191B] px-6 text-center">
          <p className="font-display text-[1rem] font-semibold text-white">
            Camera unavailable.
          </p>
          <p className="mt-2 text-[0.875rem] text-[#C7D6D8]">
            Close the other app and try again.
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRetryCamera();
            }}
            className="mt-5 min-h-[48px] rounded-full bg-[#98F0CE] px-6 py-2.5 text-[0.9rem] font-semibold text-[#0A221D]"
          >
            Retry
          </button>
        </div>
      ) : cameraSource === 'real' && mediaStream ? (
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="h-full w-full object-cover"
        />
      ) : (
        <canvas
          ref={simCanvasRef}
          width={isLandscape ? 960 : 720}
          height={isLandscape ? 720 : 960}
          className="h-full w-full object-cover"
        />
      )}

      {/* Subtle UI-layer only dashed reference guide in Match mode (NEVER baked into JPEG) */}
      {mode === 'MATCH' && activeReference && !cameraUnavailable && (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          aria-hidden="true"
        >
          {/* Optional ultra-subtle ghost tint silhouette at 10% opacity for angle matching only */}
          {referencePreviewUrl && (
            <img
              src={referencePreviewUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover opacity-[0.12] grayscale"
            />
          )}
          <svg
            viewBox="0 0 300 300"
            className={`transition-transform duration-200 ${
              isLandscape ? 'h-[68%] w-[64%]' : 'h-[58%] w-[78%]'
            }`}
          >
            <ellipse
              cx="150"
              cy="158"
              rx="106"
              ry="72"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="3.5"
              strokeDasharray="10 8"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}

      {/* Tap-to-focus ring */}
      {showFocusRing && focusPoint && !cameraUnavailable && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#98F0CE] transition-opacity duration-200"
          style={{
            left: `${focusPoint.x * 100}%`,
            top: `${focusPoint.y * 100}%`,
          }}
        />
      )}

      {/* Brief shutter flash feedback */}
      {shutterFlash && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-white/70 transition-opacity duration-150"
        />
      )}

      {/* Match mode inline replace/remove controls */}
      {mode === 'MATCH' && activeReference && !cameraUnavailable && (
        <div
          className="absolute top-2 right-2 flex items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onReplaceReference}
            className="min-h-[36px] rounded-full bg-[#09191B]/80 px-3 text-[0.75rem] font-medium text-white backdrop-blur-sm hover:bg-[#142F33]"
          >
            Replace
          </button>
          <button
            type="button"
            onClick={onClearReference}
            className="min-h-[36px] rounded-full bg-[#09191B]/80 px-3 text-[0.75rem] font-medium text-[#C7D6D8] backdrop-blur-sm hover:bg-[#142F33] hover:text-white"
          >
            Clear
          </button>
        </div>
      )}

      {/* Non-blocking save error banner */}
      {captureError && (
        <div
          role="alert"
          className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2 rounded-xl bg-[#3D1D22]/95 px-3.5 py-2.5 text-[0.8rem] text-[#F5A3AE]"
          onClick={(e) => e.stopPropagation()}
        >
          <span>{captureError}</span>
          <button
            type="button"
            onClick={onDismissCameraError}
            className="min-h-[36px] shrink-0 rounded-md px-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            OK
          </button>
        </div>
      )}
    </div>
  );

  const controlsNode = (
    <div
      className={`flex shrink-0 flex-col justify-between bg-[#0E2427] ${
        isLandscape
          ? 'w-[176px] border-l border-[#19393E] px-3 py-4'
          : 'px-4 pt-4 pb-5'
      }`}
    >
      {/* Single guidance line / 1x indicator */}
      <div className="flex min-h-[36px] items-center justify-center text-center">
        <p
          aria-live="polite"
          className={`font-display leading-snug text-[#7EE3BE] ${
            isLandscape ? 'text-[0.875rem]' : 'text-[1.125rem]'
          } font-medium`}
        >
          {guidanceText}
        </p>
      </div>

      {/* Mode switcher — visible text + highlight (never colour alone) */}
      <div
        role="tablist"
        aria-label="Camera guidance mode"
        className={`mt-2 flex items-center justify-center ${
          isLandscape ? 'flex-col gap-1' : 'gap-2'
        }`}
      >
        {modes.map((m) => {
          const selected = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => onModeChange(m.id)}
              className={`min-h-[48px] px-3 text-[0.9rem] whitespace-nowrap transition-colors ${
                selected
                  ? 'font-semibold text-white underline decoration-[#98F0CE] decoration-2 underline-offset-[6px]'
                  : 'font-normal text-[#C7D6D8] hover:text-white'
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      {/* Bottom bar: Set | Shutter | Tips */}
      <div
        className={`mt-3 flex items-center justify-around ${
          isLandscape ? 'flex-col gap-3' : 'px-2'
        }`}
      >
        <button
          type="button"
          onClick={onOpenSet}
          className="min-h-[48px] min-w-[56px] rounded-lg px-2 text-[0.92rem] font-medium text-white transition-colors hover:text-[#98F0CE]"
        >
          Set
        </button>

        {/* High-contrast white circular shutter button */}
        <button
          type="button"
          onClick={handleShutterClick}
          disabled={captureBusy || cameraUnavailable}
          aria-label={captureBusy ? 'Capturing photo' : 'Take photo'}
          className="flex h-[74px] w-[74px] shrink-0 items-center justify-center rounded-full border-[3.5px] border-white bg-[#0E2427] p-[5px] transition-transform active:scale-[0.94] disabled:opacity-50"
        >
          <span className="h-full w-full rounded-full bg-white" />
        </button>

        <button
          type="button"
          onClick={onTipsAction}
          aria-pressed={tipsMuted}
          className="min-h-[48px] min-w-[56px] rounded-lg px-2 text-[0.92rem] font-medium text-white transition-colors hover:text-[#98F0CE]"
        >
          {tipsButtonLabel}
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="flex h-full w-full flex-col bg-[#0E2427] text-white"
      style={{ fontSize: largeText ? '1.16em' : '1em' }}
    >
      {/* Top Header */}
      <header className="flex min-h-[52px] shrink-0 items-center justify-center bg-[#0E2427] px-4">
        <h1 className="font-display text-[1.125rem] font-semibold tracking-tight text-white">
          {headerTitle}
        </h1>
      </header>

      {/* Main Content: stacked in Portrait, side rail in Landscape */}
      <div className={`flex min-h-0 flex-1 ${isLandscape ? 'flex-row' : 'flex-col'}`}>
        {previewNode}
        {controlsNode}
      </div>
    </div>
  );
}
