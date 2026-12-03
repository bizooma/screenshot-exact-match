import { describe, expect, it } from "vitest";
import { newChapter, type PresentationDocument } from "@/lib/presenterhq/studio-schema";
import { createBlock } from "@/lib/presenterhq/block-registry";
import { confirmedItems, proposeAssignments, replacesExisting, type MediaMatch } from "@/lib/presenterhq/media-matching";
import { filterNarration, narrationRows, totalNarration } from "@/lib/presenterhq/narration-production";
import { afterNarration } from "@/lib/presenterhq/watch-mode";
import { welcomeActions } from "@/lib/presenterhq/welcome";
import { activeSceneAt } from "@/lib/presenterhq/sync-timeline";
import { chapterScenes } from "@/lib/presenterhq/present-scenes";
import { printableBlocks, staticCalculator } from "@/lib/presenterhq/print-export";
import { interactiveSchemas } from "@/lib/presenterhq/interactive-schema";
import { exportPortable, preparePortable } from "@/lib/presenterhq/portable";

const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const match = (over: Partial<MediaMatch> = {}): MediaMatch => ({ fileName: "demo-ch02-narration.mp3", presentationId: U(1), presentationTitle: "Northstar", mediaKey: "ch02-audio", kind: "audio", description: "", required: false, locations: [{ chapterId: U(2), chapterNumber: 2, chapterTitle: "Market", blockId: null, propertyPath: ["narration", "audioAssetId"], currentAssetId: null }], ...over });
const doc = (chapters = [newChapter("One"), newChapter("Two")]): PresentationDocument => ({ title: "Fictional", subtitle: "", description: "", branding: {}, chapters });

describe("filename media matching", () => {
  it("preselects an exact, case-insensitive single match", () => {
    const [p] = proposeAssignments([{ id: U(9), filename: "Demo-CH02-Narration.mp3", asset_type: "audio" }], [match()]);
    expect(p?.selected).toBe(0);
  });
  it("requires a choice when several placeholders expect the same file", () => {
    const [p] = proposeAssignments([{ id: U(9), filename: "demo-ch02-narration.mp3", asset_type: "audio" }], [match(), match({ presentationId: U(3) })]);
    expect(p?.selected).toBeNull();
    expect(confirmedItems(p ? [p] : [], { [U(9)]: true }, {})).toEqual([]);
  });
  it("never proposes a file of the wrong kind", () => {
    const [p] = proposeAssignments([{ id: U(9), filename: "demo-ch02-narration.mp3", asset_type: "image" }], [match()]);
    expect(p?.candidates).toEqual([]); expect(p?.incompatible.length).toBe(1);
  });
  it("does not overwrite an existing asset without confirmation", () => {
    const m = match({ locations: [{ ...match().locations[0]!, currentAssetId: U(7) }] });
    const proposals = proposeAssignments([{ id: U(9), filename: m.fileName, asset_type: "audio" }], [m]);
    expect(replacesExisting(m, U(9))).toBe(true);
    expect(confirmedItems(proposals, { [U(9)]: true }, {})).toEqual([]);
    expect(confirmedItems(proposals, { [U(9)]: true }, { [U(9)]: true })).toEqual([{ presentationId: U(1), mediaKey: "ch02-audio", assetId: U(9) }]);
  });
  it("confirms batch assignments only for included files", () => {
    const assets = [{ id: U(9), filename: "a.mp3", asset_type: "audio" }, { id: U(10), filename: "b.mp3", asset_type: "audio" }];
    const proposals = proposeAssignments(assets, [match({ fileName: "a.mp3", mediaKey: "a" }), match({ fileName: "b.mp3", mediaKey: "b" })]);
    expect(confirmedItems(proposals, { [U(9)]: true, [U(10)]: false }, {}).map(i => i.mediaKey)).toEqual(["a"]);
  });
});

describe("narration production dashboard", () => {
  it("filters missing, assigned, unsynchronized and completed narration", () => {
    const [a, b, c] = [newChapter("A"), newChapter("B"), newChapter("C")];
    b.narration.audioAssetId = U(20);
    c.narration.audioAssetId = U(21); c.narration.transcript = "Hello"; c.blocks = [createBlock("rich_text")]; c.narration.syncEnabled = true; c.narration.cues = [{ id: U(30), time: 2, blockId: c.blocks[0]!.id, action: "reveal" }];
    const rows = narrationRows(doc([a, b, c]));
    expect(filterNarration(rows, "missing").map(r => r.title)).toEqual(["A"]);
    expect(filterNarration(rows, "assigned").map(r => r.title)).toEqual(["B", "C"]);
    expect(filterNarration(rows, "unsynced").map(r => r.title)).toEqual(["B"]);
    expect(filterNarration(rows, "complete").map(r => r.title)).toEqual(["C"]);
  });
  it("totals measured durations and reports unmeasured recordings", () => {
    const [a, b] = [newChapter("A"), newChapter("B")]; a.narration.audioAssetId = U(20); b.narration.audioAssetId = U(21);
    expect(totalNarration(narrationRows(doc([a, b])), { [U(20)]: 90.5 })).toEqual({ seconds: 90.5, unmeasured: 1 });
  });
  it("shows the expected filename from the production list", () => {
    const a = newChapter("A");
    const rows = narrationRows(doc([a]), { media: [{ key: "a-audio", kind: "audio", description: "", altText: "", imagePrompt: "", videoPrompt: "", fileName: "demo-ch01-narration.mp3", required: false }], usages: [{ chapterId: a.id, blockId: null, propertyPath: ["narration", "audioAssetId"], mediaKey: "a-audio", assetId: null, status: "awaiting" }] });
    expect(rows[0]?.expectedFile).toBe("demo-ch01-narration.mp3");
  });
});

describe("synchronization timeline", () => {
  it("shows the hero before the first cue and the cued block's scene afterwards", () => {
    const c = newChapter("A"); c.blocks = [createBlock("rich_text"), createBlock("rich_text")];
    const scenes = chapterScenes(c); const cues = [{ time: 4, blockId: c.blocks[1]!.id }];
    expect(activeSceneAt(cues, scenes, 2)).toBe(0); expect(activeSceneAt(cues, scenes, 5)).toBe(2);
  });
});

describe("watch mode progression", () => {
  it("counts down to the next chapter when auto-advance is on", () => expect(afterNarration({ autoAdvance: true, interacting: false, isLast: false })).toEqual({ kind: "countdown" }));
  it("waits when the viewer disabled auto-advance", () => expect(afterNarration({ autoAdvance: false, interacting: false, isLast: false })).toEqual({ kind: "hold", reason: "manual" }));
  it("pauses progression while the viewer is interacting", () => expect(afterNarration({ autoAdvance: true, interacting: true, isLast: false })).toEqual({ kind: "hold", reason: "interacting" }));
  it("stops at the final chapter", () => expect(afterNarration({ autoAdvance: true, interacting: false, isLast: true })).toEqual({ kind: "hold", reason: "finished" }));
});

describe("welcome screen options", () => {
  it("hides Watch without narration and initiatives without an initiative block", () => expect(welcomeActions(doc())).toEqual(["present", "explore"]));
  it("offers supported, enabled options only", () => {
    const a = newChapter("A"); a.narration.audioAssetId = U(20); a.blocks = [createBlock("initiative_selector")];
    const d = doc([a]); expect(welcomeActions(d)).toEqual(["watch", "present", "explore", "initiatives"]);
    d.branding = { welcome: { options: { present: false, watch: false } } }; expect(welcomeActions(d)).toEqual(["explore", "initiatives"]);
  });
  it("round-trips welcome settings through portable export", () => {
    const d = doc(); d.branding = { welcome: { enabled: true, message: "Welcome", backgroundAssetId: U(40) } };
    const back = preparePortable(JSON.stringify(exportPortable(d)));
    expect(back.document.branding.welcome?.message).toBe("Welcome");
    expect(back.usages.some(u => u.propertyPath.join(".") === "branding.welcome.backgroundAssetId")).toBe(true);
  });
});

describe("printable export", () => {
  it("prints calculators with original assumptions and calculated results", () => {
    const s = staticCalculator(interactiveSchemas.calculator.parse(createBlock("calculator").config));
    expect(s.assumptions.length).toBeGreaterThan(0); expect(s.results.every(r => r.value !== "Unavailable")).toBe(true);
  });
  it("excludes hidden, Present-only and viewer feedback blocks", () => {
    const blocks = [createBlock("rich_text"), { ...createBlock("rich_text"), hidden: true }, { ...createBlock("rich_text"), viewingMode: "present" as const }, createBlock("feedback")];
    expect(printableBlocks(blocks)).toEqual([blocks[0]]);
  });
});
