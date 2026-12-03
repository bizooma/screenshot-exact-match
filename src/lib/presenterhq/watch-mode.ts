import type { Chapter, PresentationDocument } from "./studio-schema";

export const WATCH_COUNTDOWN_SECONDS = 5;
export const INTERACTION_HOLD_MS = 15000;

export type WatchDecision = { kind: "countdown" } | { kind: "hold"; reason: "manual" | "interacting" | "finished" };

/** What Watch mode does when a chapter's narration ends. It never advances while the viewer is using an interactive. */
export function afterNarration({ autoAdvance, interacting, isLast }: { autoAdvance: boolean; interacting: boolean; isLast: boolean }): WatchDecision {
  if (isLast) return { kind: "hold", reason: "finished" };
  if (interacting) return { kind: "hold", reason: "interacting" };
  return autoAdvance ? { kind: "countdown" } : { kind: "hold", reason: "manual" };
}

export const hasNarrationAudio = (chapter: Chapter | undefined) => !!chapter?.narration.audioAssetId && !chapter.narration.notRequired;
export const presentationHasNarration = (doc: PresentationDocument) => doc.chapters.some(c => !c.hidden && hasNarrationAudio(c));
export const interactionRecent = (lastInteraction: number, now: number) => lastInteraction > 0 && now - lastInteraction < INTERACTION_HOLD_MS;
