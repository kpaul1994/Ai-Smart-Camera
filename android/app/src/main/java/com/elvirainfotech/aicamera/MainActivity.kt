package com.elvirainfotech.aicamera

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.core.content.ContextCompat
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.elvirainfotech.aicamera.analysis.GuidanceMode
import com.elvirainfotech.aicamera.ui.screens.CameraAccessScreen
import com.elvirainfotech.aicamera.ui.screens.LiveCameraScreen
import com.elvirainfotech.aicamera.ui.screens.PhotoSetScreen
import com.elvirainfotech.aicamera.ui.screens.ReviewShotScreen
import com.elvirainfotech.aicamera.ui.theme.ElviraCameraTheme
import com.elvirainfotech.aicamera.ui.theme.ElviraColors

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            ElviraCameraTheme {
                val navController = rememberNavController()
                var hasPermission by remember {
                    mutableStateOf(
                        ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) ==
                            PackageManager.PERMISSION_GRANTED
                    )
                }
                var deniedOnce by remember { mutableStateOf(false) }
                var permanentlyDenied by remember { mutableStateOf(false) }
                var activeMode by remember { mutableStateOf(GuidanceMode.AUTO) }
                var tipsMuted by remember { mutableStateOf(false) }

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

                NavHost(
                    navController = navController,
                    startDestination = if (hasPermission) "camera" else "access",
                ) {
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
                        LiveCameraScreen(
                            mode = activeMode,
                            guidanceText = when (activeMode) {
                                GuidanceMode.AUTO -> "1×"
                                GuidanceMode.GUIDED -> if (tipsMuted) "Tips muted" else "1×"
                                GuidanceMode.MATCH -> "Match the outline"
                            },
                            hasActiveReference = false,
                            tipsMuted = tipsMuted,
                            captureBusy = false,
                            cameraPreviewContent = {
                                Box(
                                    modifier = Modifier.fillMaxSize().background(ElviraColors.Background),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text(
                                        text = "CameraX PreviewView binds here on physical device",
                                        color = ElviraColors.TextSecondary,
                                    )
                                }
                            },
                            onModeChange = { activeMode = it },
                            onShutter = { navController.navigate("review") },
                            onOpenSet = { navController.navigate("set") },
                            onTipsToggle = { tipsMuted = !tipsMuted },
                        )
                    }
                    composable("review") {
                        ReviewShotScreen(
                            blurFlagged = false,
                            previewContent = {
                                Box(
                                    modifier = Modifier.fillMaxSize().background(ElviraColors.Surface),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text("Saved original JPEG preview", color = ElviraColors.TextSecondary)
                                }
                            },
                            onUseAsReference = {
                                activeMode = GuidanceMode.MATCH
                                navController.popBackStack("camera", false)
                            },
                            onKeepPhoto = { navController.popBackStack("camera", false) },
                            onRetake = { navController.popBackStack("camera", false) },
                        )
                    }
                    composable("set") {
                        PhotoSetScreen(
                            captures = emptyList(),
                            selectedIds = emptySet(),
                            activeReferenceId = null,
                            exportStatusMessage = null,
                            failedCount = 0,
                            onToggleSelect = {},
                            onSaveCopies = {},
                            onRetryFailed = {},
                            onAddAnotherPhoto = { navController.popBackStack("camera", false) },
                            onDeleteSelected = {},
                        )
                    }
                }
            }
        }
    }
}
