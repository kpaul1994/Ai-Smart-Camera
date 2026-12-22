AI camera build plan and user experience

Android MVP     /     Engineering, product design and QA handoff     /     v1.0

The first release

A seller photographs a product, keeps a reference and repeats the framing for the next variant. The app adjusts supported camera controls silently. It offers one short tip when moving the phone or changing the light could help. The seller always decides when to shoot.

What the team should deliver

Priority | Deliverable | Acceptance evidence

Essential | Offline rear camera, tap to focus, exposure control, shutter, original save and local review. | Working APK on named physical phones.

Essential | Auto and Guided capture, reference matching, retake and export of selected copies. | A ten-item catalogue session with no lost originals.

Conditional | Manual shutter and ISO, HDR, night and burst paths only on verified lenses. | Paired tests show a benefit over automatic capture.

Later release | AI Director, voice and pose instructions, learned styles, advanced batch editing, iOS and subscriptions. | Separate approval after repeat-use and pricing tests.

How to use this handoff

Pages 2–3 assign delivery work and define the app structure. Pages 4–6 specify the first-use and catalogue screens. Pages 7–9 define camera decisions, prompt timing and recovery. Pages 10–11 cover testing and release.

The 12-week schedule and tuning values are proposed starting points. Confirm team availability and device capabilities in the first sprint. The screen illustrations show intended behaviour, not a running prototype.

1. Twelve-week delivery plan

Use six two-week sprints. The product lead signs off on each exit test before dependent work begins. Keep a working automatic camera available throughout development.

Weeks | Owner | Build and dependencies | Exit test

1–2 | Product, UX and Android | Observe seller shoots. Inventory test phones. Prototype permission, capture and review. Probe controls on each lens. | Demonstrate an offline preview, one saved JPEG and a device report.

3–4 | Android and QA | Bind camera to lifecycle. Add rotation, tap focus, exposure, local files and review. Handle interruptions. | Run 30 consecutive captures per device. Verify distinct readable files and orientation.

5–6 | Vision and Android | Analyse preview brightness, blur and motion. Add quiet Auto and dismissible Guided tips. Record actual settings. | Compare against native auto. Show no repeated tip or shutter delay caused by analysis.

7–8 | UX and Android | Add reference selection, outline, set management, retake and export. Depend on stable local file IDs. | Complete ten variants, reopen the set after restart and export selected copies.

9–10 | QA and product | Test thermal limits, unsupported controls and denied access. Run blind photo comparisons and seller sessions. | Publish results by device and list failures. Disable unreliable features.

11–12 | Release lead | Fix pilot defects, test upgrades, prepare signed beta and recruit returning sellers. | Restore previous build in a rehearsal. Review launch criteria on page 11.

Parallel work

During engineering, complete the proposed 100 interviews across customer groups. Prioritise the 20 sellers for observed tests. Elvira staff can label early image pairs. Ask an independent photographer to review unresolved differences if needed.

2. Android architecture and data ownership



Use Kotlin with Jetpack Compose. Keep one camera owner per active screen. CameraX handles the normal path. Isolate Camera2 controls behind a separate adapter where testing justifies manual settings. Release the previous session before switching paths.

Record | Minimum fields and responsibility

Device profile | Model, OS, camera ID, lens, exposure bounds, supported modes and verified exceptions. Refresh after an OS or app update.

Photo set | Set ID, creation time, active reference ID and ordered capture IDs. Store a reference pointer rather than another full JPEG.

Capture | ID, file path, orientation, timestamp, requested and actual exposure if available, status and parent set. Keep missing metadata null.

Preferences | Guidance mode, tip opt-out and local settings. Keep shared training consent separate and off by default.

Core capture requires no account, cloud inference or GPT API. Bundle required models. Keep files private until the user chooses to export or share.

3. First launch and live camera



S01–S03. Concept screens use the same illustrative photo to demonstrate interface states. The Android system supplies its own permission dialogue.

Screen | User action | Expected response

S01 Access | Continue opens the system request. Maybe later exits the flow. | After approval open Auto. If declined, show a retry or settings route without requesting again automatically.

S02 Auto | Tap the subject to focus. Press the shutter or open Set. | Briefly show the focus point. Capture without waiting for scene analysis. Set opens recent local photos.

S03 Guided | Select Guided. Tap Tips to mute. Tap Match to pick a reference. | Show one short suggestion below the preview. If no reference exists, offer to capture one.

Interaction rules

Return directly to the camera after permission has been granted. Keep the last selected mode, but offer Auto if the previous reference is missing. Use a visible selected label and announce mode changes to screen readers. Keep controls clear of system bars and provide at least 48 dp touch targets.

4. Review, match and export



S04–S06. Repeated sample photography stands in for distinct product variants. The dashed outline represents the reference guide and stays out of exported files.

Screen | Action | State change

S04 Review | Use as reference sets the template. Keep photo returns to preview. Retake starts another attempt. | Keep the original until the seller explicitly discards it. A failed retake never overwrites the previous file.

S05 Match | Select a saved reference. Tap the mode name to change it. Adjust phone position and shoot. | Display a translucent guide for position and scale. Avoid matching colour across distinct variants. Reset when the lens or orientation changes.

S06 Set | Tap thumbnails to select. Save copies exports the selection. Add another photo returns to Match. | Disable export with zero selections. Confirm the number saved. Retry failed items only.

Example session

For a Kidollo swaddle, save the full view as a reference and match the next fabric colour. Start a separate detail reference for close-ups. Moving to another room triggers a fresh lighting check. The seller can dismiss that check and take the shot.

Sample photography used in both screen plates

5. Navigation and permissions flowchart



Back from review returns to the active set. Back from the set restores the preview. Back from preview closes the camera and retains saved work. Recheck permission on resume. If the camera is in use, show “Camera unavailable. Close the other app and try again.”

6. Camera control flowchart



Run this loop alongside the preview. A shutter tap uses the last stable configuration immediately. Drop obsolete frames and reject results from an earlier lens or session. If an adjustment fails, return to automatic control and suppress the failing path for this session.

7. Scene rules and prompt timing

Start with testable rules. Measure the subject separately from the background. Compare each correction against the previous stable preview. Never claim a perfect result.

Condition | Camera response | User experience

Running child | Track movement. Prefer a shorter exposure if light permits. Offer a burst only on tested phones. | Stay silent. Suggest the sharpest frame after capture.

Sunset portrait | Meter for the face. Offer a silhouette option that exposes for the sky. | “Turn towards the light.” Only show this when face exposure remains poor.

Dark street | Use supported Night capture for stable scenes. Avoid long exposures during movement. | “Hold steady” while capture needs stability. Show completion.

Small product | Estimate framing against the selected outline. If detection fails, use the manual guide. | “Move closer.” Clear it when framing matches.

Reflective bottle | Check bright clipped regions on the label. Avoid automatic flash when it worsens glare. | “Turn the bottle slightly.” Preserve printed detail.

Fabric in shadow | Prefer diffuse lighting. Keep white balance stable while conditions remain consistent. | “Move the fabric out of the shadow.” Reassess after movement.

Prompt policy for the first usability test

Start with five analysis samples per second. Require a stable issue for 0.8 seconds. Show only one suggestion, prioritising severe blur or lost detail over composition. Clear it after 0.5 seconds of improvement. Wait four seconds before another suggestion. Suppress dismissed advice until the scene changes.

Treat these timings as adjustable. If the camera is busy, a subject is moving or confidence falls, cancel stale tips. Limit screen-reader announcements to meaningful changes. Keep voice coaching off unless explicitly enabled.

8. Capture, storage and recovery flowchart



On restart, reconcile pending records with files. Recover complete originals and remove incomplete temporary files. Use a capture ID to prevent double writes. If storage fills, say “Photo could not be saved. Free up space and try again.” Never display success before the file is readable.

For partial export, show “8 of 10 saved. Retry 2.” Keep a per-item receipt. Deleting the active reference removes its guide and offers a replacement. Explain that gallery copies remain after local deletion.

9. Acceptance tests and pilot measurements

Test | Action | Pass condition

A01 Access | Deny permission twice, open settings, grant and resume. | No prompt loop or crash. Preview opens after grant.

A02 Offline | Install a build with bundled models. Start in airplane mode. | Capture, reference, review and export all work locally.

A03 Shutter | Tap during a tip and during a slow analysis result. | One accepted tap produces one original. No guidance blocks capture.

A04 Limits | Test on a lens without manual ISO or a night extension. | No unsupported request. Auto capture still works.

A05 Reference | Match ten colours, rotate the phone, delete the reference. | No stale overlay or changed product colour. Offer a new reference.

A06 Recovery | Interrupt a write and simulate full storage during export. | No lost prior original, false success or duplicate on retry.

A07 Accessibility | Use TalkBack, larger text and one-handed portrait capture. | All actions have names and readable states. Shutter remains reachable.

A08 Heat | Run repeated shoots for 15 minutes on each device tier. | Log thermal state, battery use and shutter delay. Reduce analysis before optional effects disrupt capture.

What to measure

Compare the phone camera and the prototype in alternating order on the same device. Run one fixed-position test for setting changes and a second guided test for the full task. Randomise A/B labels and permit ties. Log time to ten usable photos, retakes, colour failures, ignored prompts and voluntary reuse.

Record shutter-to-save time separately from analysis time. Report median and 95th percentile by phone. Keep test logs local and exclude photos, names and precise location from analytics.

10. Release, learning and ownership

Learning flowchart

Matched shots  →  Blind review  →  Record preferences  →  Test on unseen devices

Begin with rule-based tuning. Use a physical reference to check colour and ask sellers which image they would publish. Keep training opt-in separate from local preference storage. Only ship an updated model if it improves held-out results without worsening capture delay or colour accuracy.

Proposed release gates

Decision | Evidence required

Internal beta | Resolve every data-loss and privacy defect. Pass the essential capture and recovery tests on each supported phone. Document known limitations.

Seller pilot | For 20 sellers, aim for 12 to finish faster, a 20% median reduction in task time and no increase in colour errors. Record ties and failures.

Commercial test | Look for ten voluntary repeat users and five paying customers. Test ₹299 monthly before investing in billing automation. Record actual renewals separately.

Rollback | If a new rule increases failures, disable it locally and restore automatic capture. Rehearse a signed corrective update that preserves local originals.

Engineering handoff package

The release lead owns the signed beta, source revision, installation instructions, tested device list and rollback procedure. QA supplies the paired photo results and defect log. Design supplies annotated screens, prompt copy and accessibility states. Product owns the pilot results and expansion decision.

Implementation references

CameraX architecture   /   Image analysis   /   Camera controls   /   Camera extensions   /   Thermal monitoring