import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MediaPicker, type StudioAsset } from "./media-picker";
import { cueActions, type Chapter, type Narration } from "@/lib/presenterhq/studio-schema";
import { formatTime, parseTime } from "@/lib/presenterhq/readiness";
import { blockRegistry } from "@/lib/presenterhq/block-registry";

export function NarrationEditor({ chapter, onChange, assets, organizationId, presentationId }: { chapter: Chapter; onChange: (n: Narration) => void; assets: StudioAsset[]; organizationId: string; presentationId: string }) {
  const n = chapter.narration;
  const set = (patch: Partial<Narration>) => onChange({ ...n, ...patch });
  const [time, setTime] = useState("0:00");
  const firstBlock = chapter.blocks[0]?.id ?? "";
  const [blockId, setBlockId] = useState(firstBlock);
  const [action, setAction] = useState<(typeof cueActions)[number]>("reveal");
  const target = chapter.blocks.some(b => b.id === blockId) ? blockId : firstBlock;
  const parsed = parseTime(time);
  const label = (id: string) => { const i = chapter.blocks.findIndex(b => b.id === id); const b = chapter.blocks[i]; return b ? `${i + 1}. ${blockRegistry[b.type]?.name ?? b.type}` : "Removed block"; };
  return <div className="narration-editor">
    <p className="text-sm text-muted-foreground">Narration is optional. This chapter previews, publishes and plays without it — add or replace audio at any time, then republish.</p>
    <label className="property-toggle"><input type="checkbox" checked={n.notRequired??false} onChange={e=>set({notRequired:e.target.checked})}/>Narration not required</label>
    <MediaPicker label="Narration audio" kind="audio" value={n.audioAssetId} onChange={v => set(v ? { audioAssetId: v } : { audioAssetId: null })} assets={assets} organizationId={organizationId} presentationId={presentationId} />
    <MediaPicker label="Captions (WebVTT)" kind="captions" value={n.captionsAssetId} onChange={v => set(v ? { captionsAssetId: v } : { captionsAssetId: null })} assets={assets} organizationId={organizationId} presentationId={presentationId} />
    <label className="field">Narration script <span className="text-xs text-muted-foreground">Private to creators — never published.</span><textarea rows={6} maxLength={50000} value={n.script} onChange={e => set({ script: e.target.value })} placeholder="What the narrator will say in this chapter" /></label>
    <label className="field">Transcript <span className="text-xs text-muted-foreground">Shown to viewers when narration is available.</span><textarea rows={5} maxLength={50000} value={n.transcript} onChange={e => set({ transcript: e.target.value })} /></label>
    <fieldset className="narration-sync">
      <legend>Synchronized visual cues</legend>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={n.syncEnabled} onChange={e => set({ syncEnabled: e.target.checked })} />Sync visuals with playback</label>
      <p className="text-xs text-muted-foreground">Cues only apply while narration plays. Without audio, every block shows normally.</p>
      {n.cues.length > 0 && <ol className="cue-list">{[...n.cues].sort((a, b) => a.time - b.time).map(c => <li key={c.id}><span>{formatTime(c.time)}</span><span>{c.action === "reveal" ? "Reveal" : "Highlight"} {label(c.blockId)}</span><Button variant="ghost" size="icon" aria-label={`Remove cue at ${formatTime(c.time)}`} onClick={() => set({ cues: n.cues.filter(x => x.id !== c.id) })}><Trash2 /></Button></li>)}</ol>}
      {chapter.blocks.length === 0 ? <p className="text-xs text-muted-foreground">Add content blocks to create cues.</p> : <div className="cue-form">
        <label className="field">Time<input value={time} onChange={e => setTime(e.target.value)} placeholder="m:ss" aria-invalid={parsed === null} /></label>
        <label className="field">Block<select value={target} onChange={e => setBlockId(e.target.value)}>{chapter.blocks.map(b => <option key={b.id} value={b.id}>{label(b.id)}</option>)}</select></label>
        <label className="field">Effect<select value={action} onChange={e => setAction(e.target.value as typeof action)}><option value="reveal">Reveal</option><option value="highlight">Highlight</option></select></label>
        <Button variant="outline" size="sm" disabled={parsed === null || !target || n.cues.length >= 200} onClick={() => { if (parsed === null || !target) return; set({ cues: [...n.cues, { id: crypto.randomUUID(), time: parsed, blockId: target, action }] }); }}><Plus />Add cue</Button>
      </div>}
    </fieldset>
  </div>;
}
