# PresenterHQ roadmap
## Organization-scoped invitation roles
- [x] Apply the role constraint, organization-wide helper branches, inline workspace-read policy and upgrade-only invitation acceptance in one migration.
- [x] Verify requested real-user permissions and unchanged grants/functions/policies; 277/277 tests passed across 22 files, with organization count 1 before and 1 after cleanup.
## Exact public table privileges
- [x] Apply one migration resetting all 25 public tables to the requested grants.
- [x] Verify real-user column restrictions and allowed writes with 29 new tests; correct all eight live-test cleanup routines.
- [x] Full regression suite: 235/235 tests passed across 21 files; organization count was 1 before and 1 after cleanup.
## Workspace media app wiring
- [x] Wire registration, Studio uploads and draft-only signing to workspace media access.
- [x] Add Media page library selection/filtering and verify editor and no-library behavior.
- [x] Add invited-workspace-editor database tests with cleanup; 206 regression tests and signed-in desktop/mobile browser checks passed.

## Cinematic Present mode
- [x] Add backward-compatible hero settings, mode visibility and chapter scenes using existing JSON storage.
- [x] Add creator controls and shared cinematic rendering while preserving Explore and narration.
- [x] Preserve 162 baseline tests (171 total passing), verify saved configuration and responsive browser flows, deliver comparison screenshots.

- [x] Review complete specification and record phased implementation plan.
- [x] Phase 1 public website and illustrative product demonstration.
- [x] Phase 1 accounts and owner-only profiles; email confirmation remains enabled.
- [x] Phase 1 tenant-isolated organizations, separate roles and workspaces.
- [x] Phase 1 real-data dashboard and private presentation metadata management.
- [x] Phase 1 private media and basic brand/profile configuration.
- [x] Phase 1 revocable invitation links, assigned workspace access and security tests.
- [ ] Final legal policies — awaiting legal/retention details.
- [ ] Live confirmation/recovery email click-through verification — awaiting a real test inbox.
- [ ] Commercial launch hardening: rate limits, full mutation auditing, pagination, expanded branding and accessibility audit.

## Phase 2 — presentation creation and viewing
- [x] Extend draft, chapter, revision, template and viewer-access storage without replacing Phase 1.
- [x] Shared validated content-block registry, renderer and visual editors.
- [x] Three-panel Studio, ordering, autosave/conflicts, branding and preview.
- [x] Immutable publication, revision history, public/private player and viewer invitations.
- [x] Enhanced presentation management, three starter templates and shared public demo.
- [x] Functional, direct-access security, Phase 1 regression and desktop/mobile verification; completion report.

## Later phases (intentionally outside the initial foundation)
- [x] Phase 3 Voice, calculators, collaboration and Insights — tested core flows; release limitations in completion report.
- [ ] Phase 4 private BridgeTRUST flagship using the shared platform.
- [ ] Phase 5 subscriptions and commercialization.
- [ ] Phase 6 advanced AI and execution.
- [x] Add confirmed support@bizooma.com public contact.
- [x] Resolve private mobile overflow found in final verification.

## Optional narration (done)
- Per-chapter optional narration audio, captions, private script, transcript, timed reveal/highlight cues, viewer playback controls, and production readiness (content, visuals, interactive, narration, captions).
- Pending: BridgeTRUST 2027 professional narration files (to be uploaded after visual finalization).

## Phase 3 — final acceptance
- [x] Preserve all 134 baseline tests; final suite 151/151 passing across 13 files.
- [x] Six interactive block types, calculator parsing and runtime/database validation checks.
- [x] Fictional 16-chapter/104-block import, 4 calculators, 24 diagrams, 16 scripts and optional placeholders; UI export/reimport.
- [x] Required media-slot checks, assignment/replacement, copy mappings and immutable revision media tests.
- [x] Two-account viewer invitation, preference persistence, separate approval assignment/revocation, feedback and creator reply readback.
- [x] Opt-in revision-bound activity and real Insights readback; completion/session/deduplication database checks.
- [x] Desktop/mobile audio play/pause/seek/speed/end/replay, no-audio hiding, six diagram keyboard modes and roadmap/tabs.
- [x] Basic/deep security review and dependency scan; three expiring-link warnings documented as intentional short-lived access.
- [x] Nine updated technical references, independent JSON Schema sample checks and downloadable archive.
- [ ] Commercial release prerequisites remain outside Phase 3: real test inbox, legal/retention details, physical-device and full accessibility/load reviews.
- Phase 4 remains unstarted. No BridgeTRUST content or paid services added.

## Shared player review refinements
- [x] Accessible player chrome contrast independent of presentation brand colors.
- [x] Chapter descriptions collapsible and collapsed by default.
- [x] Optional unfinished media hidden in clean creator preview, with a preview-only override.
- [x] Stronger chapter progress and previous/next navigation controls.
- [x] 158 regression tests and desktop/mobile player verification; no content, schema or revision changes.

## Shared Studio scrolling fix
- [x] Constrain the three Studio panels to independently scroll below the fixed toolbar.
- [x] Reveal inserted blocks, preserve property-edit scroll position and verify scrolling drag-and-drop.
- [x] Reuse accessible summary contrast without changing stored branding or content.
- [x] Verify a 16-chapter / 20-block browser-only fixture at eight desktop/zoom-equivalent configurations; all 158 existing tests plus four new tests pass.
- [x] Report root cause and actual browser coverage in docs/presenterhq-studio-scrolling-verification.md.
- [ ] macOS Chrome and native browser zoom verification — unavailable in the Linux Chromium test environment.

## Production workflow and client delivery
- [x] Intelligent media matching: filename matches against production lists, batch upload and confirmed batch assignment.
- [x] Narration production dashboard with durations, filters, preview and replacement.
- [x] Visual narration synchronization timeline (mark, edit, delete, preview cues).
- [x] Optional Watch mode with continuous narration, auto-advance controls and interaction pause.
- [x] Optional branded welcome screen configured per presentation.
- [x] Printable presentation export (save as PDF from the browser).
- [x] 192 automated tests passing; BridgeTRUST content untouched.
- [ ] Signed-in browser walkthrough of Watch, welcome and print with real recordings.
