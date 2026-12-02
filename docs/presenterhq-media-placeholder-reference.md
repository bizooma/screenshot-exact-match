# Media placeholder reference — provisional

Use {"$media":"media-key"} in an asset slot, never a UUID, private path or signed URL. Manifest fields: key, kind, description, altText, imagePrompt, videoPrompt, fileName, required. Defaults are in the schema. Kinds: image, video, audio, captions, document; only use kinds matching an actual supported slot. Runtime unresolved slots become null while exact private mappings persist.

Supported locations: presentation cover/branding logo; chapter background/thumbnail/branding logo; image/video asset; video poster/captions; card-grid/timeline/columns item assets; tab image; narration audio/captions. Assignment requires an authorized creator and an organization-owned asset of matching type. Private generation prompts and notes never appear in public snapshots.

Required unresolved visible image/video assets block publication. Optional unresolved image/video elements may be omitted and their cues reconciled; missing decorative assets do not remove essential text. Complete required decorative-slot acceptance remains open; see report. Draft replacements do not rewrite historical pinned revision media. Draft copies use explicit fresh-ID maps. Signed viewing URLs expire after five minutes; previous URLs may remain valid until expiration following revocation.
