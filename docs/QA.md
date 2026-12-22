# QA Test Matrix & Acceptance Log (`QA.md`)

**Build Environment Note:** Android SDK / JDK / Gradle / `adb` are **not installed** in this container (`ANDROID_HOME` unset). Hardware tests (`A01–A08`) and `connectedDebugAndroidTest` remain **Pending / Blocked** until run on authorized physical Android phones across budget, mid-range, and flagship tiers.

## Automated Unit Tests (Browser Parity Port Verified)
Executable in the app's **Engine Lab** tab and mirrored in `android/app/src/test/`:
- `DecisionEngineTest`: motion, restricted lens fallback, glare, backlight, low light, low confidence, thermal throttling, stale session ID, rejected action suppression.
- `PromptPolicyTest`: fake-clock 800 ms show threshold, 500 ms improvement clear, 4,000 ms cooldown, dismissal suppression in unchanged scene, scene-change lift, immediate cancellation on motion.
- `CaptureRecoveryTest`: unique retake IDs, atomic temp-to-final JPEG verification, startup crash reconciliation.
- `ExportRetryTest`: `"8 of 10 saved. Retry 2."` formatting and idempotent failed-only retry.

## Physical-Device Acceptance Matrix (`A01–A08`)
| ID | Test Procedure | Status | Device / OS | Notes |
| --- | --- | --- | --- | --- |
| `A01` | Deny permission twice -> Settings -> grant -> resume | Blocked (No device/SDK) | TBD | Code implemented in `CameraAccessScreen.kt` & `MainActivity.kt`. |
| `A02` | Airplane mode -> 30 captures incl. portrait/landscape | Blocked (No device/SDK) | TBD | `INTERNET` permission omitted; atomic JPEG save implemented. |
| `A03` | Guided tip triggered & dismissed; shutter during slow analysis | Blocked (No device/SDK) | TBD | `PromptPolicyTest` covers timing; device latency pending. |
| `A04` | 10 fabric variants + restart + export; no colour transfer | Blocked (No device/SDK) | TBD | Outline strictly in Compose UI overlay layer. |
| `A05` | Retake, delete active reference, select replacement | Blocked (No device/SDK) | TBD | New UUID per retake; pointer cleared on delete. |
| `A06` | Low storage, interrupted write, partial export retry | Blocked (No device/SDK) | TBD | Temp file + `ExportReceipt` idempotency implemented. |
| `A07` | Restricted lens + 15-min repeated thermal capture | Blocked (No device/SDK) | TBD | Thermal monitor throttles analysis interval. |
| `A08` | TalkBack, large text (`1.3–2.0x`), portrait & landscape | Blocked (No device/SDK) | TBD | `>=48dp` targets & text+underline selection applied. |

## Required Physical-Device Commands (Run in Local Android Studio / CI)
```bash
cd android
./gradlew :app:assembleDebug :app:testDebugUnitTest :app:lintDebug
adb devices -l
./gradlew :app:connectedDebugAndroidTest
sha256sum app/build/outputs/apk/debug/app-debug.apk
```
