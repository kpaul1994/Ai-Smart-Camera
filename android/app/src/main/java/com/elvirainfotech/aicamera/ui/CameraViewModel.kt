package com.elvirainfotech.aicamera.ui

import android.app.Application
import androidx.camera.core.ImageProxy
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.elvirainfotech.aicamera.ElviraCameraApp
import com.elvirainfotech.aicamera.analysis.*
import com.elvirainfotech.aicamera.camera.Camera2CapabilityAdapter
import com.elvirainfotech.aicamera.camera.CameraSessionManager
import com.elvirainfotech.aicamera.data.*
import com.elvirainfotech.aicamera.export.ExportBatchSummary
import com.elvirainfotech.aicamera.export.MediaStoreExporter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.*
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.util.UUID

data class CameraUiState(
    val mode: GuidanceMode = GuidanceMode.AUTO,
    val tipsMuted: Boolean = false,
    val visibleTip: TipCode = TipCode.NONE,
    val captureBusy: Boolean = false,
    val cameraError: String? = null,
    val noticeMessage: String? = null,
    val sceneStatusLabel: String = "Analyzing scene...",
    val sceneIsAlert: Boolean = false,
    val ghostAlpha: Float = 0.25f,
    val preferSilhouette: Boolean = false,
    val nightSupported: Boolean = false,
    val nightEnabled: Boolean = false,
    val allSets: List<PhotoSetEntity> = emptyList(),
    val activeSet: PhotoSetEntity? = null,
    val captures: List<CaptureEntity> = emptyList(),
    val activeReference: CaptureEntity? = null,
    val reviewCapture: CaptureEntity? = null,
    val selectedIds: Set<String> = emptySet(),
    val exportBusy: Boolean = false,
    val exportStatusMessage: String? = null,
    val failedExportCount: Int = 0,
    val lastExportBatchId: String? = null,
    val failedExportCaptures: List<CaptureEntity> = emptyList(),
)

class CameraViewModel(application: Application) : AndroidViewModel(application) {
    private val app = application as ElviraCameraApp
    private val dao = app.database.cameraDao()
    private val repository = app.repository
    private val exporter = MediaStoreExporter(app, dao)
    private val frameAnalyzer = FrameAnalyzer()
    private val promptPolicy = PromptPolicy()

    private val _uiState = MutableStateFlow(CameraUiState())
    val uiState: StateFlow<CameraUiState> = _uiState.asStateFlow()

    private var lensCapabilities = LensCapabilities(
        exposureMinEv = 0,
        exposureMaxEv = 0,
        supportsManualExposure = false,
        supportsNightExtension = false,
        supportsContinuousAf = true,
    )
    private var lastAnalysisTimeMs = 0L
    private var analysisIntervalMs = 200L
    private var lastSceneSignature = "init"
    private var lastOrientationDegrees: Int? = null
    private val rejectedActions = mutableSetOf<CameraActionType>()
    private var activeSetObserverJob: kotlinx.coroutines.Job? = null

    init {
        viewModelScope.launch {
            loadInitialState()
        }
    }

    private suspend fun loadInitialState() {
        withContext(Dispatchers.IO) {
            runCatching {
                val (caps, profile) = Camera2CapabilityAdapter.probeRearLens(app)
                lensCapabilities = caps
                dao.upsertDeviceProfile(profile)
            }
            val prefs = dao.getPreferences() ?: PreferencesEntity().also { dao.upsertPreferences(it) }
            val restoredMode = runCatching { GuidanceMode.valueOf(prefs.lastGuidanceMode) }
                .getOrDefault(GuidanceMode.AUTO)

            val sets = dao.getAllSets().filter { !it.isArchived }.sortedByDescending { it.updatedAt }
            val activeSet = sets.firstOrNull() ?: PhotoSetEntity(
                setId = UUID.randomUUID().toString(),
                title = "Product set",
                createdAt = System.currentTimeMillis(),
                updatedAt = System.currentTimeMillis(),
            ).also { dao.upsertSet(it) }

            _uiState.update {
                it.copy(
                    mode = restoredMode,
                    tipsMuted = prefs.tipsMuted,
                    allSets = sets.ifEmpty { listOf(activeSet) },
                    activeSet = activeSet,
                )
            }

            switchToSetObserver(activeSet.setId)
        }
    }

    private fun switchToSetObserver(setId: String) {
        activeSetObserverJob?.cancel()
        activeSetObserverJob = viewModelScope.launch {
            observeSetAndCaptures(setId)
        }
    }

    private suspend fun observeSetAndCaptures(setId: String) {
        combine(
            dao.observeActiveSets(),
            dao.observeReadyCaptures(setId),
        ) { sets, captures ->
            val currentSet = sets.firstOrNull { it.setId == setId } ?: _uiState.value.activeSet
            val refId = currentSet?.activeReferenceId
            val refCapture = if (refId != null) captures.firstOrNull { it.captureId == refId } else null
            Triple(sets to currentSet, captures, refCapture)
        }.collect { (setPair, captures, refCapture) ->
            val (sets, currentSet) = setPair
            _uiState.update { state ->
                val validIds = captures.map { it.captureId }.toSet()
                val cleanedSelection = state.selectedIds.intersect(validIds)
                val missingRefFallback = state.mode == GuidanceMode.MATCH && refCapture == null && currentSet?.activeReferenceId == null
                state.copy(
                    allSets = sets,
                    activeSet = currentSet,
                    captures = captures,
                    activeReference = refCapture,
                    selectedIds = cleanedSelection,
                    mode = if (missingRefFallback) GuidanceMode.AUTO else state.mode,
                    noticeMessage = if (missingRefFallback) "No reference selected. Switched to Auto." else state.noticeMessage,
                )
            }
        }
    }

    fun createNewSet() {
        val nextNum = _uiState.value.allSets.size + 1
        val newSet = PhotoSetEntity(
            setId = UUID.randomUUID().toString(),
            title = "Product set $nextNum",
            createdAt = System.currentTimeMillis(),
            updatedAt = System.currentTimeMillis(),
        )
        viewModelScope.launch(Dispatchers.IO) {
            dao.upsertSet(newSet)
        }
        _uiState.update {
            it.copy(
                activeSet = newSet,
                captures = emptyList(),
                activeReference = null,
                selectedIds = emptySet(),
                exportStatusMessage = null,
                failedExportCount = 0,
                mode = GuidanceMode.AUTO,
            )
        }
        switchToSetObserver(newSet.setId)
    }

    fun selectSet(setId: String) {
        val target = _uiState.value.allSets.firstOrNull { it.setId == setId } ?: return
        _uiState.update {
            it.copy(
                activeSet = target,
                selectedIds = emptySet(),
                exportStatusMessage = null,
                failedExportCount = 0,
            )
        }
        switchToSetObserver(setId)
    }

    fun toggleSilhouette() {
        _uiState.update { it.copy(preferSilhouette = !it.preferSilhouette) }
    }

    fun onNightSupportDetected(supported: Boolean) {
        _uiState.update { it.copy(nightSupported = supported) }
    }

    fun toggleNightExtension() {
        _uiState.update { it.copy(nightEnabled = !it.nightEnabled) }
    }

    fun setMode(newMode: GuidanceMode) {
        val state = _uiState.value
        if (newMode == GuidanceMode.MATCH && state.activeReference == null) {
            _uiState.update {
                it.copy(
                    mode = GuidanceMode.MATCH,
                    noticeMessage = "Take a photo and tap 'Use as reference' to set an outline.",
                )
            }
        } else {
            _uiState.update { it.copy(mode = newMode, noticeMessage = null) }
        }
        persistPreferences()
    }

    fun toggleTipsMuted() {
        _uiState.update {
            val muted = !it.tipsMuted
            it.copy(
                tipsMuted = muted,
                visibleTip = if (muted) TipCode.NONE else it.visibleTip,
            )
        }
        persistPreferences()
    }

    fun dismissTip() {
        val policyState = promptPolicy.dismissCurrent(lastSceneSignature)
        _uiState.update { it.copy(visibleTip = policyState.visibleTip) }
    }

    fun clearCameraError() {
        _uiState.update { it.copy(cameraError = null) }
    }

    fun cycleGhostAlpha() {
        _uiState.update { state ->
            val next = when {
                state.ghostAlpha <= 0.05f -> 0.25f
                state.ghostAlpha <= 0.30f -> 0.45f
                else -> 0f
            }
            state.copy(ghostAlpha = next)
        }
    }

    fun onStoragePermissionDenied() {
        _uiState.update {
            it.copy(exportStatusMessage = "Storage permission needed to save copies to Gallery.")
        }
    }

    fun onCameraError(message: String) {
        _uiState.update { it.copy(cameraError = message) }
    }

    fun onOrientationChanged(orientationDegrees: Int) {
        val prev = lastOrientationDegrees
        lastOrientationDegrees = orientationDegrees
        if (prev != null && prev != orientationDegrees && _uiState.value.mode == GuidanceMode.MATCH && _uiState.value.activeReference != null) {
            _uiState.update { it.copy(noticeMessage = "Orientation changed. Realign with the outline.") }
        }
    }

    fun onFrameAnalyzed(image: ImageProxy, sessionManager: CameraSessionManager) {
        val now = System.currentTimeMillis()
        if (now - lastAnalysisTimeMs < analysisIntervalMs) return
        lastAnalysisTimeMs = now

        val state = _uiState.value
        val sessionId = sessionManager.currentSessionId
        val thermal = sessionManager.currentThermalLevel()
        val metrics = frameAnalyzer.analyze(image, sessionId, thermal)
        val caps = lensCapabilities.copy(rejectedActionsThisSession = rejectedActions.toSet())

        val refTarget = state.activeReference?.let {
            ReferenceTarget(
                captureId = it.captureId,
                targetAreaRatio = 0.42f,
                orientationDegrees = it.orientationDegrees,
            )
        }

        val decision = DecisionEngine.evaluate(
            SceneInput(
                mode = state.mode,
                metrics = metrics,
                capabilities = caps,
                currentEv = sessionManager.currentEvIndex(),
                activeReference = refTarget,
                captureBusy = state.captureBusy,
                lastStableSessionId = sessionId,
                preferSilhouette = state.preferSilhouette,
            )
        )

        analysisIntervalMs = decision.analysisIntervalMs
        lastSceneSignature = decision.sceneSignature

        if (decision.targetEv != null && !decision.fallbackToAuto) {
            val applied = sessionManager.applyExposureCompensation(decision.targetEv)
            if (!applied) {
                rejectedActions.add(decision.action)
            }
        }

        val guidanceEnabled = state.mode == GuidanceMode.GUIDED || state.mode == GuidanceMode.MATCH
        val promptState = promptPolicy.onDecision(
            decision = decision,
            guidanceEnabled = guidanceEnabled,
            tipsMuted = state.tipsMuted,
        )

        val (statusLabel, isAlert) = formatSceneStatus(decision, metrics, state.mode, state.activeReference != null)

        if (promptState.visibleTip != state.visibleTip ||
            statusLabel != state.sceneStatusLabel ||
            isAlert != state.sceneIsAlert
        ) {
            _uiState.update {
                it.copy(
                    visibleTip = promptState.visibleTip,
                    sceneStatusLabel = statusLabel,
                    sceneIsAlert = isAlert,
                )
            }
        }
    }

    private fun formatSceneStatus(
        decision: DecisionOutput,
        metrics: SceneMetrics,
        mode: GuidanceMode,
        hasRef: Boolean,
    ): Pair<String, Boolean> {
        return when (decision.action) {
            CameraActionType.THROTTLE_ANALYSIS -> "Thermal throttle • Capture ready" to true
            CameraActionType.SHORTEN_EXPOSURE -> "Motion detected • Faster shutter" to true
            CameraActionType.REDUCE_HIGHLIGHT_EXPOSURE,
            CameraActionType.DISABLE_FLASH -> "Glare detected • EV adjusted" to true
            CameraActionType.LOW_LIGHT_LONG_EXPOSURE -> "Low light • EV boosted" to true
            CameraActionType.BOOST_SUBJECT_EXPOSURE -> "Subject in shadow • EV boosted" to true
            CameraActionType.KEEP_AUTO -> when {
                decision.suggestedTip == TipCode.SIMPLIFY_BACKGROUND -> "Busy background • Simplify" to true
                decision.suggestedTip == TipCode.MOVE_FABRIC_SHADOW -> "Harsh shadow • Move fabric" to true
                mode == GuidanceMode.MATCH && hasRef -> "Ref locked • True colour" to false
                metrics.sharpnessScore >= 0.35f && metrics.deviceStable -> "Balanced • Sharp" to false
                else -> "Auto • Ready" to false
            }
        }
    }

    fun capturePhoto(
        sessionManager: CameraSessionManager,
        onSuccessNavigateToReview: () -> Unit,
    ) {
        val state = _uiState.value
        if (state.captureBusy) return
        val setId = state.activeSet?.setId ?: return
        val nextIndex = (state.captures.maxOfOrNull { it.orderIndex } ?: -1) + 1

        _uiState.update { it.copy(captureBusy = true, cameraError = null, noticeMessage = null) }

        viewModelScope.launch {
            val (captureId, tempFile) = repository.createTempCaptureTarget()
            repository.beginTempRecord(captureId, setId, nextIndex, tempFile)

            sessionManager.captureToTempFile(
                outputFile = tempFile,
                onSuccess = {
                    viewModelScope.launch {
                        val blurry = withContext(Dispatchers.IO) { FrameAnalyzer.isLikelyBlurry(tempFile) }
                        val result = repository.verifyAndCommit(
                            captureId = captureId,
                            tempFile = tempFile,
                            blurFlagged = blurry,
                        )
                        result.onSuccess { ready ->
                            _uiState.update {
                                it.copy(
                                    captureBusy = false,
                                    reviewCapture = ready,
                                )
                            }
                            onSuccessNavigateToReview()
                        }.onFailure { err ->
                            _uiState.update {
                                it.copy(
                                    captureBusy = false,
                                    cameraError = err.message ?: "Photo could not be saved. Free up space and try again.",
                                )
                            }
                        }
                    }
                },
                onFailure = {
                    viewModelScope.launch {
                        withContext(Dispatchers.IO) {
                            runCatching { tempFile.delete() }
                            runCatching { dao.deleteCaptureById(captureId) }
                        }
                        _uiState.update {
                            it.copy(
                                captureBusy = false,
                                cameraError = "Photo could not be saved. Free up space and try again.",
                            )
                        }
                    }
                },
            )
        }
    }

    fun useReviewAsReference() {
        val review = _uiState.value.reviewCapture ?: return
        val set = _uiState.value.activeSet ?: return
        viewModelScope.launch(Dispatchers.IO) {
            dao.upsertSet(set.copy(activeReferenceId = review.captureId, updatedAt = System.currentTimeMillis()))
        }
        _uiState.update {
            it.copy(
                mode = GuidanceMode.MATCH,
                activeReference = review,
                noticeMessage = null,
            )
        }
        persistPreferences()
    }

    fun clearReference() {
        val set = _uiState.value.activeSet ?: return
        viewModelScope.launch(Dispatchers.IO) {
            dao.upsertSet(set.copy(activeReferenceId = null, updatedAt = System.currentTimeMillis()))
        }
        _uiState.update {
            it.copy(
                mode = GuidanceMode.AUTO,
                activeReference = null,
                noticeMessage = null,
            )
        }
        persistPreferences()
    }

    fun toggleSelect(captureId: String) {
        _uiState.update { state ->
            val next = if (captureId in state.selectedIds) {
                state.selectedIds - captureId
            } else {
                state.selectedIds + captureId
            }
            state.copy(selectedIds = next, exportStatusMessage = null, failedExportCount = 0)
        }
    }

    fun selectAll() {
        _uiState.update { state ->
            state.copy(
                selectedIds = state.captures.map { it.captureId }.toSet(),
                exportStatusMessage = null,
                failedExportCount = 0,
            )
        }
    }

    fun deleteSelected() {
        val state = _uiState.value
        val toDelete = state.captures.filter { it.captureId in state.selectedIds }
        if (toDelete.isEmpty()) return

        viewModelScope.launch(Dispatchers.IO) {
            val activeRefId = state.activeSet?.activeReferenceId
            var refDeleted = false
            for (item in toDelete) {
                if (item.captureId == activeRefId) refDeleted = true
                runCatching { File(item.finalFilePath).delete() }
                runCatching { File(item.tempFilePath).delete() }
                dao.deleteCaptureById(item.captureId)
            }
            if (refDeleted && state.activeSet != null) {
                dao.upsertSet(
                    state.activeSet.copy(
                        activeReferenceId = null,
                        updatedAt = System.currentTimeMillis(),
                    )
                )
            }
            _uiState.update {
                it.copy(
                    selectedIds = emptySet(),
                    exportStatusMessage = "${toDelete.size} photo(s) deleted from app.",
                    failedExportCount = 0,
                )
            }
        }
    }

    fun saveCopies() {
        val state = _uiState.value
        if (state.exportBusy) return
        val targets = state.captures.filter { it.captureId in state.selectedIds }
        if (targets.isEmpty()) return

        _uiState.update { it.copy(exportBusy = true, exportStatusMessage = "Saving copies...") }
        viewModelScope.launch {
            val summary: ExportBatchSummary = exporter.exportBatch(targets)
            val failedTargets = getFailedCaptures(summary.exportBatchId, targets)
            _uiState.update {
                it.copy(
                    exportBusy = false,
                    exportStatusMessage = summary.statusMessage,
                    failedExportCount = summary.failed,
                    lastExportBatchId = summary.exportBatchId,
                    failedExportCaptures = failedTargets,
                )
            }
        }
    }

    fun retryFailedExports() {
        val state = _uiState.value
        val batchId = state.lastExportBatchId ?: return
        val failedTargets = state.failedExportCaptures
        if (state.exportBusy || failedTargets.isEmpty()) return

        _uiState.update { it.copy(exportBusy = true, exportStatusMessage = "Retrying failed...") }
        viewModelScope.launch {
            val summary = exporter.exportBatch(failedTargets, existingBatchId = batchId)
            val remaining = getFailedCaptures(batchId, failedTargets)
            _uiState.update {
                it.copy(
                    exportBusy = false,
                    exportStatusMessage = summary.statusMessage,
                    failedExportCount = summary.failed,
                    failedExportCaptures = remaining,
                )
            }
        }
    }

    private suspend fun getFailedCaptures(batchId: String, candidates: List<CaptureEntity>): List<CaptureEntity> {
        return withContext(Dispatchers.IO) {
            val failedIds = dao.getReceiptsForBatch(batchId)
                .filter { it.status == ExportStatus.FAILED.name }
                .map { it.captureId }
                .toSet()
            candidates.filter { it.captureId in failedIds }
        }
    }

    private fun persistPreferences() {
        val state = _uiState.value
        viewModelScope.launch(Dispatchers.IO) {
            dao.upsertPreferences(
                PreferencesEntity(
                    id = 1,
                    lastGuidanceMode = state.mode.name,
                    tipsMuted = state.tipsMuted,
                )
            )
        }
    }
}
