import type { MediaUsage, Placeholder } from "./portable";
import type { PresentationDocument } from "./studio-schema";

export type NarrationFilter = "all" | "missing" | "assigned" | "unsynced" | "complete";
export type NarrationRow = {
  chapterId: string; number: number; title: string; hasScript: boolean; expectedFile: string | null; mediaKey: string | null;
  audioAssetId: string | null; captions: "file" | "transcript" | "none"; cues: number; synchronized: boolean; notRequired: boolean; complete: boolean;
};

/** One row per chapter. Complete means a recording, captions or a transcript, and synchronization cues. */
export function narrationRows(doc: PresentationDocument, metadata?: { media: Placeholder[]; usages: MediaUsage[] }): NarrationRow[] {
  return doc.chapters.map((c, i) => {
    const n = c.narration;
    const usage = metadata?.usages.find(u => u.chapterId === c.id && !u.blockId && u.propertyPath.join(".") === "narration.audioAssetId");
    const placeholder = usage ? metadata?.media.find(m => m.key === usage.mediaKey) : undefined;
    const audioAssetId = n.audioAssetId ?? null;
    const captions = n.captionsAssetId ? "file" as const : n.transcript.trim() ? "transcript" as const : "none" as const;
    const synchronized = !!audioAssetId && n.syncEnabled && n.cues.length > 0;
    return { chapterId: c.id, number: i + 1, title: c.title, hasScript: !!n.script.trim(), expectedFile: placeholder?.fileName || null, mediaKey: usage?.mediaKey ?? null,
      audioAssetId, captions, cues: n.cues.length, synchronized, notRequired: !!n.notRequired, complete: !!audioAssetId && captions !== "none" && synchronized };
  });
}

export function filterNarration(rows: NarrationRow[], filter: NarrationFilter) {
  switch (filter) {
    case "missing": return rows.filter(r => !r.audioAssetId && !r.notRequired);
    case "assigned": return rows.filter(r => !!r.audioAssetId);
    case "unsynced": return rows.filter(r => !!r.audioAssetId && !r.synchronized);
    case "complete": return rows.filter(r => r.complete);
    default: return rows;
  }
}

/** Sum of measured recording durations, counting each chapter once. Unmeasured recordings are reported separately. */
export function totalNarration(rows: NarrationRow[], durations: Record<string, number>) {
  let seconds = 0, unmeasured = 0;
  for (const r of rows) { if (!r.audioAssetId) continue; const d = durations[r.audioAssetId]; if (d !== undefined && Number.isFinite(d) && d > 0) seconds += d; else unmeasured++; }
  return { seconds, unmeasured };
}
