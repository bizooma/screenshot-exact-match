import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { assignMatchedMedia } from "@/lib/presenterhq/media-matching.functions";
import { confirmedItems, describeLocation, replacesExisting, type Proposal } from "@/lib/presenterhq/media-matching";

/** Review filename matches, choose destinations for ambiguous ones and confirm replacements before assigning. */
export function MediaMatchDialog({ proposals, onClose }: { proposals: Proposal[]; onClose: () => void }) {
  const assignFn = useServerFn(assignMatchedMedia); const query = useQueryClient();
  const [items, setItems] = useState(proposals), [include, setInclude] = useState<Record<string, boolean>>({}), [replace, setReplace] = useState<Record<string, boolean>>({}), [busy, setBusy] = useState(false);
  useEffect(() => { setItems(proposals); setInclude(Object.fromEntries(proposals.map(p => [p.asset.id, p.candidates.length > 0]))); setReplace({}); }, [proposals]);
  const matchable = items.filter(p => p.candidates.length > 0);
  const ready = confirmedItems(items, include, replace);
  async function confirm() {
    setBusy(true);
    try {
      const results = await assignFn({ data: { items: ready } });
      const ok = results.filter(r => r.ok).length, failed = results.filter(r => !r.ok);
      for (const id of new Set(results.map(r => r.presentationId))) { await query.invalidateQueries({ queryKey: ["studio", id] }); await query.invalidateQueries({ queryKey: ["production-metadata", id] }); }
      if (ok) toast.success(`${ok} file${ok === 1 ? "" : "s"} assigned to draft placeholders.`);
      if (failed.length) toast.error(`${failed.length} assignment${failed.length === 1 ? "" : "s"} could not be completed: ${failed[0]?.error ?? "unavailable"}`);
      else onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Assignment unavailable."); }
    finally { setBusy(false); }
  }
  return <Dialog open={proposals.length > 0} onOpenChange={v => { if (!v && !busy) onClose(); }}>
    <DialogContent className="media-match-dialog">
      <DialogHeader><DialogTitle>Match uploads to production placeholders</DialogTitle><DialogDescription>Files whose names exactly match an expected filename in your presentations. Assignments update drafts only — published revisions never change.</DialogDescription></DialogHeader>
      <div className="media-match-list">
        {items.map((p, n) => {
          const chosen = p.selected === null ? undefined : p.candidates[p.selected];
          const replacing = !!chosen && replacesExisting(chosen, p.asset.id);
          return <article key={p.asset.id} className="media-match" data-status={p.candidates.length ? "match" : "none"}>
            <header><strong className="break-all">{p.asset.filename}</strong>{p.candidates.length > 0 && <label className="property-toggle"><input type="checkbox" checked={!!include[p.asset.id]} onChange={e => setInclude(v => ({ ...v, [p.asset.id]: e.target.checked }))} />Assign</label>}</header>
            {p.candidates.length === 0 && <p className="text-sm text-muted-foreground">{p.alreadyAssigned.length ? "Already assigned to its placeholder." : p.incompatible.length ? `Name matches a ${p.incompatible[0]?.kind} placeholder, but this file is ${p.asset.asset_type}.` : "No expected filename matches this file."}</p>}
            {p.candidates.length === 1 && chosen && <p className="text-sm"><span className="media-match-title">{chosen.presentationTitle}</span> · {describeLocation(chosen)}</p>}
            {p.candidates.length > 1 && <label className="field">Several placeholders expect this file — choose the destination<select value={p.selected ?? ""} onChange={e => { const value = e.target.value === "" ? null : Number(e.target.value); setItems(list => list.map((x, i) => i === n ? { ...x, selected: value } : x)); }}><option value="">Choose a destination…</option>{p.candidates.map((c, i) => <option key={`${c.presentationId}-${c.mediaKey}`} value={i}>{c.presentationTitle} · {describeLocation(c)}</option>)}</select></label>}
            {replacing && include[p.asset.id] && <label className="property-toggle media-match-warning"><input type="checkbox" checked={!!replace[p.asset.id]} onChange={e => setReplace(v => ({ ...v, [p.asset.id]: e.target.checked }))} />Replace the asset already assigned here</label>}
          </article>;
        })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-muted-foreground">{ready.length} of {matchable.length} ready to assign</span><div className="flex gap-2"><Button variant="ghost" disabled={busy} onClick={onClose}>Not now</Button><Button disabled={busy || ready.length === 0} onClick={() => void confirm()}><Wand2 />{busy ? "Assigning…" : `Confirm ${ready.length} assignment${ready.length === 1 ? "" : "s"}`}</Button></div></div>
    </DialogContent>
  </Dialog>;
}
