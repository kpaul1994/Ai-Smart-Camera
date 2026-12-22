import { CaptureRecord, ExportReceipt } from '../types/camera';
import { createUuid, getCaptureBlob, saveExportReceipt } from '../data/localStore';

export interface ExportBatchResult {
  exportBatchId: string;
  total: number;
  succeeded: number;
  failed: number;
  receipts: ExportReceipt[];
  statusMessage: string;
}

export function formatExportStatus(succeeded: number, total: number, failed: number): string {
  if (failed === 0) {
    return total === 1 ? '1 copy saved.' : `${succeeded} of ${total} saved.`;
  }
  return `${succeeded} of ${total} saved. Retry ${failed}.`;
}

/**
 * Triggers a clean browser download for an unmodified original JPEG blob.
 * Reference outlines are NEVER present inside stored blobs.
 */
function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function exportSelectedCaptures(params: {
  captures: CaptureRecord[];
  existingBatchReceipts?: ExportReceipt[];
  existingBatchId?: string;
  simulatePartialFailure?: boolean;
  triggerFileDownload?: boolean;
}): Promise<ExportBatchResult> {
  const batchId = params.existingBatchId ?? createUuid();
  const prevMap = new Map<string, ExportReceipt>();
  for (const r of params.existingBatchReceipts ?? []) {
    if (r.exportBatchId === batchId) {
      prevMap.set(r.captureId, r);
    }
  }

  const receipts: ExportReceipt[] = [];
  const shouldDownload = params.triggerFileDownload ?? true;

  // Determine how many to simulate failing on first attempt only
  const failCount = params.simulatePartialFailure
    ? Math.max(1, Math.min(2, Math.floor(params.captures.length / 2) || 1))
    : 0;
  const failStartIndex = Math.max(0, params.captures.length - failCount);

  for (let i = 0; i < params.captures.length; i++) {
    const capture = params.captures[i];
    const prior = prevMap.get(capture.captureId);

    // Idempotent retry: never re-export already succeeded items
    if (prior && prior.status === 'SUCCEEDED') {
      receipts.push(prior);
      continue;
    }

    const simulatedFail = params.simulatePartialFailure && i >= failStartIndex;
    if (simulatedFail) {
      const failedReceipt: ExportReceipt = {
        receiptId: prior?.receiptId ?? createUuid(),
        exportBatchId: batchId,
        captureId: capture.captureId,
        mediaStoreUri: null,
        status: 'FAILED',
        errorMessage: 'Storage busy during write. Incomplete copy cleaned up.',
        exportedAt: Date.now(),
      };
      await saveExportReceipt(failedReceipt);
      receipts.push(failedReceipt);
      continue;
    }

    const blob = await getCaptureBlob(capture.captureId);
    if (!blob) {
      const missingReceipt: ExportReceipt = {
        receiptId: prior?.receiptId ?? createUuid(),
        exportBatchId: batchId,
        captureId: capture.captureId,
        mediaStoreUri: null,
        status: 'FAILED',
        errorMessage: 'Original file missing from private storage.',
        exportedAt: Date.now(),
      };
      await saveExportReceipt(missingReceipt);
      receipts.push(missingReceipt);
      continue;
    }

    const safeLabel = (capture.variantLabel || `shot-${capture.orderIndex + 1}`)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    const filename = `elvira-${safeLabel}-${capture.captureId.slice(0, 6)}.jpg`;
    if (shouldDownload) {
      triggerDownload(blob, filename);
    }

    const okReceipt: ExportReceipt = {
      receiptId: prior?.receiptId ?? createUuid(),
      exportBatchId: batchId,
      captureId: capture.captureId,
      mediaStoreUri: `Pictures/ElviraAICamera/${filename}`,
      status: 'SUCCEEDED',
      errorMessage: null,
      exportedAt: Date.now(),
    };
    await saveExportReceipt(okReceipt);
    receipts.push(okReceipt);
  }

  const succeeded = receipts.filter((r) => r.status === 'SUCCEEDED').length;
  const failed = receipts.filter((r) => r.status === 'FAILED').length;
  const total = params.captures.length;

  return {
    exportBatchId: batchId,
    total,
    succeeded,
    failed,
    receipts,
    statusMessage: formatExportStatus(succeeded, total, failed),
  };
}
