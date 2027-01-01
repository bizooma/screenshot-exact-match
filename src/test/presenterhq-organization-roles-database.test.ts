import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { newChapter, type PresentationDocument } from "@/lib/presenterhq/studio-schema";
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
const json = (value: unknown): Json => JSON.parse(JSON.stringify(value)) as Json;
type Actor = { db: SupabaseClient<Database>; id: string; email: string };
type Packet = { version: number; document: PresentationDocument };

describe.skipIf(!url || !key || !adminKey)("organization-wide invitation roles for real users", () => {
  let admin: SupabaseClient<Database>;
  const actors: Record<string, Actor> = {}, organizations: string[] = [], users: string[] = [], paths: string[] = [];
  let org = "", unrelatedOrg = "", beforeCount = 0;
  const workspaces: string[] = [], presentations: string[] = [], drafts: string[] = [], published: string[] = [];
  const actor = (name: string) => { const value = actors[name]; if (!value) throw new Error(`Missing actor ${name}`); return value; };
  const workspace = (index: number) => { const value = workspaces[index]; if (!value) throw new Error("Missing workspace"); return value; };
  async function invite(name: string, role: string, target?: string) {
    const person = actor(name);
    const token = checked(await actor("owner").db.rpc("create_invitation", {
      org_id: org, email_address: person.email, member_role: role, ...(target ? { target_workspace: target } : {}),
    }));
    if (!token) throw new Error("Missing invitation");
    expect(checked(await person.db.rpc("accept_invitation", { raw_token: token }))).toBe(org);
    return token;
  }
  async function orgRole(name: string) {
    const person = actor(name);
    return checked(await person.db.from("user_roles").select("role").eq("organization_id", org).eq("user_id", person.id).single())?.role;
  }
  async function workspaceRole(name: string) {
    const person = actor(name);
    return checked(await person.db.from("workspace_members").select("role").eq("workspace_id", workspace(0)).eq("user_id", person.id).single())?.role;
  }
  async function visible(name: string, expectedWorkspaces: string[], expectedPresentations: string[]) {
    const db = actor(name).db;
    const ws = checked(await db.from("workspaces").select("id").eq("organization_id", org));
    const ps = checked(await db.from("presentations").select("id").eq("organization_id", org));
    expect(ws?.map(row => row.id).sort()).toEqual([...expectedWorkspaces].sort());
    expect(ps?.map(row => row.id).sort()).toEqual([...expectedPresentations].sort());
  }
  function ownPresentations(index: number) { return [drafts[index] ?? "", published[index] ?? ""]; }
  function storagePath(target?: string) { return `${org}/${target ? `w/${target}/` : ""}${crypto.randomUUID()}/fixture.png`; }
  async function upload(name: string, target?: string) {
    const path = storagePath(target); paths.push(path);
    const person = actor(name), body = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const result = await person.db.storage.from("presenterhq-media").upload(path, body, { contentType: "image/png" });
    return { result, path, person, body };
  }
  beforeAll(async () => {
    if (!key || !adminKey) throw new Error("Missing test credentials");
    admin = client(adminKey);
    const count = await admin.from("organizations").select("id", { count: "exact", head: true });
    checked(count); beforeCount = count.count ?? -1;
    console.log(`Organization role tests: organizations before=${beforeCount}`);
    for (const name of ["owner", "creator", "viewer", "presenter", "scoped", "scopedViewer", "upgrade", "removed", "outsider"]) {
      const email = `org-roles-${name.toLowerCase()}-${crypto.randomUUID()}@example.com`, password = crypto.randomUUID() + "Aa!9";
      const created = checked(await admin.auth.admin.createUser({ email, password, email_confirm: true }));
      if (!created.user) throw new Error("Missing test user");
      users.push(created.user.id);
      const db = client(key); actors[name] = { db, email, id: created.user.id };
      checked(await db.auth.signInWithPassword({ email, password }));
    }
    org = checked(await actor("owner").db.rpc("create_organization", { org_name: "Fictional organization-wide role test" })) ?? "";
    if (!org) throw new Error("Missing organization"); organizations.push(org);
    unrelatedOrg = checked(await actor("outsider").db.rpc("create_organization", { org_name: "Fictional unrelated role test" })) ?? "";
    if (!unrelatedOrg) throw new Error("Missing unrelated organization"); organizations.push(unrelatedOrg);
    for (let index = 0; index < 2; index++) {
      const ws = checked(await actor("owner").db.from("workspaces").insert({ organization_id: org, name: `Workspace ${index + 1}` }).select("id").single());
      if (!ws) throw new Error("Missing inserted workspace"); workspaces.push(ws.id);
      for (const state of ["draft", "published"]) {
        const p = checked(await actor("owner").db.from("presentations").insert({ organization_id: org, workspace_id: ws.id, owner_id: actor("owner").id, title: `Fictional ${state} ${index + 1}` }).select("id,draft_version").single());
        if (!p) throw new Error("Missing presentation"); presentations.push(p.id);
        const chapter = newChapter("Fictional chapter"); chapter.blocks = [createBlock("heading")];
        const document = { title: `Fictional ${state} ${index + 1}`, subtitle: "", description: "", branding: {}, chapters: [chapter] };
        const version = checked(await actor("owner").db.rpc("save_presentation_draft", { target: p.id, expected_version: p.draft_version, document: json(document) }));
        if (version === null) throw new Error("Missing draft version");
        if (state === "published") {
          checked(await actor("owner").db.rpc("publish_presentation", { target: p.id, expected_version: version, visibility_setting: "private" }));
          published.push(p.id);
        } else drafts.push(p.id);
      }
    }
    for (const name of ["creator", "viewer", "presenter", "removed"]) await invite(name, name === "removed" ? "creator" : name);
    await invite("scoped", "creator", workspace(0));
    await invite("scopedViewer", "viewer", workspace(0));
    await invite("upgrade", "viewer", workspace(0));
    const sample = await upload("owner"); checked(sample.result);
    checked(await actor("owner").db.from("media_assets").insert({ organization_id: org, uploaded_by: sample.person.id, filename: "fixture.png", storage_path: sample.path, mime_type: "image/png", file_size: sample.body.length, asset_type: "image" }));
  }, 120000);
  afterAll(async () => {
    await cleanupDatabaseFixtures(admin, organizations, users, paths);
    const count = await admin.from("organizations").select("id", { count: "exact", head: true }); checked(count);
    console.log(`Organization role tests: organizations after=${count.count}`);
    expect(count.count).toBe(beforeCount);
  }, 60000);

  it.each(["owner", "creator", "viewer", "presenter"])("%s lists both workspaces and all four presentations", async name => {
    await visible(name, workspaces, presentations);
    expect(await orgRole(name)).toBe(name);
  });
  it.each([0, 1])("creator creates, reads and saves a presentation in workspace %s", async index => {
    const person = actor("creator");
    const p = checked(await person.db.from("presentations").insert({ organization_id: org, workspace_id: workspace(index), owner_id: person.id, title: "Creator draft" }).select("id").single());
    if (!p) throw new Error("Missing creator presentation");
    const packet = checked(await person.db.rpc("read_presentation_draft", { target: p.id })) as unknown as Packet;
    expect(checked(await person.db.rpc("save_presentation_draft", { target: p.id, expected_version: packet.version, document: json({ ...packet.document, description: "Saved by organization creator" }) }))).toBe(packet.version + 1);
    const saved = checked(await person.db.rpc("read_presentation_draft", { target: p.id })) as unknown as Packet;
    expect(saved.document.description).toBe("Saved by organization creator");
    checked(await person.db.from("presentations").delete().eq("id", p.id));
  });
  it.each([0, 1])("creator reads and saves existing drafts in workspace %s without changing publication", async index => {
    const target = drafts[index] ?? "", publishedTarget = published[index] ?? "";
    const before = checked(await actor("owner").db.rpc("read_published_presentation", { target: publishedTarget }));
    for (const id of [target, publishedTarget]) {
      const packet = checked(await actor("creator").db.rpc("read_presentation_draft", { target: id })) as unknown as Packet;
      expect(checked(await actor("creator").db.rpc("save_presentation_draft", { target: id, expected_version: packet.version, document: json({ ...packet.document, description: "Organization creator edit" }) }))).toBe(packet.version + 1);
    }
    expect(checked(await actor("owner").db.rpc("read_published_presentation", { target: publishedTarget }))).toEqual(before);
  });
  it.each(["library", "workspace 1", "workspace 2"])("creator uploads and registers media in %s", async label => {
    const target = label === "library" ? undefined : workspace(label === "workspace 1" ? 0 : 1);
    const sample = await upload("creator", target); expect(sample.result.error).toBeNull();
    expect((await sample.person.db.from("media_assets").insert({ organization_id: org, workspace_id: target ?? null, uploaded_by: sample.person.id, filename: "fixture.png", storage_path: sample.path, mime_type: "image/png", file_size: sample.body.length, asset_type: "image" }).select("id").single()).error).toBeNull();
  });
  it("creator cannot create invitations or remove members", async () => {
    expect((await actor("creator").db.rpc("create_invitation", { org_id: org, email_address: actor("viewer").email, member_role: "viewer" })).error?.message).toContain("Not authorized");
    expect((await actor("creator").db.rpc("remove_member", { org_id: org, member_id: actor("viewer").id })).error?.message).toContain("Not authorized");
  });
  it("creator cannot update the organization or insert, update or delete workspaces", async () => {
    const db = actor("creator").db;
    expect(checked(await db.from("organizations").update({ name: "Forbidden rename" }).eq("id", org).select("id"))).toEqual([]);
    expect((await db.from("workspaces").insert({ organization_id: org, name: "Forbidden workspace" })).error).not.toBeNull();
    expect(checked(await db.from("workspaces").update({ name: "Forbidden rename" }).eq("id", workspace(0)).select("id"))).toEqual([]);
    expect(checked(await db.from("workspaces").delete().eq("id", workspace(0)).select("id"))).toEqual([]);
    expect(checked(await actor("owner").db.from("organizations").select("name").eq("id", org).single())?.name).toBe("Fictional organization-wide role test");
  });
  for (const name of ["viewer", "presenter"]) {
    it.each([0, 1])(`${name} reads published content but not drafts in workspace %s`, async index => {
      expect((await actor(name).db.rpc("read_published_presentation", { target: published[index] ?? "" })).error).toBeNull();
      for (const target of ownPresentations(index)) expect((await actor(name).db.rpc("read_presentation_draft", { target })).error?.message).toContain("Not authorized");
    });
    it(`${name} cannot insert presentations or browse media`, async () => {
      const person = actor(name);
      for (const target of workspaces) expect((await person.db.from("presentations").insert({ organization_id: org, workspace_id: target, owner_id: person.id, title: "Forbidden" })).error).not.toBeNull();
      expect(checked(await person.db.from("media_assets").select("id").eq("organization_id", org))).toEqual([]);
    });
    it.each(["library", "workspace 1", "workspace 2"])(`${name} cannot upload storage to %s`, async label => {
      expect((await upload(name, label === "library" ? undefined : workspace(label === "workspace 1" ? 0 : 1))).result.error).not.toBeNull();
    });
  }
  it("workspace creator receives member/editor and sees only its assigned workspace", async () => {
    expect(await orgRole("scoped")).toBe("member"); expect(await workspaceRole("scoped")).toBe("editor");
    await visible("scoped", [workspace(0)], ownPresentations(0));
    expect((await actor("scoped").db.rpc("read_presentation_draft", { target: drafts[0] ?? "" })).error).toBeNull();
    expect((await actor("scoped").db.rpc("read_presentation_draft", { target: drafts[1] ?? "" })).error?.message).toContain("Not authorized");
  });
  it("workspace viewer receives member/viewer and cannot read any draft", async () => {
    expect(await orgRole("scopedViewer")).toBe("member"); expect(await workspaceRole("scopedViewer")).toBe("viewer");
    await visible("scopedViewer", [workspace(0)], ownPresentations(0));
    for (const target of drafts) expect((await actor("scopedViewer").db.rpc("read_presentation_draft", { target })).error?.message).toContain("Not authorized");
    expect((await actor("scopedViewer").db.rpc("read_published_presentation", { target: published[0] ?? "" })).error).toBeNull();
    expect((await actor("scopedViewer").db.rpc("read_published_presentation", { target: published[1] ?? "" })).error).not.toBeNull();
  });
  it.each(["my_managed_organizations", "my_creator_organizations", "my_org_wide_organizations"] as const)("member is absent from %s", async helper => {
    expect(checked(await actor("scoped").db.rpc(helper))).toEqual([]);
    expect(checked(await actor("scopedViewer").db.rpc(helper))).toEqual([]);
  });
  it("member cannot be invited", async () => {
    expect((await actor("owner").db.rpc("create_invitation", { org_id: org, email_address: actor("upgrade").email, member_role: "member" })).error?.message).toContain("Invalid role");
  });
  it("workspace member upgrades to organization creator and is not downgraded by a workspace viewer invitation", async () => {
    expect(await orgRole("scoped")).toBe("member");
    await invite("scoped", "creator"); expect(await orgRole("scoped")).toBe("creator");
    await visible("scoped", workspaces, presentations);
    await invite("scoped", "viewer", workspace(0));
    expect(await orgRole("scoped")).toBe("creator"); expect(await workspaceRole("scoped")).toBe("editor");
  });
  it.each(["viewer", "presenter", "creator", "admin"])("organization role upgrades to %s and equal-rank acceptance preserves it", async role => {
    await invite("upgrade", role); expect(await orgRole("upgrade")).toBe(role);
    await invite("upgrade", role); expect(await orgRole("upgrade")).toBe(role);
  });
  it("lower organization and workspace invitations cannot downgrade an admin", async () => {
    for (const role of ["creator", "presenter", "viewer"]) { await invite("upgrade", role); expect(await orgRole("upgrade")).toBe("admin"); }
    await invite("upgrade", "viewer", workspace(0)); expect(await orgRole("upgrade")).toBe("admin");
  });
  it("workspace roles upgrade viewer to presenter to editor and never downgrade", async () => {
    for (const [invited, expected] of [["viewer", "viewer"], ["presenter", "presenter"], ["creator", "editor"], ["presenter", "editor"], ["viewer", "editor"]]) {
      if (!invited || !expected) throw new Error("Missing rank case");
      await invite("scopedViewer", invited, workspace(0));
      expect(await workspaceRole("scopedViewer")).toBe(expected); expect(await orgRole("scopedViewer")).toBe("member");
    }
  });
  it("owner is unchanged by every accepted invitation type", async () => {
    for (const role of ["admin", "creator", "presenter", "viewer"]) { await invite("owner", role); expect(await orgRole("owner")).toBe("owner"); }
    for (const role of ["creator", "presenter", "viewer"]) { await invite("owner", role, workspace(0)); expect(await orgRole("owner")).toBe("owner"); }
    expect(await workspaceRole("owner")).toBe("editor");
  });
  it("acceptance preserves token, email, expiration, revocation, single-use and audit checks", async () => {
    const owner = actor("owner").db, person = actor("viewer");
    const token = checked(await owner.rpc("create_invitation", { org_id: org, email_address: person.email, member_role: "viewer" }));
    if (!token) throw new Error("Missing token");
    expect((await actor("presenter").db.rpc("accept_invitation", { raw_token: token })).error?.message).toContain("invited email");
    expect((await client(key ?? "").rpc("accept_invitation", { raw_token: token })).error).not.toBeNull();
    expect((await person.db.rpc("accept_invitation", { raw_token: "unknown-token" })).error?.message).toContain("unavailable");
    checked(await person.db.rpc("accept_invitation", { raw_token: token }));
    expect((await person.db.rpc("accept_invitation", { raw_token: token })).error?.message).toContain("unavailable");
    const accepted = checked(await admin.from("invitations").select("id").eq("organization_id", org).eq("invited_email", person.email).not("accepted_at", "is", null));
    expect(accepted?.length).toBeGreaterThan(0);
    const logs = checked(await owner.from("audit_logs").select("resource_id").eq("organization_id", org).eq("user_id", person.id).eq("action", "invitation.accepted"));
    for (const row of accepted ?? []) expect(logs?.map(log => log.resource_id)).toContain(row.id);
    for (const state of ["expired", "revoked"]) {
      const pending = checked(await owner.rpc("create_invitation", { org_id: org, email_address: person.email, member_role: "viewer" }));
      if (!pending) throw new Error("Missing token");
      checked(await admin.from("invitations").update(state === "expired" ? { expires_at: "2020-01-01T00:00:00Z" } : { revoked_at: new Date().toISOString() }).eq("organization_id", org).eq("invited_email", person.email).is("accepted_at", null));
      expect((await person.db.rpc("accept_invitation", { raw_token: pending })).error?.message).toContain("unavailable");
    }
  });
  it("removal revokes both organization-wide and workspace access immediately", async () => {
    await invite("removed", "creator", workspace(0));
    await visible("removed", workspaces, presentations);
    checked(await actor("owner").db.rpc("remove_member", { org_id: org, member_id: actor("removed").id }));
    await visible("removed", [], []);
    expect(checked(await actor("removed").db.from("workspace_members").select("id").eq("organization_id", org))).toEqual([]);
    expect((await actor("removed").db.rpc("read_published_presentation", { target: published[0] ?? "" })).error).not.toBeNull();
    expect((await upload("removed")).result.error).not.toBeNull();
  });
  it("unrelated organization users see none of the target organization", async () => {
    await visible("outsider", [], []);
    expect(checked(await actor("outsider").db.from("organizations").select("id").eq("id", unrelatedOrg))).toEqual([{ id: unrelatedOrg }]);
    for (const target of published) expect((await actor("outsider").db.rpc("read_published_presentation", { target })).error).not.toBeNull();
    expect((await upload("outsider", workspace(0))).result.error).not.toBeNull();
  });
});