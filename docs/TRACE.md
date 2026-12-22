# Requirements Traceability Matrix (`TRACE.md`)

Maps functional requirements (`F01–F06`) to Android Compose classes, browser parity components, and acceptance tests (`A01–A08`).

## Functional Screens (`F01–F06`)
| ID | Screen | Android Source (`android/app/src/main/...`) | Web Parity Source (`src/...`) | Key Behaviour Verified |
| --- | --- | --- | --- | --- |
| `F01` | Camera access | `ui/screens/CameraAccessScreen.kt` | `components/phone/CameraAccessScreen.tsx` | Local explanation, `Continue`, `Maybe later`, non-looping denied -> Retry / Open Settings, `ON_RESUME` recheck. |
| `F02` | Auto | `ui/screens/LiveCameraScreen.kt`, `camera/CameraSessionManager.kt` | `components/phone/LiveCameraScreen.tsx` | Rear preview, tap-to-focus, silent bounded adjustments, non-blocking shutter. |
| `F03` | Guided | `ui/screens/LiveCameraScreen.kt`, `analysis/PromptPolicy.kt` | `components/phone/LiveCameraScreen.tsx`, `analysis/promptPolicy.ts` | Single mint tip, 800ms show / 500ms clear / 4s cooldown, mute/dismiss suppression. |
| `F04` | Review shot | `ui/screens/ReviewShotScreen.kt`, `data/CaptureRepository.kt` | `components/phone/ReviewShotScreen.tsx`, `data/localStore.ts` | Private JPEG read, optional non-blocking warning, `Use as reference`, `Keep photo`, non-destructive `Retake`. |
| `F05` | Match reference | `ui/screens/LiveCameraScreen.kt` (UI overlay layer) | `components/phone/LiveCameraScreen.tsx` | Translucent dashed guide strictly in UI layer, orientation reset, clear/replace, zero colour transfer, missing-ref fallback. |
| `F06` | Photo set & export | `ui/screens/PhotoSetScreen.kt`, `export/MediaStoreExporter.kt` | `components/phone/PhotoSetScreen.tsx`, `export/exporter.ts` | Multi-select, zero-selection disabled export, confirmed delete, per-item `ExportReceipt`, `"8 of 10 saved. Retry 2."`. |

## Acceptance Tests (`A01–A08`)
| ID | Procedure | Automated Coverage | Hardware / Manual Status |
| --- | --- | --- | --- |
| `A01` | Deny permission twice -> Settings -> grant -> resume | `CameraAppNavigationTest` (UI route coverage) | Pending physical device (no SDK/adb in container) |
| `A02` | Airplane mode -> 30 captures including rotations | `CaptureRecoveryTest` (unique IDs & decoding) | Pending physical device |
| `A03` | Trigger tip, dismiss, shoot during slow analysis | `PromptPolicyTest`, `DecisionEngineTest` | Pending physical device |
| `A04` | 10 fabric variants (light + dark) + restart + export | `ExportRetryTest`, `studioSceneRenderer` color preservation | Pending physical device |
| `A05` | Retake, delete active reference, select replacement | `CaptureRecoveryTest` | Pending physical device |
| `A06` | Low storage, interrupted write, partial export retry | `CaptureRecoveryTest`, `ExportRetryTest` | Pending physical device |
| `A07` | Restricted lens + 15-min repeated capture thermal session | `DecisionEngineTest` (unsupported + thermal cases) | Pending physical device |
| `A08` | TalkBack, large text, portrait & landscape | `CameraAppNavigationTest` semantics & touch target checks | Pending physical device |
