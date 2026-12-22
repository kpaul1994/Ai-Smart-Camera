# Architecture & Tooling Decisions (`DECISIONS.md`)

**Project:** Elvira Infotech — AI Camera Android MVP (Private Beta)  
**Date:** December 2026  
**Workspace inspection result:** This AI Studio container provides Node.js / Vite / TypeScript / React. **`java`, `javac`, `gradle`, `adb`, and the Android SDK are not installed** in this environment (`ANDROID_HOME` unset). Accordingly, native Android Kotlin/Gradle/Compose/Room/CameraX/Camera2 source and tests are authored in full under `android/`, and an interactive offline-first browser parity build runs in `src/` on port 3000. All Gradle compilation and physical-device acceptance checks (`A01–A08`) are honestly recorded as **Pending / Blocked** in `STATUS.md` and `docs/QA.md`.

## Provisional App Identifiers & SDK Levels
| Decision | Value | Rationale |
| --- | --- | --- |
| `applicationId` (provisional) | `com.elvirainfotech.aicamera.beta` | Private beta namespace; confirm final Play/internal package ID before signed distribution. |
| `minSdk` | `26` (Android 8.0) | Covers modern Camera2/CameraX reliability across Indian budget/mid-range Android devices while avoiding legacy Camera1 workarounds. |
| `targetSdk` / `compileSdk` | `35` (Android 15) | Aligns with scoped storage (`MediaStore`) and modern edge-to-edge `WindowInsets`. |
| Build system | Gradle Kotlin DSL + `libs.versions.toml` | Pinned stable compatible versions, reproducible across CI and local Android Studio. |

## Dependency Versions (Pinned Targets in `android/gradle/libs.versions.toml`)
- Kotlin `2.0.21` / AGP `8.7.3` / KSP `2.0.21-1.0.27`
- Jetpack Compose BOM `2024.11.00` (Material 3, UI, Tooling Preview)
- Navigation Compose `2.8.4`
- Lifecycle ViewModel Compose / Runtime `2.8.7`
- CameraX `1.4.0` (`camera-core`, `camera-camera2`, `camera-lifecycle`, `camera-view`, `camera-extensions`)
- Room `2.6.1` (`room-runtime`, `room-ktx`, `room-compiler`)
- Coroutines Android `1.9.0`
- ExifInterface `1.3.7`
- Testing: JUnit `4.13.2`, Kotlinx Coroutines Test `1.9.0`, Compose UI Test JUnit4

## Hard Offline & Privacy Decisions
- **Zero runtime network permission:** `INTERNET` permission is intentionally omitted from `AndroidManifest.xml`.
- **Cloud backup excluded:** `android:allowBackup="false"`, `android:fullBackupContent="@xml/full_backup_content"`, and `android:dataExtractionRules="@xml/data_extraction_rules"` exclude private `filesDir/captures/`, `filesDir/captures_tmp/`, and the Room database.
- **No external telemetry / accounts / AI APIs:** Diagnostics remain local-only and exclude image bytes, precise location, and personal identifiers.

## Detection Features & Provisional Fallbacks
- MVP begins with deterministic pure-Kotlin luminance, highlight clipping, edge-sharpness, center/tap-ROI, and frame-delta motion metrics.
- ML-based product contour segmentation is **not bundled yet**; when subject detection confidence drops below `0.55`, the app hides automated framing tips and retains the manual dashed reference outline for the seller.
- Manual ISO/shutter, Night extension, and burst paths are gated behind verified per-lens `Camera2` capability checks; native automatic capture is mandatory fallback on every lens.
