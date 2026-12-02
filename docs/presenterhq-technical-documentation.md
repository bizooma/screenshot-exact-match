# PresenterHQ — Phase 2 Technical Documentation

Version: Phase 2 (content schemaVersion 1) · Generated 2 December 2026 from the running implementation.
Contains no credentials, tokens, signed URLs, private storage paths or customer data. All identifiers and content in examples are fictional.

**Authoritative sources in the codebase**
- `src/lib/presenterhq/studio-schema.ts` — Zod runtime validation for the document, chapters, blocks, branding and narration.
- `src/lib/presenterhq/block-registry.ts` — block names and defaults.
- `src/lib/presenterhq/readiness.ts` — production readiness and sync-cue logic.
- Database functions in `drizzle/migrations/` — server-side validation, save, publish.

Companion files in `/docs`: completion report, schema SQL, block registry JSON, block types TS, derived JSON Schema, sample presentation, published revision example, import proposal.

---

## 1. Application architecture

```text
Browser (React 19 + TanStack Router/Start, SSR on Cloudflare Workers)
 ├─ Public SSR routes: marketing pages, /p/$presentationId (public published revision)
 ├─ Client-only signed-in area (_authenticated): /app/*, /studio/$id, /preview/$id, /view/$id
 │     └─ TanStack Query loaders → authenticated server functions (createServerFn + auth middleware)
 └─ Shared presentation engine: studio-schema → block-registry → ChapterCanvas/BlockView → Studio, preview, player, demo
Lovable Cloud
 ├─ Postgres with row-level security on every table, composite tenant foreign keys
 ├─ SECURITY DEFINER functions for save / publish / read / invitations (single authorization boundary)
 └─ Private storage bucket "presenterhq-media" (org-prefixed paths, short-lived signed URLs)
```

**Reusable components**

| Component | Purpose |
|---|---|
| `src/components/presentation/content-renderer.tsx` | `BlockView`, `ChapterCanvas`, `AssetImage` and `presentationStyle`; the media and sync contexts. |
| `src/components/presentation/presentation-player.tsx` | Shared viewer with Explore and Present modes, outline, keyboard navigation, full screen, progress and narration. |
| `src/components/presentation/studio.tsx` | Editor shell with outline, canvas, properties tabs, autosave, undo/redo, history, publishing and viewers. |
| `src/components/presentation/block-editor.tsx` | Per-type property editors. |
| `src/components/presentation/branding-editor.tsx` | Branding editor. |
| `src/components/presentation/media-picker.tsx` | Upload or choose media. |
| `src/components/presentation/narration-editor.tsx` | Narration settings and cue editor. |
| `src/components/presentation/narration-player.tsx` | Audio controls, captions and transcript. |
| `src/components/presentation/readiness-panel.tsx` | Readiness indicator and panel. |
| `src/components/presentation/use-presentation-media.ts` | Batched signed-URL fetching. |
| `src/lib/presenterhq/studio.functions.ts` | Server functions: studio packet, save, publish, unpublish, invite, revoke, private and public media URLs. |
| `src/lib/presenterhq/templates.ts` | Starter template documents. |

## 2. Database schema

The live schema below was read from the database. The full DDL and policies are in `presenterhq-database-schema.sql`.

### 2.1 Relationships

```text
organizations 1─* workspaces 1─* presentations 1─* presentation_chapters (position-ordered, blocks jsonb, narration jsonb, signoff jsonb)
organizations 1─* user_roles (owner|admin|creator|presenter|viewer)   workspaces 1─* workspace_members
presentations 1─* presentation_revisions (immutable snapshot jsonb, revision_number)   presentations.published_revision_id → current revision
presentation_revisions 1─* presentation_media_references *─1 media_assets (pinning)
organizations 1─* media_assets (storage_path must start with organization_id)
presentations 1─* presentation_memberships (private viewer invitations)
presentation_templates (global starter content)
```

**Composite tenant keys**
- Chapters, revisions and memberships reference `(organization_id, presentation_id)` on `presentations(organization_id, id)`.
- Presentations reference `(organization_id, workspace_id)` on `workspaces`.

A child row can therefore never point at another organization's parent.

**Where content lives**
- Content blocks are not a separate table. They are stored in `presentation_chapters.blocks`, a JSON array validated by the application and by `validate_presentation_document`.
- Presentation branding is stored in `presentations.branding`, chapter branding in `presentation_chapters.branding`, and organization defaults in `organizations.branding`.
- Narration is stored in `presentation_chapters.narration`.

### 2.2 Columns (live)

#### `audit_logs`

| Column | Type | Required | Default |
|---|---|---|---|
| id | uuid | yes | `gen_random_uuid()` |
| organization_id | uuid | yes |  |
| user_id | uuid | yes |  |
| action | text | yes |  |
| resource_id | uuid | no |  |
| created_at | timestamp with time zone | yes | `now()` |

#### `invitations`

| Column | Type | Required | Default |
|---|---|---|---|
| id | uuid | yes | `gen_random_uuid()` |
| organization_id | uuid | yes |  |
| workspace_id | uuid | no |  |
| invited_email | text | yes |  |
| assigned_role | text | yes |  |
| token_hash | text | yes |  |
| expires_at | timestamp with time zone | yes | `(now() + '7 days'::interval)` |
| accepted_at | timestamp with time zone | no |  |
| revoked_at | timestamp with time zone | no |  |
| created_at | timestamp with time zone | yes | `now()` |

#### `media_assets`

| Column | Type | Required | Default |
|---|---|---|---|
| id | uuid | yes | `gen_random_uuid()` |
| organization_id | uuid | yes |  |
| uploaded_by | uuid | yes |  |
| filename | text | yes |  |
| storage_path | text | yes |  |
| mime_type | text | yes |  |
| file_size | bigint | yes |  |
| asset_type | text | yes |  |
| created_at | timestamp with time zone | yes | `now()` |

#### `organizations`

| Column | Type | Required | Default |
|---|---|---|---|
| id | uuid | yes | `gen_random_uuid()` |
| name | text | yes |  |
| slug | text | yes |  |
| branding | jsonb | yes | `'{}'::jsonb` |
| created_at | timestamp with time zone | yes | `now()` |
| updated_at | timestamp with time zone | yes | `now()` |

#### `presentation_chapters`

| Column | Type | Required | Default |
|---|---|---|---|
| id | uuid | yes |  |
| organization_id | uuid | yes |  |
| presentation_id | uuid | yes |  |
| position | integer | yes |  |
| title | text | yes |  |
| subtitle | text | yes | `''::text` |
| summary | text | yes | `''::text` |
| layout | text | yes | `'editorial'::text` |
| hidden | boolean | yes | `false` |
| branding | jsonb | yes | `'{}'::jsonb` |
| background_asset_id | uuid | no |  |
| thumbnail_asset_id | uuid | no |  |
| blocks | jsonb | yes | `'[]'::jsonb` |
| created_at | timestamp with time zone | yes | `now()` |
| updated_at | timestamp with time zone | yes | `now()` |
| narration | jsonb | yes | `'{}'::jsonb` |
| signoff | jsonb | yes | `'{}'::jsonb` |

#### `presentation_media_references`

| Column | Type | Required | Default |
|---|---|---|---|
| revision_id | uuid | yes |  |
| asset_id | uuid | yes |  |

#### `presentation_memberships`

| Column | Type | Required | Default |
|---|---|---|---|
| id | uuid | yes | `gen_random_uuid()` |
| organization_id | uuid | yes |  |
| presentation_id | uuid | yes |  |
| invited_email | text | yes |  |
| user_id | uuid | no |  |
| token_hash | text | yes |  |
| expires_at | timestamp with time zone | yes | `(now() + '7 days'::interval)` |
| accepted_at | timestamp with time zone | no |  |
| revoked_at | timestamp with time zone | no |  |
| created_at | timestamp with time zone | yes | `now()` |

#### `presentation_revisions`

| Column | Type | Required | Default |
|---|---|---|---|
| id | uuid | yes | `gen_random_uuid()` |
| organization_id | uuid | yes |  |
| presentation_id | uuid | yes |  |
| revision_number | integer | yes |  |
| snapshot | jsonb | yes |  |
| published_by | uuid | yes |  |
| published_at | timestamp with time zone | yes | `now()` |

#### `presentation_templates`

| Column | Type | Required | Default |
|---|---|---|---|
| id | text | yes |  |
| name | text | yes |  |
| description | text | yes |  |
| presentation_type | text | yes |  |
| content | jsonb | yes | `'{}'::jsonb` |
| schema_version | integer | yes | `1` |

#### `presentations`

| Column | Type | Required | Default |
|---|---|---|---|
| id | uuid | yes | `gen_random_uuid()` |
| organization_id | uuid | yes |  |
| workspace_id | uuid | yes |  |
| owner_id | uuid | yes |  |
| title | text | yes |  |
| subtitle | text | yes | `''::text` |
| description | text | yes | `''::text` |
| presentation_type | text | yes | `'custom'::text` |
| status | text | yes | `'draft'::text` |
| visibility | text | yes | `'private'::text` |
| created_at | timestamp with time zone | yes | `now()` |
| updated_at | timestamp with time zone | yes | `now()` |
| draft_version | integer | yes | `0` |
| branding | jsonb | yes | `'{}'::jsonb` |
| cover_asset_id | uuid | no |  |
| published_revision_id | uuid | no |  |
| publication_visibility | text | yes | `'private'::text` |

#### `profiles`

| Column | Type | Required | Default |
|---|---|---|---|
| id | uuid | yes |  |
| full_name | text | yes | `''::text` |
| avatar_url | text | no |  |
| created_at | timestamp with time zone | yes | `now()` |
| updated_at | timestamp with time zone | yes | `now()` |

#### `subscription_plans`

| Column | Type | Required | Default |
|---|---|---|---|
| id | uuid | yes | `gen_random_uuid()` |
| name | text | yes |  |
| slug | text | yes |  |
| monthly_price | numeric | yes |  |
| presentation_limit | integer | yes |  |
| workspace_limit | integer | yes |  |
| provisional | boolean | yes | `true` |

#### `user_roles`

| Column | Type | Required | Default |
|---|---|---|---|
| id | uuid | yes | `gen_random_uuid()` |
| user_id | uuid | yes |  |
| organization_id | uuid | yes |  |
| role | text | yes |  |
| created_at | timestamp with time zone | yes | `now()` |

#### `workspace_members`

| Column | Type | Required | Default |
|---|---|---|---|
| id | uuid | yes | `gen_random_uuid()` |
| organization_id | uuid | yes |  |
| workspace_id | uuid | yes |  |
| user_id | uuid | yes |  |
| role | text | yes |  |
| created_at | timestamp with time zone | yes | `now()` |

#### `workspaces`

| Column | Type | Required | Default |
|---|---|---|---|
| id | uuid | yes | `gen_random_uuid()` |
| organization_id | uuid | yes |  |
| name | text | yes |  |
| description | text | yes | `''::text` |
| created_at | timestamp with time zone | yes | `now()` |
| updated_at | timestamp with time zone | yes | `now()` |

### 2.3 Constraints (live)

| Table | Constraint | Definition |
|---|---|---|
| audit_logs | audit_logs_organization_id_fkey | `FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE` |
| audit_logs | audit_logs_pkey | `PRIMARY KEY (id)` |
| invitations | invitations_assigned_role_check | `CHECK ((assigned_role = ANY (ARRAY['admin'::text, 'creator'::text, 'presenter'::text, 'viewer'::text])))` |
| invitations | invitations_organization_id_fkey | `FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE` |
| invitations | invitations_organization_id_workspace_id_fkey | `FOREIGN KEY (organization_id, workspace_id) REFERENCES workspaces(organization_id, id) ON DELETE CASCADE` |
| invitations | invitations_pkey | `PRIMARY KEY (id)` |
| invitations | invitations_token_hash_key | `UNIQUE (token_hash)` |
| media_assets | media_assets_check | `CHECK ((split_part(storage_path, '/'::text, 1) = (organization_id)::text))` |
| media_assets | media_assets_file_size_check | `CHECK (((file_size > 0) AND (file_size <= 52428800)))` |
| media_assets | media_assets_organization_id_fkey | `FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE` |
| media_assets | media_assets_pkey | `PRIMARY KEY (id)` |
| media_assets | media_assets_storage_path_key | `UNIQUE (storage_path)` |
| organizations | organizations_name_check | `CHECK (((length(name) >= 1) AND (length(name) <= 120)))` |
| organizations | organizations_pkey | `PRIMARY KEY (id)` |
| organizations | organizations_slug_key | `UNIQUE (slug)` |
| presentation_chapters | presentation_chapters_background_asset_id_fkey | `FOREIGN KEY (background_asset_id) REFERENCES media_assets(id) ON DELETE RESTRICT` |
| presentation_chapters | presentation_chapters_blocks_check | `CHECK ((jsonb_typeof(blocks) = 'array'::text))` |
| presentation_chapters | presentation_chapters_organization_id_presentation_id_fkey | `FOREIGN KEY (organization_id, presentation_id) REFERENCES presentations(organization_id, id) ON DELETE CASCADE` |
| presentation_chapters | presentation_chapters_pkey | `PRIMARY KEY (id)` |
| presentation_chapters | presentation_chapters_position_check | `CHECK (("position" >= 0))` |
| presentation_chapters | presentation_chapters_presentation_id_position_key | `UNIQUE (presentation_id, "position") DEFERRABLE INITIALLY DEFERRED` |
| presentation_chapters | presentation_chapters_thumbnail_asset_id_fkey | `FOREIGN KEY (thumbnail_asset_id) REFERENCES media_assets(id) ON DELETE RESTRICT` |
| presentation_media_references | presentation_media_references_asset_id_fkey | `FOREIGN KEY (asset_id) REFERENCES media_assets(id) ON DELETE RESTRICT` |
| presentation_media_references | presentation_media_references_pkey | `PRIMARY KEY (revision_id, asset_id)` |
| presentation_media_references | presentation_media_references_revision_id_fkey | `FOREIGN KEY (revision_id) REFERENCES presentation_revisions(id) ON DELETE CASCADE` |
| presentation_memberships | presentation_memberships_organization_id_presentation_id_fkey | `FOREIGN KEY (organization_id, presentation_id) REFERENCES presentations(organization_id, id) ON DELETE CASCADE` |
| presentation_memberships | presentation_memberships_pkey | `PRIMARY KEY (id)` |
| presentation_memberships | presentation_memberships_token_hash_key | `UNIQUE (token_hash)` |
| presentation_revisions | presentation_revisions_organization_id_presentation_id_fkey | `FOREIGN KEY (organization_id, presentation_id) REFERENCES presentations(organization_id, id) ON DELETE CASCADE` |
| presentation_revisions | presentation_revisions_pkey | `PRIMARY KEY (id)` |
| presentation_revisions | presentation_revisions_presentation_id_id_key | `UNIQUE (presentation_id, id)` |
| presentation_revisions | presentation_revisions_presentation_id_revision_number_key | `UNIQUE (presentation_id, revision_number)` |
| presentation_templates | presentation_templates_pkey | `PRIMARY KEY (id)` |
| presentations | current_revision_parent | `FOREIGN KEY (id, published_revision_id) REFERENCES presentation_revisions(presentation_id, id) DEFERRABLE INITIALLY DEFERRED` |
| presentations | presentations_cover_asset_id_fkey | `FOREIGN KEY (cover_asset_id) REFERENCES media_assets(id) ON DELETE RESTRICT` |
| presentations | presentations_organization_id_id_key | `UNIQUE (organization_id, id)` |
| presentations | presentations_organization_id_workspace_id_fkey | `FOREIGN KEY (organization_id, workspace_id) REFERENCES workspaces(organization_id, id) ON DELETE CASCADE` |
| presentations | presentations_pkey | `PRIMARY KEY (id)` |
| presentations | presentations_publication_visibility_check | `CHECK ((publication_visibility = ANY (ARRAY['private'::text, 'public'::text])))` |
| presentations | presentations_status_check | `CHECK ((status = ANY (ARRAY['draft'::text, 'in_review'::text, 'archived'::text])))` |
| presentations | presentations_title_check | `CHECK (((length(title) >= 1) AND (length(title) <= 200)))` |
| presentations | presentations_visibility_check | `CHECK ((visibility = 'private'::text))` |
| profiles | profiles_id_fkey | `FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE` |
| profiles | profiles_pkey | `PRIMARY KEY (id)` |
| subscription_plans | subscription_plans_monthly_price_check | `CHECK ((monthly_price >= (0)::numeric))` |
| subscription_plans | subscription_plans_pkey | `PRIMARY KEY (id)` |
| subscription_plans | subscription_plans_slug_key | `UNIQUE (slug)` |
| user_roles | user_roles_organization_id_fkey | `FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE` |
| user_roles | user_roles_organization_id_user_id_key | `UNIQUE (organization_id, user_id)` |
| user_roles | user_roles_pkey | `PRIMARY KEY (id)` |
| user_roles | user_roles_role_check | `CHECK ((role = ANY (ARRAY['owner'::text, 'admin'::text, 'creator'::text, 'presenter'::text, 'viewer'::text])))` |
| user_roles | user_roles_user_id_fkey | `FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE` |
| workspace_members | workspace_members_organization_id_user_id_fkey | `FOREIGN KEY (organization_id, user_id) REFERENCES user_roles(organization_id, user_id) ON DELETE CASCADE` |
| workspace_members | workspace_members_organization_id_workspace_id_fkey | `FOREIGN KEY (organization_id, workspace_id) REFERENCES workspaces(organization_id, id) ON DELETE CASCADE` |
| workspace_members | workspace_members_pkey | `PRIMARY KEY (id)` |
| workspace_members | workspace_members_role_check | `CHECK ((role = ANY (ARRAY['editor'::text, 'presenter'::text, 'viewer'::text])))` |
| workspace_members | workspace_members_workspace_id_user_id_key | `UNIQUE (workspace_id, user_id)` |
| workspaces | workspaces_name_check | `CHECK (((length(name) >= 1) AND (length(name) <= 120)))` |
| workspaces | workspaces_organization_id_fkey | `FOREIGN KEY (organization_id) REFERENCES organizations(id) ON DELETE CASCADE` |
| workspaces | workspaces_organization_id_id_key | `UNIQUE (organization_id, id)` |
| workspaces] | workspaces_pkey | `PRIMARY KEY (id)` |

## 3. Content block registry (15 types)

**Common block envelope (all types)**

| Property | Required | Values | Default |
|---|---|---|---|
| `id` | yes | uuid, unique across the entire document (chapters and blocks share one identifier space) | — |
| `type` | yes | one of the 15 identifiers | — |
| `schemaVersion` | yes | `1` | — |
| `hidden` | no | boolean. Hidden blocks are kept in drafts and removed from published snapshots. | `false` |
| `column` | no | `null`, `0`, `1` or `2`. Grid column in `dashboard`, `split` and `comparison` layouts (2 columns) and `custom` (3 columns). Ignored in other layouts and on phones. | `null` |
| `style.tone` | no | `default`, `primary`, `secondary`, `accent`, `muted` | `default` |
| `style.alignment` | no | `left`, `center`, `right` | `left` |
| `style.fontSize` | no | `small`, `normal`, `large` | `normal` |
| `config` | yes | type-specific object (below) | registry defaults |

**General rules**
- Text fields allow up to 20,000 characters.
- Each chapter holds at most 100 blocks.
- The database rejects unknown block types and nested layouts (`columns` items containing `type`, `blocks` or `items`).
- Any `url` in a block config must be http/https with no embedded credentials.
- **Nested layouts are not supported.** `columns` and `card_grid` hold plain text items, not blocks.
- In Phase 2, Studio and the player read the `config` fields listed below. Do not add other keys.

### `heading` — Heading

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `text` | required | `{"type": "string", "maxLength": 20000}` |
| `level` | required | `{"type": "string", "enum": ["h1", "h2", "h3", "h4"]}` |

- **Defaults when added in Studio:** `{"text": "A clear idea, beautifully told.", "level": "h2"}`
- **Validation:** Field types and lengths as above (text fields ≤ 20,000 characters).
- **Media:** none
- **Layout:** Any chapter layout.

```json
{
  "id": "00000000-0000-4000-8000-000000000010",
  "type": "heading",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "text": "A clear idea, beautifully told.",
    "level": "h2"
  }
}
```
### `rich_text` — Rich text

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `text` | required | `{"type": "string", "maxLength": 20000}` |

- **Defaults when added in Studio:** `{"text": "Start with your story. Make the important ideas **stand out**."}`
- **Validation:** Markdown (GitHub-flavoured). Raw HTML is ignored; links must be http/https.
- **Media:** none
- **Layout:** Any.

```json
{
  "id": "00000000-0000-4000-8000-000000000011",
  "type": "rich_text",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "text": "Start with your story. Make the important ideas **stand out**."
  }
}
```
### `image` — Image

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `assetId` | required | `{"anyOf": [{"type": "string", "format": "uuid", "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-00000` |
| `alt` | required | `{"type": "string", "maxLength": 20000}` |
| `caption` | required | `{"type": "string", "maxLength": 20000}` |
| `aspect` | required | `{"type": "string", "enum": ["auto", "wide", "square", "portrait"]}` |
| `fit` | required | `{"type": "string", "enum": ["cover", "contain"]}` |
| `url` | optional | `{"type": "string", "maxLength": 2000}` |

- **Defaults when added in Studio:** `{"assetId": "11111111-1111-4111-8111-111111111111", "alt": "Illustrative skyline", "caption": "", "aspect": "wide", "fit": "cover"}`
- **Validation:** Publishing requires assetId (an uploaded organization image) and non-empty alt text. 'url' is accepted by the editor schema but publishing still requires assetId.
- **Media:** assetId → media_assets.id (asset_type image: PNG, JPEG, WebP). On a 'hero' layout chapter the first image block is also used as the chapter background.
- **Layout:** Any.

```json
{
  "id": "00000000-0000-4000-8000-000000000012",
  "type": "image",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "assetId": "11111111-1111-4111-8111-111111111111",
    "alt": "Illustrative skyline",
    "caption": "",
    "aspect": "wide",
    "fit": "cover"
  }
}
```
### `video` — Video

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `assetId` | required | `{"anyOf": [{"type": "string", "format": "uuid", "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-00000` |
| `url` | required | `{"type": "string", "maxLength": 2000}` |
| `posterAssetId` | required | `{"anyOf": [{"type": "string", "format": "uuid", "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-00000` |
| `captionsAssetId` | required | `{"anyOf": [{"type": "string", "format": "uuid", "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-00000` |
| `title` | required | `{"type": "string", "maxLength": 20000}` |

- **Defaults when added in Studio:** `{"assetId": null, "url": "https://www.youtube.com/watch?v=aqz-KE-bpKQ", "posterAssetId": null, "captionsAssetId": null, "title": "Presentation video"}`
- **Validation:** Publishing requires either assetId (uploaded MP4) or url. url must be https on youtube.com, www.youtube.com, youtu.be, vimeo.com or player.vimeo.com.
- **Media:** assetId → MP4 video asset; posterAssetId → image asset; captionsAssetId → WebVTT asset (used only with uploaded video).
- **Layout:** Any.

```json
{
  "id": "00000000-0000-4000-8000-000000000013",
  "type": "video",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "assetId": null,
    "url": "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
    "posterAssetId": null,
    "captionsAssetId": null,
    "title": "Presentation video"
  }
}
```
### `quote` — Quote

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `text` | required | `{"type": "string", "maxLength": 20000}` |
| `attribution` | required | `{"type": "string", "maxLength": 20000}` |
| `attributionTitle` | required | `{"type": "string", "maxLength": 20000}` |

- **Defaults when added in Studio:** `{"text": "The best way to predict the future is to create it.", "attribution": "Attribution", "attributionTitle": ""}`
- **Validation:** Field types and lengths as above (text fields ≤ 20,000 characters).
- **Media:** none
- **Layout:** Any.

```json
{
  "id": "00000000-0000-4000-8000-000000000014",
  "type": "quote",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "text": "The best way to predict the future is to create it.",
    "attribution": "Attribution",
    "attributionTitle": ""
  }
}
```
### `callout` — Callout

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `title` | required | `{"type": "string", "maxLength": 20000}` |
| `text` | required | `{"type": "string", "maxLength": 20000}` |
| `icon` | required | `{"type": "string", "maxLength": 40}` |

- **Defaults when added in Studio:** `{"title": "The key takeaway", "text": "Bring the most important idea into focus.", "icon": "info"}`
- **Validation:** icon: one of target, check, star, trend, info (any other value renders the info icon).
- **Media:** none
- **Layout:** Any.

```json
{
  "id": "00000000-0000-4000-8000-000000000015",
  "type": "callout",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "title": "The key takeaway",
    "text": "Bring the most important idea into focus.",
    "icon": "info"
  }
}
```
### `kpi` — KPI card

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `label` | required | `{"type": "string", "maxLength": 20000}` |
| `value` | required | `{"type": "string", "maxLength": 20000}` |
| `text` | required | `{"type": "string", "maxLength": 20000}` |
| `change` | required | `{"type": "string", "maxLength": 20000}` |
| `icon` | required | `{"type": "string", "maxLength": 40}` |

- **Defaults when added in Studio:** `{"label": "Metric", "value": "0", "text": "Supporting context", "change": "", "icon": "trend"}`
- **Validation:** value is display text, not a number. icon: target, check, star, trend, info.
- **Media:** none
- **Layout:** Best in 'dashboard' layout (two-column grid).

```json
{
  "id": "00000000-0000-4000-8000-000000000016",
  "type": "kpi",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "label": "Metric",
    "value": "0",
    "text": "Supporting context",
    "change": "",
    "icon": "trend"
  }
}
```
### `card_grid` — Card grid

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `items` | required | `{"maxItems": 24, "type": "array", "items": {"type": "object", "properties": {"title": {"type": "string", "maxLength": 20000}, "text": {"type": "string", "maxLength": 20000}, "label` |
| `columns` | required | `{"type": "integer", "minimum": 1, "maximum": 3}` |

- **Defaults when added in Studio:** `{"columns": 3, "items": [{"title": "First priority", "text": "Your supporting detail.", "assetId": null}, {"title": "Second priority", "text": "Your supporting detail.", "assetId": null}, {"title": "Third priority", "text": "Your supporting detail.", "assetId": null}]}`
- **Validation:** columns 1–3; items ≤ 24; each item needs title and text; optional label, value, assetId, icon.
- **Media:** Optional items[].assetId → image asset.
- **Layout:** Any.

```json
{
  "id": "00000000-0000-4000-8000-000000000017",
  "type": "card_grid",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "columns": 3,
    "items": [
      {
        "title": "First priority",
        "text": "Your supporting detail.",
        "assetId": null
      },
      {
        "title": "Second priority",
        "text": "Your supporting detail.",
        "assetId": null
      },
      {
        "title": "Third priority",
        "text": "Your supporting detail.",
        "assetId": null
      }
    ]
  }
}
```
### `comparison` — Comparison table

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `columns` | required | `{"minItems": 2, "maxItems": 8, "type": "array", "items": {"type": "string", "maxLength": 20000}}` |
| `rows` | required | `{"maxItems": 100, "type": "array", "items": {"maxItems": 8, "type": "array", "items": {"type": "string", "maxLength": 20000}}}` |
| `highlighted` | required | `{"type": "integer", "minimum": -1, "maximum": 7}` |

- **Defaults when added in Studio:** `{"columns": ["Criteria", "Today", "Tomorrow"], "rows": [["Focus", "Current approach", "Future opportunity"], ["Outcome", "Baseline", "Target"]], "highlighted": 2}`
- **Validation:** columns: 2–8 header strings; rows ≤ 100, each ≤ 8 cells; highlighted is a column index 0–7 or -1 for none.
- **Media:** none
- **Layout:** Any.

```json
{
  "id": "00000000-0000-4000-8000-000000000018",
  "type": "comparison",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "columns": [
      "Criteria",
      "Today",
      "Tomorrow"
    ],
    "rows": [
      [
        "Focus",
        "Current approach",
        "Future opportunity"
      ],
      [
        "Outcome",
        "Baseline",
        "Target"
      ]
    ],
    "highlighted": 2
  }
}
```
### `timeline` — Timeline

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `items` | required | `{"maxItems": 30, "type": "array", "items": {"type": "object", "properties": {"title": {"type": "string", "maxLength": 20000}, "text": {"type": "string", "maxLength": 20000}, "label` |
| `orientation` | required | `{"type": "string", "enum": ["vertical", "horizontal"]}` |

- **Defaults when added in Studio:** `{"orientation": "vertical", "items": [{"label": "Q1", "title": "Establish the foundation", "text": "Align on goals and priorities."}, {"label": "Q2", "title": "Build momentum", "text": "Deliver the first milestones."}, {"label": "Q3", "title": "Expand the impact", "text": "Learn, adapt and grow."}]}`
- **Validation:** items ≤ 30 with title, text and optional label; orientation vertical|horizontal.
- **Media:** Optional items[].assetId (stored but not rendered in Phase 2).
- **Layout:** Any.

```json
{
  "id": "00000000-0000-4000-8000-000000000019",
  "type": "timeline",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "orientation": "vertical",
    "items": [
      {
        "label": "Q1",
        "title": "Establish the foundation",
        "text": "Align on goals and priorities."
      },
      {
        "label": "Q2",
        "title": "Build momentum",
        "text": "Deliver the first milestones."
      },
      {
        "label": "Q3",
        "title": "Expand the impact",
        "text": "Learn, adapt and grow."
      }
    ]
  }
}
```
### `chart` — Chart

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `title` | required | `{"type": "string", "maxLength": 20000}` |
| `kind` | required | `{"type": "string", "enum": ["bar", "line", "pie", "donut"]}` |
| `items` | required | `{"minItems": 1, "maxItems": 100, "type": "array", "items": {"type": "object", "properties": {"label": {"type": "string", "maxLength": 20000}, "value": {"type": "number"}}, "require` |
| `legend` | required | `{"type": "boolean"}` |

- **Defaults when added in Studio:** `{"title": "Performance", "kind": "bar", "legend": true, "items": [{"label": "Q1", "value": 30}, {"label": "Q2", "value": 45}, {"label": "Q3", "value": 60}, {"label": "Q4", "value": 80}]}`
- **Validation:** kind bar|line|pie|donut; items 1–100 of {label, value:number}. A data table is always rendered for accessibility.
- **Media:** none
- **Layout:** Any.

```json
{
  "id": "00000000-0000-4000-8000-000000000020",
  "type": "chart",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "title": "Performance",
    "kind": "bar",
    "legend": true,
    "items": [
      {
        "label": "Q1",
        "value": 30
      },
      {
        "label": "Q2",
        "value": 45
      },
      {
        "label": "Q3",
        "value": 60
      },
      {
        "label": "Q4",
        "value": 80
      }
    ]
  }
}
```
### `columns` — Column layout

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `columns` | required | `{"type": "integer", "minimum": 2, "maximum": 3}` |
| `items` | required | `{"minItems": 2, "maxItems": 3, "type": "array", "items": {"type": "object", "properties": {"title": {"type": "string", "maxLength": 20000}, "text": {"type": "string", "maxLength": ` |

- **Defaults when added in Studio:** `{"columns": 2, "items": [{"title": "First perspective", "text": "Your content."}, {"title": "Second perspective", "text": "Your content."}]}`
- **Validation:** columns 2–3; items 2–3 of {title, text(Markdown)}. Items may not contain blocks — nested layouts are not supported.
- **Media:** none
- **Layout:** Any.

```json
{
  "id": "00000000-0000-4000-8000-000000000021",
  "type": "columns",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "columns": 2,
    "items": [
      {
        "title": "First perspective",
        "text": "Your content."
      },
      {
        "title": "Second perspective",
        "text": "Your content."
      }
    ]
  }
}
```
### `divider` — Divider

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| — | — | `{}` (empty object) |

- **Defaults when added in Studio:** `{}`
- **Validation:** config must be an empty object {}.
- **Media:** none
- **Layout:** Any.

```json
{
  "id": "00000000-0000-4000-8000-000000000022",
  "type": "divider",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {}
}
```
### `spacer` — Spacer

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `height` | required | `{"type": "integer", "minimum": 8, "maximum": 240}` |

- **Defaults when added in Studio:** `{"height": 40}`
- **Validation:** height integer 8–240 (pixels).
- **Media:** none
- **Layout:** Any.

```json
{
  "id": "00000000-0000-4000-8000-000000000023",
  "type": "spacer",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "height": 40
  }
}
```
### `cta` — Call to action

| Property | Required by editor schema | Definition (JSON Schema derived from Zod) |
|---|---|---|
| `label` | required | `{"type": "string", "maxLength": 20000}` |
| `text` | required | `{"type": "string", "maxLength": 20000}` |
| `url` | required | `{"type": "string", "maxLength": 2000}` |

- **Defaults when added in Studio:** `{"label": "Explore more", "text": "Take the next step.", "url": "https://presenterhq.com"}`
- **Validation:** Publishing requires a non-empty url (http/https, no embedded credentials).
- **Media:** none
- **Layout:** Any.

```json
{
  "id": "00000000-0000-4000-8000-000000000024",
  "type": "cta",
  "schemaVersion": 1,
  "hidden": false,
  "column": null,
  "style": {
    "tone": "default",
    "alignment": "left",
    "fontSize": "normal"
  },
  "config": {
    "label": "Explore more",
    "text": "Take the next step.",
    "url": "https://presenterhq.com"
  }
}
```


## 4. Presentation and chapter configuration

### Presentation (`PresentationDocument`)

| Property | Required | Rules | Default |
|---|---|---|---|
| `title` | yes | 1–200 characters, trimmed | — |
| `subtitle` | no | ≤ 500 | `""` |
| `description` | no | ≤ 5000 | `""` |
| `coverAssetId` | no | uuid of an organization image, or null | — |
| `branding` | no | Branding object | `{}` |
| `chapters` | yes | array of up to 100. The array order is the chapter order, stored as `position` 0..n. | — |

### Chapter

| Property | Required | Rules | Default |
|---|---|---|---|
| `id` | yes | uuid | — |
| `title` | yes | 1–200 characters | — |
| `subtitle` | no | ≤ 500 | `""` |
| `summary` | no | ≤ 2000. Shown as the chapter kicker and in the Explore outline. | `""` |
| `layout` | no | `hero`, `editorial`, `split`, `media`, `dashboard`, `comparison`, `timeline`, `summary`, `closing`, `custom` | `editorial` |
| `hidden` | no | boolean. Removed from published snapshots. | `false` |
| `branding` | no | Branding object. Overrides the presentation branding for this chapter. | `{}` |
| `backgroundAssetId` | no | image uuid. Full-bleed chapter background. For `hero` layouts without one, the first image block is used. | — |
| `thumbnailAssetId` | no | image uuid, shown in the Studio outline | — |
| `blocks` | yes | up to 100 | — |
| `narration` | no | see below | empty narration |
| `signoff` | no | `{content, visuals, interactive}` booleans. Private creator approvals. | all `false` |

**Layout behavior**
- `dashboard`, `split` and `comparison` arrange blocks in a 2-column grid; `custom` uses 3 columns. The block `column` property places a block in a specific column.
- `hero` and `closing` use large display headings.
- `editorial`, `media`, `timeline` and `summary` stack blocks in a single column.
- On phones, every layout collapses to a single column.

### Branding

Branding is merged in this order, with later values winning: **organization → presentation → chapter**.

| Property | Values |
|---|---|
| `theme` | `light`, `dark` |
| `primary`, `secondary`, `accent` | `#RRGGBB` |
| `background` | `#RRGGBB`. Sets the background color. |
| `text` | `#RRGGBB`. Applied only if its contrast against `background` is at least 4.5:1. |
| `font` | `Inter`, `Georgia`, `Arial` |
| `headingStyle` | `regular`, `bold` |
| `radius` | 0–24 (px) |
| `logoAssetId` | image uuid, shown in the player header |

### Narration (`chapter.narration`)

All narration properties are optional.

| Property | Rules | Default |
|---|---|---|
| `audioAssetId` | uuid of an audio asset (MP3, WAV, M4A) or null | — |
| `captionsAssetId` | uuid of a WebVTT asset or null | — |
| `script` | ≤ 50,000. **Private: removed from published snapshots.** | `""` |
| `transcript` | ≤ 50,000. Shown to viewers when audio exists. | `""` |
| `syncEnabled` | boolean | `false` |
| `cues` | ≤ 200 of `{id: uuid, time: 0–36000 seconds, blockId: uuid of a block in the same chapter, action: "reveal" \| "highlight"}` | `[]` |

Cues only take effect while the audio is playing:
- **reveal:** the block is hidden until its time is reached.
- **highlight:** the block gets an outline for 3 seconds.

Without audio, every block shows normally.

### Viewer settings (not stored per presentation)

These are part of the player itself:
- **Modes:** Explore (outline with summaries) and Present (outline hidden).
- **Controls:** full screen; keyboard navigation with ←, →, PageUp, PageDown, Home and End.
- **Responsive sizes:** Studio previews desktop, tablet and phone frames.

Visibility is managed by publication, not by document properties:
- `presentations.publication_visibility` is `private` or `public`.
- `presentations.status` can be `draft`, `in_review` or `archived`; whether a presentation is live is set by `published_revision_id`. Archived presentations cannot be viewed or published.

### Production metadata

- `signoff` holds the creator approvals.
- Readiness is computed at runtime and is not stored. The statuses are `ready`, `in_progress`, `not_started`, `optional` and `not_needed`, tracked separately for content, visuals, interactive, narration and captions.

## 5. Complete sample presentation

The file `presenterhq-sample-presentation.json` covers:
- 5 chapters using the `hero`, `dashboard`, `comparison`, `timeline` and `closing` layouts
- all 15 block types
- bar and donut charts
- a comparison table and a horizontal timeline
- image references and a Vimeo video
- a 2-column `columns` layout (the only supported multi-column structure)
- narration with sync cues, and a hidden block
- chapter branding overrides

**Verification:**
- It passes the app's Zod `documentSchema` and the derived JSON Schema.
- With its placeholder media IDs replaced by a real uploaded image, it was saved through `save_presentation_draft` and published through `publish_presentation` against the live database by a temporary test account.
- The published version omitted the hidden block, the narration script and the sign-offs.

The media IDs `aaaaaaaa-0000-4000-8000-0000000000NN` are placeholders. Saving fails until each references a `media_assets` row of the same organization.

```json
{
  "title": "Harborline Logistics — 2027 Growth Strategy",
  "subtitle": "A fictional demonstration presentation",
  "description": "Illustrative content only. Harborline Logistics is a fictional company; all figures are invented for demonstration.",
  "coverAssetId": "aaaaaaaa-0000-4000-8000-000000000001",
  "branding": {
    "theme": "dark",
    "primary": "#14D8B8",
    "secondary": "#65DFC0",
    "accent": "#3B82F6",
    "background": "#0B1E2D",
    "text": "#F5F8FC",
    "font": "Inter",
    "headingStyle": "bold",
    "radius": 12,
    "logoAssetId": "aaaaaaaa-0000-4000-8000-000000000002"
  },
  "chapters": [
    {
      "id": "c0000000-0000-4000-8000-000000000001",
      "title": "Where We Are Going",
      "subtitle": "Our vision for 2027",
      "summary": "Chapter 1 · Vision",
      "layout": "hero",
      "hidden": false,
      "branding": {},
      "backgroundAssetId": "aaaaaaaa-0000-4000-8000-000000000003",
      "thumbnailAssetId": null,
      "blocks": [
        {
          "id": "b0000000-0000-4000-8000-000000000001",
          "type": "heading",
          "schemaVersion": 1,
          "hidden": false,
          "column": null,
          "style": {
            "tone": "default",
            "alignment": "left",
            "fontSize": "large"
          },
          "config": {
            "text": "Connecting every port to every promise",
            "level": "h2"
          }
        },
        {
          "id": "b0000000-0000-4000-8000-000000000002",
          "type": "rich_text",
          "schemaVersion": 1,
          "hidden": false,
          "column": null,
          "style": {
            "tone": "default",
            "alignment": "left",
            "fontSize": "normal"
          },
          "config": {
            "text": "Harborline will become the **most reliable regional carrier** by 2027.\n\n- Faster delivery\n- Transparent pricing\n- Greener fleet"
          }
        },
        {
          "id": "b0000000-0000-4000-8000-000000000003",
          "type": "image",
          "schemaVersion": 1,
          "hidden": false,
          "column": null,
          "style": {
            "tone": "default",
            "alignment": "center",
            "fontSize": "normal"
          },
          "config": {
            "assetId": "aaaaaaaa-0000-4000-8000-000000000004",
            "alt": "Container ship entering a harbor at sunrise",
            "caption": "Illustrative image",
            "aspect": "wide",
            "fit": "cover"
          }
        },
        {
          "id": "b0000000-0000-4000-8000-000000000004",
          "type": "quote",
          "schemaVersion": 1,
          "hidden": false,
          "column": null,
          "style": {
            "tone": "muted",
            "alignment": "center",
            "fontSize": "normal"
          },
          "config": {
            "text": "Reliability is the product we really sell.",
            "attribution": "Jordan Example",
            "attributionTitle": "Fictional CEO"
          }
        }
      ],
      "narration": {
        "audioAssetId": null,
        "captionsAssetId": null,
        "script": "Welcome. In the next few minutes we will walk through where Harborline is going in 2027.",
        "transcript": "Welcome. In the next few minutes we will walk through where Harborline is going in 2027.",
        "syncEnabled": false,
        "cues": []
      },
      "signoff": {
        "content": true,
        "visuals": false,
        "interactive": false
      }
    },
    {
      "id": "c0000000-0000-4000-8000-000000000002",
      "title": "Performance at a Glance",
      "subtitle": "Illustrative metrics",
      "summary": "Chapter 2 · Dashboard",
      "layout": "dashboard",
      "hidden": false,
      "branding": {
        "theme": "light",
        "background": "#F5F8FC",
        "text": "#101F30"
      },
      "backgroundAssetId": null,
      "thumbnailAssetId": null,
      "blocks": [
        {
          "id": "b0000000-0000-4000-8000-000000000005",
          "type": "kpi",
          "schemaVersion": 1,
          "hidden": false,
          "column": 0,
          "style": {
            "tone": "primary",
            "alignment": "left",
            "fontSize": "normal"
          },
          "config": {
            "label": "On-time delivery",
            "value": "94%",
            "text": "Fictional figure",
            "change": "+3 pts",
            "icon": "trend"
          }
        },
        {
          "id": "b0000000-0000-4000-8000-000000000006",
          "type": "callout",
          "schemaVersion": 1,
          "hidden": false,
          "column": 1,
          "style": {
            "tone": "accent",
            "alignment": "left",
            "fontSize": "normal"
          },
          "config": {
            "title": "Key takeaway",
            "text": "Reliability gains are **driving repeat business**.",
            "icon": "target"
          }
        },
        {
          "id": "b0000000-0000-4000-8000-000000000007",
          "type": "chart",
          "schemaVersion": 1,
          "hidden": false,
          "column": 0,
          "style": {
            "tone": "default",
            "alignment": "left",
            "fontSize": "normal"
          },
          "config": {
            "title": "Shipments per quarter (thousands, fictional)",
            "kind": "bar",
            "legend": false,
            "items": [
              {
                "label": "Q1",
                "value": 42
              },
              {
                "label": "Q2",
                "value": 48
              },
              {
                "label": "Q3",
                "value": 53
              },
              {
                "label": "Q4",
                "value": 61
              }
            ]
          }
        },
        {
          "id": "b0000000-0000-4000-8000-000000000008",
          "type": "chart",
          "schemaVersion": 1,
          "hidden": false,
          "column": 1,
          "style": {
            "tone": "default",
            "alignment": "left",
            "fontSize": "normal"
          },
          "config": {
            "title": "Revenue mix (fictional)",
            "kind": "donut",
            "legend": true,
            "items": [
              {
                "label": "Freight",
                "value": 60
              },
              {
                "label": "Warehousing",
                "value": 25
              },
              {
                "label": "Services",
                "value": 15
              }
            ]
          }
        },
        {
          "id": "b0000000-0000-4000-8000-000000000009",
          "type": "card_grid",
          "schemaVersion": 1,
          "hidden": false,
          "column": null,
          "style": {
            "tone": "default",
            "alignment": "left",
            "fontSize": "normal"
          },
          "config": {
            "columns": 3,
            "items": [
              {
                "title": "Fleet renewal",
                "text": "Replace older vessels.",
                "icon": "star",
                "assetId": null
              },
              {
                "title": "Digital tracking",
                "text": "Live shipment visibility.",
                "icon": "check",
                "assetId": "aaaaaaaa-0000-4000-8000-000000000005"
              },
              {
                "title": "Partner network",
                "text": "Expand regional partners.",
                "icon": "target",
                "assetId": null
              }
            ]
          }
        },
        {
          "id": "b0000000-0000-4000-8000-000000000010",
          "type": "spacer",
          "schemaVersion": 1,
          "hidden": false,
          "column": null,
          "style": {
            "tone": "default",
            "alignment": "left",
            "fontSize": "normal"
          },
          "config": {
            "height": 32
          }
        }
      ],
      "narration": {
        "audioAssetId": "aaaaaaaa-0000-4000-8000-000000000006",
        "captionsAssetId": "aaaaaaaa-0000-4000-8000-000000000007",
        "script": "Private narrator note: pause after the delivery figure.",
        "transcript": "Our on-time delivery rate reached ninety-four percent, and shipments grew every quarter.",
        "syncEnabled": true,
        "cues": [
          {
            "id": "e0000000-0000-4000-8000-000000000001",
            "time": 2.5,
            "blockId": "b0000000-0000-4000-8000-000000000005",
            "action": "highlight"
          },
          {
            "id": "e0000000-0000-4000-8000-000000000002",
            "time": 8,
            "blockId": "b0000000-0000-4000-8000-000000000007",
            "action": "reveal"
          }
        ]
      },
      "signoff": {
        "content": true,
        "visuals": true,
        "interactive": true
      }
    },
    {
      "id": "c0000000-0000-4000-8000-000000000003",
      "title": "Choosing Our Path",
      "subtitle": "Options compared",
      "summary": "Chapter 3 · Comparison",
      "layout": "comparison",
      "hidden": false,
      "branding": {},
      "backgroundAssetId": null,
      "thumbnailAssetId": null,
      "blocks": [
        {
          "id": "b0000000-0000-4000-8000-000000000011",
          "type": "comparison",
          "schemaVersion": 1,
          "hidden": false,
          "column": null,
          "style": {
            "tone": "default",
            "alignment": "left",
            "fontSize": "normal"
          },
          "config": {
            "columns": [
              "Criteria",
              "Stay the course",
              "Regional expansion",
              "Full digital shift"
            ],
            "rows": [
              [
                "Investment",
                "Low",
                "Medium",
                "High"
              ],
              [
                "Time to impact",
                "—",
                "12 months",
                "24 months"
              ],
              [
                "Risk",
                "Rising",
                "Moderate",
                "Moderate"
              ]
            ],
            "highlighted": 2
          }
        },
        {
          "id": "b0000000-0000-4000-8000-000000000012",
          "type": "columns",
          "schemaVersion": 1,
          "hidden": false,
          "column": null,
          "style": {
            "tone": "default",
            "alignment": "left",
            "fontSize": "normal"
          },
          "config": {
            "columns": 2,
            "items": [
              {
                "title": "Why expand",
                "text": "Demand in nearby ports is **growing**."
              },
              {
                "title": "What it takes",
                "text": "Two new hubs and partner agreements."
              }
            ]
          }
        },
        {
          "id": "b0000000-0000-4000-8000-000000000013",
          "type": "divider",
          "schemaVersion": 1,
          "hidden": false,
          "column": null,
          "style": {
            "tone": "default",
            "alignment": "left",
            "fontSize": "normal"
          },
          "config": {}
        },
        {
          "id": "b0000000-0000-4000-8000-000000000014",
          "type": "video",
          "schemaVersion": 1,
          "hidden": false,
          "column": null,
          "style": {
            "tone": "default",
            "alignment": "left",
            "fontSize": "normal"
          },
          "config": {
            "assetId": null,
            "url": "https://vimeo.com/76979871",
            "posterAssetId": null,
            "captionsAssetId": null,
            "title": "Illustrative overview video"
          }
        }
      ],
      "narration": {
        "audioAssetId": null,
        "captionsAssetId": null,
        "script": "",
        "transcript": "",
        "syncEnabled": false,
        "cues": []
      },
      "signoff": {
        "content": false,
        "visuals": false,
        "interactive": false
      }
    },
    {
      "id": "c0000000-0000-4000-8000-000000000004",
      "title": "The Road Ahead",
      "subtitle": "Implementation roadmap",
      "summary": "Chapter 4 · Timeline",
      "layout": "timeline",
      "hidden": false,
      "branding": {},
      "backgroundAssetId": null,
      "thumbnailAssetId": null,
      "blocks": [
        {
          "id": "b0000000-0000-4000-8000-000000000015",
          "type": "timeline",
          "schemaVersion": 1,
          "hidden": false,
          "column": null,
          "style": {
            "tone": "default",
            "alignment": "left",
            "fontSize": "normal"
          },
          "config": {
            "orientation": "horizontal",
            "items": [
              {
                "label": "Q1 2027",
                "title": "Plan",
                "text": "Confirm hub locations."
              },
              {
                "label": "Q2 2027",
                "title": "Build",
                "text": "Open the first hub."
              },
              {
                "label": "Q4 2027",
                "title": "Scale",
                "text": "Second hub and partners."
              }
            ]
          }
        },
        {
          "id": "b0000000-0000-4000-8000-000000000016",
          "type": "rich_text",
          "schemaVersion": 1,
          "hidden": true,
          "column": null,
          "style": {
            "tone": "default",
            "alignment": "left",
            "fontSize": "small"
          },
          "config": {
            "text": "Hidden draft note — not included when published."
          }
        }
      ],
      "narration": {
        "audioAssetId": null,
        "captionsAssetId": null,
        "script": "",
        "transcript": "",
        "syncEnabled": false,
        "cues": []
      },
      "signoff": {
        "content": false,
        "visuals": false,
        "interactive": false
      }
    },
    {
      "id": "c0000000-0000-4000-8000-000000000005",
      "title": "Let's Build It Together",
      "subtitle": "Next steps",
      "summary": "Chapter 5 · Closing",
      "layout": "closing",
      "hidden": false,
      "branding": {},
      "backgroundAssetId": null,
      "thumbnailAssetId": null,
      "blocks": [
        {
          "id": "b0000000-0000-4000-8000-000000000017",
          "type": "cta",
          "schemaVersion": 1,
          "hidden": false,
          "column": null,
          "style": {
            "tone": "primary",
            "alignment": "center",
            "fontSize": "large"
          },
          "config": {
            "label": "Schedule a planning session",
            "text": "Ready to take the next step?",
            "url": "https://example.com/contact"
          }
        }
      ],
      "narration": {
        "audioAssetId": null,
        "captionsAssetId": null,
        "script": "",
        "transcript": "",
        "syncEnabled": false,
        "cues": []
      },
      "signoff": {
        "content": false,
        "visuals": false,
        "interactive": false
      }
    }
  ]
}
```

## 6. Media asset architecture

**Upload**
- An authenticated creator uploads to the private bucket `presenterhq-media` at `<organizationId>/<random uuid>/<sanitized filename>`.
- A `media_assets` row is registered with `organization_id`, `filename`, `storage_path`, `mime_type`, `file_size` and `asset_type`. The `asset_type` is one of image, video, audio, captions or document.
- The database requires the first path segment to equal `organization_id`, and the file size to be between 1 byte and 50 MB.
- Supported types: JPEG, PNG and WebP images; MP3, WAV and M4A audio; MP4 video; PDF documents; WebVTT captions.

**References**
- Documents reference media only by `media_assets.id`, in any property ending in `AssetId` or named `assetId`.
- Logos (`branding.logoAssetId`), covers (`coverAssetId`), chapter backgrounds and thumbnails, images, videos, posters, captions and narration audio all use this mechanism.
- Saving rejects IDs that belong to another organization.

**Permissions**
- Storage read, upload and delete are allowed only when the path's organization is one of the user's creator organizations (owner, admin or creator roles).
- Deleting is also blocked while the file is pinned to a published revision.
- Workspace-limited presenters and viewers cannot read the bucket directly.

**Signed URLs**
- The browser never builds URLs.
- Server functions authorize the request, then sign only the authorized paths:
  - **Drafts:** the user must be able to edit the presentation, and the asset must belong to the same organization.
  - **Published revisions:** the asset must be in `presentation_media_references` for a revision the caller may view. Public viewers can only use the current public revision.
- Signed URLs are valid for 300 seconds and are refreshed in the background about every 3 minutes.

**Published media references**
- Publishing records every referenced asset in `presentation_media_references(revision_id, asset_id)`, after locking the asset and its storage object.
- The asset row cannot be deleted while it is referenced (foreign key `ON DELETE RESTRICT`), and the file cannot be deleted (storage policy).

**External placeholders (recommended practice today)**
- Externally generated JSON should set every media ID to `null`. An image block needs `alt` text even before the image exists. A video block can use an approved YouTube or Vimeo `url`.
- Such drafts save and preview normally.
- In Studio, the creator then uploads or chooses media in each picker; readiness reports any missing visuals.
- Publishing is blocked only for image blocks without an image, video blocks without a source and CTAs without a link.
- Narration audio is never required.

## 7. Revision architecture

| Concept | Storage |
|---|---|
| Editable draft | Presentation fields are stored on `presentations` (`title`, `subtitle`, `description`, `branding`, `cover_asset_id`), with `draft_version` as an optimistic-lock counter. Each chapter is a `presentation_chapters` row; blocks, narration and sign-off are stored as JSON on that row. |
| Save | `save_presentation_draft(target, expected_version, document)` locks the presentation, rejects stale versions, validates the document and media ownership, then upserts and deletes chapters in order. It returns the new version. |
| Read draft | `read_presentation_draft(target)` reassembles the `PresentationDocument` and is limited to editors. |
| Publish | `publish_presentation(target, expected_version, visibility)` reads the draft, validates it and builds the snapshot. It then inserts `presentation_revisions` with `revision_number = max + 1` (validated by trigger), pins media and sets `published_revision_id` and `publication_visibility`. |
| Snapshot | `presentation_revisions.snapshot` is immutable: there are no update or delete grants, and a test confirms that direct updates are refused. |
| History | All revisions are kept, including after unpublish, which only clears the pointer. Editors can preview any historical revision. Viewers and the public only see the current one. |

**Draft vs snapshot differences**

The snapshot:
1. merges organization branding into `document.branding`
2. removes hidden chapters and hidden blocks
3. removes `signoff` and `narration.script` from every chapter
4. is a single self-contained JSON document, while the draft is spread across rows
5. requires at least one visible chapter and passes the stricter publication rules (image asset and alt text, video source, CTA link)

**Sanitized published revision payload** (first two chapters; the full file is `presenterhq-published-revision-example.json`):

```json
{
  "_documentation": "Sanitized example of the payload returned by read_published_presentation(). 'document' is the immutable snapshot stored in presentation_revisions.snapshot. Identifiers are fictional.",
  "id": "22222222-2222-4222-8222-222222222222",
  "revisionId": "33333333-3333-4333-8333-333333333333",
  "revisionNumber": 3,
  "publishedAt": "2026-12-02T22:00:00.000000+00:00",
  "document": {
    "title": "Harborline Logistics — 2027 Growth Strategy",
    "subtitle": "A fictional demonstration presentation",
    "description": "Illustrative content only. Harborline Logistics is a fictional company; all figures are invented for demonstration.",
    "coverAssetId": "aaaaaaaa-0000-4000-8000-000000000001",
    "branding": {
      "primary": "#14D8B8",
      "font": "Inter",
      "theme": "dark",
      "secondary": "#65DFC0",
      "accent": "#3B82F6",
      "background": "#0B1E2D",
      "text": "#F5F8FC",
      "headingStyle": "bold",
      "radius": 12,
      "logoAssetId": "aaaaaaaa-0000-4000-8000-000000000002"
    },
    "chapters": [
      {
        "id": "c0000000-0000-4000-8000-000000000001",
        "title": "Where We Are Going",
        "subtitle": "Our vision for 2027",
        "summary": "Chapter 1 · Vision",
        "layout": "hero",
        "hidden": false,
        "branding": {},
        "backgroundAssetId": "aaaaaaaa-0000-4000-8000-000000000003",
        "thumbnailAssetId": null,
        "blocks": [
          {
            "id": "b0000000-0000-4000-8000-000000000001",
            "type": "heading",
            "schemaVersion": 1,
            "hidden": false,
            "column": null,
            "style": {
              "tone": "default",
              "alignment": "left",
              "fontSize": "large"
            },
            "config": {
              "text": "Connecting every port to every promise",
              "level": "h2"
            }
          },
          {
            "id": "b0000000-0000-4000-8000-000000000002",
            "type": "rich_text",
            "schemaVersion": 1,
            "hidden": false,
            "column": null,
            "style": {
              "tone": "default",
              "alignment": "left",
              "fontSize": "normal"
            },
            "config": {
              "text": "Harborline will become the **most reliable regional carrier** by 2027.\n\n- Faster delivery\n- Transparent pricing\n- Greener fleet"
            }
          },
          {
            "id": "b0000000-0000-4000-8000-000000000003",
            "type": "image",
            "schemaVersion": 1,
            "hidden": false,
            "column": null,
            "style": {
              "tone": "default",
              "alignment": "center",
              "fontSize": "normal"
            },
            "config": {
              "assetId": "aaaaaaaa-0000-4000-8000-000000000004",
              "alt": "Container ship entering a harbor at sunrise",
              "caption": "Illustrative image",
              "aspect": "wide",
              "fit": "cover"
            }
          },
          {
            "id": "b0000000-0000-4000-8000-000000000004",
            "type": "quote",
            "schemaVersion": 1,
            "hidden": false,
            "column": null,
            "style": {
              "tone": "muted",
              "alignment": "center",
              "fontSize": "normal"
            },
            "config": {
              "text": "Reliability is the product we really sell.",
              "attribution": "Jordan Example",
              "attributionTitle": "Fictional CEO"
            }
          }
        ],
        "narration": {
          "audioAssetId": null,
          "captionsAssetId": null,
          "transcript": "Welcome. In the next few minutes we will walk through where Harborline is going in 2027.",
          "syncEnabled": false,
          "cues": []
        }
      },
      {
        "id": "c0000000-0000-4000-8000-000000000002",
        "title": "Performance at a Glance",
        "subtitle": "Illustrative metrics",
        "summary": "Chapter 2 · Dashboard",
        "layout": "dashboard",
        "hidden": false,
        "branding": {
          "theme": "light",
          "background": "#F5F8FC",
          "text": "#101F30"
        },
        "backgroundAssetId": null,
        "thumbnailAssetId": null,
        "blocks": [
          {
            "id": "b0000000-0000-4000-8000-000000000005",
            "type": "kpi",
            "schemaVersion": 1,
            "hidden": false,
            "column": 0,
            "style": {
              "tone": "primary",
              "alignment": "left",
              "fontSize": "normal"
            },
            "config": {
              "label": "On-time delivery",
              "value": "94%",
              "text": "Fictional figure",
              "change": "+3 pts",
              "icon": "trend"
            }
          },
          {
            "id": "b0000000-0000-4000-8000-000000000006",
            "type": "callout",
            "schemaVersion": 1,
            "hidden": false,
            "column": 1,
            "style": {
              "tone": "accent",
              "alignment": "left",
              "fontSize": "normal"
            },
            "config": {
              "title": "Key takeaway",
              "text": "Reliability gains are **driving repeat business**.",
              "icon": "target"
            }
          },
          {
            "id": "b0000000-0000-4000-8000-000000000007",
            "type": "chart",
            "schemaVersion": 1,
            "hidden": false,
            "column": 0,
            "style": {
              "tone": "default",
              "alignment": "left",
              "fontSize": "normal"
            },
            "config": {
              "title": "Shipments per quarter (thousands, fictional)",
              "kind": "bar",
              "legend": false,
              "items": [
                {
                  "label": "Q1",
                  "value": 42
                },
                {
                  "label": "Q2",
                  "value": 48
                },
                {
                  "label": "Q3",
                  "value": 53
                },
                {
                  "label": "Q4",
                  "value": 61
                }
              ]
            }
          },
          {
            "id": "b0000000-0000-4000-8000-000000000008",
            "type": "chart",
            "schemaVersion": 1,
            "hidden": false,
            "column": 1,
            "style": {
              "tone": "default",
              "alignment": "left",
              "fontSize": "normal"
            },
            "config": {
              "title": "Revenue mix (fictional)",
              "kind": "donut",
              "legend": true,
              "items": [
                {
                  "label": "Freight",
                  "value": 60
                },
                {
                  "label": "Warehousing",
                  "value": 25
                },
                {
                  "label": "Services",
                  "value": 15
                }
              ]
            }
          },
          {
            "id": "b0000000-0000-4000-8000-000000000009",
            "type": "card_grid",
            "schemaVersion": 1,
            "hidden": false,
            "column": null,
            "style": {
              "tone": "default",
              "alignment": "left",
              "fontSize": "normal"
            },
            "config": {
              "columns": 3,
              "items": [
                {
                  "title": "Fleet renewal",
                  "text": "Replace older vessels.",
                  "icon": "star",
                  "assetId": null
                },
                {
                  "title": "Digital tracking",
                  "text": "Live shipment visibility.",
                  "icon": "check",
                  "assetId": "aaaaaaaa-0000-4000-8000-000000000005"
                },
                {
                  "title": "Partner network",
                  "text": "Expand regional partners.",
                  "icon": "target",
                  "assetId": null
                }
              ]
            }
          },
          {
            "id": "b0000000-0000-4000-8000-000000000010",
            "type": "spacer",
            "schemaVersion": 1,
            "hidden": false,
            "column": null,
            "style": {
              "tone": "default",
              "alignment": "left",
              "fontSize": "normal"
            },
            "config": {
              "height": 32
            }
          }
        ],
        "narration": {
          "audioAssetId": "aaaaaaaa-0000-4000-8000-000000000006",
          "captionsAssetId": "aaaaaaaa-0000-4000-8000-000000000007",
          "transcript": "Our on-time delivery rate reached ninety-four percent, and shipments grew every quarter.",
          "syncEnabled": true,
          "cues": [
            {
              "id": "e0000000-0000-4000-8000-000000000001",
              "time": 2.5,
              "blockId": "b0000000-0000-4000-8000-000000000005",
              "action": "highlight"
            },
            {
              "id": "e0000000-0000-4000-8000-000000000002",
              "time": 8,
              "blockId": "b0000000-0000-4000-8000-000000000007",
              "action": "reveal"
            }
          ]
        }
      }
    ]
  }
}
```

## 8. Portable JSON import (proposal — not implemented)

The full proposal, with every property marked `current` or `proposed-phase3`, is in `presenterhq-import-format-proposal.json`.

**Supported today (maps directly to schemaVersion 1)**
- presentation metadata and branding
- chapters and layouts
- the 15 block types
- charts (bar, line, pie, donut), comparison tables and timelines (used for roadmaps)
- narration script, transcript and optional sync cues
- optional narration audio, as an asset reference only

**Proposed for Phase 3 (no runtime support yet)**
- portable local keys instead of uuids
- `$media` placeholders with descriptions, alt text, and image or video prompts, stored as notes only with no AI generation
- private production notes
- media bundles
- new block types: interactive calculators, diagrams, strategic initiatives and a richer roadmap

Until those types exist, map calculators and diagrams to `rich_text` plus `comparison` or `card_grid`, and initiatives to `card_grid` or `columns`.

**Identity, isolation and media**
- The importer discards external identifiers and assigns fresh uuids, rewriting cue references.
- It writes only into a workspace the importing user can edit, and only through `save_presentation_draft`, which re-validates the document and rejects foreign media.
- Media is resolved only to `media_assets` rows of the importer's organization. Uploaded bundle files go under that organization's private path.
- The import always lands as a private draft, is audit-logged, and is published explicitly later.

## 9. Compatibility verification performed

- **Block identifiers** in all documents were generated from the live `blockTypes` constant, and all 15 registry examples pass `blockSchema`.
- **The sample presentation:**
  - passes `documentSchema` and the derived JSON Schema
  - fails the JSON Schema when given an invalid value (a heading with `level` `h9`), confirming the schema is enforced
  - saved and published successfully in the real database once its placeholder media IDs were replaced with a real uploaded image
- **The published revision example** passes `documentSchema` and was produced with the same changes `publish_presentation` makes. The live publish confirmed the hidden block, script and sign-offs are removed.
- **Phase 3 items** appear only in the import proposal, each marked `proposed-phase3`.
- **No credentials, tokens, signed URLs, real storage paths or customer data** are included. All IDs are fictional, and BridgeTRUST content is not included.
