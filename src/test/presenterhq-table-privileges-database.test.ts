import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { newChapter } from "@/lib/presenterhq/studio-schema";
import { createBlock } from "@/lib/presenterhq/block-registry";
import { cleanupDatabaseFixtures } from "./database-cleanup";

const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"], adminKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
function client(credential: string) {
  if (!url) throw new Error("Missing test backend");
  return createClient<Database>(url, credential, {
    auth: { persistSession: false, autoRefreshToken: false, storageKey: crypto.randomUUID() },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (credential.startsWith("sb_") && headers.get("Authorization") === `Bearer ${credential}`) headers.delete("Authorization");
      headers.set("apikey", credential);
      return fetch(input, { ...init, headers });
    } },
  });
}
function checked<T extends { data: unknown; error: { message: string } | null }>(result: T): T["data"] {
  if (result.error) throw new Error(result.error.message);
  return result.data;
}
function denied(result: { error: { code: string; message: string } | null }) {
  expect(result.error?.code).toBe("42501");
  expect(result.error?.message).toMatch(/permission denied/i);
}

describe.skipIf(!url || !key || !adminKey)("exact public table privileges for real users", () => {
  let admin: SupabaseClient<Database>, owner: SupabaseClient<Database>, editor: SupabaseClient<Database>, manager: SupabaseClient<Database>, anon: SupabaseClient<Database>;
  const organizations: string[] = [], users: string[] = [];
  let org = "", workspace = "", presentation = "", invitation = "", editorId = "", revision = "", initialVersion = 0;
  beforeAll(async () => {
    if (!key || !adminKey) throw new Error("Missing credentials");
    admin = client(adminKey); owner = client(key); editor = client(key); manager = client(key); anon = client(key);
    const emails: Record<string, string> = {};
    for (const [db, label] of [[owner, "owner"], [editor, "editor"], [manager, "admin"]] as const) {
      const email = `privileges-${label}-${crypto.randomUUID()}@example.com`, password = crypto.randomUUID() + "Aa!9";
      const created = checked(await admin.auth.admin.createUser({ email, password, email_confirm: true }));
      if (!created.user) throw new Error("Missing test user");
      users.push(created.user.id); emails[label] = email;
      if (label === "editor") editorId = created.user.id;
      checked(await db.auth.signInWithPassword({ email, password }));
    }
    org = checked(await owner.rpc("create_organization", { org_name: "Fictional privilege verification" })) ?? "";
    if (!org) throw new Error("Missing organization"); organizations.push(org);
    const ws = checked(await owner.from("workspaces").insert({ organization_id: org, name: "Privilege fixture" }).select("id").single());
    if (!ws) throw new Error("Missing workspace"); workspace = ws.id;
    for (const [db, label, role] of [[editor, "editor", "creator"], [manager, "admin", "admin"]] as const) {
      const token = checked(await owner.rpc("create_invitation", { org_id: org, email_address: emails[label] ?? "", member_role: role, ...(label === "editor" ? { target_workspace: workspace } : {}) }));
      if (!token) throw new Error("Missing invitation"); checked(await db.rpc("accept_invitation", { raw_token: token }));
    }
    const p = checked(await editor.from("presentations").insert({ organization_id: org, workspace_id: workspace, owner_id: editorId, title: "Privilege fixture" }).select("id,draft_version").single());
    if (!p) throw new Error("Missing presentation"); presentation = p.id; initialVersion = p.draft_version;
    const chapter = newChapter("Fictional privilege fixture"); chapter.blocks = [createBlock("heading")];
    const document = JSON.parse(JSON.stringify({ title: "Privilege fixture", subtitle: "", description: "", branding: {}, chapters: [chapter] })) as Json;
    initialVersion = checked(await editor.rpc("save_presentation_draft", { target: presentation, expected_version: initialVersion, document })) ?? initialVersion;
    revision = checked(await editor.rpc("publish_presentation", { target: presentation, expected_version: initialVersion, visibility_setting: "private" })) ?? "";
    if (!revision) throw new Error("Missing revision");
    checked(await manager.rpc("create_invitation", { org_id: org, email_address: `pending-${crypto.randomUUID()}@example.com`, member_role: "viewer" }));
    const pending = checked(await manager.from("invitations").select("id").eq("organization_id", org).is("accepted_at", null).single());
    if (!pending) throw new Error("Missing pending invitation"); invitation = pending.id;
    expect(checked(await editor.from("workspace_members").select("role").eq("workspace_id", workspace).eq("user_id", editorId).single())).toEqual({ role: "editor" });
    expect(checked(await manager.from("user_roles").select("role").eq("organization_id", org).eq("user_id", users[2] ?? "").single())).toEqual({ role: "admin" });
  }, 60000);
  afterAll(async () => { await cleanupDatabaseFixtures(admin, organizations, users); }, 30000);

  it.each(["publication_visibility", "published_revision_id", "draft_version", "production_metadata"] as const)("rejects editor update of presentations.%s", async column => {
    const fields: Database["public"]["Tables"]["presentations"]["Update"] = column === "publication_visibility" ? { publication_visibility: "public" }
      : column === "published_revision_id" ? { published_revision_id: crypto.randomUUID() }
      : column === "draft_version" ? { draft_version: 100 } : { production_metadata: {} };
    denied(await editor.from("presentations").update(fields).eq("id", presentation));
  });
  it.each(["draft_version", "publication_visibility"] as const)("rejects editor insert setting %s", async column => {
    const fields: Database["public"]["Tables"]["presentations"]["Insert"] = { organization_id: org, workspace_id: workspace, owner_id: editorId, title: "Forbidden insert",
      ...(column === "draft_version" ? { draft_version: 100 } : { publication_visibility: "public" }) };
    denied(await editor.from("presentations").insert(fields));
  });
  it("allows normal editor title, subtitle, description and status updates", async () => {
    const fields = { title: "Edited title", subtitle: "Edited subtitle", description: "Edited description", status: "in_review" };
    expect(checked(await editor.from("presentations").update(fields).eq("id", presentation).select("title,subtitle,description,status").single())).toEqual(fields);
  });
  it.each(["assigned_role", "invited_email", "token_hash"] as const)("rejects admin invitation update of %s", async column => {
    const fields: Database["public"]["Tables"]["invitations"]["Update"] = column === "assigned_role" ? { assigned_role: "admin" }
      : column === "invited_email" ? { invited_email: "forged@example.com" } : { token_hash: "forged-token" };
    denied(await manager.from("invitations").update(fields).eq("id", invitation));
  });
  it("allows an org admin to revoke an invitation", async () => {
    const revoked_at = new Date().toISOString();
    const row = checked(await manager.from("invitations").update({ revoked_at }).eq("id", invitation).select("revoked_at").single());
    expect(new Date(row?.revoked_at ?? "").toISOString()).toBe(revoked_at);
  });
  it("rejects an org admin update of slug", async () => {
    denied(await manager.from("organizations").update({ slug: "forged-slug" }).eq("id", org));
  });
  it("allows an org admin update of name and branding", async () => {
    const fields = { name: "Renamed fictional organization", branding: { brand_name: "Fictional brand" } };
    expect(checked(await manager.from("organizations").update(fields).eq("id", org).select("name,branding").single())).toEqual(fields);
  });
  it.each(["media_assets", "presentations", "user_roles"] as const)("returns an anonymous permission error on %s", async table => {
    denied(await anon.from(table).select("id"));
  });
  it("allows anonymous subscription plan reads and returns seeded rows", async () => {
    const rows = checked(await anon.from("subscription_plans").select("id,name"));
    expect(rows?.length).toBeGreaterThan(0);
  });
  it("keeps production metadata unreadable directly", async () => {
    denied(await editor.from("presentations").select("production_metadata").eq("id", presentation));
  });
  it.each(["user_roles", "workspace_members", "presentation_revisions"] as const)("rejects a signed-in direct insert into %s", async table => {
    if (table === "user_roles") denied(await editor.from(table).insert({ organization_id: org, user_id: editorId, role: "owner" }));
    else if (table === "workspace_members") denied(await editor.from(table).insert({ organization_id: org, workspace_id: workspace, user_id: editorId, role: "admin" }));
    else denied(await editor.from(table).insert({ organization_id: org, presentation_id: presentation, revision_number: 2, snapshot: {}, published_by: editorId }));
  });
  it.each(["user_roles", "workspace_members", "presentation_revisions"] as const)("rejects a signed-in direct update of %s", async table => {
    if (table === "presentation_revisions") denied(await editor.from(table).update({ snapshot: {} }).eq("id", revision));
    else denied(await editor.from(table).update({ role: "admin" }).eq("organization_id", org).eq("user_id", editorId));
  });
  it.each(["user_roles", "workspace_members", "presentation_revisions"] as const)("rejects a signed-in direct delete from %s", async table => {
    denied(await editor.from(table).delete().eq("organization_id", org));
  });
  it.each(["anonymous_event_counters", "request_counters"] as const)("denies signed-in direct counter access on %s", async table => {
    denied(await editor.from(table).select("*"));
  });
});