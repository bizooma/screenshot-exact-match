import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"], adminKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
function client(credential: string) {
  if (!url) throw new Error("Missing test backend");
  return createClient<Database>(url, credential, { auth: { persistSession: false, autoRefreshToken: false, storageKey: crypto.randomUUID() }, global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (credential.startsWith("sb_") && h.get("Authorization") === `Bearer ${credential}`) h.delete("Authorization"); h.set("apikey", credential); return fetch(input, { ...init, headers: h }); } } });
}
function checked<T extends { data: unknown; error: { message: string } | null }>(result: T): T["data"] { if (result.error) throw new Error(result.error.message); return result.data; }
describe.skipIf(!url || !key || !adminKey)("invited workspace editor media", () => {
  let admin: SupabaseClient<Database>, owner: SupabaseClient<Database>, editor: SupabaseClient<Database>, outsider: SupabaseClient<Database>;
  const users: string[] = [], organizations: string[] = [], objects: string[] = [];
  let org = "", workspace = "", otherWorkspace = "", presentation = "", editorId = "", libraryAsset = "", unusedLibraryAsset = "", otherWorkspaceAsset = "", ownAsset = "";
  const path = (workspaceId: string | null) => `${org}/${workspaceId ? `w/${workspaceId}/` : ""}${crypto.randomUUID()}/fixture.png`;
  const body = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  async function upload(db: SupabaseClient<Database>, objectPath: string) { objects.push(objectPath); return db.storage.from("presenterhq-media").upload(objectPath, body, { contentType: "image/png" }); }
  async function register(db: SupabaseClient<Database>, objectPath: string, workspaceId: string | null, userId: string) {
    return db.from("media_assets").insert({ organization_id: org, workspace_id: workspaceId, uploaded_by: userId, filename: "fixture.png", storage_path: objectPath, mime_type: "image/png", file_size: body.length, asset_type: "image" }).select("id").single();
  }
  beforeAll(async () => {
    if (!key || !adminKey) throw new Error("Missing test credentials");
    admin = client(adminKey); owner = client(key); editor = client(key); outsider = client(key);
    let editorEmail = "";
    for (const [db, label] of [[owner, "owner"], [editor, "editor"], [outsider, "outsider"]] as const) {
      const email = `workspace-media-${label}-${crypto.randomUUID()}@example.com`, password = crypto.randomUUID() + "Aa!9";
      const created = checked(await admin.auth.admin.createUser({ email, password, email_confirm: true }));
      if (!created.user) throw new Error("Missing test user"); users.push(created.user.id);
      if (label === "editor") { editorEmail = email; editorId = created.user.id; }
      checked(await db.auth.signInWithPassword({ email, password }));
    }
    org = checked(await owner.rpc("create_organization", { org_name: "Fictional workspace media test" })) ?? "";
    if (!org) throw new Error("Missing organization"); organizations.push(org);
    const outsiderOrg = checked(await outsider.rpc("create_organization", { org_name: "Fictional outsider media test" }));
    if (!outsiderOrg) throw new Error("Missing outsider organization"); organizations.push(outsiderOrg);
    const ws = checked(await owner.from("workspaces").insert([{ organization_id: org, name: "Editable workspace" }, { organization_id: org, name: "Other workspace" }]).select("id"));
    workspace = ws?.[0]?.id ?? ""; otherWorkspace = ws?.[1]?.id ?? "";
    if (!workspace || !otherWorkspace) throw new Error("Missing workspaces");
    const token = checked(await owner.rpc("create_invitation", { org_id: org, email_address: editorEmail, member_role: "creator", target_workspace: workspace }));
    if (!token) throw new Error("Missing invitation"); checked(await editor.rpc("accept_invitation", { raw_token: token }));
    const ownerId = users[0]; if (!ownerId) throw new Error("Missing owner");
    for (const [scope, label] of [[null, "library"], [null, "unused"], [otherWorkspace, "other"]] as const) {
      const objectPath = path(scope); checked(await upload(owner, objectPath)); const asset = checked(await register(owner, objectPath, scope, ownerId));
      if (!asset) throw new Error("Missing asset");
      if (label === "library") libraryAsset = asset.id; else if (label === "unused") unusedLibraryAsset = asset.id; else otherWorkspaceAsset = asset.id;
    }
    const p = checked(await owner.from("presentations").insert({ organization_id: org, workspace_id: workspace, owner_id: ownerId, title: "Fictional referenced media draft", cover_asset_id: libraryAsset }).select("id").single());
    if (!p) throw new Error("Missing presentation"); presentation = p.id;
  }, 60000);
  afterAll(async () => {
    if (!admin) return;
    const errors: string[] = [];
    for (const id of organizations) { const r = await admin.from("organizations").delete().eq("id", id); if (r.error) errors.push(r.error.message); }
    if (objects.length) { const r = await admin.storage.from("presenterhq-media").remove(objects); if (r.error) errors.push(r.error.message); }
    for (const id of users) { const r = await admin.auth.admin.deleteUser(id); if (r.error) errors.push(r.error.message); }
    expect(errors).toEqual([]);
  }, 30000);
  it("receives organization viewer and workspace editor roles through an invitation", async () => {
    expect(checked(await editor.from("user_roles").select("role").eq("organization_id", org).eq("user_id", editorId).single())).toEqual({ role: "viewer" });
    expect(checked(await editor.from("workspace_members").select("role").eq("workspace_id", workspace).eq("user_id", editorId).single())).toEqual({ role: "editor" });
  });
  it("uploads and registers under its own workspace", async () => {
    const objectPath = path(workspace); expect((await upload(editor, objectPath)).error).toBeNull();
    const r = await register(editor, objectPath, workspace, editorId); expect(r.error).toBeNull(); ownAsset = r.data?.id ?? ""; expect(ownAsset).not.toBe("");
  });
  it.each(["organization", "other workspace"])("cannot upload or register under %s", async label => {
    const scope = label === "organization" ? null : otherWorkspace, objectPath = path(scope);
    expect((await upload(editor, objectPath)).error).not.toBeNull(); expect((await register(editor, objectPath, scope, editorId)).error).not.toBeNull();
  });
  it("lists its workspace media but neither the organization library nor another workspace", async () => {
    const rows = checked(await editor.from("media_assets").select("id").eq("organization_id", org));
    expect(rows).toEqual([{ id: ownAsset }]); expect(rows?.map(a => a.id)).not.toContain(otherWorkspaceAsset);
    expect(rows?.map(a => a.id)).not.toContain(libraryAsset); expect(rows?.map(a => a.id)).not.toContain(unusedLibraryAsset);
  });
  it("resolves an owner-placed library asset but not an unused library asset", async () => {
    const r = await editor.rpc("read_draft_asset_paths", { target: presentation, assets: [libraryAsset, unusedLibraryAsset] });
    expect(r.error).toBeNull(); expect(r.data).toEqual([{ id: libraryAsset, path: objects[0] }]);
  });
  it("returns no draft paths to another organization", async () => {
    const r = await outsider.rpc("read_draft_asset_paths", { target: presentation, assets: [libraryAsset, ownAsset] });
    expect(r.error?.message).toContain("Not authorized"); expect(r.data).toBeNull();
  });
});
