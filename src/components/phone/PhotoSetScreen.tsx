import { useState } from 'react';
import { Check } from 'lucide-react';
import { CaptureRecord, PhotoSet } from '../../types/camera';

interface PhotoSetScreenProps {
  sets: PhotoSet[];
  activeSet: PhotoSet;
  captures: CaptureRecord[];
  previewUrls: Record<string, string>;
  selectedIds: string[];
  exportStatusMessage: string | null;
  failedExportCount: number;
  exportBusy: boolean;
  largeText: boolean;
  onSelectSet: (setId: string) => void;
  onCreateSet: () => void;
  onToggleSelect: (captureId: string) => void;
  onSaveCopies: () => void;
  onRetryFailed: () => void;
  onAddAnotherPhoto: () => void;
  onDeleteSelected: () => void;
  onSetAsReference: (captureId: string) => void;
}

export function PhotoSetScreen({
  sets,
  activeSet,
  captures,
  previewUrls,
  selectedIds,
  exportStatusMessage,
  failedExportCount,
  exportBusy,
  largeText,
  onSelectSet,
  onCreateSet,
  onToggleSelect,
  onSaveCopies,
  onRetryFailed,
  onAddAnotherPhoto,
  onDeleteSelected,
  onSetAsReference,
}: PhotoSetScreenProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const selectedCount = selectedIds.length;
  const headerTitle = `Set of ${captures.length}`;

  return (
    <div
      className="relative flex h-full w-full flex-col bg-[#0E2427] text-white"
      style={{ fontSize: largeText ? '1.14em' : '1em' }}
    >
      {/* Header */}
      <header className="flex min-h-[52px] shrink-0 items-center justify-between px-4">
        <button
          type="button"
          onClick={onAddAnotherPhoto}
          className="min-h-[48px] px-1 text-[0.875rem] font-medium text-[#7EE3BE] hover:text-[#98F0CE]"
        >
          Camera
        </button>
        <h1 className="font-display text-[1.125rem] font-semibold tracking-tight text-white">
          {headerTitle}
        </h1>
        <button
          type="button"
          onClick={onCreateSet}
          className="min-h-[48px] px-1 text-[0.875rem] font-medium text-[#C7D6D8] hover:text-white"
        >
          New set
        </button>
      </header>

      {/* Set switcher if multiple local sets exist */}
      {sets.length > 1 && (
        <div className="flex gap-2 overflow-x-auto px-4 pb-2">
          {sets.map((s) => {
            const active = s.setId === activeSet.setId;
            return (
              <button
                key={s.setId}
                type="button"
                onClick={() => onSelectSet(s.setId)}
                className={`min-h-[36px] shrink-0 rounded-full px-3 text-[0.78rem] font-medium whitespace-nowrap ${
                  active
                    ? 'bg-[#19393E] text-[#98F0CE]'
                    : 'text-[#C7D6D8] hover:text-white'
                }`}
              >
                {s.title}
              </button>
            );
          })}
        </div>
      )}

      {/* Main Content: Thumbnails Grid */}
      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-2">
        {captures.length === 0 ? (
          <div className="flex h-full min-h-[200px] flex-col items-center justify-center px-4 text-center">
            <p className="font-display text-[1rem] font-medium text-white">
              No photos in this set yet
            </p>
            <p className="mt-2 max-w-[26ch] text-[0.875rem] text-[#C7D6D8]">
              Take your first product shot to start matching colour variants.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {captures.map((cap) => {
              const isSelected = selectedIds.includes(cap.captureId);
              const isReference = activeSet.activeReferenceId === cap.captureId;
              const url = previewUrls[cap.captureId];

              return (
                <div key={cap.captureId} className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isSelected}
                    aria-label={`${cap.variantLabel ?? `Photo ${cap.orderIndex + 1}`}${isReference ? ', active reference' : ''}`}
                    onClick={() => onToggleSelect(cap.captureId)}
                    className={`relative aspect-square w-full overflow-hidden rounded-lg bg-[#142F33] text-left transition-all ${
                      isSelected ? 'ring-2 ring-[#98F0CE]' : 'ring-1 ring-[#22484E]'
                    }`}
                  >
                    {url ? (
                      <img
                        src={url}
                        alt={cap.variantLabel ?? `Captured photo ${cap.orderIndex + 1}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-[#C7D6D8]">
                        JPEG
                      </div>
                    )}

                    {/* Selection checkbox */}
                    <span
                      aria-hidden="true"
                      className={`absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full border ${
                        isSelected
                          ? 'border-[#98F0CE] bg-[#98F0CE] text-[#0A221D]'
                          : 'border-white/80 bg-[#09191B]/65 text-transparent'
                      }`}
                    >
                      <Check className="h-4 w-4 stroke-[2.5]" />
                    </span>

                    {isReference && (
                      <span className="absolute bottom-1.5 left-1.5 rounded bg-[#09191B]/85 px-2 py-0.5 text-[0.68rem] font-semibold text-[#98F0CE]">
                        Reference
                      </span>
                    )}
                  </button>

                  <div className="flex items-center justify-between gap-1 px-0.5">
                    <span className="truncate text-[0.75rem] text-[#C7D6D8]">
                      {cap.variantLabel ?? `Shot ${cap.orderIndex + 1}`}
                    </span>
                    {!isReference && (
                      <button
                        type="button"
                        onClick={() => onSetAsReference(cap.captureId)}
                        className="shrink-0 text-[0.72rem] font-medium text-[#7EE3BE] hover:text-[#98F0CE]"
                      >
                        Use ref
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Summary & Primary Export Actions */}
      <footer className="shrink-0 border-t border-[#19393E] bg-[#0E2427] px-5 pt-4 pb-5 text-center">
        <p className="font-display tabular-nums text-[0.95rem] font-medium text-white">
          {selectedCount === 1
            ? '1 photo selected'
            : `${selectedCount} photos selected`}
        </p>
        <p className="mt-1.5 text-[0.875rem] text-[#C7D6D8]">
          Originals stay unchanged.
        </p>

        {exportStatusMessage && (
          <p
            role="status"
            className={`mt-2.5 text-[0.85rem] font-medium ${
              failedExportCount > 0 ? 'text-[#F7D488]' : 'text-[#7EE3BE]'
            }`}
          >
            {exportStatusMessage}
          </p>
        )}

        <div className="mt-4 flex flex-col gap-2.5">
          {failedExportCount > 0 ? (
            <button
              type="button"
              onClick={onRetryFailed}
              disabled={exportBusy}
              className="min-h-[52px] w-full rounded-full bg-[#98F0CE] px-6 py-3 text-[0.95rem] font-semibold text-[#0A221D] disabled:opacity-50"
            >
              {`Retry ${failedExportCount}`}
            </button>
          ) : (
            <button
              type="button"
              onClick={onSaveCopies}
              disabled={selectedCount === 0 || exportBusy}
              className="min-h-[52px] w-full rounded-full bg-[#98F0CE] px-6 py-3 text-[0.95rem] font-semibold text-[#0A221D] transition-transform active:scale-[0.98] disabled:bg-[#19393E] disabled:text-[#8FA8AC]"
            >
              {exportBusy ? 'Saving copies…' : 'Save copies'}
            </button>
          )}

          <button
            type="button"
            onClick={onAddAnotherPhoto}
            className="min-h-[48px] w-full rounded-full px-6 py-2 text-[0.95rem] font-medium text-white transition-colors hover:text-[#98F0CE]"
          >
            Add another photo
          </button>

          {selectedCount > 0 && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="min-h-[44px] w-full rounded-full px-6 py-1.5 text-[0.85rem] font-medium text-[#F5A3AE] hover:bg-[#3D1D22]/40"
            >
              Delete selected
            </button>
          )}
        </div>
      </footer>

      {/* Delete confirmation dialog */}
      {confirmDeleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
          className="absolute inset-0 z-20 flex items-center justify-center bg-[#09191B]/85 p-5"
        >
          <div className="w-full rounded-2xl bg-[#142F33] p-5 text-left">
            <h2
              id="delete-dialog-title"
              className="font-display text-[1.05rem] font-semibold text-white"
            >
              Delete {selectedCount} {selectedCount === 1 ? 'original' : 'originals'}?
            </h2>
            <p className="mt-2 text-[0.875rem] leading-relaxed text-[#C7D6D8]">
              This removes the selected photos from this app. Previously exported gallery copies remain intact.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  onDeleteSelected();
                }}
                className="min-h-[48px] w-full rounded-full bg-[#F5A3AE] px-4 text-[0.9rem] font-semibold text-[#2A0B10]"
              >
                Delete local originals
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-[48px] w-full rounded-full px-4 text-[0.9rem] font-medium text-white hover:bg-[#19393E]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
