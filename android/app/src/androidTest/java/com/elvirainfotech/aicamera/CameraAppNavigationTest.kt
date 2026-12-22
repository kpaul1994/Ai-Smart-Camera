package com.elvirainfotech.aicamera

import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.elvirainfotech.aicamera.analysis.GuidanceMode
import com.elvirainfotech.aicamera.ui.screens.CameraAccessScreen
import com.elvirainfotech.aicamera.ui.screens.LiveCameraScreen
import com.elvirainfotech.aicamera.ui.screens.PhotoSetScreen
import com.elvirainfotech.aicamera.ui.theme.ElviraCameraTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test

class CameraAppNavigationTest {
    @get:Rule
    val rule = createComposeRule()

    @Test
    fun accessScreenDisplaysRequiredCopy() {
        rule.setContent {
            ElviraCameraTheme {
                CameraAccessScreen(false, false, {}, {}, {})
            }
        }
        rule.onNodeWithText("Camera access").assertExists()
        rule.onNodeWithText("Take product photos").assertExists()
        rule.onNodeWithText("Photos stay on this phone.").assertExists()
        rule.onNodeWithText("Continue").assertIsEnabled()
    }

    @Test
    fun liveCameraSwitchesModeWithTextLabels() {
        var selectedMode = GuidanceMode.AUTO
        rule.setContent {
            ElviraCameraTheme {
                LiveCameraScreen(
                    mode = selectedMode,
                    guidanceText = "1×",
                    hasActiveTip = false,
                    hasActiveReference = false,
                    referenceImagePath = null,
                    ghostAlpha = 0.25f,
                    sceneStatusLabel = "Balanced • Sharp",
                    sceneIsAlert = false,
                    preferSilhouette = false,
                    nightSupported = false,
                    nightEnabled = false,
                    tipsMuted = false,
                    captureBusy = false,
                    setCount = 0,
                    cameraError = null,
                    noticeMessage = null,
                    cameraPreviewContent = {},
                    onModeChange = { selectedMode = it },
                    onShutter = {},
                    onOpenSet = {},
                    onTipsToggle = {},
                    onDismissTip = {},
                    onCycleGhostAlpha = {},
                    onClearReference = {},
                    onToggleSilhouette = {},
                    onToggleNight = {},
                    onRetryCamera = {},
                )
            }
        }
        rule.onNodeWithContentDescription("Take photo").assertIsEnabled()
        rule.onNodeWithText("Guided").performClick()
        assertEquals(GuidanceMode.GUIDED, selectedMode)
    }

    @Test
    fun photoSetDisablesExportWhenZeroSelected() {
        rule.setContent {
            ElviraCameraTheme {
                PhotoSetScreen(
                    allSets = emptyList(),
                    activeSetId = null,
                    captures = emptyList(),
                    selectedIds = emptySet(),
                    activeReferenceId = null,
                    exportBusy = false,
                    exportStatusMessage = null,
                    failedCount = 0,
                    onSelectSet = {},
                    onCreateNewSet = {},
                    onToggleSelect = {},
                    onSelectAll = {},
                    onSaveCopies = {},
                    onRetryFailed = {},
                    onAddAnotherPhoto = {},
                    onDeleteSelected = {},
                )
            }
        }
        rule.onNodeWithText("Save copies").assertIsNotEnabled()
        rule.onNodeWithText("0 photos selected").assertExists()
    }
}
