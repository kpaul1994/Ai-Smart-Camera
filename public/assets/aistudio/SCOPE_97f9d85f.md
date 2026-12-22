Scope of Work | AI Camera Android MVP

Elvira Infotech   /   Product and engineering handoff   /   Version 1.0 for approval

1. Delivery objective

Deliver a signed Android beta that lets a small online seller photograph ten product variants on a supported phone, repeat the framing of an approved image and export selected copies. The seller can complete the session offline without an account or knowledge of manual camera settings.

The first pilot focuses on Indian sellers photographing fabrics, apparel and homeware. A Kidollo swaddle in multiple colours is the reference test case. The app must preserve the differences between variants and keep capture available even when guidance is uncertain.

Scope at a glance

Area | Delivery commitment

Platform | Native Android application for the rear camera on an agreed list of physical phones. English interface proposed for the pilot.

Core experience | Auto, Guided and Match modes, local photo sets, review, retake, reference selection and export.

Automation | On-device scene analysis and supported camera adjustments with a tested automatic fallback for restricted devices.

Release | Private beta APK, source code, design files, test evidence, installation instructions and recovery procedure.

Schedule | Six proposed two-week sprints from kickoff. Device access, staffing and review dates remain subject to confirmation.

Definition of completion

The product owner accepts the release against the tests on page 5 and the handoff checklist on page 6. Customer adoption and photographic preference inform the next investment decision. They do not determine whether engineering has delivered the agreed software.

Planning basis: AI Camera Strategic Plan and AI Camera Build Plan and UX, December 2026. This draft follows the six-sprint engineering sequence where the two schedules differ.

2. Functional requirements and user experience

Design and implement six connected screens. Supply editable layouts, navigation, component states and final prompt wording. Include empty, busy, permission-denied and recoverable error states.

ID and screen | Required behaviour | Observable result

F01 Access | Explain local camera use. Request permission on Continue. Offer retry, settings or exit after denial. | No repeated permission loop. Returning with permission opens preview.

F02 Auto | Start the rear preview, support tap focus and adjust available settings silently. Accept capture during analysis. | One accepted tap creates one original. A slow analysis result cannot block capture.

F03 Guided | Offer one actionable hint below the preview. Remove it when resolved. Allow muting and switching to Auto. | “Move closer” clears after reframing. Ignored advice does not repeat during the same scene.

F04 Review | Show the saved photo. Offer Keep, Retake and Use as reference. Flag likely blur without forcing a retake. | A retake creates a new file. The previous original remains until explicit deletion.

F05 Match | Overlay the selected reference for angle and scale. Allow replacement or removal. Recheck alignment after rotation. | The guide never appears in saved photos. Matching does not copy the reference colour onto another variant.

F06 Photo set | Show recent sets and thumbnails, selection count and export action. Add more photos or delete after confirmation. | Export only selected copies. Report successful and failed counts. Retry only failed items.

Interaction and accessibility

Keep the shutter reachable with one hand. Use touch targets of at least 48 dp, text labels for mode selection and TalkBack descriptions. Test larger text and both orientations. Back returns to the previous screen without discarding saved work. A missing reference returns the user to Auto with an option to choose another.

3. Camera logic, engineering and data

Processing sequence

Read the active lens capabilities and begin with automatic exposure. Sample preview frames for brightness, clipping, motion and subject position. Select a supported adjustment, inspect the next frame and retain the last stable configuration if confidence falls. Handle shutter events independently.

Condition | Required response | Fallback or limit

Uneven lighting | Evaluate subject brightness and adjust exposure where supported. | If detail remains hidden, suggest moving the item towards softer light.

Movement | Suppress coaching and prioritise a sharp frame. | Use continuous autofocus when available. Avoid untested manual settings.

Reference active | Compare scale and placement. Only suggest correction on reliable detection. | Keep a manual outline when the app cannot identify product edges.

Heat or slow device | Drop stale frames, lower analysis frequency and pause optional processing. | Preserve basic preview and capture while the operating system permits.

Limited controls | Check support separately for each camera and lens. | Revert to native automatic control after a rejected adjustment.

Implementation requirements

Use Kotlin, Jetpack Compose, CameraX and a separate Camera2 adapter for verified manual controls. Bundle any required inference models. Begin with rules and existing licensed models. Document the thresholds, model versions and fallback behaviour.

Store original JPEGs in private app storage. Use Room for set IDs, capture IDs, file locations, orientation, reference selection and export status. Write to a temporary file, verify readability, then index the original. Reconcile interrupted writes on restart.

Export user-selected copies to the gallery. Explain that local deletion leaves gallery copies intact. Do not upload photographs or use them for training. Keep diagnostics local, excluding image content, precise location and personal identifiers.

4. Delivery schedule and responsibilities

The proposed 12-week plan starts once the team has test devices, repository access and a named product owner. Each sprint ends with a working demonstration and a written list of outstanding defects.

Weeks | Lead | Work package | Exit evidence

1–2 | Product, UX and Android | Confirm Android versions and device list. Design six screens and probe camera controls. | Reviewed prototype, capability report and first offline JPEG.

3–4 | Android and QA | Build preview, focus, save, rotation, review and permission recovery. | Thirty consecutive captures per agreed phone with correct orientation.

5–6 | Vision and Android | Implement scene rules, Auto and Guided modes, tip dismissal and fallback. | Matched photo samples and logs of applied settings and prompt behaviour.

7–8 | UX and Android | Build reference selection, overlay, set persistence and export. | Ten variants captured, reopened after restart and exported selectively.

9–10 | QA and product | Test hardware limits, recovery, accessibility and heat. Observe seller sessions. | Device test matrix, issue register and seller task results.

11–12 | Release lead | Correct defects, retest, package the beta and rehearse rollback. | Signed candidate, release notes and handoff for acceptance.

Inputs and ownership

The product owner supplies sample products, approves screen wording and coordinates seller access. Engineering maintains the source repository, build configuration and device profiles. QA keeps reproducible test records. The release lead controls signing credentials and beta distribution.

Select physical phones across budget, mid-range and flagship tiers. Record the model, Android version, lens and enabled features. Missing devices or delayed decisions require a revised estimate for the affected work.

5. Acceptance tests and pilot evaluation

QA records the build ID, device, OS, steps, expected result and observed result for each test. Attach logs and consented examples where useful. Run all applicable tests on every agreed device.

ID | Test procedure | Pass condition

A01 | Deny camera access, grant in settings and resume. | Preview opens without looping or crashing.

A02 | Start in airplane mode. Take 30 photographs, including rotated shots. | All originals are distinct, readable and correctly oriented. No network is required.

A03 | Trigger a framing tip, dismiss it and shoot during analysis. | No stacked or repeated tips in the same scene. Capture succeeds with the guide hidden in the file.

A04 | Photograph ten fabric variants using one saved reference. Restart and reopen. | Set membership and reference persist. The guide stays out of exports. No reference colour transfer occurs.

A05 | Retake a photo, delete its active reference and select a replacement. | The retake preserves the original. No stale guide remains after deletion.

A06 | Simulate low storage, interrupted saving and a partial export. | No false success. Previously saved originals survive. Retry creates no duplicate copies.

A07 | Test restricted controls and a 15-minute repeated capture session. | No unsupported command or app crash. Record heat, battery use and capture latency by device.

A08 | Use TalkBack, large text and both orientations. | Primary actions remain identifiable, reachable and usable without overlapping controls.

Seller pilot measures

Alternate the prototype and default camera on the same phone. Compare time to a usable ten-item set, retakes, colour errors and ignored prompts. Proposed targets among 20 sellers are 12 finishing faster, a 20% median time reduction and no increase in colour errors. Track repeat use and willingness to pay separately.

6. Handoff, exclusions and approval

Release package

Owner | Items to hand over

Engineering | Versioned source code, dependency and licence inventory, database schema, build instructions and device configuration list.

Design | Editable six-screen source, navigation prototype, state descriptions, copy and accessibility annotations.

QA | Completed test matrix, paired comparisons, performance logs, known limitations and defect retest results.

Release lead | Signed beta APK, version and checksum, installation guide, signing custodian, upgrade and rollback procedures.

Scope boundaries

Manual ISO and shutter control, HDR, Night and burst capture depend on lens support and device testing. Include them only where the agreed device matrix confirms reliable operation. Basic capture and safe fallback remain mandatory.

This release excludes iOS, video, AI Director, voice coaching, custom model training, cloud backup, accounts, billing, advanced batch editing, marketplace integrations, public app-store launch and paid marketing. It includes local multi-photo export. Camera quality improvements require pilot evidence.

Change and acceptance procedure

Log each change against the relevant requirement. Engineering estimates effort, cost, dependencies and schedule impact. The product owner approves changes in writing before work begins. Treat failures against an agreed requirement as defects.

Block release for unresolved data loss, privacy failures, crashes in core flows or failed mandatory tests. Retest fixes and record any accepted minor issues with owners and dates. The product owner records approval or returns a list of failed test IDs.

Before kickoff, confirm staffing, budget, payment terms if applicable, review deadlines, ownership terms and post-beta support separately. This scope sets no fee or warranty period.

Product owner ____________________     Delivery lead ____________________

Build version _____________________     Approval date __________________