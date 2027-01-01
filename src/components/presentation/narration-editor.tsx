import { useRef, useState, type CSSProperties } from "react";
import { Pause, Play, Plus, Trash2, Crosshair, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MediaPicker, type StudioAsset } from "./media-picker";
import { cueActions, type Chapter, type Narration, type NarrationCue } from "@/lib/presenterhq/studio-schema";
import { cueState, formatTime, parseTime } from "@/lib/presenterhq/readiness";
import { blockRegistry } from "@/lib/presenterhq/block-registry";
import { chapterScenes } from "@/lib/presenterhq/present-scenes";
import { activeSceneAt } from "@/lib/presenterhq/sync-timeline";

export function NarrationEditor({ chapter, onChange, assets, organizationId,workspaceId, presentationId, audioUrl }: { chapter: Chapter; onChange: (n: Narration) => void; assets: StudioAsset[]; organizationId: string; workspaceId: string; presentationId: string; audioUrl?: string | undefined }) {
  const n = chapter.narration;
  const set = (patch: Partial<Narration>) => onChange({ ...n, ...patch });
  const [time, setTime] = useState("0:00");
  const firstBlock = chapter.blocks[0]?.id ?? "";
  const [blockId, setBlockId] = useState(firstBlock);
  const [action, setAction] = useState<(typeof cueActions)[number]>("reveal");
  const target = chapter.blocks.some(b => b.id === blockId) ? blockId : firstBlock;
  const parsed = parseTime(time);
  const audio = useRef<HTMLAudioElement>(null);
  const [position, setPosition] = useState(0), [duration, setDuration] = useState(0), [playing, setPlaying] = useState(false), [selectedCue, setSelectedCue] = useState("");
  const label = (id: string) => { const i = chapter.blocks.findIndex(b => b.id === id); const b = chapter.blocks[i]; return b ? `${i + 1}. ${blockRegistry[b.type]?.name ?? b.type}` : "Removed block"; };
  const sorted = [...n.cues].sort((a, b) => a.time - b.time);
  const scenes = chapterScenes(chapter);
  const sceneOf = (id: string) => scenes.findIndex(s => s.some(b => b.id === id));
  const activeScene = activeSceneAt(n.cues, scenes, position);
  const updateCue = (id: string, patch: Partial<NarrationCue>) => set({ cues: n.cues.map(c => c.id === id ? { ...c, ...patch } : c) });
  const addCue = (at: number) => { if (!target || n.cues.length >= 200) return; const cue = { id: crypto.randomUUID(), time: Math.round(at * 10) / 10, blockId: target, action }; set({ cues: [...n.cues, cue], syncEnabled: true }); setSelectedCue(cue.id); };
  const seek = (t: number) => { if (audio.current) audio.current.currentTime = Math.max(0, Math.min(duration || t, t)); setPosition(t); };
  const previewCue = (c: NarrationCue) => { setSelectedCue(c.id); seek(Math.max(0, c.time - 1.5)); void audio.current?.play().catch(() => {}); };
  const toggle = () => { const a = audio.current; if (!a) return; if (a.paused) void a.play().catch(() => setPlaying(false)); else a.pause(); };
  return <div className="narration-editor">
    <p className="text-sm text-muted-foreground">Narration is optional. This chapter previews, publishes and plays without it — add or replace audio at any time, then republish.</p>
    <label className="property-toggle"><input type="checkbox" checked={n.notRequired??false} onChange={e=>set({notRequired:e.target.checked})}/>Narration not required</label>
    <MediaPicker label="Narration audio" kind="audio" value={n.audioAssetId} onChange={v => set(v ? { audioAssetId: v } : { audioAssetId: null })} assets={assets} organizationId={organizationId} workspaceId={workspaceId} presentationId={presentationId} />
    <MediaPicker label="Captions (WebVTT)" kind="captions" value={n.captionsAssetId} onChange={v => set(v ? { captionsAssetId: v } : { captionsAssetId: null })} assets={assets} organizationId={organizationId} workspaceId={workspaceId} presentationId={presentationId} />
    <label className="field">Narration script <span className="text-xs text-muted-foreground">Private to creators — never published.</span><textarea rows={6} maxLength={50000} value={n.script} onChange={e => set({ script: e.target.value })} placeholder="What the narrator will say in this chapter" /></label>
    <label className="field">Transcript <span className="text-xs text-muted-foreground">Shown to viewers when narration is available.</span><textarea rows={5} maxLength={50000} value={n.transcript} onChange={e => set({ transcript: e.target.value })} /></label>
    <fieldset className="narration-sync">
      <legend>Synchronized visual cues</legend>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={n.syncEnabled} onChange={e => set({ syncEnabled: e.target.checked })} />Sync visuals with playback</label>
      <p className="text-xs text-muted-foreground">Optional. Cues only apply while narration plays. Without audio, every block shows normally.</p>
      {audioUrl ? <div className="sync-timeline-editor" aria-label="Narration timeline">
        <audio ref={audio} src={audioUrl} preload="metadata" onLoadedMetadata={e => setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)} onTimeUpdate={e => setPosition(e.currentTarget.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
        <div className="sync-timeline-controls">
          <Button variant="outline" size="icon" aria-label={playing ? "Pause recording" : "Play recording"} onClick={toggle}>{playing ? <Pause /> : <Play />}</Button>
          <span className="narration-time" aria-live="off">{formatTime(position)} / {duration ? formatTime(duration) : "…"}</span>
          <Button variant="secondary" size="sm" disabled={!target || n.cues.length >= 200} onClick={() => addCue(position)}><Crosshair />Mark cue at {formatTime(position)}</Button>
        </div>
        <div className="sync-timeline" style={{ "--sync-progress": duration ? `${(position / duration) * 100}%` : "0%" } as CSSProperties}>
          <input type="range" aria-label="Recording position" min={0} max={duration || 0} step={0.1} value={Math.min(position, duration || 0)} onChange={e => seek(Number(e.target.value))} />
          {duration > 0 && sorted.map(c => <button type="button" key={c.id} className="sync-marker" data-action={c.action} data-selected={selectedCue === c.id} style={{ left: `${Math.min(100, (c.time / duration) * 100)}%` }} aria-label={`${c.action === "reveal" ? "Reveal" : "Highlight"} ${label(c.blockId)} at ${formatTime(c.time)}`} title={`${formatTime(c.time)} · ${label(c.blockId)}`} onClick={() => { setSelectedCue(c.id); seek(c.time); }} />)}
        </div>
        <div className="sync-scene-preview" aria-label="Synchronized preview at this position">
          <strong>Scene {activeScene + 1} of {scenes.length}{activeScene === 0 ? " · Hero" : ""}</strong>
          <ul>{chapter.blocks.filter(b => !b.hidden).map(b => { const state = cueState(n.syncEnabled ? n.cues : [], b.id, position, true); return <li key={b.id} data-state={state}><span>{label(b.id)}</span><span>Scene {sceneOf(b.id) + 1}</span><span>{state === "pending" ? "Waiting to reveal" : state === "highlight" ? "Highlighted" : "Visible"}</span></li>; })}</ul>
        </div>
      </div> : <p className="text-xs text-muted-foreground">Assign a recording to use the visual timeline. You can still add cues by time below.</p>}
      {sorted.length > 0 && <ol className="cue-list cue-list-editable">{sorted.map(c => <li key={c.id} data-selected={selectedCue === c.id}>
        <input aria-label="Cue time" defaultValue={formatTime(c.time) + (c.time % 1 ? `.${Math.round((c.time % 1) * 10)}` : "")} key={`${c.id}-${c.time}`} onBlur={e => { const t = parseTime(e.target.value); if (t !== null && t !== c.time) updateCue(c.id, { time: t }); else e.target.value = formatTime(c.time); }} />
        <select aria-label="Cue block" value={c.blockId} onChange={e => updateCue(c.id, { blockId: e.target.value })}>{chapter.blocks.map(b => <option key={b.id} value={b.id}>{label(b.id)}</option>)}</select>
        <select aria-label="Cue effect" value={c.action} onChange={e => updateCue(c.id, { action: e.target.value === "highlight" ? "highlight" : "reveal" })}><option value="reveal">Reveal</option><option value="highlight">Highlight</option></select>
        {audioUrl && <Button variant="ghost" size="icon" aria-label={`Preview cue at ${formatTime(c.time)}`} title="Preview" onClick={() => previewCue(c)}><Eye /></Button>}
        <Button variant="ghost" size="icon" aria-label={`Remove cue at ${formatTime(c.time)}`} onClick={() => set({ cues: n.cues.filter(x => x.id !== c.id) })}><Trash2 /></Button>
      </li>)}</ol>}
      {chapter.blocks.length === 0 ? <p className="text-xs text-muted-foreground">Add content blocks to create cues.</p> : <div className="cue-form">
        <label className="field">Time<input value={time} onChange={e => setTime(e.target.value)} placeholder="m:ss" aria-invalid={parsed === null} /></label>
        <label className="field">Block<select value={target} onChange={e => setBlockId(e.target.value)}>{chapter.blocks.map(b => <option key={b.id} value={b.id}>{label(b.id)}</option>)}</select></label>
        <label className="field">Effect<select value={action} onChange={e => setAction(e.target.value as typeof action)}><option value="reveal">Reveal</option><option value="highlight">Highlight</option></select></label>
        <Button variant="outline" size="sm" disabled={parsed === null || !target || n.cues.length >= 200} onClick={() => { if (parsed === null || !target) return; set({ cues: [...n.cues, { id: crypto.randomUUID(), time: parsed, blockId: target, action }] }); }}><Plus />Add cue</Button>
      </div>}
    </fieldset>
  </div>;
}
