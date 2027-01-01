import { describe, expect, it } from "vitest";
import { blockCommentIndex, blockCommentLabel, blockCommentSummary, blockCommentsEnabled, blockCommentsVisible, commentableBlock, type OwnBlockComment } from "@/lib/presenterhq/block-comments";
import { blockTypes, brandingSchema, documentSchema } from "@/lib/presenterhq/studio-schema";

const allowed = { authorized: true, publicView: false, preview: false, compact: false, print: false, enabled: true, mode: "explore" } as const;
const comment = (id: string, block_id: string, status: string, created_at: string): OwnBlockComment => ({ id, block_id, revision_id: "revision", body: id, status, created_at, replies: [] });

describe("block comment visibility rule", () => {
  it("shows controls for an authorized viewer of the private published view in Explore", () => {
    expect(blockCommentsVisible(allowed)).toBe(true);
    expect(blockCommentsVisible({ authorized: true, publicView: false, preview: false, compact: false, enabled: true, mode: "explore" })).toBe(true);
  });
  it.each([
    ["the viewer is signed out or not authorized", { authorized: false }],
    ["the view is public", { publicView: true }],
    ["the view is a draft preview", { preview: true }],
    ["the view is the compact demo", { compact: true }],
    ["the view is the print version", { print: true }],
    ["the published document has not enabled comments", { enabled: false }],
    ["the player is in Present mode", { mode: "present" as const }],
    ["the player is in Watch mode", { mode: "watch" as const }],
  ])("hides controls when %s", (_reason, change) => {
    expect(blockCommentsVisible({ ...allowed, ...change })).toBe(false);
  });
  it("treats a missing or false review setting as off and only true as on", () => {
    expect(blockCommentsEnabled({ branding: {} })).toBe(false);
    expect(blockCommentsEnabled({ branding: { review: {} } })).toBe(false);
    expect(blockCommentsEnabled({ branding: { review: { blockComments: false } } })).toBe(false);
    expect(blockCommentsEnabled({ branding: { review: { blockComments: true } } })).toBe(true);
  });
  it("keeps the review setting in validated branding and leaves older documents unchanged", () => {
    expect(brandingSchema.parse({ theme: "dark", review: { blockComments: true } })).toEqual({ theme: "dark", review: { blockComments: true } });
    expect(brandingSchema.parse({ theme: "dark" })).toEqual({ theme: "dark" });
    expect(brandingSchema.safeParse({ review: { blockComments: "yes" } }).success).toBe(false);
    expect(brandingSchema.safeParse({ review: { blockComments: true, other: 1 } }).success).toBe(false);
    const legacy = { title: "Fictional legacy plan", subtitle: "", description: "", branding: {}, chapters: [] };
    expect(documentSchema.parse(legacy).branding).toEqual({});
  });
  it("offers comments on every block type except feedback, divider and spacer", () => {
    expect(blockTypes.filter(type => !commentableBlock(type))).toEqual(["divider", "spacer", "feedback"]);
  });
});

describe("block comment count and state", () => {
  it("reports no comments", () => {
    expect(blockCommentSummary()).toEqual({ count: 0, state: "none" });
    expect(blockCommentSummary([])).toEqual({ count: 0, state: "none" });
  });
  it("is open while any comment is open", () => {
    expect(blockCommentSummary([{ status: "open" }])).toEqual({ count: 1, state: "open" });
    expect(blockCommentSummary([{ status: "resolved" }, { status: "open" }, { status: "resolved" }])).toEqual({ count: 3, state: "open" });
  });
  it("is resolved only when every comment is resolved", () => {
    expect(blockCommentSummary([{ status: "resolved" }])).toEqual({ count: 1, state: "resolved" });
    expect(blockCommentSummary([{ status: "resolved" }, { status: "resolved" }])).toEqual({ count: 2, state: "resolved" });
  });
  it("groups one loaded list by block, oldest first, including earlier versions", () => {
    const index = blockCommentIndex([
      comment("c", "block-1", "open", "2027-01-03T00:00:00Z"),
      comment("b", "block-2", "resolved", "2027-01-02T00:00:00Z"),
      comment("a", "block-1", "resolved", "2027-01-01T00:00:00Z"),
    ]);
    expect(index.get("block-1")?.map(item => item.id)).toEqual(["a", "c"]);
    expect(blockCommentSummary(index.get("block-1"))).toEqual({ count: 2, state: "open" });
    expect(blockCommentSummary(index.get("block-2"))).toEqual({ count: 1, state: "resolved" });
    expect(blockCommentSummary(index.get("block-3"))).toEqual({ count: 0, state: "none" });
  });
  it("names the button after its block and its comments", () => {
    expect(blockCommentLabel("heading")).toBe("Comment on this heading");
    expect(blockCommentLabel("card_grid", { count: 1, state: "open" })).toBe("Comment on this card grid (1 comment)");
    expect(blockCommentLabel("rich_text", { count: 2, state: "resolved" })).toBe("Comment on this rich text (2 comments, all resolved)");
  });
});
