import { describe, expect, it } from "vitest";
import { createBlock } from "@/lib/presenterhq/block-registry";
import { newChapter, documentSchema, brandingSchema } from "@/lib/presenterhq/studio-schema";
import { chapterScenes, visibleInMode } from "@/lib/presenterhq/present-scenes";
import { preparePortable, exportPortable } from "@/lib/presenterhq/portable";

describe("backward-compatible cinematic scenes", () => {
  it("keeps legacy blocks in both modes and makes each reachable without narration", () => {
    const c = newChapter("Legacy chapter"); c.blocks = Array.from({ length: 15 }, () => createBlock("rich_text"));
    expect(c.blocks.every(b => visibleInMode(b, "explore") && visibleInMode(b, "present"))).toBe(true);
    expect(chapterScenes(c).length).toBe(16);
    expect(chapterScenes(c).flat().map(b => b.id)).toEqual(c.blocks.map(b => b.id));
  });
  it("only includes Explore-only blocks in Explore", () => {
    const b = { ...createBlock("rich_text"), viewingMode: "explore" as const };
    expect(visibleInMode(b, "explore")).toBe(true); expect(visibleInMode(b, "present")).toBe(false);
  });
  it("only includes Present-only blocks in Present", () => {
    const b = { ...createBlock("rich_text"), viewingMode: "present" as const };
    expect(visibleInMode(b, "explore")).toBe(false); expect(visibleInMode(b, "present")).toBe(true);
  });
  it("never includes hidden blocks in either mode", () => {
    const b = { ...createBlock("rich_text"), hidden: true };
    expect(visibleInMode(b, "explore")).toBe(false); expect(visibleInMode(b, "present")).toBe(false);
  });
  it("groups explicit scene numbers in order while preserving within-group order", () => {
    const c = newChapter(); c.blocks = [ { ...createBlock("quote"), scene: 2 }, { ...createBlock("kpi"), scene: 1 }, { ...createBlock("rich_text"), scene: 2 } ];
    expect(chapterScenes(c).map(g => g.map(b => b.type))).toEqual([[], ["kpi"], ["quote", "rich_text"]]);
  });
  it("can hide supporting scenes without hiding Explore blocks", () => {
    const c = newChapter(); c.blocks = [createBlock("calculator")]; c.branding.present = { showSupporting: false };
    expect(chapterScenes(c)).toEqual([[]]); expect(visibleInMode(c.blocks[0] ?? createBlock("calculator"), "explore")).toBe(true);
  });
  it("validates overlay boundaries", () => {
    expect(brandingSchema.safeParse({ present: { overlay: -.1 } }).success).toBe(false);
    expect(brandingSchema.safeParse({ present: { overlay: 1.1 } }).success).toBe(false);
    expect(brandingSchema.safeParse({ present: { overlay: .65 } }).success).toBe(true);
  });
  it("round-trips cinematic configuration and block modes through portable JSON with fresh IDs", () => {
    const c = newChapter("Cinematic"); c.branding.present = { composition: "center", overlay: .7, headline: "The next horizon", showSummary: false, footerCredit: "Northstar" };
    c.blocks = [{ ...createBlock("calculator"), viewingMode: "present", scene: 3 }];
    const doc = documentSchema.parse({ title: "Northstar", branding: {}, chapters: [c] });
    const imported = preparePortable(JSON.stringify(exportPortable(doc))).document;
    expect(imported.chapters[0]?.branding.present).toEqual(c.branding.present);
    expect(imported.chapters[0]?.blocks[0]?.viewingMode).toBe("present"); expect(imported.chapters[0]?.blocks[0]?.scene).toBe(3);
    expect(imported.chapters[0]?.blocks[0]?.id).not.toBe(c.blocks[0]?.id);
  });
});