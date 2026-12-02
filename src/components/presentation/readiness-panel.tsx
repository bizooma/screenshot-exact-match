import { chapterReadiness, visuallyFinal, type ReadinessStatus } from "@/lib/presenterhq/readiness";
import type { Chapter, Signoff } from "@/lib/presenterhq/studio-schema";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getProductionMetadata } from "@/lib/presenterhq/portable.functions";
const statusLabel: Record<ReadinessStatus, string> = { ready: "Ready", in_progress: "In progress", not_started: "Not started", optional: "Optional", not_needed: "Not needed" };
export function ReadinessDots({ chapter }: { chapter: Chapter }) {
  const items = chapterReadiness(chapter);
  return <span className="readiness-dots" aria-label={`Readiness: ${items.map(i => `${i.label} ${statusLabel[i.status]}`).join(", ")}`} title={items.map(i => `${i.label}: ${statusLabel[i.status]}`).join("\n")}>{items.map(i => <span key={i.area} data-status={i.status} />)}</span>;
}
export function ReadinessPanel({ chapter, onSignoff, presentationId="" }: { presentationId?:string; chapter: Chapter; onSignoff: (s: Signoff) => void }) {
  const items = chapterReadiness(chapter);
  const readFn=useServerFn(getProductionMetadata);
  const metadata=useQuery({queryKey:['production-metadata',presentationId],queryFn:()=>readFn({data:presentationId}),enabled:!!presentationId});
  const usages=metadata.data?.usages.filter(u=>u.chapterId===chapter.id)??[];
  const awaiting=usages.filter(u=>!u.assetId);
  return <section className="readiness-panel" aria-label="Production readiness">
    <h3>Production readiness</h3>
    <p className="text-xs text-muted-foreground">{visuallyFinal(items) ? "Visually final — narration can be added any time." : "Narration is tracked separately and never blocks publishing."}</p>
    <dl className="import-validation"><div><dt>Narration script</dt><dd>{chapter.narration.script.trim()?'Drafted':'Not started'}</dd></div><div><dt>Synchronization cues</dt><dd>{chapter.narration.syncEnabled?`${chapter.narration.cues.length} configured`:'Not required'}</dd></div><div><dt>Editorial review</dt><dd>{chapter.signoff.content?'Final':'Awaiting review'}</dd></div><div><dt>Imported media</dt><dd>{awaiting.length?`${awaiting.length} awaiting production`:'No outstanding placeholders'}</dd></div></dl>{awaiting.length>0&&<ul>{awaiting.map((u,i)=><li key={i}>{metadata.data?.media.find(m=>m.key===u.mediaKey)?.description??u.mediaKey}</li>)}</ul>}
    <ul>{items.map(i => <li key={i.area} data-status={i.status}><span className="readiness-dot" data-status={i.status} /><div><strong>{i.label}</strong><span>{statusLabel[i.status]} · {i.detail}</span></div>
      {(i.area === "content" || i.area === "visuals" || i.area === "interactive") && <label className="readiness-signoff"><input type="checkbox" checked={chapter.signoff[i.area]} onChange={e => onSignoff({ ...chapter.signoff, [i.area]: e.target.checked })} />Final</label>}</li>)}</ul>
  </section>;
}
