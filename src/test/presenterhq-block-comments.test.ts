import { describe, expect, it } from "vitest";
import { blockShortLabel, findDraftBlock, isBlockComment, openBlockCommentCounts, responseSummaryExport, blockCommentIndex, blockCommentLabel, blockCommentSummary, blockCommentsEnabled, blockCommentsVisible, commentableBlock, type OwnBlockComment } from "@/lib/presenterhq/block-comments";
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

describe("creator view of block comments", () => {
  const chapters = [
    { id: "c1", title: "Opening", blocks: [{ id: "b1", type: "heading", config: { text: "A clear idea" } }, { id: "b2", type: "image", config: { assetId: null, alt: "", caption: "" } }] },
    { id: "c2", title: "Plan", blocks: [{ id: "b3", type: "callout", config: { title: "Key takeaway", text: "Body" } }] },
  ];
  const rows = [
    { id: "1", kind: "block", block_id: "b1", status: "open" },
    { id: "2", kind: "block", block_id: "b1", status: "open" },
    { id: "3", kind: "block", block_id: "b1", status: "resolved" },
    { id: "4", kind: "block", block_id: "b3", status: "resolved" },
    { id: "5", kind: "clarification", block_id: "b2", status: "open" },
    { id: "6", kind: "general", block_id: null, status: "open" },
  ];
  it("labels a block with its type plus the first 60 characters of its heading or text", () => {
    expect(blockShortLabel({ type: "heading", config: { text: "A clear idea" } }, "Heading")).toBe("Heading: A clear idea");
    expect(blockShortLabel({ type: "callout", config: { title: "Key takeaway", text: "Body" } }, "Callout")).toBe("Callout: Key takeaway");
    const long = "x".repeat(75);
    expect(blockShortLabel({ type: "rich_text", config: { text: long } }, "Rich text")).toBe(`Rich text: ${"x".repeat(60)}`);
  });
  it("labels a block without heading or text with just its type", () => {
    expect(blockShortLabel({ type: "image", config: { assetId: null, alt: "", caption: "" } }, "Image")).toBe("Image");
    expect(blockShortLabel({ type: "rich_text", config: { text: "   " } })).toBe("rich text");
  });
  it("finds a commented block in the draft and reports a removed block as missing", () => {
    expect(findDraftBlock(chapters, "b3")?.chapter.id).toBe("c2");
    expect(findDraftBlock(chapters, "b3")?.block.type).toBe("callout");
    expect(findDraftBlock(chapters, "gone")).toBeNull();
  });
  it("counts only open block comments per block for the canvas badge", () => {
    const counts = openBlockCommentCounts(rows);
    expect(counts.get("b1")).toBe(2);
    expect(counts.has("b3")).toBe(false);
    expect(counts.has("b2")).toBe(false);
  });
  it("treats only kind block rows with a block as block comments", () => {
    expect(rows.filter(isBlockComment).map(row => row.id)).toEqual(["1", "2", "3", "4"]);
  });
  it("keeps block comments and their block_id in the JSON download", () => {
    const exported = responseSummaryExport({ feedback: rows, decisions: [{ id: "d" }] });
    expect(exported.feedback.filter(row => row.kind === "block").map(row => row.block_id)).toEqual(["b1", "b1", "b1", "b3"]);
    expect(exported.feedback).toHaveLength(rows.length);
    expect(exported.decisions).toEqual([{ id: "d" }]);
  });
});
