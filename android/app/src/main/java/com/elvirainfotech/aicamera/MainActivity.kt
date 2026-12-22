package com.elvirainfotech.aicamera

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.MotionEvent
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.camera.view.PreviewView
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.elvirainfotech.aicamera.analysis.GuidanceMode
import com.elvirainfotech.aicamera.analysis.TipCode
import com.elvirainfotech.aicamera.camera.CameraSessionManager
import com.elvirainfotech.aicamera.ui.CameraViewModel
import com.elvirainfotech.aicamera.ui.screens.CameraAccessScreen
import com.elvirainfotech.aicamera.ui.screens.LiveCameraScreen
import com.elvirainfotech.aicamera.ui.screens.PhotoSetScreen
import com.elvirainfotech.aicamera.ui.screens.ReviewShotScreen
import com.elvirainfotech.aicamera.ui.screens.SplashScreen
import com.elvirainfotech.aicamera.ui.theme.ElviraCameraTheme
import com.elvirainfotech.aicamera.ui.theme.ElviraColors
import kotlinx.coroutines.delay
import kotlin.math.roundToInt

class MainActivity : ComponentActivity() {
    private val viewModel: CameraViewModel by viewModels()
    private lateinit var sessionManager: CameraSessionManager

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        sessionManager = CameraSessionManager(applicationContext)
        enableEdgeToEdge()

        setContent {
            ElviraCameraTheme {
                val navController = rememberNavController()
                val uiState by viewModel.uiState.collectAsStateWithLifecycle()

                var hasPermission by remember {
                    mutableStateOf(
                        ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) ==
                            PackageManager.PERMISSION_GRANTED
                    )
                }
                var deniedOnce by remember { mutableStateOf(false) }
                var permanentlyDenied by remember { mutableStateOf(false) }

                val permissionLauncher = rememberLauncherForActivityResult(
                    ActivityResultContracts.RequestPermission()
                ) { granted ->
                    hasPermission = granted
                    if (granted) {
                        deniedOnce = false
                        permanentlyDenied = false
                        navController.navigate("camera") {
                            popUpTo("access") { inclusive = true }
                        }
                    } else {
                        deniedOnce = true
                        permanentlyDenied = !shouldShowRequestPermissionRationale(Manifest.permission.CAMERA)
                    }
                }

                val storagePermissionLauncher = rememberLauncherForActivityResult(
                    ActivityResultContracts.RequestPermission()
                ) { granted ->
                    if (granted) {
                        viewModel.saveCopies()
                    } else {
                        viewModel.onStoragePermissionDenied()
                    }
                }

                // Recheck camera permission on ON_RESUME (return from Settings)
                val lifecycleOwner = LocalLifecycleOwner.current
                DisposableEffect(lifecycleOwner) {
                    val observer = LifecycleEventObserver { _, event ->
                        if (event == Lifecycle.Event.ON_RESUME) {
                            val granted = ContextCompat.checkSelfPermission(
                                this@MainActivity,
                                Manifest.permission.CAMERA,
                            ) == PackageManager.PERMISSION_GRANTED
                            hasPermission = granted
                            if (granted && navController.currentDestination?.route == "access") {
                                navController.navigate("camera") {
                                    popUpTo("access") { inclusive = true }
                                }
                            }
                        }
                    }
                    lifecycleOwner.lifecycle.addObserver(observer)
                    onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
                }

                // Notify ViewModel on orientation change for Match reference alignment check
                val orientation = LocalConfiguration.current.orientation
                LaunchedEffect(orientation) {
                    viewModel.onOrientationChanged(orientation)
                }

                NavHost(
                    navController = navController,
                    startDestination = "splash",
                ) {
                    composable("splash") {
                        SplashScreen(
                            onFinished = {
                                val next = if (hasPermission) "camera" else "access"
                                navController.navigate(next) {
                                    popUpTo("splash") { inclusive = true }
                                }
                            },
                        )
                    }
                    composable("access") {
                        CameraAccessScreen(
                            isDenied = deniedOnce,
                            isPermanentlyDenied = permanentlyDenied,
                            onContinue = { permissionLauncher.launch(Manifest.permission.CAMERA) },
                            onMaybeLater = { finish() },
                            onOpenSettings = {
                                val intent = Intent(
                                    Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                                    Uri.fromParts("package", packageName, null),
                                )
                                startActivity(intent)
                            },
                        )
                    }
                    composable("camera") {
                        var bindTrigger by remember { mutableIntStateOf(0) }
                        var focusPoint by remember { mutableStateOf<Pair<Float, Float>?>(null) }

                        LaunchedEffect(focusPoint) {
                            if (focusPoint != null) {
                                delay(1200L)
                                focusPoint = null
                            }
                        }

                        val hasActiveTip = uiState.visibleTip != TipCode.NONE &&
                            (uiState.mode == GuidanceMode.GUIDED || uiState.mode == GuidanceMode.MATCH) &&
                            !uiState.tipsMuted

                        val guidanceText = when {
                            hasActiveTip -> uiState.visibleTip.message ?: "1×"
                            uiState.mode == GuidanceMode.AUTO -> "1×"
                            uiState.mode == GuidanceMode.GUIDED -> if (uiState.tipsMuted) "Tips muted" else "1×"
                            uiState.mode == GuidanceMode.MATCH ->
                                if (uiState.activeReference != null) "Match the outline" else "Select a reference"
                            else -> "1×"
                        }

                        LiveCameraScreen(
                            mode = uiState.mode,
                            guidanceText = guidanceText,
                            hasActiveTip = hasActiveTip,
                            hasActiveReference = uiState.activeReference != null,
                            referenceImagePath = uiState.activeReference?.finalFilePath,
                            ghostAlpha = uiState.ghostAlpha,
                            sceneStatusLabel = uiState.sceneStatusLabel,
                            sceneIsAlert = uiState.sceneIsAlert,
                            preferSilhouette = uiState.preferSilhouette,
                            nightSupported = uiState.nightSupported,
                            nightEnabled = uiState.nightEnabled,
                            tipsMuted = uiState.tipsMuted,
                            captureBusy = uiState.captureBusy,
                            setCount = uiState.captures.size,
                            cameraError = uiState.cameraError,
                            noticeMessage = uiState.noticeMessage,
                            cameraPreviewContent = {
                                Box(modifier = Modifier.fillMaxSize()) {
                                    key(bindTrigger, uiState.nightEnabled) {
                                        AndroidView(
                                            modifier = Modifier.fillMaxSize(),
                                            factory = { ctx ->
                                                PreviewView(ctx).apply {
                                                    implementationMode = PreviewView.ImplementationMode.COMPATIBLE
                                                    scaleType = PreviewView.ScaleType.FILL_CENTER
                                                    setOnTouchListener { view, event ->
                                                        if (event.action == MotionEvent.ACTION_UP) {
                                                            focusPoint = event.x to event.y
                                                            sessionManager.tapToFocus(this, event.x, event.y)
                                                            view.performClick()
                                                        }
                                                        true
                                                    }
                                                    sessionManager.bindRearCamera(
                                                        lifecycleOwner = lifecycleOwner,
                                                        previewView = this,
                                                        enableNightExtension = uiState.nightEnabled,
                                                        analyzer = { proxy ->
                                                            viewModel.onFrameAnalyzed(proxy, sessionManager)
                                                        },
                                                        onNightSupportDetected = { supported ->
                                                            viewModel.onNightSupportDetected(supported)
                                                        },
                                                        onError = { msg -> viewModel.onCameraError(msg) },
                                                    )
                                                }
                                            },
                                        )
                                    }

                                    focusPoint?.let { (fx, fy) ->
                                        val halfPx = with(LocalDensity.current) { 28.dp.toPx() }
                                        Box(
                                            modifier = Modifier
                                                .offset {
                                                    IntOffset(
                                                        (fx - halfPx).roundToInt(),
                                                        (fy - halfPx).roundToInt(),
                                                    )
                                                }
                                                .size(56.dp)
                                                .border(2.dp, ElviraColors.MintAccent, CircleShape),
                                        )
                                    }
                                }
                            },
                            onModeChange = { viewModel.setMode(it) },
                            onShutter = {
                                viewModel.capturePhoto(sessionManager) {
                                    navController.navigate("review")
                                }
                            },
                            onOpenSet = { navController.navigate("set") },
                            onTipsToggle = { viewModel.toggleTipsMuted() },
                            onDismissTip = { viewModel.dismissTip() },
                            onCycleGhostAlpha = { viewModel.cycleGhostAlpha() },
                            onClearReference = { viewModel.clearReference() },
                            onToggleSilhouette = { viewModel.toggleSilhouette() },
                            onToggleNight = { viewModel.toggleNightExtension() },
                            onRetryCamera = {
                                viewModel.clearCameraError()
                                bindTrigger++
                            },
                        )
                    }
                    composable("review") {
                        val review = uiState.reviewCapture
                        ReviewShotScreen(
                            imagePath = review?.finalFilePath,
                            blurFlagged = review?.blurFlagged == true,
                            onUseAsReference = {
                                viewModel.useReviewAsReference()
                                navController.popBackStack("camera", false)
                            },
                            onKeepPhoto = { navController.popBackStack("camera", false) },
                            onRetake = { navController.popBackStack("camera", false) },
                        )
                    }
                    composable("set") {
                        PhotoSetScreen(
                            allSets = uiState.allSets,
                            activeSetId = uiState.activeSet?.setId,
                            captures = uiState.captures,
                            selectedIds = uiState.selectedIds,
                            activeReferenceId = uiState.activeReference?.captureId,
                            exportBusy = uiState.exportBusy,
                            exportStatusMessage = uiState.exportStatusMessage,
                            failedCount = uiState.failedExportCount,
                            onSelectSet = { viewModel.selectSet(it) },
                            onCreateNewSet = { viewModel.createNewSet() },
                            onToggleSelect = { viewModel.toggleSelect(it) },
                            onSelectAll = { viewModel.selectAll() },
                            onSaveCopies = {
                                if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.P &&
                                    ContextCompat.checkSelfPermission(
                                        this@MainActivity,
                                        Manifest.permission.WRITE_EXTERNAL_STORAGE,
                                    ) != PackageManager.PERMISSION_GRANTED
                                ) {
                                    storagePermissionLauncher.launch(Manifest.permission.WRITE_EXTERNAL_STORAGE)
                                } else {
                                    viewModel.saveCopies()
                                }
                            },
                            onRetryFailed = { viewModel.retryFailedExports() },
                            onAddAnotherPhoto = { navController.popBackStack("camera", false) },
                            onDeleteSelected = { viewModel.deleteSelected() },
                        )
                    }
                }
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        if (isFinishing) {
            sessionManager.release()
        }
    }
}
