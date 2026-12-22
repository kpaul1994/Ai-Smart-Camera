import { CaptureRecord } from '../../types/camera';

interface ReviewShotScreenProps {
  capture: CaptureRecord;
  previewUrl: string | null;
  largeText: boolean;
  onUseAsReference: () => void;
  onKeepPhoto: () => void;
  onRetake: () => void;
}

export function ReviewShotScreen({
  capture,
  previewUrl,
  largeText,
  onUseAsReference,
  onKeepPhoto,
  onRetake,
}: ReviewShotScreenProps) {
  const showWarning = capture.blurFlagged || capture.exposureFlagged;

  return (
    <div
      className="flex h-full w-full flex-col justify-between bg-[#0E2427] text-white"
      style={{ fontSize: largeText ? '1.14em' : '1em' }}
    >
      {/* Header */}
      <header className="flex min-h-[52px] shrink-0 items-center justify-center px-4">
        <h1 className="font-display text-[1.125rem] font-semibold tracking-tight text-white">
          Review shot
        </h1>
      </header>

      {/* Captured JPEG Preview (read directly from private local storage) */}
      <main className="relative min-h-0 flex-1 bg-[#09191B]">
        {previewUrl ? (
          <img
            src={previewUrl}
            alt={`Captured photo ${capture.variantLabel ?? ''}`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-sm text-[#C7D6D8]">
            Loading saved photo…
          </div>
        )}

        {/* Optional non-blocking quality notice */}
        {showWarning && (
          <div
            role="status"
            className="absolute right-3 bottom-3 left-3 rounded-xl bg-[#3D2E14]/95 px-3.5 py-2.5 text-[0.82rem] leading-snug text-[#F7D488]"
          >
            {capture.blurFlagged
              ? 'This shot looks slightly soft. You can keep it or retake without losing it.'
              : 'Lighting looked uneven. Keep it if the colour looks right, or retake.'}
          </div>
        )}
      </main>

      {/* Actions */}
      <footer className="flex shrink-0 flex-col gap-2.5 bg-[#0E2427] px-5 pt-4 pb-5">
        <button
          type="button"
          onClick={onUseAsReference}
          className="min-h-[52px] w-full rounded-full bg-[#98F0CE] px-6 py-3 text-[0.95rem] font-semibold text-[#0A221D] transition-transform active:scale-[0.98]"
        >
          Use as reference
        </button>
        <button
          type="button"
          onClick={onKeepPhoto}
          className="min-h-[48px] w-full rounded-full px-6 py-2 text-[0.95rem] font-medium text-white transition-colors hover:text-[#98F0CE]"
        >
          Keep photo
        </button>
        <button
          type="button"
          onClick={onRetake}
          className="min-h-[48px] w-full rounded-full px-6 py-2 text-[0.95rem] font-medium text-white transition-colors hover:text-[#C7D6D8]"
        >
          Retake
        </button>
      </footer>
    </div>
  );
}
