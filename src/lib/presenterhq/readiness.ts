import type { Chapter, ContentBlock } from "./studio-schema";
import { interactiveSchemas } from "./interactive-schema";

export type ReadinessStatus = "ready" | "in_progress" | "not_started" | "optional" | "not_needed";
export type ReadinessArea = "content" | "visuals" | "interactive" | "narration" | "captions";
export type ReadinessItem = { area: ReadinessArea; label: string; status: ReadinessStatus; detail: string };

const VISUAL: ContentBlock["type"][] = ["image", "video"];
const INTERACTIVE: ContentBlock["type"][] = ["chart", "comparison", "timeline", "cta", "card_grid", "calculator", "diagram", "initiative_selector", "roadmap", "tabs", "feedback"];
const has = (c: Record<string, unknown>, k: string) => typeof c[k] === "string" && (c[k] as string).trim().length > 0;

function visualIssue(b: ContentBlock) {
  if (b.type === "image") return !has(b.config, "assetId") && !has(b.config, "url") ? "an image is missing" : !has(b.config, "alt") ? "alternative text is missing" : null;
  if (b.type === "video") return !has(b.config, "assetId") && !has(b.config, "url") ? "a video source is missing" : null;
  return null;
}
function interactiveIssue(b: ContentBlock) {
  if (b.type in interactiveSchemas && !interactiveSchemas[b.type as keyof typeof interactiveSchemas].safeParse(b.config).success) return "an interactive configuration is invalid";
  if (b.type === "cta" && !has(b.config, "url")) return "a call to action has no destination";
  if (b.type === "chart" && !has(b.config, "title")) return "a chart has no title";
  return null;
}

/** Production readiness for one chapter. Narration and captions never block anything; they are reported separately. */
export function chapterReadiness(chapter: Chapter): ReadinessItem[] {
  const blocks = chapter.blocks.filter(b => !b.hidden);
  const signoff = chapter.signoff ?? { content: false, visuals: false, interactive: false };
  const narration = chapter.narration ?? { script: "", transcript: "", syncEnabled: false, cues: [] };
  const signed = (ok: boolean, issue: string | null, count: number, what: string): Pick<ReadinessItem, "status" | "detail"> => {
    if (count === 0) return { status: "not_started", detail: `No ${what} yet.` };
    if (issue) return { status: "in_progress", detail: `Needs attention: ${issue}.` };
    return ok ? { status: "ready", detail: "Finalized by the creator." } : { status: "in_progress", detail: "Complete — mark as final when approved." };
  };
  const content = signed(signoff.content, null, blocks.filter(b => !["divider", "spacer"].includes(b.type)).length, "content blocks");
  const visualBlocks = blocks.filter(b => VISUAL.includes(b.type));
  const visualCount = visualBlocks.length + (chapter.backgroundAssetId ? 1 : 0);
  const visuals = visualCount === 0 ? (signoff.visuals ? { status: "ready" as const, detail: "Finalized without media." } : { status: "not_needed" as const, detail: "No images or video in this chapter." }) : signed(signoff.visuals, visualBlocks.map(visualIssue).find(Boolean) ?? null, visualCount, "visuals");
  const interactiveBlocks = blocks.filter(b => INTERACTIVE.includes(b.type));
  const interactive = interactiveBlocks.length === 0 ? (signoff.interactive ? { status: "ready" as const, detail: "Finalized without interactive elements." } : { status: "not_needed" as const, detail: "No interactive elements in this chapter." }) : signed(signoff.interactive, interactiveBlocks.map(interactiveIssue).find(Boolean) ?? null, interactiveBlocks.length, "interactive elements");
  const narrationItem = narration.notRequired ? {status:"not_needed" as const,detail:"Creator marked narration as not required."} : narration.audioAssetId ? { status: "ready" as const, detail: narration.syncEnabled && narration.cues.length ? `Audio uploaded · ${narration.cues.length} sync cue${narration.cues.length === 1 ? "" : "s"}.` : "Audio uploaded." } : narration.script.trim() ? { status: "in_progress" as const, detail: "Script drafted — audio can be added later." } : { status: "optional" as const, detail: "Optional — add narration whenever it is recorded." };
  const captions = narration.captionsAssetId ? { status: "ready" as const, detail: "Caption file attached." } : narration.transcript.trim() ? { status: narration.audioAssetId ? "in_progress" as const : "ready" as const, detail: narration.audioAssetId ? "Transcript available — a caption file is recommended." : "Transcript ready." } : narration.audioAssetId ? { status: "not_started" as const, detail: "Add a transcript or caption file for accessibility." } : { status: "optional" as const, detail: "Optional until narration is added." };
  return [
    { area: "content", label: "Content", ...content },
    { area: "visuals", label: "Visuals", ...visuals },
    { area: "interactive", label: "Interactive", ...interactive },
    { area: "narration", label: "Narration", ...narrationItem },
    { area: "captions", label: "Captions", ...captions },
  ];
}

/** Chapter is visually finalized when content, visuals and interactive elements are ready or not needed — narration is never required. */
export function visuallyFinal(items: ReadinessItem[]) {
  return items.filter(i => ["content", "visuals", "interactive"].includes(i.area)).every(i => i.status === "ready" || i.status === "not_needed");
}

/** Cue state for a block at a playback time. Without active playback every block is fully visible. */
export function cueState(cues: { time: number; blockId: string; action: "reveal" | "highlight" }[], blockId: string, time: number, active: boolean): "visible" | "pending" | "highlight" {
  if (!active) return "visible";
  const mine = cues.filter(c => c.blockId === blockId);
  if (mine.some(c => c.action === "reveal" && time < c.time)) return "pending";
  if (mine.some(c => c.action === "highlight" && time >= c.time && time < c.time + 3)) return "highlight";
  return "visible";
}
export function formatTime(seconds: number) { const s = Math.max(0, Math.floor(seconds)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }
export function parseTime(value: string): number | null { const m = /^\s*(?:(\d+):)?(\d{1,2}(?:\.\d+)?)\s*$/.exec(value); if (!m) return null; const t = Number(m[1] ?? 0) * 60 + Number(m[2]); return Number.isFinite(t) && t <= 36000 ? t : null; }
