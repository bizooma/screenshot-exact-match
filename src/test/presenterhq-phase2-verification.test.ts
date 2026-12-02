import { beforeAll, afterAll, describe, it, expect } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { newChapter, type PresentationDocument } from "@/lib/presenterhq/studio-schema";
import { createBlock } from "@/lib/presenterhq/block-registry";
const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"], adminKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
function client(credential: string) { if (!url) throw new Error("Missing test backend"); return createClient<Database>(url, credential, { auth: { persistSession: false, autoRefreshToken: false, storageKey: crypto.randomUUID() }, global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (credential.startsWith("sb_") && h.get("Authorization") === `Bearer ${credential}`) h.delete("Authorization"); h.set("apikey", credential); return fetch(input, { ...init, headers: h }); } } }); }
const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as Json;
const BUCKET = "presenterhq-media";
describe.skipIf(!url || !key || !adminKey)("Phase 2 media, revocation and public exposure verification", () => {
  let admin: SupabaseClient<Database>, owner: SupabaseClient<Database>, outsider: SupabaseClient<Database>, member: SupabaseClient<Database>, anon: SupabaseClient<Database>;
  const users: string[] = [], orgs: string[] = []; let org = "", pid = "", ownerId = "", memberId = "", path = "", assetId = "", version = 0, doc: PresentationDocument;
  beforeAll(async () => {
    if (!key || !adminKey) throw new Error("Missing credentials");
    admin = client(adminKey); owner = client(key); outsider = client(key); member = client(key); anon = client(key);
    const password = `Test-${crypto.randomUUID()}!9`, suffix = crypto.randomUUID(); const emails: Record<string, string> = {};
    for (const [db, label] of [[owner, "owner"], [outsider, "outsider"], [member, "member"]] as const) {
      const email = `phase2v-${label}-${suffix}@example.com`; emails[label] = email;
      const u = await admin.auth.admin.createUser({ email, password, email_confirm: true }); if (!u.data.user) throw new Error("user"); users.push(u.data.user.id);
      if (label === "owner") ownerId = u.data.user.id; if (label === "member") memberId = u.data.user.id;
      if ((await db.auth.signInWithPassword({ email, password })).error) throw new Error("sign-in");
      if (label !== "member") { const o = await db.rpc("create_organization", { org_name: `Verify ${label}` }); if (!o.data) throw new Error("org"); orgs.push(o.data); if (label === "owner") org = o.data; }
    }
    const w = await owner.from("workspaces").insert({ organization_id: org, name: "Verify" }).select("id").single(); if (!w.data) throw new Error("ws");
    const p = await owner.from("presentations").insert({ organization_id: org, workspace_id: w.data.id, owner_id: ownerId, title: "Verify" }).select("id").single(); if (!p.data) throw new Error("p"); pid = p.data.id;
    path = `${org}/${crypto.randomUUID()}/private.png`;
    const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), c => c.charCodeAt(0));
    const up = await owner.storage.from(BUCKET).upload(path, png, { contentType: "image/png" }); if (up.error) throw new Error(`upload ${up.error.message}`);
    const a = await owner.from("media_assets").insert({ organization_id: org, uploaded_by: ownerId, filename: "private.png", storage_path: path, mime_type: "image/png", file_size: png.length, asset_type: "image" }).select("id").single(); if (!a.data) throw new Error("asset"); assetId = a.data.id;
    const token = await owner.rpc("create_invitation", { org_id: org, email_address: emails["member"] ?? "", member_role: "creator" }); if (!token.data) throw new Error(`invite ${token.error?.message}`);
    if ((await member.rpc("accept_invitation", { raw_token: token.data })).error) throw new Error("accept");
    const img = createBlock("image"); img.config["assetId"] = assetId; img.config["alt"] = "Private"; const c = newChapter("Media"); c.blocks = [img]; c.narration.script = "Confidential script";
    doc = { title: "Verify", subtitle: "", description: "", branding: {}, chapters: [c] };
    const s = await owner.rpc("save_presentation_draft", { target: pid, expected_version: 0, document: json(doc) }); if (s.data == null) throw new Error(`save ${s.error?.message}`); version = s.data;
  }, 90000);
  afterAll(async () => { if (!admin) return; for (const o of orgs) await admin.from("organizations").delete().eq("id", o); await admin.storage.from(BUCKET).remove([path]); for (const u of users) await admin.auth.admin.deleteUser(u); }, 30000);

  it("blocks anonymous and other-organization reads, guessed paths and listing", async () => {
    expect((await anon.storage.from(BUCKET).download(path)).error).not.toBeNull();
    expect((await outsider.storage.from(BUCKET).download(path)).error).not.toBeNull();
    expect((await outsider.storage.from(BUCKET).createSignedUrl(path, 60)).error).not.toBeNull();
    expect((await outsider.storage.from(BUCKET).createSignedUrl(`${org}/${crypto.randomUUID()}/guess.png`, 60)).error).not.toBeNull();
    expect((await outsider.storage.from(BUCKET).list(org)).data ?? []).toEqual([]);
    expect((await outsider.from("media_assets").select("id").eq("organization_id", org)).data).toEqual([]);
    const raw = await fetch(`${url}/storage/v1/object/public/${BUCKET}/${path}`); expect(raw.ok).toBe(false);
    expect((await owner.storage.from(BUCKET).download(path)).error).toBeNull();
  });
  it("signed URLs expire and members can sign until revoked", async () => {
    const signed = await owner.storage.from(BUCKET).createSignedUrl(path, 2); if (!signed.data) throw new Error("sign");
    expect((await fetch(signed.data.signedUrl)).status).toBe(200);
    await new Promise(r => setTimeout(r, 3500));
    expect((await fetch(signed.data.signedUrl)).ok).toBe(false);
    expect((await member.storage.from(BUCKET).createSignedUrl(path, 60)).error).toBeNull();
    expect((await owner.rpc("remove_member", { org_id: org, member_id: memberId })).error).toBeNull();
    expect((await member.storage.from(BUCKET).createSignedUrl(path, 60)).error).not.toBeNull();
    expect((await member.rpc("read_presentation_draft", { target: pid })).error).not.toBeNull();
  }, 20000);
  it("published revisions keep their media after the draft drops it, and public views expose nothing private", async () => {
    const pub = await owner.rpc("publish_presentation", { target: pid, expected_version: version, visibility_setting: "public" }); expect(pub.error).toBeNull();
    const without = { ...doc, chapters: [{ ...newChapter("Rewritten"), id: doc.chapters[0]?.id ?? crypto.randomUUID() }] };
    expect((await owner.rpc("save_presentation_draft", { target: pid, expected_version: version, document: json(without) })).error).toBeNull();
    expect((await owner.storage.from(BUCKET).remove([path])).data ?? []).toEqual([]);
    expect((await owner.storage.from(BUCKET).download(path)).error).toBeNull();
    const view = await anon.rpc("read_published_presentation", { target: pid }); expect(view.error).toBeNull();
    const text = JSON.stringify(view.data);
    expect(text).toContain("Media"); expect(text).not.toContain("Rewritten"); expect(text).not.toContain("Confidential script"); expect(text).not.toContain("signoff");
    expect(text).not.toContain(ownerId);
    expect((await anon.rpc("read_presentation_asset_paths", { target: pid, assets: [assetId] })).data).toEqual([{ id: assetId, path }]);
    expect((await anon.rpc("read_presentation_draft", { target: pid })).error).not.toBeNull();
    for (const t of ["presentations", "presentation_chapters", "presentation_revisions", "media_assets", "organizations", "workspaces", "profiles", "user_roles"] as const) expect((await anon.from(t).select("*").limit(5)).data ?? []).toEqual([]);
    expect((await anon.storage.from(BUCKET).download(path)).error).not.toBeNull();
  }, 30000);
});
