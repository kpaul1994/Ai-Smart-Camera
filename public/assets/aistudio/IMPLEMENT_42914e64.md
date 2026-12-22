# Implementation order

## 1. Check the workspace and requirements

Inspect the repository, Git status, installed JDK, Android SDK, build tools, Gradle and connected devices. Preserve existing source. Create docs/DECISIONS.md with the proposed application ID, minimum supported Android version, dependency versions and reasons. Treat the ID as provisional. Map F01–F06 to screens and A01–A08 to tests in docs/TRACE.md.

**Exit check** Record actual tool versions and missing dependencies. If an SDK or device is missing, continue design and source work. Leave the specific verification pending.

## 2. Design all six screens before connecting hardware

Read ux0.png and ux3.png. Write docs/DESIGN.md covering spacing, typography, colour contrast, accessibility, navigation and state transitions. Use a dark camera surround, a high-contrast white shutter and mint accents. Design a 360 dp portrait layout first and adapt it for landscape. Keep touch targets at least 48 dp. Map system back, rotation, camera denial, empty sets, low storage and missing references.

**Exit check** Each action has a destination, response and recovery path. Use text as well as colour for selection. Provide labelled TalkBack actions and large-text layouts. Attach rendered previews when tooling permits.

## 3. Create a buildable app and interactive screens

Create or extend a Kotlin Gradle project with a verified wrapper, Compose, CameraX and Room. Pin compatible versions. Use a single app module with ui, camera, analysis, data and export packages. Implement the six screens with ViewModel state, navigation and reusable controls. Place simulated photos and camera actions in previews or debug tests only.

**Exit check** Build the debug variant. Verify that all visible controls have real handlers or explicit unavailable states. Save screenshots of the six states when possible. Fail the release check if fixture data appears in production.

## 4. Connect the rear camera and shutter

Request camera access on Continue. Handle denial, permanent denial, return from settings and revoked permission. Bind preview and ImageCapture to the active lifecycle. Add tap focus and orientation handling. Route shutter taps directly to capture, guard against duplicates and clear busy state on error. Keep capture available while tips are visible.

**Exit check** On a real phone, deny and restore permission, rotate and resume. Capture an actual JPEG. Record dimensions, orientation and device model. Emulator checks alone cannot establish camera quality.

## 5. Persist originals and recover interrupted work

Implement Room records for sets, captures and export receipts. Include stable IDs, file path, orientation, timestamps, optional actual exposure metadata and an active reference ID. Write a temporary JPEG in private storage. Verify decoding before committing its final path and ready status. Reconcile incomplete records and orphaned files on startup. Retakes get new IDs. Confirm deletes and clear deleted references.

**Exit check** Test restart during a write, full storage, a missing file and a failed retake. Verify that old originals survive. Exclude private images and their records from automatic cloud backup.

## 6. Build and test the decision engine

Implement a pure Kotlin decision function using capability flags, current exposure, subject region, luminance, motion, device stability, reference and mode. Return a supported action, optional tip and reason. Analyse reduced frames using the latest available frame and close each frame in a finally block. Ignore stale session IDs. Start with centre or tap regions and manual guides when subject detection is unreliable. Document unavailable detection features.

**Exit check** Use repeatable input fixtures for motion, backlight, static low light, unsupported controls and low confidence. Verify fallback to auto, bounded adjustments and immediate capture. Compare requested and actual settings when available.

## 7. Implement quiet guidance and reference alignment

Default to Auto. In Guided mode, start at five samples per second. After 800 ms of stable evidence show one useful tip. Clear it after 500 ms of improvement and wait four seconds before another tip. Suppress dismissals until the scene changes. Make timings configurable. In Match mode, map the reference to the preview crop and rotation. Keep the guide in the UI layer. Never blend it into the original.

**Exit check** Test prompt timing with a fake clock. Change orientation and reference mid-session. Check ten variants, including a light and dark fabric. Confirm the original contains no overlays. Keep the user’s actual colours distinct.

## 8. Complete the seller’s catalogue workflow

Implement local set selection, Keep, Retake, Use as reference, Add another photo and multi-select export. Disable export for an empty selection. Use the Android version’s supported shared-media APIs and the fewest necessary permissions. Track each output independently and clean up incomplete entries. On partial failure show “8 of 10 saved. Retry 2.” Retry only failed copies.

**Exit check** Start in airplane mode, shoot ten products, reopen the app and export a subset. Inject a failure during the export, retry and verify one copy per selected item. Show that deleting an app-local file leaves an exported copy intact.

## 9. Run the acceptance suite

Implement unit tests for decision rules and file recovery, Compose navigation tests and Android device tests. Execute A01–A08 in docs/SCOPE.md. Include thirty offline captures per supported phone, a 15-minute thermal session, repeated rotation, denial, TalkBack and export recovery. Record each device and actual result in docs/QA.md. Fix failures and rerun affected tests.

**Exit check** List pass, fail or blocked for every test. Keep data loss, privacy failures, crashes and failed or untested mandatory paths open as release blockers.

## 10. Package and hand over

Produce a debug APK first. Prepare a signed private beta only when the owner provides a secure signing configuration. Never commit secrets or substitute debug signing for approval. Verify the certificate and SHA-256 checksum. Document installation, upgrades, rollback with a higher version code, known issues, licences and source revision. Do not publish.

**Exit check** Confirm the APK exists and installs. Record its exact path, version and checksum. Hand over the repository, design references, test evidence, device matrix and any pending owner decisions.

Run the wrapper tasks :app:assembleDebug :app:testDebugUnitTest :app:lintDebug, then adb devices -l and :app:connectedDebugAndroidTest on authorised test devices. Install only on the designated test phone. Use gradlew.bat on Windows. Never report blocked tasks as passed.