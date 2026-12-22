# Six-Screen Design Specification (`DESIGN.md`)

Derived from `ux0.png` (`S01–S03`) and `ux3.png` (`S04–S06`), engineered for **360 dp portrait first** with adaptive **landscape** side-rail layout.

## Palette & Contrast
| Token | Hex | Role | Contrast Check |
| --- | --- | --- | --- |
| Background (Canvas) | `#0E2427` | Dark camera surround | Primary white text `#FFFFFF`: **15.8:1** |
| Surface | `#142F33` | Cards, dialogs, sheets | Secondary text `#C7D6D8`: **9.9:1** |
| Surface Raised | `#19393E` | Active set/control background | White text: **12.5:1** |
| Primary Accent (Mint) | `#98F0CE` | Full-width primary pill CTAs | Dark text `#0A221D`: **12.4:1** |
| Mint Guidance Text | `#7EE3BE` | Active tip, `1×`, `Match the outline` | On `#0E2427`: **10.7:1** |
| Shutter Fill | `#FFFFFF` | High-contrast circular shutter button | Outer ring `#FFFFFF` + `#0E2427` gap |
| Warning Surface / Text | `#3D2E14` / `#F7D488` | Non-blocking review/export notice | **7.8:1** |
| Danger Surface / Text | `#3D1D22` / `#F5A3AE` | Error & delete confirmation | **6.9:1** |

## Typography & Accessibility
- Display / Headers: `Plus Jakarta Sans` (Compose: clean sans medium/semibold)
- Body / Controls: `DM Sans`
- Monospace (Engine Lab / source viewer only): `JetBrains Mono` with `tabular-nums`
- **Minimum touch target:** `>= 48 dp` on all interactive buttons, mode tabs, thumbnails, and footer links.
- **No colour-only signaling:** Active mode (`Auto`, `Guided`, `Match`) combines bold weight, pure white text, AND a `2 dp` mint underline indicator.
- **TalkBack / Screen Readers:** Every control has explicit `contentDescription`; `aria-live="polite"` / `liveRegion = Polite` announces meaningful tip/state changes only (never per-frame chatter).
- **Large Text (`fontScale >= 1.3–2.0`):** Flexible height containers avoid fixed heights around text labels and prevent clipping or overlap.

## Edge, Busy, Empty & Error States
- **Permission denied / permanently denied:** Non-looping inline explanation with `Retry` (if rationale allowed) and `Open Settings` deep link.
- **Camera unavailable (in use by another app):** `"Camera unavailable. Close the other app and try again."` + `Retry` button.
- **Low storage / write error:** `"Photo could not be saved. Free up space and try again."` Previous originals stay untouched.
- **Empty Photo Set:** Clear empty state message pointing back to camera capture; `"Save copies"` disabled when `0` selected.
- **Missing Reference in Match:** Clears guide immediately and falls back to `Auto` with clear message.
- **Landscape orientation:** Controls dock into a right-hand vertical rail (`176 dp`) keeping the camera preview completely unobstructed.
- **System Back behaviour:**
  - `Review` -> returns to active set / preview without discarding saved work.
  - `Photo set` -> restores live preview.
  - `Live preview` -> closes camera cleanly and retains saved work.
