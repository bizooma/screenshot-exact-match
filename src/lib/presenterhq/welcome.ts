import type { PresentationDocument } from "./studio-schema";
import { presentationHasNarration } from "./watch-mode";

export type WelcomeAction = "watch" | "present" | "explore" | "initiatives";
export const welcomeLabels: Record<WelcomeAction, string> = { watch: "Watch Presentation", present: "Present Strategy", explore: "Explore Presentation", initiatives: "Review Strategic Initiatives" };

/** Index among visible chapters of the first chapter with a visible initiative selector, or -1. */
export function initiativeChapterIndex(doc: PresentationDocument) {
  return doc.chapters.filter(c => !c.hidden).findIndex(c => c.blocks.some(b => b.type === "initiative_selector" && !b.hidden && b.viewingMode !== "present"));
}

/** Enabled options the presentation supports. Explore is always offered when nothing else is. */
export function welcomeActions(doc: PresentationDocument): WelcomeAction[] {
  const o = doc.branding.welcome?.options ?? {};
  const actions: WelcomeAction[] = [];
  if (o.watch !== false && presentationHasNarration(doc)) actions.push("watch");
  if (o.present !== false) actions.push("present");
  if (o.explore !== false) actions.push("explore");
  if (o.initiatives !== false && initiativeChapterIndex(doc) >= 0) actions.push("initiatives");
  return actions.length ? actions : ["explore"];
}

export const welcomeEnabled = (doc: PresentationDocument) => doc.branding.welcome?.enabled === true;
export function formatDuration(seconds: number) { const m = Math.round(seconds / 60); return m < 1 ? "Under a minute" : m === 1 ? "About 1 minute" : `About ${m} minutes`; }
