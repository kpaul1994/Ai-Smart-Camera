import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CameraSourceMode,
  CaptureRecord,
  DecisionOutput,
  DeviceProfile,
  ExportReceipt,
  GuidanceMode,
  KIDOLLO_VARIANTS,
  OrientationMode,
  PermissionState,
  PhotoSet,
  Preferences,
  SceneCondition,
  ScreenId,
  SwaddleVariant,
} from './types/camera';
import { evaluateScene } from './analysis/decisionEngine';
import { PromptPolicy, PromptPolicySnapshot } from './analysis/promptPolicy';
import { resetAnalyzerHistory } from './analysis/frameAnalyzer';
import { getSimulatedSceneMetrics } from './camera/studioSceneRenderer';
import {
  clearAllLocalData,
  commitCaptureAtomically,
  createUuid,
  deleteCapturesById,
  getCaptureBlob,
  getDefaultDeviceProfile,
  getDefaultPreferences,
  initializeAndReconcile,
  injectInterruptedTempArtifact,
  savePhotoSet,
  savePreferences,
} from './data/localStore';
import { exportSelectedCaptures } from './export/exporter';
import { ANDROID_PROJECT_FILES, DOCUMENTATION_FILES } from './data/workspaceFiles';
import { CameraAccessScreen } from './components/phone/CameraAccessScreen';
import { LiveCameraScreen } from './components/phone/LiveCameraScreen';
import { ReviewShotScreen } from './components/phone/ReviewShotScreen';
import { PhotoSetScreen } from './components/phone/PhotoSetScreen';
import { SessionControlsPanel } from './components/workspace/SessionControlsPanel';
import { EngineLabView } from './components/workspace/EngineLabView';
import { ProjectFilesView } from './components/workspace/ProjectFilesView';

type TopTab = 'preview' | 'android' | 'docs' | 'lab';

export default function App() {
  const [activeTab, setActiveTab] = useState<TopTab>('preview');
  const [orientation, setOrientation] = useState<OrientationMode>('portrait');
  const [screen, setScreen] = useState<ScreenId>('access');

  // Local DB state (Room equivalent via IndexedDB)
  const [hydrated, setHydrated] = useState(false);
  const [photoSets, setPhotoSets] = useState<PhotoSet[]>([]);
  const [activeSetId, setActiveSetId] = useState<string>('');
  const [captures, setCaptures] = useState<CaptureRecord[]>([]);
  const [preferences, setPreferences] = useState<Preferences>(getDefaultPreferences);
  const [deviceProfile, setDeviceProfile] = useState<DeviceProfile>(getDefaultDeviceProfile);
  const [reconciliationLog, setReconciliationLog] = useState<string[]>([]);

  // Object URL cache for saved JPEG previews read directly from IndexedDB
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const previewUrlsRef = useRef<Record<string, string>>({});

  // Camera & permission state
  const realCameraSupported =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const [permissionState, setPermissionState] = useState<PermissionState>('unknown');
  const [cameraSource, setCameraSource] = useState<CameraSourceMode>('simulator');
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState(1);

  // Studio bench & test controls
  const [selectedVariant, setSelectedVariant] = useState<SwaddleVariant>(KIDOLLO_VARIANTS[0]);
  const [closeup, setCloseup] = useState(false);
  const [sceneCondition, setSceneCondition] = useState<SceneCondition>('normal');
  const [simulateCameraBusy, setSimulateCameraBusy] = useState(false);
  const [simulateLowStorage, setSimulateLowStorage] = useState(false);
  const [simulatePartialExport, setSimulatePartialExport] = useState(false);
  const [largeText, setLargeText] = useState(false);

  // Capture / Review / Selection / Export state
  const [captureBusy, setCaptureBusy] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [reviewCaptureId, setReviewCaptureId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportStatusMessage, setExportStatusMessage] = useState<string | null>(null);
  const [activeExportBatchId, setActiveExportBatchId] = useState<string | null>(null);
  const [exportReceipts, setExportReceipts] = useState<ExportReceipt[]>([]);
  const [failedExportCount, setFailedExportCount] = useState(0);

  // Focus & live engine state
  const [focusPoint, setFocusPoint] = useState<{ x: number; y: number } | null>(null);
  const policyRef = useRef<PromptPolicy>(new PromptPolicy());
  const [lastDecision, setLastDecision] = useState<DecisionOutput | null>(null);
  const [policySnapshot, setPolicySnapshot] = useState<PromptPolicySnapshot>(() =>
    policyRef.current.snapshot(0)
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');

  const mode = preferences.lastGuidanceMode;

  const activeSet = useMemo<PhotoSet | null>(
    () => photoSets.find((s) => s.setId === activeSetId) ?? photoSets[0] ?? null,
    [photoSets, activeSetId]
  );

  const setCapturesList = useMemo(
    () =>
      activeSet
        ? captures.filter((c) => c.parentSetId === activeSet.setId)
        : [],
    [captures, activeSet]
  );

  const activeReference = useMemo(() => {
    if (!activeSet?.activeReferenceId) return null;
    return captures.find((c) => c.captureId === activeSet.activeReferenceId) ?? null;
  }, [activeSet, captures]);

  const reviewCapture = useMemo(
    () => (reviewCaptureId ? captures.find((c) => c.captureId === reviewCaptureId) ?? null : null),
    [captures, reviewCaptureId]
  );

  // Hydrate & run startup reconciliation
  const runHydration = useCallback(async () => {
    try {
      const snap = await initializeAndReconcile();
      setPhotoSets(snap.photoSets);
      setActiveSetId((prev) =>
        prev && snap.photoSets.some((s) => s.setId === prev)
          ? prev
          : snap.photoSets[0]?.setId ?? ''
      );
      setCaptures(snap.captures);
      setPreferences(snap.preferences);
      setDeviceProfile(snap.deviceProfile);
      setExportReceipts(snap.exportReceipts);
      setReconciliationLog(snap.reconciliationLog);

      // Load object URLs for all ready captures
      const urlMap: Record<string, string> = {};
      for (const cap of snap.captures) {
        const blob = await getCaptureBlob(cap.captureId);
        if (blob) {
          urlMap[cap.captureId] = URL.createObjectURL(blob);
        }
      }
      // Revoke old URLs before replacing
      Object.values(previewUrlsRef.current).forEach((u) => URL.revokeObjectURL(u));
      previewUrlsRef.current = urlMap;
      setPreviewUrls(urlMap);
    } catch {
      // Fallback gracefully if IndexedDB is blocked
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    void runHydration();
    return () => {
      Object.values(previewUrlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    };
  }, [runHydration]);

  // Stop MediaStream cleanly on unmount or source switch
  const stopCameraStream = useCallback(() => {
    setMediaStream((prev) => {
      if (prev) {
        prev.getTracks().forEach((t) => t.stop());
      }
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  // Missing-reference safety fallback: if in Match without a valid reference, fall back to Auto cleanly
  useEffect(() => {
    if (hydrated && mode === 'MATCH' && !activeReference && (screen === 'match' || screen === 'auto' || screen === 'guided')) {
      setLiveAnnouncement('Reference removed. Returning to Auto mode.');
    }
  }, [hydrated, mode, activeReference, screen]);

  const navigateToLive = useCallback(
    (targetMode: GuidanceMode) => {
      const resolved: GuidanceMode =
        targetMode === 'MATCH' && !activeReference ? 'AUTO' : targetMode;
      const nextPrefs: Preferences = { ...preferences, lastGuidanceMode: resolved };
      setPreferences(nextPrefs);
      void savePreferences(nextPrefs);
      setScreen(resolved === 'AUTO' ? 'auto' : resolved === 'GUIDED' ? 'guided' : 'match');
    },
    [activeReference, preferences]
  );

  // Request real rear camera via browser getUserMedia
  const requestRealCamera = useCallback(async () => {
    setCameraError(null);
    if (!realCameraSupported) {
      setCameraSource('simulator');
      setPermissionState('granted');
      navigateToLive(preferences.lastGuidanceMode);
      return;
    }

    try {
      stopCameraStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      setMediaStream(stream);
      setCameraSource('real');
      setPermissionState('granted');
      setSessionId((s) => s + 1);
      resetAnalyzerHistory();
      navigateToLive(preferences.lastGuidanceMode);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setPermissionState((prev) =>
          prev === 'denied' ? 'permanently_denied' : 'denied'
        );
        setCameraError('Camera access was declined.');
      } else {
        setCameraError(
          'No rear camera detected here. You can test every feature using the Studio bench.'
        );
        setPermissionState('denied');
      }
    }
  }, [realCameraSupported, stopCameraStream, navigateToLive, preferences.lastGuidanceMode]);

  const isLiveScreen = screen === 'auto' || screen === 'guided' || screen === 'match';

  // Run 5 Hz studio scene evaluation when in simulator mode on live preview
  const evaluateWithMetrics = useCallback(
    (metrics: ReturnType<typeof getSimulatedSceneMetrics>) => {
      const decision = evaluateScene({
        mode,
        metrics,
        capabilities: {
          exposureMinEv: deviceProfile.exposureMinEv,
          exposureMaxEv: deviceProfile.exposureMaxEv,
          supportsManualExposure: deviceProfile.supportsManualExposure,
          supportsNightExtension: deviceProfile.supportsNightExtension,
          supportsContinuousAf: deviceProfile.supportsContinuousAf,
          rejectedActionsThisSession: [],
        },
        currentEv: 0,
        activeReference: activeReference
          ? {
              captureId: activeReference.captureId,
              targetAreaRatio: 0.44,
              orientationDegrees: activeReference.orientationDegrees,
              aspectRatio:
                activeReference.heightPx > 0
                  ? activeReference.widthPx / activeReference.heightPx
                  : 0.75,
              outlineStyle: closeup ? 'closeup' : 'oval',
            }
          : null,
        captureBusy,
        lastStableSessionId: sessionId,
      });

      const snap = policyRef.current.tick(decision, performance.now(), {
        guidanceEnabled: mode === 'GUIDED' || mode === 'MATCH',
        tipsMuted: preferences.tipsMuted,
      });

      setLastDecision(decision);
      setPolicySnapshot(snap);
      if (snap.announcement) {
        setLiveAnnouncement(snap.announcement);
      }
    },
    [
      mode,
      deviceProfile,
      activeReference,
      closeup,
      captureBusy,
      sessionId,
      preferences.tipsMuted,
    ]
  );

  useEffect(() => {
    if (!isLiveScreen || cameraSource !== 'simulator') return;
    const interval = window.setInterval(() => {
      const metrics = getSimulatedSceneMetrics(sceneCondition, sessionId, closeup);
      evaluateWithMetrics(metrics);
    }, preferences.timingsConfig.sampleIntervalMs);
    return () => window.clearInterval(interval);
  }, [
    isLiveScreen,
    cameraSource,
    sceneCondition,
    sessionId,
    closeup,
    preferences.timingsConfig.sampleIntervalMs,
    evaluateWithMetrics,
  ]);

  const handleModeChange = (nextMode: GuidanceMode) => {
    const nextPrefs: Preferences = { ...preferences, lastGuidanceMode: nextMode };
    setPreferences(nextPrefs);
    void savePreferences(nextPrefs);
    policyRef.current.reset();
    setPolicySnapshot(policyRef.current.snapshot(performance.now()));
    setScreen(nextMode === 'AUTO' ? 'auto' : nextMode === 'GUIDED' ? 'guided' : 'match');
    setLiveAnnouncement(
      nextMode === 'AUTO'
        ? 'Auto mode selected.'
        : nextMode === 'GUIDED'
          ? 'Guided mode selected.'
          : activeReference
            ? 'Match reference mode selected.'
            : 'Match mode selected. No reference yet.'
    );
  };

  const handleTipsAction = () => {
    // If a tip is currently showing in Guided mode, dismiss it & suppress in unchanged scene
    if (
      mode === 'GUIDED' &&
      policySnapshot.visibleTip !== 'NONE' &&
      !preferences.tipsMuted &&
      lastDecision
    ) {
      const snap = policyRef.current.dismissCurrent(
        performance.now(),
        lastDecision.sceneSignature
      );
      setPolicySnapshot(snap);
      setLiveAnnouncement('Suggestion dismissed.');
      return;
    }
    const nextMuted = !preferences.tipsMuted;
    const nextPrefs: Preferences = { ...preferences, tipsMuted: nextMuted };
    setPreferences(nextPrefs);
    void savePreferences(nextPrefs);
    setLiveAnnouncement(nextMuted ? 'Guidance tips muted.' : 'Guidance tips enabled.');
  };

  // Non-blocking atomic shutter capture
  const handleShutterCapture = async (blob: Blob) => {
    if (!activeSet || captureBusy) return;
    setCaptureBusy(true);
    setCaptureError(null);
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 140);

    try {
      const saved = await commitCaptureAtomically({
        blob,
        setId: activeSet.setId,
        orderIndex: setCapturesList.length,
        orientationDegrees: orientation === 'landscape' ? 90 : 0,
        requestedExposure:
          lastDecision?.targetEv !== null && lastDecision?.targetEv !== undefined
            ? { evStep: lastDecision.targetEv, source: 'BOUNDED_CAMERA2' }
            : { evStep: 0, source: 'NATIVE_AUTO' },
        actualExposure:
          lastDecision?.targetEv !== null && lastDecision?.targetEv !== undefined
            ? { evStep: lastDecision.targetEv, source: 'BOUNDED_CAMERA2' }
            : { evStep: 0, source: 'NATIVE_AUTO' },
        blurFlagged: sceneCondition === 'motion',
        exposureFlagged:
          sceneCondition === 'backlight' ||
          sceneCondition === 'shadow' ||
          sceneCondition === 'glare',
        variantLabel:
          cameraSource === 'simulator'
            ? `${selectedVariant.name}${closeup ? ' (close-up)' : ''}`
            : `Shot ${setCapturesList.length + 1}`,
        simulateLowStorage,
      });

      const url = URL.createObjectURL(blob);
      previewUrlsRef.current[saved.captureId] = url;
      setPreviewUrls((prev) => ({ ...prev, [saved.captureId]: url }));
      setCaptures((prev) => [...prev, saved]);
      setReviewCaptureId(saved.captureId);
      setScreen('review');

      const updatedSet: PhotoSet = { ...activeSet, updatedAt: Date.now() };
      setPhotoSets((prev) => prev.map((s) => (s.setId === updatedSet.setId ? updatedSet : s)));
      void savePhotoSet(updatedSet);
    } catch {
      setCaptureError('Photo could not be saved. Free up space and try again.');
      setLiveAnnouncement('Photo could not be saved.');
    } finally {
      setCaptureBusy(false);
    }
  };

  const handleUseAsReference = async (captureId: string) => {
    if (!activeSet) return;
    const updatedSet: PhotoSet = {
      ...activeSet,
      activeReferenceId: captureId,
      updatedAt: Date.now(),
    };
    setPhotoSets((prev) => prev.map((s) => (s.setId === updatedSet.setId ? updatedSet : s)));
    await savePhotoSet(updatedSet);
    const nextPrefs: Preferences = { ...preferences, lastGuidanceMode: 'MATCH' };
    setPreferences(nextPrefs);
    await savePreferences(nextPrefs);
    setScreen('match');
    setLiveAnnouncement('Reference saved. Align the next colour variant inside the outline.');
  };

  const handleClearReference = async () => {
    if (!activeSet) return;
    const updatedSet: PhotoSet = {
      ...activeSet,
      activeReferenceId: null,
      updatedAt: Date.now(),
    };
    setPhotoSets((prev) => prev.map((s) => (s.setId === updatedSet.setId ? updatedSet : s)));
    await savePhotoSet(updatedSet);
    handleModeChange('AUTO');
  };

  const handleCreateSet = async () => {
    const now = Date.now();
    const newSet: PhotoSet = {
      setId: createUuid(),
      title: `Set ${photoSets.length + 1}`,
      createdAt: now,
      updatedAt: now,
      activeReferenceId: null,
      isArchived: false,
    };
    await savePhotoSet(newSet);
    setPhotoSets((prev) => [newSet, ...prev]);
    setActiveSetId(newSet.setId);
    setSelectedIds([]);
    setExportStatusMessage(null);
    setFailedExportCount(0);
    setActiveExportBatchId(null);
  };

  const handleToggleSelect = (captureId: string) => {
    setSelectedIds((prev) =>
      prev.includes(captureId) ? prev.filter((id) => id !== captureId) : [...prev, captureId]
    );
    setExportStatusMessage(null);
    setFailedExportCount(0);
  };

  const handleSaveCopies = async () => {
    const selected = setCapturesList.filter((c) => selectedIds.includes(c.captureId));
    if (selected.length === 0) return;
    setExportBusy(true);
    try {
      const result = await exportSelectedCaptures({
        captures: selected,
        simulatePartialFailure: simulatePartialExport,
        triggerFileDownload: true,
      });
      setActiveExportBatchId(result.exportBatchId);
      setExportReceipts((prev) => [...prev, ...result.receipts]);
      setFailedExportCount(result.failed);
      setExportStatusMessage(result.statusMessage);
      setLiveAnnouncement(result.statusMessage);
    } finally {
      setExportBusy(false);
    }
  };

  const handleRetryFailed = async () => {
    if (!activeExportBatchId) return;
    const batchSelected = setCapturesList.filter((c) =>
      exportReceipts.some(
        (r) => r.exportBatchId === activeExportBatchId && r.captureId === c.captureId
      )
    );
    if (batchSelected.length === 0) return;
    setExportBusy(true);
    try {
      // Retry ONLY failed items without duplicating succeeded items
      const result = await exportSelectedCaptures({
        captures: batchSelected,
        existingBatchId: activeExportBatchId,
        existingBatchReceipts: exportReceipts,
        simulatePartialFailure: false,
        triggerFileDownload: true,
      });
      setExportReceipts((prev) => {
        const other = prev.filter((r) => r.exportBatchId !== activeExportBatchId);
        return [...other, ...result.receipts];
      });
      setFailedExportCount(result.failed);
      setExportStatusMessage(result.statusMessage);
      setLiveAnnouncement(result.statusMessage);
    } finally {
      setExportBusy(false);
    }
  };

  const handleDeleteSelected = async () => {
    if (!activeSet || selectedIds.length === 0) return;
    const toDelete = new Set(selectedIds);
    await deleteCapturesById(selectedIds);

    selectedIds.forEach((id) => {
      if (previewUrlsRef.current[id]) {
        URL.revokeObjectURL(previewUrlsRef.current[id]);
        delete previewUrlsRef.current[id];
      }
    });
    setPreviewUrls({ ...previewUrlsRef.current });
    setCaptures((prev) => prev.filter((c) => !toDelete.has(c.captureId)));

    // Clear active reference cleanly if it was deleted
    if (activeSet.activeReferenceId && toDelete.has(activeSet.activeReferenceId)) {
      const updatedSet: PhotoSet = {
        ...activeSet,
        activeReferenceId: null,
        updatedAt: Date.now(),
      };
      setPhotoSets((prev) => prev.map((s) => (s.setId === updatedSet.setId ? updatedSet : s)));
      await savePhotoSet(updatedSet);
      setLiveAnnouncement('Active reference deleted. Returning to Auto mode.');
    }

    setSelectedIds([]);
    setExportStatusMessage(null);
    setFailedExportCount(0);
  };

  const handleSystemBack = () => {
    if (screen === 'review') {
      setScreen('set');
    } else if (screen === 'set') {
      navigateToLive(preferences.lastGuidanceMode);
    } else if (isLiveScreen) {
      setScreen('access');
    }
  };

  const handleResetWorkspace = async () => {
    stopCameraStream();
    await clearAllLocalData();
    setSelectedIds([]);
    setReviewCaptureId(null);
    setExportStatusMessage(null);
    setFailedExportCount(0);
    setActiveExportBatchId(null);
    setCameraSource('simulator');
    setPermissionState('unknown');
    setScreen('access');
    await runHydration();
  };

  const phoneScreenContent = () => {
    if (screen === 'access') {
      return (
        <CameraAccessScreen
          permissionState={permissionState}
          cameraError={cameraError}
          largeText={largeText}
          onContinue={() => void requestRealCamera()}
          onMaybeLater={() => setPermissionState('maybe_later')}
          onRetry={() => void requestRealCamera()}
          onOpenSettingsHelp={() => {
            setCameraError(
              'In browser or Android App Info → Permissions → Camera, select Allow, then press Retry.'
            );
          }}
          onUseStudioPreview={() => {
            setCameraSource('simulator');
            setPermissionState('granted');
            navigateToLive(preferences.lastGuidanceMode);
          }}
        />
      );
    }

    if (screen === 'review' && reviewCapture) {
      return (
        <ReviewShotScreen
          capture={reviewCapture}
          previewUrl={previewUrls[reviewCapture.captureId] ?? null}
          largeText={largeText}
          onUseAsReference={() => void handleUseAsReference(reviewCapture.captureId)}
          onKeepPhoto={() => navigateToLive(preferences.lastGuidanceMode)}
          onRetake={() => {
            // Non-destructive retake: leaves previous original intact and returns to live preview
            navigateToLive(preferences.lastGuidanceMode);
          }}
        />
      );
    }

    if (screen === 'set' && activeSet) {
      return (
        <PhotoSetScreen
          sets={photoSets}
          activeSet={activeSet}
          captures={setCapturesList}
          previewUrls={previewUrls}
          selectedIds={selectedIds}
          exportStatusMessage={exportStatusMessage}
          failedExportCount={failedExportCount}
          exportBusy={exportBusy}
          largeText={largeText}
          onSelectSet={(setId) => {
            setActiveSetId(setId);
            setSelectedIds([]);
            setExportStatusMessage(null);
            setFailedExportCount(0);
          }}
          onCreateSet={() => void handleCreateSet()}
          onToggleSelect={handleToggleSelect}
          onSaveCopies={() => void handleSaveCopies()}
          onRetryFailed={() => void handleRetryFailed()}
          onAddAnotherPhoto={() =>
            navigateToLive(activeReference ? 'MATCH' : 'AUTO')
          }
          onDeleteSelected={() => void handleDeleteSelected()}
          onSetAsReference={(id) => void handleUseAsReference(id)}
        />
      );
    }

    return (
      <LiveCameraScreen
        mode={mode}
        orientation={orientation}
        cameraSource={cameraSource}
        mediaStream={mediaStream}
        cameraUnavailable={simulateCameraBusy}
        captureBusy={captureBusy}
        captureError={captureError}
        activeTipMessage={policySnapshot.visibleMessage}
        tipsMuted={preferences.tipsMuted}
        activeReference={activeReference}
        referencePreviewUrl={
          activeReference ? previewUrls[activeReference.captureId] ?? null : null
        }
        variant={selectedVariant}
        sceneCondition={sceneCondition}
        closeup={closeup}
        largeText={largeText}
        sessionId={sessionId}
        shutterFlash={shutterFlash}
        focusPoint={focusPoint}
        onModeChange={handleModeChange}
        onOpenSet={() => {
          setSelectedIds(setCapturesList.map((c) => c.captureId));
          setScreen('set');
        }}
        onTipsAction={handleTipsAction}
        onShutterCapture={(blob) => void handleShutterCapture(blob)}
        onTapFocus={(nx, ny) => setFocusPoint({ x: nx, y: ny })}
        onRetryCamera={() => {
          setSimulateCameraBusy(false);
          setSessionId((s) => s + 1);
        }}
        onDismissCameraError={() => setCaptureError(null)}
        onClearReference={() => void handleClearReference()}
        onReplaceReference={() => setScreen('set')}
        onRealFrameMetrics={evaluateWithMetrics}
      />
    );
  };

  return (
    <div className="min-h-screen bg-[#09191B] text-white">
      {/* Screen-reader live region for meaningful state changes */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Clean 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-8 border-b border-[#19393E] bg-[#09191B]/95 px-6 py-3.5 backdrop-blur-md">
        <a
          href="#preview"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('preview');
          }}
          className="font-display text-[1.05rem] font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          Elvira AI Camera
        </a>

        <nav className="hidden items-center gap-6 text-[0.875rem] font-medium text-[#C7D6D8] md:flex">
          {(
            [
              { id: 'preview', label: 'Preview' },
              { id: 'android', label: 'Android Code' },
              { id: 'docs', label: 'Docs & QA' },
              { id: 'lab', label: 'Engine Lab' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                activeTab === item.id
                  ? 'text-white underline decoration-[#98F0CE] decoration-2 underline-offset-[8px]'
                  : 'text-[#C7D6D8] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() =>
              setOrientation((o) => (o === 'portrait' ? 'landscape' : 'portrait'))
            }
            className="min-h-[38px] rounded-full bg-[#98F0CE] px-4 text-[0.82rem] font-semibold text-[#0A221D] whitespace-nowrap shrink-0 transition-transform active:scale-[0.98]"
          >
            {orientation === 'portrait' ? 'Landscape' : 'Portrait'}
          </button>
        </div>
      </header>

      {/* Mobile tab switcher */}
      <nav className="flex items-center justify-around border-b border-[#19393E] bg-[#09191B] px-2 py-1 md:hidden">
        {(
          [
            { id: 'preview', label: 'Preview' },
            { id: 'android', label: 'Code' },
            { id: 'docs', label: 'Docs' },
            { id: 'lab', label: 'Tests' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`min-h-[40px] px-3 text-[0.8rem] font-medium whitespace-nowrap ${
              activeTab === item.id ? 'text-[#98F0CE]' : 'text-[#C7D6D8]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Active Workspace View */}
      {activeTab === 'preview' && (
        <main className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:py-8">
          {/* Interactive Android Device Frame */}
          <div className="flex flex-col items-center">
            <div
              className={`relative overflow-hidden rounded-[32px] border-[6px] border-[#19393E] bg-[#0E2427] shadow-2xl shadow-black/40 transition-all duration-200 ${
                orientation === 'landscape'
                  ? 'h-[390px] w-full max-w-[680px]'
                  : 'h-[720px] w-full max-w-[360px]'
              }`}
            >
              {phoneScreenContent()}
            </div>

            {/* Hardware-style back/quick screen navigation outside the phone viewport */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[0.8rem] text-[#C7D6D8]">
              <button
                type="button"
                onClick={handleSystemBack}
                className="min-h-[38px] rounded-lg bg-[#142F33] px-3.5 text-[#C7D6D8] hover:text-white"
              >
                System Back
              </button>
              <span aria-hidden="true" className="text-[#2F5F67]">
                ·
              </span>
              <span className="text-[#8FA8AC]">
                {screen === 'access'
                  ? 'F01 Access'
                  : screen === 'auto'
                    ? 'F02 Auto'
                    : screen === 'guided'
                      ? 'F03 Guided'
                      : screen === 'review'
                        ? 'F04 Review'
                        : screen === 'match'
                          ? 'F05 Match'
                          : 'F06 Photo set'}
              </span>
              <span aria-hidden="true" className="text-[#2F5F67]">
                ·
              </span>
              <span className="tabular-nums text-[#8FA8AC]">
                {setCapturesList.length} saved locally
              </span>
            </div>
          </div>

          {/* Companion Controls & Live Engine Trace */}
          <SessionControlsPanel
            cameraSource={cameraSource}
            realCameraSupported={realCameraSupported}
            selectedVariant={selectedVariant}
            closeup={closeup}
            sceneCondition={sceneCondition}
            lastDecision={lastDecision}
            policySnapshot={policySnapshot}
            simulateCameraBusy={simulateCameraBusy}
            simulateLowStorage={simulateLowStorage}
            simulatePartialExport={simulatePartialExport}
            largeText={largeText}
            reconciliationLog={reconciliationLog}
            onSwitchCameraSource={(src) => {
              if (src === 'real') {
                void requestRealCamera();
              } else {
                stopCameraStream();
                setCameraSource('simulator');
                setSessionId((s) => s + 1);
                resetAnalyzerHistory();
              }
            }}
            onSelectVariant={setSelectedVariant}
            onToggleCloseup={() => setCloseup((c) => !c)}
            onSelectCondition={setSceneCondition}
            onToggleCameraBusy={() => setSimulateCameraBusy((b) => !b)}
            onToggleLowStorage={() => setSimulateLowStorage((b) => !b)}
            onTogglePartialExport={() => setSimulatePartialExport((b) => !b)}
            onToggleLargeText={() => setLargeText((b) => !b)}
            onInjectTempArtifact={() => {
              void injectInterruptedTempArtifact().then((id) => {
                setReconciliationLog((prev) => [
                  `Injected corrupt WRITING_TEMP record ${id.slice(0, 8)}. Click "Reconcile startup".`,
                  ...prev,
                ]);
              });
            }}
            onSimulateRestart={() => void runHydration()}
            onResetWorkspace={() => void handleResetWorkspace()}
          />
        </main>
      )}

      {activeTab === 'android' && (
        <ProjectFilesView
          title="Native Kotlin Android Project"
          subtitle="Complete offline-first Android MVP source under android/ (Gradle Kotlin DSL, CameraX, isolated Camera2 adapter, Room database, backup exclusions, pure-Kotlin DecisionEngine, PromptPolicy, MediaStore exporter, and JUnit/Compose tests)."
          files={ANDROID_PROJECT_FILES}
        />
      )}

      {activeTab === 'docs' && (
        <ProjectFilesView
          title="Engineering Docs, QA Matrix & Status"
          subtitle="Honest delivery records under docs/ and STATUS.md. Because JDK, Gradle, and the Android SDK are unavailable in this container, physical-device tests A01–A08 and APK signing remain clearly marked Pending / Blocked."
          files={DOCUMENTATION_FILES}
        />
      )}

      {activeTab === 'lab' && <EngineLabView />}
    </div>
  );
}
