import { useState } from "react";
import { MessageSquarePlus, MessageSquareText, CheckCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BLOCK_COMMENT_COUNT_FROM, BLOCK_COMMENT_MAX, blockCommentLabel, type BlockCommentSummary, type OwnBlockComment } from "@/lib/presenterhq/block-comments";
import type { ContentBlock } from "@/lib/presenterhq/studio-schema";

/** Sits on the block wrapper without taking layout space; it fades with its block during narration cues. */
export function BlockCommentButton({ block, summary, onOpen }: { block: ContentBlock; summary: BlockCommentSummary; onOpen: () => void }) {
  const Icon = summary.state === "resolved" ? CheckCheck : summary.state === "open" ? MessageSquareText : MessageSquarePlus;
  return <button type="button" className="block-comment-button" data-comments={summary.state} aria-label={blockCommentLabel(block.type, summary)} title={blockCommentLabel(block.type, summary)} onClick={event => { event.stopPropagation(); onOpen(); }}>
    <Icon aria-hidden="true" />{summary.count > 0 && <span aria-hidden="true">{summary.count}</span>}
  </button>;
}

export function BlockCommentDialog({ block, comments, currentRevisionId, onSubmit, onClose }: { block: ContentBlock | null; comments: readonly OwnBlockComment[]; currentRevisionId: string; onSubmit: (blockId: string, text: string) => Promise<void>; onClose: () => void }) {
  const [text, setText] = useState(""), [busy, setBusy] = useState(false);
  return <Dialog open={!!block} onOpenChange={open => { if (!open) { setText(""); onClose(); } }}>
    <DialogContent className="block-comment-dialog">
      <DialogHeader><DialogTitle>Comment on this block</DialogTitle><DialogDescription>Only you and the presentation's creators can see your comments.</DialogDescription></DialogHeader>
      {comments.length > 0 && <ol className="block-comment-list" aria-label="Your comments on this block">{comments.map(comment => <li key={comment.id} className="feedback-submission">
        <p className="block-comment-body">{comment.body}</p>
        <small><time dateTime={comment.created_at}>{new Date(comment.created_at).toLocaleDateString(undefined, { dateStyle: "medium" })}</time> · <span data-status={comment.status}>{comment.status === "resolved" ? "Resolved" : "Open"}</span>{comment.revision_id !== currentRevisionId && <> · On an earlier version</>}</small>
        {comment.replies.map((reply, index) => <p className="block-comment-reply" key={index}><strong>Creator reply</strong> {reply.body}</p>)}
      </li>)}</ol>}
      <form onSubmit={async event => {
        event.preventDefault();
        if (!block || busy || !text.trim()) return;
        setBusy(true);
        try { await onSubmit(block.id, text.trim()); setText(""); toast.success("Comment submitted."); }
        catch (error) { toast.error(error instanceof Error ? error.message : "Unable to submit your comment."); }
        finally { setBusy(false); }
      }}>
        <label className="field">Your comment<textarea rows={4} value={text} maxLength={BLOCK_COMMENT_MAX} onChange={event => setText(event.target.value)} required /></label>
        {text.length >= BLOCK_COMMENT_COUNT_FROM && <p className="block-comment-count" role="status">{text.length.toLocaleString()} / {BLOCK_COMMENT_MAX.toLocaleString()} characters</p>}
        <Button type="submit" disabled={busy || !text.trim()}>{busy ? "Submitting…" : "Submit"}</Button>
      </form>
    </DialogContent>
  </Dialog>;
}
