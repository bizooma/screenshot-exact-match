import { describe, it, expect } from "vitest";
import { chapterReadiness, visuallyFinal, cueState, parseTime } from "@/lib/presenterhq/readiness";
import { newChapter, documentSchema, cloneChapter, chapterSchema } from "@/lib/presenterhq/studio-schema";
import { createBlock } from "@/lib/presenterhq/block-registry";
const status = (c: ReturnType<typeof newChapter>, area: string) => chapterReadiness(c).find(i => i.area === area)?.status;
describe("optional narration", () => {
  it("a chapter without any audio is valid and can be visually final", () => {
    const c = newChapter("No audio"); const h = createBlock("heading"); h.config["text"] = "Hello"; c.blocks = [h]; c.signoff.content = true;
    expect(documentSchema.safeParse({ title: "T", chapters: [c] }).success).toBe(true);
    expect(status(c, "narration")).toBe("optional");
    expect(status(c, "captions")).toBe("optional");
    expect(visuallyFinal(chapterReadiness(c))).toBe(true);
  });
  it("older chapters saved before narration existed still parse", () => {
    const { narration: _n, signoff: _s, ...legacy } = newChapter("Legacy");
    expect(chapterSchema.parse(legacy).narration.cues).toEqual([]);
  });
  it("tracks each area separately", () => {
    const c = newChapter("A"); const img = createBlock("image"); c.blocks = [img];
    expect(status(c, "visuals")).toBe("in_progress");
    c.narration.script = "Draft"; expect(status(c, "narration")).toBe("in_progress");
    c.narration.audioAssetId = crypto.randomUUID(); expect(status(c, "narration")).toBe("ready");
    expect(status(c, "captions")).toBe("not_started");
  });
  it("blocks stay visible unless synced playback is active", () => {
    const id = crypto.randomUUID(); const cues = [{ time: 10, blockId: id, action: "reveal" as const }];
    expect(cueState(cues, id, 0, false)).toBe("visible");
    expect(cueState(cues, id, 5, true)).toBe("pending");
    expect(cueState(cues, id, 10, true)).toBe("visible");
  });
  it("duplicated chapters remap cues to the copied blocks", () => {
    const c = newChapter("A"); const b = createBlock("kpi"); c.blocks = [b]; c.narration.cues = [{ id: crypto.randomUUID(), time: 2, blockId: b.id, action: "highlight" }];
    const copy = cloneChapter(c); expect(copy.narration.cues[0]?.blockId).toBe(copy.blocks[0]?.id);
  });
  it("parses cue times", () => { expect(parseTime("1:05")).toBe(65); expect(parseTime("12.5")).toBe(12.5); expect(parseTime("x")).toBeNull(); });
});
