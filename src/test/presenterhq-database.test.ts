import { cleanupDatabaseFixtures } from "./database-cleanup";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
const url = process.env["SUPABASE_URL"];
const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
const adminKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
const available = !!url && !!key && !!adminKey;
function client(credential: string) {
  if (!url) throw new Error("Test backend missing");
  return createClient<Database>(url, credential, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      storageKey: `test-${crypto.randomUUID()}`,
    },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (credential.startsWith("sb_") && headers.get("Authorization") === `Bearer ${credential}`)
          headers.delete("Authorization");
        headers.set("apikey", credential);
        return fetch(input, { ...init, headers });
      },
    },
  });
}
describe.skipIf(!available)("PresenterHQ database authorization", () => {
  let admin: SupabaseClient<Database>,
    a: SupabaseClient<Database>,
    b: SupabaseClient<Database>,
    anon: SupabaseClient<Database>;
  const users: string[] = [];
  const orgs: string[] = [];
  let workspaceA = "",
    workspaceB = "",
    presentationA = "",
    presentationB = "",
    userA = "",
    emailB = "",
    token = "";
  beforeAll(async () => {
    if (!key || !adminKey) throw new Error("Test credentials unavailable");
    admin = client(adminKey);
    a = client(key);
    b = client(key);
    anon = client(key);
    const suffix = crypto.randomUUID();
    const password = `Test-${crypto.randomUUID()}!9`;
    const emailA = `presenter-test-a-${suffix}@example.com`;
    emailB = `presenter-test-b-${suffix}@example.com`;
    for (const [email, db] of [
      [emailA, a],
      [emailB, b],
    ] as const) {
      const result = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: "Authorization test" },
      });
      if (result.error || !result.data.user) throw new Error("Unable to provision test account");
      users.push(result.data.user.id);
      const login = await db.auth.signInWithPassword({ email, password });
      if (login.error) throw new Error("Unable to sign in test account");
    }
    userA = users[0] ?? "";
    for (const [db, label] of [
      [a, "A"],
      [b, "B"],
    ] as const) {
      const result = await db.rpc("create_organization", { org_name: `Isolation Test ${label}` });
      if (result.error || !result.data) throw new Error("Unable to create test organization");
      orgs.push(result.data);
    }
    const orgA = orgs[0],
      orgB = orgs[1],
      uidB = users[1];
    if (!orgA || !orgB || !uidB) throw new Error("Missing fixture");
    const wa = await a
      .from("workspaces")
      .insert({ organization_id: orgA, name: "Private A" })
      .select("id")
      .single();
    const wb = await b
      .from("workspaces")
      .insert({ organization_id: orgB, name: "Private B" })
      .select("id")
      .single();
    if (wa.error || wb.error || !wa.data || !wb.data)
      throw new Error(
        `Unable to create workspaces: ${wa.error?.message ?? wb.error?.message ?? "No row returned"}`,
      );
    workspaceA = wa.data.id;
    workspaceB = wb.data.id;
    const pa = await a
      .from("presentations")
      .insert({
        organization_id: orgA,
        workspace_id: workspaceA,
        owner_id: userA,
        title: "Private draft A",
      })
      .select("id")
      .single();
    const pb = await b
      .from("presentations")
      .insert({
        organization_id: orgB,
        workspace_id: workspaceB,
        owner_id: uidB,
        title: "Private draft B",
      })
      .select("id")
      .single();
    if (pa.error || pb.error || !pa.data || !pb.data)
      throw new Error("Unable to create private drafts");
    presentationA = pa.data.id;
    presentationB = pb.data.id;
  }, 60000);
  afterAll(async () => {
    await cleanupDatabaseFixtures(admin, orgs, users, orgs.map(org => `${org}/security-test.pdf`));
  }, 30000);
  it("creates owner-only profiles automatically", async () => {
    const own = await a.from("profiles").select("full_name").eq("id", userA);
    expect(own.data?.[0]?.full_name).toBe("Authorization test");
    const other = await b.from("profiles").select("id").eq("id", userA);
    expect(other.data).toEqual([]);
  });
  it("isolates organization and workspace reads in both directions", async () => {
    const orgA = orgs[0],
      orgB = orgs[1];
    if (!orgA || !orgB) throw new Error("Missing org");
    expect((await a.from("organizations").select("id").eq("id", orgB)).data).toEqual([]);
    expect((await b.from("organizations").select("id").eq("id", orgA)).data).toEqual([]);
    expect((await a.from("workspaces").select("id").eq("id", workspaceB)).data).toEqual([]);
    expect((await b.from("workspaces").select("id").eq("id", workspaceA)).data).toEqual([]);
  });
  it("denies anonymous and cross-tenant private draft access", async () => {
    expect((await a.from("presentations").select("id").eq("id", presentationB)).data).toEqual([]);
    expect((await b.from("presentations").select("id").eq("id", presentationA)).data).toEqual([]);
    const publicRead = await anon.from("presentations").select("id").eq("id", presentationA);
    expect(publicRead.error?.code).toBe("42501");
    expect(publicRead.error?.message).toContain("permission denied");
  });
  it("blocks cross-tenant inserts and composite parent forgery", async () => {
    const orgA = orgs[0],
      orgB = orgs[1];
    if (!orgA || !orgB) throw new Error("Missing org");
    expect(
      (await a.from("workspaces").insert({ organization_id: orgB, name: "Unauthorized" })).error,
    ).not.toBeNull();
    expect(
      (
        await a
          .from("presentations")
          .insert({
            organization_id: orgB,
            workspace_id: workspaceA,
            owner_id: userA,
            title: "Forged parent",
          })
      ).error,
    ).not.toBeNull();
  });
  it("cannot self-assign a privileged role", async () => {
    const orgB = orgs[1];
    if (!orgB) throw new Error("Missing org");
    expect(
      (await a.from("user_roles").insert({ organization_id: orgB, user_id: userA, role: "owner" }))
        .error,
    ).not.toBeNull();
  });
  it("allows only a matching verified invitee and preserves workspace restrictions", async () => {
    const orgA = orgs[0];
    if (!orgA) throw new Error("Missing org");
    const result = await a.rpc("create_invitation", {
      org_id: orgA,
      email_address: emailB,
      member_role: "viewer",
      target_workspace: workspaceA,
    });
    expect(result.error).toBeNull();
    token = result.data ?? "";
    expect(token.length).toBeGreaterThan(20);
    expect((await a.rpc("accept_invitation", { raw_token: token })).error).not.toBeNull();
    expect((await b.rpc("accept_invitation", { raw_token: token })).error).toBeNull();
    expect((await b.from("presentations").select("id").eq("id", presentationA)).data?.[0]?.id).toBe(
      presentationA,
    );
    expect(
      (
        await b
          .from("presentations")
          .update({ title: "Viewer edit" })
          .eq("id", presentationA)
          .select("id")
      ).data,
    ).toEqual([]);
    expect((await b.rpc("accept_invitation", { raw_token: token })).error).not.toBeNull();
  });
  it("revocation immediately removes assigned workspace access", async () => {
    const orgA = orgs[0],
      uidB = users[1];
    if (!orgA || !uidB) throw new Error("Missing fixture");
    expect((await a.rpc("remove_member", { org_id: orgA, member_id: uidB })).error).toBeNull();
    expect((await b.from("presentations").select("id").eq("id", presentationA)).data).toEqual([]);
  });
  it("rejects expired invitations and ownership invitations", async () => {
    const orgA = orgs[0];
    if (!orgA) throw new Error("Missing org");
    expect(
      (
        await a.rpc("create_invitation", {
          org_id: orgA,
          email_address: emailB,
          member_role: "owner",
        })
      ).error,
    ).not.toBeNull();
    const invite = await a.rpc("create_invitation", {
      org_id: orgA,
      email_address: emailB,
      member_role: "viewer",
    });
    if (!invite.data) throw new Error("Missing invitation");
    const updated = await admin
      .from("invitations")
      .update({ expires_at: "2020-01-01T00:00:00Z" })
      .eq("organization_id", orgA)
      .is("accepted_at", null);
    expect(updated.error).toBeNull();
    expect((await b.rpc("accept_invitation", { raw_token: invite.data })).error).not.toBeNull();
  });
  it("denies cross-tenant media upload and signed file access", async () => {
    const orgA = orgs[0];
    if (!orgA) throw new Error("Missing org");
    const path = `${orgA}/security-test.pdf`;
    const upload = await b.storage
      .from("presenterhq-media")
      .upload(path, new Blob(["forbidden"], { type: "application/pdf" }), {
        contentType: "application/pdf",
      });
    expect(upload.error).not.toBeNull();
    expect(
      (await b.storage.from("presenterhq-media").createSignedUrl(path, 60)).error,
    ).not.toBeNull();
  }, 30000);
});
