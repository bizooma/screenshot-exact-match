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
