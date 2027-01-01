import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// Only IDs created by the calling test are ever targeted. Run every cleanup
// step even after an error, then fail the suite rather than leaking fixtures.
export async function cleanupDatabaseFixtures(
  admin: SupabaseClient<Database> | undefined,
  organizations: readonly string[],
  users: readonly string[],
  paths: readonly string[] = [],
) {
  if (!admin) return;
  const errors: string[] = [];
  const objects = new Set(paths.filter(Boolean));
  for (const organization of organizations) {
    let offset = 0;
    for (;;) {
      const result = await admin.from("media_assets").select("id,storage_path")
        .eq("organization_id", organization).order("id").range(offset, offset + 99);
      if (result.error) { errors.push(result.error.message); break; }
      if (!result.data?.length) break;
      for (const asset of result.data) objects.add(asset.storage_path);
      offset += result.data.length;
    }
  }
  const allPaths = [...objects];
  for (let offset = 0; offset < allPaths.length; offset += 100) {
    const result = await admin.storage.from("presenterhq-media").remove(allPaths.slice(offset, offset + 100));
    if (result.error) errors.push(result.error.message);
  }
  for (const organization of organizations) {
    const presentations = await admin.from("presentations").delete().eq("organization_id", organization);
    if (presentations.error) errors.push(presentations.error.message);
  }
  for (const organization of organizations) {
    const result = await admin.from("organizations").delete().eq("id", organization);
    if (result.error) errors.push(result.error.message);
    const remaining = await admin.from("organizations").select("id").eq("id", organization);
    if (remaining.error) errors.push(remaining.error.message);
    if (remaining.data?.length) errors.push(`Test organization not removed: ${organization}`);
  }
  for (const user of users) {
    // These user-owned counters have no auth-user foreign key to cascade.
    const counters = await admin.from("request_counters").delete().eq("user_id", user);
    if (counters.error) errors.push(counters.error.message);
    const result = await admin.auth.admin.deleteUser(user);
    if (result.error) errors.push(result.error.message);
  }
  if (errors.length) throw new Error(`Database fixture cleanup failed: ${errors.join("; ")}`);
}