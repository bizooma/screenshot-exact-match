import { z } from "zod";

export const matchLocationSchema = z.object({
  chapterId: z.string().uuid().nullable(), chapterNumber: z.number().int().nullable(), chapterTitle: z.string().nullable(),
  blockId: z.string().uuid().nullable(), propertyPath: z.array(z.string()), currentAssetId: z.string().nullable(),
});
export const mediaMatchSchema = z.object({
  fileName: z.string(), presentationId: z.string().uuid(), presentationTitle: z.string(), mediaKey: z.string(),
  kind: z.enum(["image", "video", "audio", "captions", "document"]), description: z.string(), required: z.boolean(),
  locations: z.array(matchLocationSchema),
});
export type MediaMatch = z.infer<typeof mediaMatchSchema>;
export type MatchableAsset = { id: string; filename: string; asset_type: string };
export type Proposal = { asset: MatchableAsset; candidates: MediaMatch[]; incompatible: MediaMatch[]; alreadyAssigned: MediaMatch[]; selected: number | null };

/** Filenames match exactly, ignoring letter case and surrounding spaces. */
export const normalizeFileName = (name: string) => name.trim().toLowerCase();

/** One proposal per uploaded asset. Only an unambiguous single match is preselected. */
export function proposeAssignments(assets: MatchableAsset[], matches: MediaMatch[]): Proposal[] {
  return assets.map(asset => {
    const same = matches.filter(m => m.fileName === normalizeFileName(asset.filename));
    const compatible = same.filter(m => m.kind === asset.asset_type);
    const done = (m: MediaMatch) => m.locations.length > 0 && m.locations.every(l => l.currentAssetId === asset.id);
    const candidates = compatible.filter(m => !done(m));
    return { asset, candidates, incompatible: same.filter(m => m.kind !== asset.asset_type), alreadyAssigned: compatible.filter(done), selected: candidates.length === 1 ? 0 : null };
  });
}

/** True when confirming would replace a different asset already assigned at any location. */
export function replacesExisting(match: MediaMatch, assetId: string) {
  return match.locations.some(l => !!l.currentAssetId && l.currentAssetId !== assetId);
}

/** Describes where a placeholder lives, e.g. "Chapter 2 · Market position · narration audio". */
export function describeLocation(match: MediaMatch) {
  const first = match.locations[0];
  const where = first?.chapterNumber ? `Chapter ${first.chapterNumber}${first.chapterTitle ? ` · ${first.chapterTitle}` : ""}` : "Presentation settings";
  const extra = match.locations.length > 1 ? ` (+${match.locations.length - 1} more location${match.locations.length > 2 ? "s" : ""})` : "";
  const slot = first ? first.propertyPath.join(".").replace("narration.audioAssetId", "narration audio").replace("narration.captionsAssetId", "captions") : match.kind;
  return `${where} · ${slot}${extra}`;
}

/** Items to send for assignment: a destination must be chosen, and replacements need explicit confirmation. */
export function confirmedItems(proposals: Proposal[], include: Record<string, boolean>, replace: Record<string, boolean>) {
  return proposals.flatMap(p => {
    const match = p.selected === null ? undefined : p.candidates[p.selected];
    if (!match || !include[p.asset.id]) return [];
    if (replacesExisting(match, p.asset.id) && !replace[p.asset.id]) return [];
    return [{ presentationId: match.presentationId, mediaKey: match.mediaKey, assetId: p.asset.id }];
  });
}
