import type { PresentationDocument } from "./studio-schema";

/** One of the signed-in viewer's own private comments on a block. */
export type OwnBlockComment = { id: string; block_id: string; revision_id: string; body: string; status: string; created_at: string; replies: { body: string; created_at: string }[] };
export type BlockCommentSummary = { count: number; state: "none" | "open" | "resolved" };
export const BLOCK_COMMENT_MAX = 5000;
/** The character count appears once the viewer is within this many characters of the limit. */
export const BLOCK_COMMENT_COUNT_FROM = 4500;

const uncommentable: ReadonlySet<string> = new Set(["feedback", "divider", "spacer"]);
export const commentableBlock = (type: string) => !uncommentable.has(type);
export const blockCommentsEnabled = (doc: Pick<PresentationDocument, "branding">) => doc.branding.review?.blockComments === true;

/**
 * Comment controls exist only for a signed-in, authorized viewer of the private published view
 * (never public, draft preview, the compact demo or print) when the published document enables
 * them, and only in Explore mode.
 */
export function blockCommentsVisible(view: { authorized: boolean; publicView: boolean; preview: boolean; compact: boolean; print?: boolean; enabled: boolean; mode: "explore" | "present" | "watch" }) {
  return view.authorized && !view.publicView && !view.preview && !view.compact && !view.print && view.enabled && view.mode === "explore";
}

/** Groups one loaded list by block, oldest first, so every block's count comes from a single request. */
export function blockCommentIndex(comments: readonly OwnBlockComment[]) {
  const index = new Map<string, OwnBlockComment[]>();
  for (const comment of [...comments].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))) {
    const list = index.get(comment.block_id);
    if (list) list.push(comment); else index.set(comment.block_id, [comment]);
  }
  return index;
}

export function blockCommentSummary(comments: readonly Pick<OwnBlockComment, "status">[] = []): BlockCommentSummary {
  if (!comments.length) return { count: 0, state: "none" };
  return { count: comments.length, state: comments.every(comment => comment.status === "resolved") ? "resolved" : "open" };
}

export function blockCommentLabel(type: string, summary: BlockCommentSummary = { count: 0, state: "none" }) {
  const base = `Comment on this ${type.replaceAll("_", " ")}`;
  if (!summary.count) return base;
  return `${base} (${summary.count} ${summary.count === 1 ? "comment" : "comments"}${summary.state === "resolved" ? ", all resolved" : ""})`;
}

// ---- Creator side: block comments inside the private Responses data ----

type DraftBlock = { id: string; type: string; config: Record<string, unknown> };
type DraftChapter = { id: string; title: string; blocks: readonly DraftBlock[] };
type FeedbackRow = { kind: string; block_id: string | null; status: string };
export const BLOCK_LABEL_TEXT_MAX = 60;

export const isBlockComment = <T extends { kind: string; block_id: string | null }>(row: T): row is T & { block_id: string } => row.kind === "block" && !!row.block_id;

/** Block type plus the first 60 characters of its heading or text, or just the type when it has neither. */
export function blockShortLabel(block: { type: string; config: Record<string, unknown> }, typeName = block.type.replaceAll("_", " ")) {
  const text = ["title", "text", "label"].map(key => block.config[key]).find((value): value is string => typeof value === "string" && value.trim().length > 0);
  if (!text) return typeName;
  return `${typeName}: ${text.replace(/\s+/g, " ").trim().slice(0, BLOCK_LABEL_TEXT_MAX)}`;
}

/** Where a commented block lives in the current draft; null once it was removed from the draft. */
export function findDraftBlock<C extends DraftChapter>(chapters: readonly C[], blockId: string) {
  for (const chapter of chapters) {
    const block = chapter.blocks.find(item => item.id === blockId);
    if (block) return { chapter, block: block as C["blocks"][number] };
  }
  return null;
}

/** Open block comments per block, for the Studio canvas badge. Resolved comments never count. */
export function openBlockCommentCounts(feedback: readonly FeedbackRow[]) {
  const counts = new Map<string, number>();
  for (const row of feedback) if (isBlockComment(row) && row.status === "open") counts.set(row.block_id, (counts.get(row.block_id) ?? 0) + 1);
  return counts;
}

/** The private JSON download keeps every feedback row, block comments and their block_id included. */
export function responseSummaryExport<F, D>(data: { feedback: F[]; decisions: D[] }) {
  return { feedback: data.feedback, decisions: data.decisions };
}
