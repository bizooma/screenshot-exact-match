# PresenterHQ Phase 3 — Portable Import and Audience Engagement

## Confirmed starting point
- Reviewed the revised specification, current editors/player, source migrations and all eight named live database functions.
- Re-ran the existing suite: **69/69 tests passed across seven files** on December 2, 2026. This is a baseline, not Phase 3 verification.
- Preserve all Phase 1/2 features, tenant isolation, immutable revisions, media pinning, and optional narration.
- Custom shared request limiting was approved for imports, feedback and analytics.

## Ordered implementation
Complete and test each group before advancing; do not report Phase 3 complete until all acceptance gates pass.

### 1–2. Interactive registry and calculators
- Add exactly `calculator`, `diagram`, `initiative_selector`, `roadmap`, `tabs`, and `feedback` to the shared types, defaults, runtime/database validation, Studio editors and renderer. Preserve the original 15 identifiers and configurations.
- Build a visual calculator editor for inputs, constraints, outputs, formulas, presets, formatting and live result testing. Provide viewer reset, copy, named scenario saving when enabled, and own-scenario review.
- Implement all five specified presets and assert the exact financial/content results. Label modeled outcomes as illustrative; never call remaining revenue net profit.
- Validate arithmetic/functions and dependencies, undefined variables, cycles, expression complexity, division by zero and nonfinite results. Percentage input 30 means 30%; formulas explicitly divide by 100.

### 3–5. Portable import/export and production assets
- Implement `presenterhq.portable` version `1.0.0`, with separate content/block versions, strict envelope/configuration validation, local keys, fresh UUIDs, cue rewrites and sign-offs reset to false.
- Add Import Presentation: file upload or pasted JSON, editable destination workspace, no-write validation report, warnings/errors with JSON paths, confirmation, import history and opening the new private draft.
- Create presentation, chapters, placeholders, production notes and import/audit records atomically. Never import ownership, permissions, approvals or viewer data; never auto-publish.
- Export authorized current drafts, selected revisions and reusable templates into the same format. Exclude credentials, paths, signed URLs, permissions, feedback, analytics and approval history; published-only exports exclude private metadata/scripts.
- Persist media manifests and exact usage mappings, including branding and nested item properties. Support uploading/selecting authorized assets, assignment, replacement, usage review and production status.
- Make mappings survive duplication/reordering and remove obsolete usages on deletion. Preserve independent copies without sharing mutable production metadata.
- Required unresolved media blocks publication with location-specific messages. Optional unresolved image/video elements may be explicitly omitted from a snapshot; reconcile affected cues while preserving essential text, interactive content and drafts.

### 6. Diagrams, roadmaps and tabs
- Finish safe, selectable diagrams for ecosystem, flow, hierarchy, cycle, journey and Venn modes, with detail panels, keyboard navigation and text alternatives.
- Include the nine-pillar ecosystem, six-step process and six-stage journey examples using the same diagram configuration.
- Add selectable roadmap periods with initiatives/milestones and accessible tabs with simple structured content and authorized images. No arbitrary nested block trees or advanced task management.

### 7–8. Decisions, approvals and feedback
- Persist initiative preferences with revision/block/item/viewer identity and decision history. Keep formal approvals separate, requiring creator-assigned permission checked at the database boundary; no spending authorization or electronic-signature claims.
- Add creator decision summaries and export.
- Add authenticated authorized viewer feedback at presentation/chapter/block/initiative level, own-submission review, creator replies, resolve/reopen, filters and summary export.
- Keep responses private, even for publicly readable presentations; revocation removes new access.

### 9. Insights
- Record actual validated revision-bound opens, chapter/presentation completion, narration, interactive usage, saved scenarios, decisions, feedback and CTA events.
- Add organization/presentation-isolated reports for sessions, identifiable authenticated viewers, engagement, completion and interaction counts, with honest empty states.
- Define engaged time as foreground viewing activity, not elapsed tab lifetime. Completion requires explicit qualifying progress rather than merely opening the final chapter; document exact rules in the final guide.
- Disclose tracking, exclude confidential input/comment values, deduplicate retries and apply the approved persistent limiter. No third-party tracking.

### 10–11. Narration and readiness
- Reuse existing audio uploads, scripts, transcripts, controls and reveal/highlight cues. Verify a real nonconfidential recording through authorized private storage on desktop/mobile.
- Test play/pause/seek/replay/speed/transcript, backward seeking, chapter changes, cues, URL expiry and authorized renewal.
- Extend current readiness with script/recording/captions/cues, editorial review and imported assets. Add narration-not-required and private voice/storyboard/editorial notes; audio never blocks any presentation or interaction flow.

### 12–13. Verification and final contract
- Re-run all existing tests plus new arithmetic, block, import/export, rollback, limits, media-mapping, revision, permissions, decision, feedback, analytics and narration tests.
- Test direct server/database attacks across two independent organizations, including ownership injection, malicious expressions, foreign assets, approval forgery and revoked access.
- Verify real signed-in creator/viewer flows, all 21 blocks, desktop/mobile layouts and keyboard operation. Import the fictional all-block sample, assign media, publish, export and re-import independently.
- Produce the nine requested Phase 3 files in `docs`, update technical/database references, and provide downloadable documentation plus the tested sample. Generate the canonical JSON Schema from the actual implemented validators and document additional cross-field rules.
- Report actual automated/browser/security results, known limitations, and carried-forward launch items; never label an untested flow verified.

## Technical approach
- Keep TanStack Start/React and the existing authenticated layout, bearer middleware, shared registry, `BlockView`, `ChapterCanvas` and Studio. Add focused modules rather than competing engines.
- Keep content and block schema version 1 for additive block types if compatibility tests confirm it; use explicit version dispatch if a breaking change proves necessary. Never rewrite historical snapshots.
- Use a proven expression parser with an allowlisted AST interpreter; no `eval`, `Function`, arbitrary property access or executable imported markup. Mirror configuration validation at the database boundary.
- Initial portable limits: 2,000,000 UTF-8 bytes, 100 chapters, 100 blocks/chapter and 1,000 total blocks; retain existing text/narration limits. Start calculators at 20 inputs/20 outputs, 500 characters/100 AST nodes per formula; diagrams at 50 nodes/100 edges. Document and test every limit.
- Add only necessary storage for placeholder mappings, production notes, import history, private scenarios, decisions/approval permissions, feedback/replies and viewer sessions/events. Use additive migrations, explicit grants, RLS, composite tenant relationships and indexed access paths.
- Extend existing save/read/publish/asset functions only where required, preserving optimistic draft versions and immutable media references. New internal endpoints use authenticated server functions; public analytics ingestion, if needed, exposes no private reads and validates public current-revision access.
- Implement approved rate limiting with atomic database-backed counters rather than per-worker memory; protect counter writes and define tested, configurable operation budgets before enabling endpoints. Existing signed media links remain usable until expiry; revocation prevents new signatures.

## Exclusions and carried-forward limitations
- No Stripe, paid/native AI generation, external voice generation, media-bundle downloads, advanced project management, Phase 4 or BridgeTRUST presentation content.
- Existing real-inbox confirmation/recovery verification and finalized legal/retention policies still need user-supplied details. Carry forward commercial launch auditing, pagination, cleanup and accessibility items without claiming they are resolved.
