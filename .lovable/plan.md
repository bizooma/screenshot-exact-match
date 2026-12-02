# PresenterHQ implementation plan

## Phase 1 — Foundation
- Build the public website with navy/teal branding, product demonstration, capabilities, use cases, provisional pricing and supporting pages.
- Enable Lovable Cloud; implement verified email sign-up, sign-in, recovery, logout and owner-only account profiles after confirmation.
- Create organizations, separate organization roles/memberships, workspaces and workspace memberships, private presentations, private media, invitations and audit records only as needed.
- Enforce tenant relationships with composite keys, database membership checks and least-privilege RLS. Privileged roles cannot be assigned through profiles.
- Build the real-data dashboard, organization/workspace management, basic private presentation management, media upload and branding settings.
- Verify account flows, persistence, role checks and two-organization isolation before declaring Phase 1 complete.

## Later phases
2. Studio and player: chapter/block registry, ordering, editing, immutable published revisions and responsive viewing.
3. Voice and interactivity: uploaded narration, captions, cues, calculators, feedback and disclosed engagement analytics.
4. Private BridgeTRUST flagship: sixteen approved chapters through the same reusable architecture; no fabricated results or media.
5. Commercialization: configurable entitlements and Stripe only after the core works.
6. Advanced AI and execution: grounded AI, initiatives, white-label and custom domains behind feature flags.

## Technical approach
Public routes remain SSR-indexable; authenticated application routes use the managed client-only layout. Authenticated reads use protected server functions and Query loaders. Storage remains private and organization-scoped. No paid AI or payment integration in Phase 1.
