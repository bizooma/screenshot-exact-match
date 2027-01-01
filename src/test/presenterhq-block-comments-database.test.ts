import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { newChapter } from "@/lib/presenterhq/studio-schema";
import { createBlock } from "@/lib/presenterhq/block-registry";
import { cleanupDatabaseFixtures } from "./database-cleanup";

const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"], adminKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
const json = (value: unknown) => JSON.parse(JSON.stringify(value)) as Json;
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
function checked<T extends { data: unknown; error: { message: string } | null }>(result: T): NonNullable<T["data"]> {
  if (result.error) throw new Error(result.error.message);
  if (result.data == null) throw new Error("Missing result");
  return result.data;
}
function denied(result: { error: { code: string; message: string } | null }) {
  expect(result.error?.code).toBe("42501");
  expect(result.error?.message).toMatch(/permission denied/i);
}

describe.skipIf(!url || !key || !adminKey)("inline block comments for real users", () => {
  let admin: SupabaseClient<Database>, owner: SupabaseClient<Database>, a: SupabaseClient<Database>, b: SupabaseClient<Database>, outsider: SupabaseClient<Database>, anon: SupabaseClient<Database>;
  const organizations: string[] = [], users: string[] = [], ids: Record<string, string> = {};
  let org = "", pid = "", other = "", oldRevision = "", revision = "", otherRevision = "", version = 0, before = 0;
  let chapterId = "", visible = "", hidden = "", inHiddenChapter = "", feedbackBlock = "", divider = "", otherBlock = "", commentA = "", commentB = "";
  let document: Json;
  const comment = (db: SupabaseClient<Database>, block: string, message = "A fictional inline comment.", target = pid, rev = revision) =>
    db.rpc("submit_block_comment", { target, revision: rev, block, message });

  beforeAll(async () => {
    if (!key || !adminKey) throw new Error("Missing credentials");
    admin = client(adminKey); owner = client(key); a = client(key); b = client(key); outsider = client(key); anon = client(key);
    before = (await admin.from("organizations").select("id", { count: "exact", head: true })).count ?? -1;
    console.log(`Block comment tests: organizations before=${before}`);
    const emails: Record<string, string> = {};
    for (const [db, label] of [[owner, "owner"], [a, "a"], [b, "b"], [outsider, "outsider"]] as const) {
      const email = `block-comments-${label}-${crypto.randomUUID()}@example.com`, password = crypto.randomUUID() + "Aa!9";
      const created = checked(await admin.auth.admin.createUser({ email, password, email_confirm: true }));
      if (!created.user) throw new Error("Missing test user");
      users.push(created.user.id); ids[label] = created.user.id; emails[label] = email;
      checked(await db.auth.signInWithPassword({ email, password }));
    }
    org = checked(await owner.rpc("create_organization", { org_name: "Fictional block comment verification" })); organizations.push(org);
    const workspace = checked(await owner.from("workspaces").insert({ organization_id: org, name: "Block comment fixture" }).select("id").single()).id;
    const create = async (title: string) => checked(await owner.from("presentations").insert({ organization_id: org, workspace_id: workspace, owner_id: ids["owner"] ?? "", title }).select("id,draft_version").single());

    const chapter = newChapter("Fictional visible chapter");
    const heading = createBlock("heading"), hiddenBlock = createBlock("heading"), feedback = createBlock("feedback"), rule = createBlock("divider");
    hiddenBlock.hidden = true;
    chapter.blocks = [heading, hiddenBlock, feedback, rule];
    const hiddenChapter = newChapter("Fictional hidden chapter"), buried = createBlock("heading");
    hiddenChapter.hidden = true; hiddenChapter.blocks = [buried];
    chapterId = chapter.id; visible = heading.id; hidden = hiddenBlock.id; feedbackBlock = feedback.id; divider = rule.id; inHiddenChapter = buried.id;
    document = json({ title: "Fictional commented plan", subtitle: "", description: "", branding: { review: { blockComments: true } }, chapters: [chapter, hiddenChapter] });
    const first = await create("Fictional commented plan"); pid = first.id;
    version = checked(await owner.rpc("save_presentation_draft", { target: pid, expected_version: first.draft_version, document }));
    oldRevision = checked(await owner.rpc("publish_presentation", { target: pid, expected_version: version, visibility_setting: "private" }));
    revision = checked(await owner.rpc("publish_presentation", { target: pid, expected_version: version, visibility_setting: "private" }));

    const plain = newChapter("Fictional plain chapter"), plainHeading = createBlock("heading");
    plain.blocks = [plainHeading]; otherBlock = plainHeading.id;
    const second = await create("Fictional plan without review"); other = second.id;
    const otherVersion = checked(await owner.rpc("save_presentation_draft", { target: other, expected_version: second.draft_version, document: json({ title: "Fictional plan without review", subtitle: "", description: "", branding: {}, chapters: [plain] }) }));
    otherRevision = checked(await owner.rpc("publish_presentation", { target: other, expected_version: otherVersion, visibility_setting: "private" }));

    for (const [db, label, targets] of [[a, "a", [pid, other]], [b, "b", [pid]]] as const) for (const target of targets) {
      const token = checked(await owner.rpc("invite_presentation_viewer", { target, email_address: emails[label] ?? "" }));
      expect(checked(await db.rpc("accept_presentation_invitation", { raw_token: token }))).toBe(target);
    }
  }, 90000);
  afterAll(async () => {
    await cleanupDatabaseFixtures(admin, organizations, users);
    const after = (await admin.from("organizations").select("id", { count: "exact", head: true })).count ?? -1;
    console.log(`Block comment tests: organizations after=${after}`);
    expect(after).toBe(before);
  }, 30000);

  it("publishes the review setting and omits hidden content from the revision", async () => {
    const snapshot = JSON.stringify(checked(await owner.from("presentation_revisions").select("snapshot").eq("id", revision).single()).snapshot);
    expect(snapshot).toContain('"blockComments":true');
    expect(snapshot).toContain(visible);
    expect(snapshot).not.toContain(hidden);
    expect(snapshot).not.toContain(inHiddenChapter);
  }, 20000);
  it("stores viewer A's comment on a visible block with the snapshot-derived chapter", async () => {
    const result = await comment(a, visible, "  Please clarify this fictional heading.  ");
    expect(result.error).toBeNull(); commentA = result.data ?? "";
    const row = checked(await a.from("presentation_feedback").select("kind,block_id,chapter_id,revision_id,user_id,body,status,initiative_key").eq("id", commentA).single());
    expect(row).toEqual({ kind: "block", block_id: visible, chapter_id: chapterId, revision_id: revision, user_id: ids["a"], body: "Please clarify this fictional heading.", status: "open", initiative_key: null });
  }, 20000);
  it("stores viewer B's comment separately", async () => {
    const result = await comment(b, visible, "A second fictional comment.");
    expect(result.error).toBeNull(); commentB = result.data ?? "";
    expect(commentB).not.toBe(commentA);
  }, 20000);
  it("rejects a presentation without the review setting", async () => {
    expect((await comment(a, otherBlock, "Comment", other, otherRevision)).error?.message).toBe("Block comments are not enabled");
  }, 20000);
  it.each([
    ["the hidden block", () => hidden],
    ["the block in a hidden chapter", () => inHiddenChapter],
    ["an unknown block id", () => crypto.randomUUID()],
    ["a block that belongs to the other presentation", () => otherBlock],
  ])("rejects %s as an unknown block", async (_label, block) => {
    expect((await comment(a, block())).error?.message).toBe("Unknown block");
  }, 20000);
  it.each([["the feedback block", () => feedbackBlock], ["the divider", () => divider]])("rejects %s", async (_label, block) => {
    expect((await comment(a, block())).error?.message).toBe("Comments are not available on this block");
  }, 20000);
  it.each([["an empty message", "   "], ["a 5001-character message", "x".repeat(5001)]])("rejects %s", async (_label, message) => {
    expect((await comment(a, visible, message)).error?.message).toBe("Invalid comment");
  }, 20000);
  it("accepts a 5000-character message", async () => {
    const result = await comment(a, visible, "x".repeat(5000));
    expect(result.error).toBeNull();
    expect(checked(await a.from("presentation_feedback").select("body").eq("id", result.data ?? "").single()).body.length).toBe(5000);
  }, 20000);
  it("rejects a revision that is not the current published revision", async () => {
    expect((await comment(a, visible, "Comment", pid, oldRevision)).error?.message).toBe("Authorized viewer access is required");
    expect((await comment(a, visible, "Comment", pid, otherRevision)).error?.message).toBe("Authorized viewer access is required");
  }, 20000);
  it("rejects a signed-in user with no access", async () => {
    expect((await comment(outsider, visible)).error?.message).toBe("Authorized viewer access is required");
    expect((await outsider.from("presentation_feedback").select("id").eq("presentation_id", pid)).data).toEqual([]);
  }, 20000);
  it("rejects an anonymous client with a permission error", async () => {
    denied(await comment(anon, visible));
    denied(await anon.from("presentation_feedback").select("id").eq("presentation_id", pid));
  }, 20000);
  it("keeps each viewer's comments private from the other viewer", async () => {
    expect(checked(await a.from("presentation_feedback").select("user_id").eq("presentation_id", pid)).every(row => row.user_id === ids["a"])).toBe(true);
    expect(checked(await b.from("presentation_feedback").select("id").eq("presentation_id", pid))).toEqual([{ id: commentB }]);
    expect(checked(await b.from("presentation_feedback").select("id").eq("id", commentA))).toEqual([]);
    expect(checked(await a.from("presentation_feedback").select("id").eq("id", commentB))).toEqual([]);
  }, 20000);
  it("lets an editor read both comments, reply to A's and resolve it", async () => {
    const rows = checked(await owner.from("presentation_feedback").select("id").eq("presentation_id", pid).eq("revision_id", revision).eq("block_id", visible).in("id", [commentA, commentB]));
    expect(rows.map(row => row.id).sort()).toEqual([commentA, commentB].sort());
    expect((await a.rpc("manage_presentation_feedback", { feedback: commentA, new_status: "resolved", reply: "Forged reply" })).error).not.toBeNull();
    expect((await owner.rpc("manage_presentation_feedback", { feedback: commentA, new_status: "resolved", reply: "The fictional heading is now clarified." })).error).toBeNull();
    expect(checked(await a.from("presentation_feedback").select("status,feedback_replies(body)").eq("id", commentA).single())).toEqual({ status: "resolved", feedback_replies: [{ body: "The fictional heading is now clarified." }] });
    expect(checked(await b.from("feedback_replies").select("id").eq("feedback_id", commentA))).toEqual([]);
    expect(checked(await b.from("feedback_replies").select("id").eq("presentation_id", pid))).toEqual([]);
    expect(checked(await b.from("presentation_feedback").select("status").eq("id", commentB).single()).status).toBe("open");
  }, 20000);
  it("keeps replies to B's comment hidden from viewer A", async () => {
    expect((await owner.rpc("manage_presentation_feedback", { feedback: commentB, new_status: "open", reply: "A fictional reply for viewer B." })).error).toBeNull();
    expect(checked(await b.from("feedback_replies").select("body").eq("feedback_id", commentB))).toEqual([{ body: "A fictional reply for viewer B." }]);
    expect(checked(await a.from("feedback_replies").select("id").eq("feedback_id", commentB))).toEqual([]);
  }, 20000);
  it.each([["a viewer", () => a, () => commentA, "a"], ["an editor", () => owner, () => commentA, "owner"]] as const)("rejects direct writes to presentation_feedback by %s", async (_label, db, row, who) => {
    denied(await db().from("presentation_feedback").insert({ organization_id: org, presentation_id: pid, revision_id: revision, block_id: visible, chapter_id: chapterId, user_id: ids[who] ?? "", kind: "block", body: "Direct insert" }));
    denied(await db().from("presentation_feedback").update({ status: "open" }).eq("id", row()));
    denied(await db().from("presentation_feedback").delete().eq("id", row()));
    denied(await db().from("feedback_replies").insert({ organization_id: org, presentation_id: pid, feedback_id: row(), author_id: ids[who] ?? "", body: "Direct reply" }));
    expect(checked(await admin.from("presentation_feedback").select("status").eq("id", commentA).single()).status).toBe("resolved");
  }, 20000);
  it("rejects comments against the old revision after republishing while earlier comments stay readable", async () => {
    const republished = checked(await owner.rpc("publish_presentation", { target: pid, expected_version: version, visibility_setting: "private" }));
    expect(republished).not.toBe(revision);
    expect((await comment(a, visible, "Comment on the old revision")).error?.message).toBe("Authorized viewer access is required");
    expect(checked(await a.from("presentation_feedback").select("id,revision_id,body").eq("id", commentA).single())).toEqual({ id: commentA, revision_id: revision, body: "Please clarify this fictional heading." });
    expect(checked(await owner.from("presentation_feedback").select("id,revision_id").eq("id", commentA).single())).toEqual({ id: commentA, revision_id: revision });
    const current = await comment(a, visible, "Comment on the new revision", pid, republished);
    expect(current.error).toBeNull();
    expect(checked(await a.from("presentation_feedback").select("revision_id").eq("id", current.data ?? "").single()).revision_id).toBe(republished);
  }, 20000);
});
