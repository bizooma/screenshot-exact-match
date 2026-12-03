import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { mediaMatchSchema } from "./media-matching";
const id = z.string().uuid();

export const matchProductionMedia = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ organizationId: id, fileNames: z.array(z.string().max(200)).min(1).max(200) }))
  .handler(async ({ data, context }) => {
    const r = await context.supabase.rpc("match_production_media", { org: data.organizationId, file_names: data.fileNames });
    if (r.error) throw new Error(r.error.message);
    return z.array(mediaMatchSchema).parse(r.data ?? []);
  });

/** Applies confirmed matches through the existing version-checked assignment function, one presentation at a time. */
export const assignMatchedMedia = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ items: z.array(z.object({ presentationId: id, mediaKey: z.string().max(64), assetId: id })).min(1).max(200) }))
  .handler(async ({ data, context }) => {
    const results: { presentationId: string; mediaKey: string; assetId: string; ok: boolean; error?: string }[] = [];
    const groups = new Map<string, typeof data.items>();
    for (const item of data.items) groups.set(item.presentationId, [...(groups.get(item.presentationId) ?? []), item]);
    for (const [presentationId, items] of groups) {
      const draft = await context.supabase.rpc("read_presentation_draft", { target: presentationId });
      let version = draft.error ? null : z.object({ version: z.number().int() }).safeParse(draft.data).data?.version ?? null;
      for (const item of items) {
        if (version === null) { results.push({ ...item, ok: false, error: "You do not have editing access to this presentation." }); continue; }
        const r = await context.supabase.rpc("assign_production_asset", { target: presentationId, expected_version: version, media_key: item.mediaKey, asset: item.assetId });
        if (r.error || typeof r.data !== "number") results.push({ ...item, ok: false, error: r.error?.message ?? "Assignment unavailable." });
        else { version = r.data; results.push({ ...item, ok: true }); }
      }
    }
    return results;
  });
