<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## PresenterHQ architecture
- Platform default privileges grant anon and authenticated ALL on new tables. Every migration that creates a table must first REVOKE ALL ON TABLE ... FROM PUBLIC, anon, authenticated and then grant only what is needed.
- Public marketing lives in SSR content routes; signed-in application pages use the client-only `_authenticated` layout because sessions are browser-owned.
- Query loaders call authenticated server functions for tenant data; database RLS and composite foreign keys are the authorization and tenant-integrity boundary.
- Roles live separately from profiles and are assigned only by constrained database invitation/bootstrap functions, preventing profile-based privilege escalation.
- Organization owners/admins manage and edit all workspaces; creators edit all workspaces and use the organization library; presenters/viewers view all workspaces and published presentations; member grants workspace-row access only, and invitations only upgrade roles, preserving owners. Why: organization invitations must apply organization-wide without elevating workspace-only invitees.
- Use the shared marketing and application modules with centralized CSS semantic tokens; the public illustrative demo must never contain private customer strategy.
- Draft chapters use validated versioned block configurations; Studio, preview, templates and the player share one registry and rendering engine to avoid divergent output.
- Save drafts with an atomic version-checked database function; publication snapshots and pinned media are immutable, with public reads restricted to the explicitly public current revision.
- Private media uses organization-prefixed paths in a restricted storage bucket with short-lived signed viewing URLs.
- Studio uploads use workspace-scoped media paths; draft signing authorizes through `read_draft_asset_paths` so editors can view referenced organization-library assets without browsing that library.
- Narration is optional per chapter (`narration`/`signoff` on chapters): nothing may require audio to save, preview, publish or view; the player renders no audio UI without a resolved narration file. Why: content is finalized before narration is recorded.
- Sync cues only alter block visibility while narration is actively playing; otherwise every block renders normally. Publication strips the private narration script and creator sign-offs from snapshots.

- Additive interactive block types retain schemaVersion 1 and use the existing shared registry/editor/renderer; this preserves historical publication rendering.
- Calculator formulas use jsep with an allowlisted AST interpreter, earlier-output dependencies and finite-result checks; never execute imported code.
- Portable imports use strict local-key validation, fresh IDs and an atomic database import function; private production metadata is excluded from ordinary presentation column grants.
- Private scenario, decision and feedback writes validate current viewer access and revision/block identity in database functions; formal approval additionally requires a separately assigned approver row.
- Engagement and import request budgets use atomic database counters, not per-worker memory; response/analytics storage is isolated from immutable content.

- Portable machine-readable contracts are derived from runtime schemas with per-type media adaptation; cross-field rules remain importer/database checks so documentation cannot invent supported properties.
- Engagement ingestion uses explicit authenticated viewer sessions, ordered event delivery and database-scoped completion checks; anonymous telemetry is disabled because caller-selected session IDs cannot enforce an abuse budget.
- Published players receive the resolved revision ID from the loaded packet even without a historical-revision query; response writes and activity events must bind to the current immutable revision.
- Draft copy operations send fresh identifier mappings to one atomic save function so production requirements follow copied content without mutating revision snapshots.
- Studio's viewport grid uses a zero-minimum row and shrinkable panel bodies; insertion scrolling targets only the owning panel so editing cannot move other panels or the page.
- Cinematic settings live in existing branding JSON (`present`), and block mode/scene fields remain optional; a shared scene planner and block renderer preserve portable contracts, historical revisions and schemaVersion 1 without database changes.
- Filename media matching uses a read-only `match_production_media` database function scoped to editable presentations in one organization; assignment always goes through the existing version-checked `assign_production_asset`, with UI confirmation before replacing assets. Why: one authorization path for draft media.
- Welcome screen settings live in presentation branding JSON (`welcome`), like `present`; Watch mode reuses the shared player/scene renderer and never auto-advances during interaction or on chapters without narration. Narration durations are measured from recordings in the browser, not stored.
- Printing is a client print route rendering static summaries of interactive blocks; it excludes scripts, notes, feedback and approvals and uses browser Save as PDF (no paid service).
- Inline block comments reuse `presentation_feedback` (kind `block`) through `submit_block_comment`, gated by `branding.review.blockComments` in the published snapshot, with the chapter derived from that snapshot. Why: one privacy model and rate limit for all viewer feedback.
