# PresenterHQ Studio scrolling fix — verification report

## Result

The shared Studio now gives chapter navigation, the editing canvas, and the content library/properties their own scrolling areas. The top toolbar remains accessible. Newly inserted and duplicated blocks are brought into view, and editing properties does not reset the canvas scroll position. Chapter summaries reuse the player's contrast-safe interface accent without changing stored branding.

## Root cause

The viewport-height shell clipped overflowing content, but the workspace's implicit grid row retained its automatic content minimum. The central flex column also lacked `min-height: 0`; the chapter list and properties body retained automatic minimum heights. Together these constraints expanded the panels to their content height instead of constraining their scrolling bodies.

In the real signed-in presentation at 1440 × 900, the workspace was 824 pixels high, but its panels grew to approximately 1814 pixels. The canvas had a 1721-pixel client height equal to its scroll height: it had no internal scroll range, and the shell hid its lower content.

After correction, the workspace and panels fit the available 824 pixels. The central canvas had a 731-pixel client height and 1721-pixel scroll height; chapter navigation had a 701-pixel client height and 1723-pixel scroll height. Both became reachable with their own scrollbars/wheel scrolling.

## Changes

- Explicit `minmax(0, 1fr)` workspace grid row and constrained panel overflow.
- Zero minimum heights on the central column, chapter list, and properties body.
- Nonshrinking toolbar, panel headings, tabs, canvas title bar and footer.
- Independent scrolling with contained overscroll and stable scrollbar space.
- Narrow stacked layouts keep a bounded scrolling canvas and vertical chapter list beneath the sticky toolbar.
- Insert/duplicate scrolling runs only for explicitly queued new items, not every property edit.
- Drag-and-drop auto-scrolling is restricted to the relevant chapter or canvas container; existing pointer and keyboard sorting remains available.
- Studio chapter summaries use the same contrast-safe calculation as the player, including chapter branding overrides. Background-image summaries use the existing light foreground over the existing shaded image.
- No schema, server-function, publication, or imported-content changes.

## Actual browser verification

Browser: headless Chromium 158.0.8127.88 on Linux. Verification used the requester's signed-in Studio. The existing presentation has 16 chapters; each chapter was opened and counted without editing its content.

For destructive editing tests, a runtime-schema-validated fictional document was installed only in browser memory, with 16 chapters and 20 blocks in the first chapter. Autosaving was disabled for this isolated fixture and non-read requests were blocked. No customer content was copied into the fixture. A fresh signed-in read confirmed the original presentation document and draft version were identical before and after the tests.

| Desktop size | Zoom-equivalent coverage | Result |
| --- | --- | --- |
| 1440 × 900 | 100%, 125%, 150%, 200% | Passed |
| 1920 × 1080 | 100%, 200% | Passed |
| 1073 × 718 | 100% | Passed |
| 1280 × 800 | 200%, including the stacked layout | Passed |

All eight configurations passed independent wheel scrolling in all three panels, reaching/selecting the bottom image block, opening its properties, accessible toolbar placement, and no page-level horizontal overflow. No browser runtime errors were observed.

Additional interaction results at 1440 × 900:

- All 20 blocks were reached and selected through the central scrolling canvas.
- The lower image caption was edited and rendered back in the canvas.
- Canvas scroll position remained exactly 4995 pixels before and after the property edit.
- Properties-panel scroll position remained unchanged during its edit.
- Move-up and deletion controls changed the intended block, including deletion confirmation.
- Image insertion and duplication automatically revealed the selected new block.
- Pointer dragging auto-scrolled the canvas by 1830 pixels and changed block order.
- Pointer dragging auto-scrolled the chapter list by 981 pixels and changed chapter order.
- Keyboard Space / ArrowDown / Space moved the intended block one position.
- Chapter 16 remained reachable after reordering; adding chapter 17 selected and revealed it.
- A deliberately low-contrast primary `#233B4D` on `#0B1E2D` was replaced for summary text by `#F5F8FC`; the original brand value was not modified.

### Coverage limitation

Chrome on macOS and native browser-menu zoom were **not tested**: this environment provides Linux Chromium only. Zoom-equivalent checks changed the CSS viewport and device-pixel ratio to reproduce the layout dimensions of 125–200% zoom. They do not certify macOS Chrome, native zoom behavior, or physical trackpad scrolling. Those specific checks remain outstanding.

## Automated checks and preservation

- Complete automated suite: **162 passed, 0 failed, 0 skipped**, across 15 files.
- All **158 existing tests** remain passing, including authorization, tenant isolation, immutable revisions, media access, imports, narration and interactive blocks.
- Four new focused tests cover insertion below/above the viewport, preserving visible-item position, and aligning oversized inserted blocks at their start.
- Preview compilation reports `build OK` after the changes.
- Imported BridgeTRUST content and its draft version were read back unchanged after browser testing.
- Existing branding configuration and published revisions were not modified. No database schema changes or new tables were made.

## Remaining verification

Only the requested platform-specific macOS Chrome/native-zoom check is unavailable in this environment; the shared layout and interaction fix is verified in the available signed-in browser.