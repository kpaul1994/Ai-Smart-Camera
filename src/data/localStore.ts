import {
  CaptureRecord,
  DEFAULT_PROMPT_TIMINGS,
  DeviceProfile,
  ExportReceipt,
  PhotoSet,
  Preferences,
} from '../types/camera';

const DB_NAME = 'elvira_ai_camera_local_db';
const DB_VERSION = 1;

const STORES = {
  photoSets: 'photoSets',
  captures: 'captures',
  blobs: 'blobs',
  tempBlobs: 'tempBlobs',
  deviceProfiles: 'deviceProfiles',
  preferences: 'preferences',
  exportReceipts: 'exportReceipts',
} as const;

export interface LocalStoreSnapshot {
  photoSets: PhotoSet[];
  captures: CaptureRecord[];
  preferences: Preferences;
  exportReceipts: ExportReceipt[];
  deviceProfile: DeviceProfile;
  reconciliationLog: string[];
}

export function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable in this environment.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.photoSets)) {
        db.createObjectStore(STORES.photoSets, { keyPath: 'setId' });
      }
      if (!db.objectStoreNames.contains(STORES.captures)) {
        db.createObjectStore(STORES.captures, { keyPath: 'captureId' });
      }
      if (!db.objectStoreNames.contains(STORES.blobs)) {
        db.createObjectStore(STORES.blobs);
      }
      if (!db.objectStoreNames.contains(STORES.tempBlobs)) {
        db.createObjectStore(STORES.tempBlobs);
      }
      if (!db.objectStoreNames.contains(STORES.deviceProfiles)) {
        db.createObjectStore(STORES.deviceProfiles, { keyPath: 'profileKey' });
      }
      if (!db.objectStoreNames.contains(STORES.preferences)) {
        db.createObjectStore(STORES.preferences, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.exportReceipts)) {
        db.createObjectStore(STORES.exportReceipts, { keyPath: 'receiptId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open local database.'));
  });
}

function idbGetAll<T>(db: IDBDatabase, store: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

function idbGetAllKeys(db: IDBDatabase, store: string): Promise<IDBValidKey[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).getAllKeys();
    req.onsuccess = () => resolve(req.result ?? []);
    req.onerror = () => reject(req.error);
  });
}

function idbGet<T>(db: IDBDatabase, store: string, key: IDBValidKey): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

function idbPut(db: IDBDatabase, store: string, value: unknown, key?: IDBValidKey): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    const req = key !== undefined ? tx.objectStore(store).put(value, key) : tx.objectStore(store).put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function idbDelete(db: IDBDatabase, store: string, key: IDBValidKey): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, 'readwrite');
    const req = tx.objectStore(store).delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export function getDefaultPreferences(): Preferences {
  return {
    id: 'singleton',
    lastGuidanceMode: 'AUTO',
    tipsMuted: false,
    timingsConfig: { ...DEFAULT_PROMPT_TIMINGS },
    sharedTrainingConsent: false,
  };
}

export function getDefaultDeviceProfile(): DeviceProfile {
  return {
    profileKey: 'web-preview-rear-0',
    model: typeof navigator !== 'undefined' ? navigator.platform || 'Browser Preview' : 'Local Runtime',
    osVersion: 'Web / CameraX Spec Parity',
    cameraId: 'rear-0',
    lensFacing: 'BACK',
    exposureMinEv: -2,
    exposureMaxEv: 2,
    supportsManualExposure: true,
    supportsNightExtension: false,
    supportsBurst: false,
    supportsContinuousAf: true,
    updatedAt: Date.now(),
  };
}

/**
 * Verifies that a captured JPEG blob can actually be decoded to non-zero dimensions
 * before committing to READY state (mirrors BitmapFactory inJustDecodeBounds check).
 */
export async function verifyJpegBlob(blob: Blob): Promise<{ width: number; height: number }> {
  if (!blob || blob.size < 256) {
    throw new Error('Captured JPEG is empty or truncated.');
  }
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    const width = bitmap.width;
    const height = bitmap.height;
    bitmap.close();
    if (width <= 0 || height <= 0) {
      throw new Error('Decoded image has zero dimensions.');
    }
    return { width, height };
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      } else {
        reject(new Error('Decoded image has zero dimensions.'));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Captured JPEG could not be decoded.'));
    };
    img.src = url;
  });
}

/**
 * Startup reconciliation (mirrors Android Application/Repository init):
 * - Recover valid WRITING_TEMP captures into READY
 * - Delete corrupted temp artifacts and orphaned temp blobs
 * - Clear dangling activeReferenceId pointers that no longer reference a READY capture
 */
export async function initializeAndReconcile(): Promise<LocalStoreSnapshot> {
  const reconciliationLog: string[] = [];
  const db = await openDb();

  let photoSets = await idbGetAll<PhotoSet>(db, STORES.photoSets);
  let captures = await idbGetAll<CaptureRecord>(db, STORES.captures);
  let preferences = await idbGet<Preferences>(db, STORES.preferences, 'singleton');
  const exportReceipts = await idbGetAll<ExportReceipt>(db, STORES.exportReceipts);
  let deviceProfile = (await idbGetAll<DeviceProfile>(db, STORES.deviceProfiles))[0];

  // 1. Inspect WRITING_TEMP records
  for (const capture of [...captures]) {
    if (capture.status === 'WRITING_TEMP') {
      const tempBlob = await idbGet<Blob>(db, STORES.tempBlobs, capture.captureId);
      if (tempBlob) {
        try {
          const dims = await verifyJpegBlob(tempBlob);
          await idbPut(db, STORES.blobs, tempBlob, capture.captureId);
          await idbDelete(db, STORES.tempBlobs, capture.captureId);
          const recovered: CaptureRecord = {
            ...capture,
            widthPx: dims.width,
            heightPx: dims.height,
            status: 'READY',
          };
          await idbPut(db, STORES.captures, recovered);
          reconciliationLog.push(`Recovered interrupted capture ${capture.captureId.slice(0, 8)} to READY.`);
        } catch {
          await idbDelete(db, STORES.tempBlobs, capture.captureId);
          await idbDelete(db, STORES.captures, capture.captureId);
          reconciliationLog.push(`Removed unreadable temp capture ${capture.captureId.slice(0, 8)}.`);
        }
      } else {
        await idbDelete(db, STORES.captures, capture.captureId);
        reconciliationLog.push(`Removed orphaned WRITING_TEMP record ${capture.captureId.slice(0, 8)}.`);
      }
    }
  }

  // 2. Clean orphaned temp blobs
  const tempKeys = await idbGetAllKeys(db, STORES.tempBlobs);
  for (const key of tempKeys) {
    await idbDelete(db, STORES.tempBlobs, key);
    reconciliationLog.push(`Deleted orphaned temp artifact ${String(key).slice(0, 8)}.`);
  }

  // Reload reconciled captures
  captures = await idbGetAll<CaptureRecord>(db, STORES.captures);
  const readyIds = new Set(captures.filter((c) => c.status === 'READY').map((c) => c.captureId));

  // 3. Ensure default set exists
  if (photoSets.length === 0) {
    const now = Date.now();
    const initialSet: PhotoSet = {
      setId: createUuid(),
      title: 'Kidollo Swaddle Set',
      createdAt: now,
      updatedAt: now,
      activeReferenceId: null,
      isArchived: false,
    };
    await idbPut(db, STORES.photoSets, initialSet);
    photoSets = [initialSet];
  }

  // 4. Verify activeReferenceId integrity on all sets
  for (const set of photoSets) {
    if (set.activeReferenceId && !readyIds.has(set.activeReferenceId)) {
      const updated: PhotoSet = { ...set, activeReferenceId: null, updatedAt: Date.now() };
      await idbPut(db, STORES.photoSets, updated);
      reconciliationLog.push(`Cleared missing reference pointer on "${set.title}".`);
    }
  }

  photoSets = (await idbGetAll<PhotoSet>(db, STORES.photoSets)).sort(
    (a, b) => b.updatedAt - a.updatedAt
  );

  if (!preferences) {
    preferences = getDefaultPreferences();
    await idbPut(db, STORES.preferences, preferences);
  }

  if (!deviceProfile) {
    deviceProfile = getDefaultDeviceProfile();
    await idbPut(db, STORES.deviceProfiles, deviceProfile);
  }

  return {
    photoSets,
    captures: captures
      .filter((c) => c.status === 'READY')
      .sort((a, b) => a.orderIndex - b.orderIndex || a.capturedAt - b.capturedAt),
    preferences,
    exportReceipts,
    deviceProfile,
    reconciliationLog,
  };
}

/**
 * Atomic capture commit:
 * 1. Write WRITING_TEMP record + temp blob
 * 2. Verify blob decoding (throws on simulated low storage or corrupt bytes)
 * 3. Promote atomically to final store & READY record
 */
export async function commitCaptureAtomically(params: {
  blob: Blob;
  setId: string;
  orderIndex: number;
  orientationDegrees: number;
  requestedExposure: CaptureRecord['requestedExposure'];
  actualExposure: CaptureRecord['actualExposure'];
  blurFlagged: boolean;
  exposureFlagged: boolean;
  variantLabel?: string;
  simulateLowStorage?: boolean;
}): Promise<CaptureRecord> {
  const db = await openDb();
  const captureId = createUuid();
  const tempPath = `captures_tmp/${captureId}.tmp.jpg`;
  const finalPath = `captures/${captureId}.jpg`;

  const tempRecord: CaptureRecord = {
    captureId,
    parentSetId: params.setId,
    orderIndex: params.orderIndex,
    tempFilePath: tempPath,
    finalFilePath: finalPath,
    orientationDegrees: params.orientationDegrees,
    widthPx: 0,
    heightPx: 0,
    capturedAt: Date.now(),
    requestedExposure: params.requestedExposure,
    actualExposure: params.actualExposure,
    blurFlagged: params.blurFlagged,
    exposureFlagged: params.exposureFlagged,
    status: 'WRITING_TEMP',
    variantLabel: params.variantLabel,
  };

  await idbPut(db, STORES.captures, tempRecord);
  await idbPut(db, STORES.tempBlobs, params.blob, captureId);

  try {
    if (params.simulateLowStorage) {
      throw new Error('ENOSPC: Photo could not be saved. Free up space and try again.');
    }
    const dims = await verifyJpegBlob(params.blob);
    const readyRecord: CaptureRecord = {
      ...tempRecord,
      widthPx: dims.width,
      heightPx: dims.height,
      status: 'READY',
    };
    await idbPut(db, STORES.blobs, params.blob, captureId);
    await idbPut(db, STORES.captures, readyRecord);
    await idbDelete(db, STORES.tempBlobs, captureId);
    return readyRecord;
  } catch (err) {
    // Cleanup incomplete temp file so prior originals remain untouched
    await idbDelete(db, STORES.tempBlobs, captureId);
    await idbDelete(db, STORES.captures, captureId);
    throw err;
  }
}

export async function getCaptureBlob(captureId: string): Promise<Blob | null> {
  const db = await openDb();
  const blob = await idbGet<Blob>(db, STORES.blobs, captureId);
  return blob ?? null;
}

export async function savePhotoSet(set: PhotoSet): Promise<void> {
  const db = await openDb();
  await idbPut(db, STORES.photoSets, set);
}

export async function deleteCapturesById(captureIds: string[]): Promise<void> {
  const db = await openDb();
  for (const id of captureIds) {
    await idbDelete(db, STORES.captures, id);
    await idbDelete(db, STORES.blobs, id);
  }
}

export async function savePreferences(prefs: Preferences): Promise<void> {
  const db = await openDb();
  await idbPut(db, STORES.preferences, prefs);
}

export async function saveExportReceipt(receipt: ExportReceipt): Promise<void> {
  const db = await openDb();
  await idbPut(db, STORES.exportReceipts, receipt);
}

export async function injectInterruptedTempArtifact(): Promise<string> {
  const db = await openDb();
  const fakeId = createUuid();
  const corruptBlob = new Blob(['truncated-jpeg'], { type: 'image/jpeg' });
  await idbPut(db, STORES.tempBlobs, corruptBlob, fakeId);
  await idbPut(db, STORES.captures, {
    captureId: fakeId,
    parentSetId: 'orphan',
    orderIndex: 999,
    tempFilePath: `captures_tmp/${fakeId}.tmp.jpg`,
    finalFilePath: `captures/${fakeId}.jpg`,
    orientationDegrees: 0,
    widthPx: 0,
    heightPx: 0,
    capturedAt: Date.now(),
    requestedExposure: null,
    actualExposure: null,
    blurFlagged: false,
    exposureFlagged: false,
    status: 'WRITING_TEMP',
  } as CaptureRecord);
  return fakeId;
}

export async function clearAllLocalData(): Promise<void> {
  const db = await openDb();
  for (const store of Object.values(STORES)) {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite');
      const req = tx.objectStore(store).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }
}
