# Cinematic Present mode — verification

## Delivered
- Explore retains the existing scrollable document experience. Blocks without new settings remain visible in both modes.
- Present uses a viewport-sized cinematic hero followed by navigable content scenes. Unconfigured chapters automatically receive a hero and one scene per visible block. Explicit scene numbers group blocks in ascending order, preserving block order within each group.
- Creators can set left/center composition, a 0–100% background overlay, headline, eyebrow, tagline, footer credit, and visibility of logo, title, subtitle, summary and supporting content.
- Existing chapter background images and logos are reused. Legacy hero image blocks can supply the background when no chapter background is assigned.
- Block properties offer Explore only, Present only or both; optional scene numbers group supporting content.
- A scene selector and previous/next controls keep all enabled information accessible without audio. Large individual blocks/groups retain an internal scroll area to avoid clipping on small screens.
- Shared block rendering preserves calculators, diagrams and other interactive tools. Scene changes retain mounted block state within the chapter.
- Optional narration remains chapter-scoped. Active cues may move to their block's scene; pausing removes cue visibility effects. Manual navigation never requires narration. Reduced-motion disables scene arrival animation.

## Compatibility and data protection
No database schema changes, new tables, customer-content edits, or published-revision rewrites.
Chapter cinematic settings are optional `branding.present` properties in existing branding JSON; `viewingMode` and `scene` are optional block fields in existing block JSON. Content schemaVersion remains 1 and portable formatVersion remains 1.0.0. Runtime and derived portable JSON schemas accept the new fields; portable export/reimport preserves them with fresh content identifiers.

## Actual verification results
- Complete automated suite: **171 passed; 0 failed; 0 skipped; 16 files**, retaining all 162 baseline tests plus nine added tests.
- Added direct-database test saves cinematic settings and scene groups, reads them back, publishes a new private revision and proves the previous immutable revision remains unchanged.
- Signed-in browser flow created a temporary fictional Northstar presentation through the actual UI, saved chapter settings and a background image, added Explore-only reference text and a shared calculator, reloaded the draft preview and read back the saved composition and filters.
- Calculator inputs remain editable in Present and retain their value after switching to the hero and back.
- Browser screenshots cover Explore and Present at **1440×900 desktop, 820×1180 tablet and 390×844 mobile**. No horizontal document overflow or page errors were observed in the completed responsive checks.
- Separate browser-only fictional fixture verified centered composition, actual four-second WAV playback, cue-driven scene selection and highlight, pause reset, transcript, no-audio chapter hiding and backward navigation to the previous chapter's final scene.
- Reduced-motion computed animation name is `none`.
- Anonymous fictional public demo switches successfully between Explore and cinematic Present.
- Temporary saved presentation and uploaded fictional media were deleted after verification. Imported customer content was never edited.
- Final preview diagnostic: **build OK**.

## Screenshot collection
Delivered screenshots contain only fictional Northstar content:
- Explore desktop and cinematic Present desktop.
- Explore mobile and cinematic Present mobile.
- Centered composition with optional narration controls.

## Bounds of verification
Browsers tested were Linux headless Chromium, not physical tablets/phones, Safari, or Chrome on macOS. Very dense custom groups can scroll internally rather than shrinking text or clipping content. Automated backward-compatibility tests preserve content and publication behavior; this is not a full accessibility certification. Low-overlay settings over very bright photography should still be reviewed by creators despite the fixed light foreground and text shadow. No paid services or unrelated features were introduced.