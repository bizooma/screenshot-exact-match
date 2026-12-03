# Portable format guide

Use format `presenterhq.portable`, formatVersion `1.0.0`, contentSchemaVersion `1`; every block schemaVersion is 1. Envelope: presentation, media, productionNotes; generator is optional. Read the accompanying generated schema for exact fields/defaults.

Local keys: lowercase alphanumeric initial character, then lowercase letters/numbers/hyphen/underscore, at most 64 characters. Calculator variable keys start with a lowercase letter and use underscores, not hyphens. Chapter/block/cue keys are globally unique and cannot collide with media keys. Diagram nodes, periods, tabs and initiatives use unique local keys within their collections. Imported chapter/block/cue IDs are fresh UUIDs; cue blockKey references are rewritten and sign-offs reset.

Limits: 2,000,000 UTF-8 bytes, 100 chapters, 100 blocks/chapter, 1,000 total blocks, 500 media declarations, 500 notes; interactive limits are in the schema. JSON Schema does not enforce all reference, dependency, safe URL, formula grammar, manifest-kind, or ownership rules. The application and database remain authoritative.

Import: sign in, create/select an authorized workspace, choose Import presentation, upload/paste JSON, Validate without importing, review warnings, Confirm private draft import. Assign assets in Presentation settings → Production assets. Optional missing image/video blocks may be omitted when publishing; no private script or production note is published. Export draft JSON creates the same accepted portable envelope; exported media files must be supplied separately. Never include tokens, ownership, user roles, private storage paths, signed URLs, executable content or response history.

Both the four-chapter all-block sample and the 16-chapter stress sample passed runtime and independent JSON Schema validation. The 16-chapter sample was imported, exported and reimported through the real UI. Read the completion report for actual tests and release limitations; runtime/database cross-field checks remain authoritative.
