import { PermissionState } from '../../types/camera';

interface CameraAccessScreenProps {
  permissionState: PermissionState;
  cameraError: string | null;
  largeText: boolean;
  onContinue: () => void;
  onMaybeLater: () => void;
  onRetry: () => void;
  onOpenSettingsHelp: () => void;
  onUseStudioPreview: () => void;
}

export function CameraAccessScreen({
  permissionState,
  cameraError,
  largeText,
  onContinue,
  onMaybeLater,
  onRetry,
  onOpenSettingsHelp,
  onUseStudioPreview,
}: CameraAccessScreenProps) {
  const isDenied =
    permissionState === 'denied' || permissionState === 'permanently_denied';
  const isMaybeLater = permissionState === 'maybe_later';

  return (
    <div
      className="flex h-full w-full flex-col justify-between bg-[#0E2427] px-6 py-6 text-white"
      style={{ fontSize: largeText ? '1.22em' : '1em' }}
    >
      {/* Top Header */}
      <header className="flex min-h-[48px] items-center justify-center">
        <h1 className="font-display text-[1.125rem] font-semibold tracking-tight text-white">
          Camera access
        </h1>
      </header>

      {/* Center Content */}
      <main className="my-auto flex flex-col items-center px-2 text-center">
        {isDenied ? (
          <>
            <h2 className="font-display max-w-[16ch] text-balance text-[1.5rem] font-semibold leading-tight text-white">
              Camera permission needed
            </h2>
            <p className="mt-4 max-w-[30ch] text-[0.95rem] leading-relaxed text-[#C7D6D8]">
              {permissionState === 'permanently_denied'
                ? 'Camera access is blocked in device settings. Open settings to enable it, then return here.'
                : 'Allow rear camera access to capture product photos. We never request permission in a loop.'}
            </p>
            {cameraError && (
              <p className="mt-3 max-w-[30ch] text-[0.85rem] text-[#F5A3AE]">
                {cameraError}
              </p>
            )}
          </>
        ) : isMaybeLater ? (
          <>
            <h2 className="font-display max-w-[16ch] text-balance text-[1.5rem] font-semibold leading-tight text-white">
              Camera paused
            </h2>
            <p className="mt-4 max-w-[30ch] text-[0.95rem] leading-relaxed text-[#C7D6D8]">
              No photos were taken or uploaded. Grant camera access whenever you are ready to shoot.
            </p>
          </>
        ) : (
          <>
            <h2 className="font-display max-w-[16ch] text-balance text-[1.625rem] font-semibold leading-tight text-white">
              Take product photos
            </h2>
            <p className="mt-5 max-w-[26ch] text-[0.95rem] leading-relaxed text-[#C7D6D8]">
              Allow camera access to see the live preview.
            </p>
            <p className="mt-4 max-w-[26ch] text-[0.95rem] leading-relaxed text-[#C7D6D8]">
              Photos stay on this phone.
            </p>
          </>
        )}
      </main>

      {/* Bottom Actions */}
      <footer className="flex flex-col gap-3 pb-2">
        {isDenied ? (
          <>
            {permissionState === 'denied' && (
              <button
                type="button"
                onClick={onRetry}
                className="min-h-[52px] w-full rounded-full bg-[#98F0CE] px-6 py-3 text-[0.95rem] font-semibold text-[#0A221D] transition-transform active:scale-[0.98]"
              >
                Retry camera access
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSettingsHelp}
              className={`min-h-[48px] w-full rounded-full px-6 py-3 text-[0.9rem] font-medium transition-colors ${
                permissionState === 'permanently_denied'
                  ? 'bg-[#98F0CE] text-[#0A221D] font-semibold'
                  : 'bg-[#19393E] text-white hover:bg-[#22484E]'
              }`}
            >
              Open Settings
            </button>
            <button
              type="button"
              onClick={onUseStudioPreview}
              className="min-h-[48px] w-full rounded-full px-6 py-2.5 text-[0.9rem] font-medium text-[#7EE3BE] hover:text-[#98F0CE]"
            >
              Continue with studio preview
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onContinue}
              className="min-h-[52px] w-full rounded-full bg-[#98F0CE] px-6 py-3 text-[0.95rem] font-semibold text-[#0A221D] transition-transform active:scale-[0.98]"
            >
              Continue
            </button>
            <button
              type="button"
              onClick={onMaybeLater}
              className="min-h-[48px] w-full rounded-full px-6 py-2.5 text-[0.95rem] font-medium text-white transition-colors hover:text-[#C7D6D8]"
            >
              Maybe later
            </button>
          </>
        )}
      </footer>
    </div>
  );
}
