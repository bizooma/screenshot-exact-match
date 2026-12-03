import type { Branding, Chapter, ContentBlock } from "./studio-schema";

export function visibleInMode(block: ContentBlock, mode: "explore" | "present") {
  return !block.hidden && (!block.viewingMode || block.viewingMode === "both" || block.viewingMode === mode);
}

/** Existing chapters get a hero followed by one scene per block; explicit numbers group blocks. */
export function chapterScenes(chapter: Chapter, branding: Branding = {}): ContentBlock[][] {
  if ((chapter.branding.present ?? branding.present)?.showSupporting === false) return [[]];
  const groups = new Map<number, ContentBlock[]>();
  chapter.blocks.filter(b => visibleInMode(b, "present")).forEach((block, index) => {
    const number = block.scene ?? index + 1;
    groups.set(number, [...(groups.get(number) ?? []), block]);
  });
  return [[], ...[...groups.entries()].sort(([a], [b]) => a - b).map(([, blocks]) => blocks)];
}