import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getProductionMetadata } from "@/lib/presenterhq/portable.functions";
import { filterNarration, narrationRows, totalNarration, type NarrationFilter } from "@/lib/presenterhq/narration-production";
import { formatTime } from "@/lib/presenterhq/readiness";
import type { PresentationDocument } from "@/lib/presenterhq/studio-schema";
import { MediaPicker, type StudioAsset } from "./media-picker";
import { usePresentationMedia } from "./use-presentation-media";

const filters: [NarrationFilter, string][] = [["all", "All chapters"], ["missing", "Missing recordings"], ["assigned", "Assigned recordings"], ["unsynced", "Missing synchronization"], ["complete", "Completed narration"]];

/** Narration production overview for every chapter. Durations are measured from the recordings themselves. */
export function NarrationDashboard({ id, doc, assets, organizationId,workspaceId, onReplace, onOpenChapter }: { id: string; doc: PresentationDocument; assets: StudioAsset[]; organizationId: string; workspaceId: string; onReplace: (chapterId: string, assetId: string | null, mediaKey: string | null) => void; onOpenChapter: (chapterId: string) => void }) {
  const readFn = useServerFn(getProductionMetadata);
  const metadata = useQuery({ queryKey: ["production-metadata", id], queryFn: () => readFn({ data: id }) });
  const rows = narrationRows(doc, metadata.data);
  const media = usePresentationMedia({ id, value: rows.map(r => ({ audioAssetId: r.audioAssetId })), draft: true });
  const [filter, setFilter] = useState<NarrationFilter>("all"), [durations, setDurations] = useState<Record<string, number>>({});
  const total = totalNarration(rows, durations);
  const shown = filterNarration(rows, filter);
  const name = (assetId: string | null) => assets.find(a => a.id === assetId)?.filename ?? (assetId ? "Assigned recording" : null);
  return <section className="narration-dashboard" aria-label="Narration production">
    <div className="narration-dashboard-summary">
      <div><strong>{formatTime(total.seconds)}</strong><span>Total recorded narration{total.unmeasured ? ` · ${total.unmeasured} still measuring` : ""}</span></div>
      <div><strong>{rows.filter(r => r.audioAssetId).length} / {rows.length}</strong><span>Chapters with recordings</span></div>
      <div><strong>{rows.filter(r => r.complete).length}</strong><span>Completed narration</span></div>
    </div>
    <p className="text-xs text-muted-foreground">Completed means a recording, captions or a transcript, and synchronization cues. Narration never blocks previewing or publishing.</p>
    <div className="narration-filters" role="group" aria-label="Filter chapters">{filters.map(([key, label]) => <button type="button" key={key} aria-pressed={filter === key} data-active={filter === key} onClick={() => setFilter(key)}>{label} <span>{filterNarration(rows, key).length}</span></button>)}</div>
    {shown.length === 0 ? <p className="text-sm text-muted-foreground">No chapters match this filter.</p> : <div className="narration-table" role="table" aria-label="Narration by chapter">
      <div role="row" className="narration-table-head"><span role="columnheader">Chapter</span><span role="columnheader">Script</span><span role="columnheader">Expected file</span><span role="columnheader">Recording</span><span role="columnheader">Duration</span><span role="columnheader">Captions</span><span role="columnheader">Sync</span></div>
      {shown.map(r => {
        const url = r.audioAssetId ? media.data?.[r.audioAssetId] : undefined; const d = r.audioAssetId ? durations[r.audioAssetId] : undefined;
        return <div role="row" key={r.chapterId} className="narration-table-row" data-complete={r.complete}>
          <span role="cell"><button type="button" className="narration-chapter-link" onClick={() => onOpenChapter(r.chapterId)}>{String(r.number).padStart(2, "0")} · {r.title}</button></span>
          <span role="cell">{r.hasScript ? "Available" : "None"}</span>
          <span role="cell" className="break-all">{r.expectedFile ?? "—"}</span>
          <span role="cell" className="break-all">{r.notRequired ? "Not required" : name(r.audioAssetId) ?? "Missing"}</span>
          <span role="cell">{r.audioAssetId ? d ? formatTime(d) : "Measuring…" : "—"}</span>
          <span role="cell">{r.captions === "file" ? "Caption file" : r.captions === "transcript" ? "Transcript" : "None"}</span>
          <span role="cell">{r.synchronized ? `${r.cues} cue${r.cues === 1 ? "" : "s"}` : r.audioAssetId ? "Not synchronized" : "—"}</span>
          <div className="narration-row-actions">
            {url && <audio controls preload="metadata" src={url} aria-label={`Preview narration for chapter ${r.number}`} onLoadedMetadata={e => { const value = e.currentTarget.duration; if (r.audioAssetId && Number.isFinite(value)) setDurations(x => ({ ...x, [r.audioAssetId as string]: value })); }} />}
            <MediaPicker label={r.audioAssetId ? "Replace recording" : "Assign recording"} kind="audio" value={r.audioAssetId} assets={assets} organizationId={organizationId} workspaceId={workspaceId} presentationId={id} onChange={v => onReplace(r.chapterId, v, r.mediaKey)} />
          </div>
        </div>;
      })}
    </div>}
  </section>;
}
