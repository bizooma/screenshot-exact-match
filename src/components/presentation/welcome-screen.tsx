import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AssetImage } from "./content-renderer";
import { usePresentationMedia } from "./use-presentation-media";
import type { Branding, PresentationDocument } from "@/lib/presenterhq/studio-schema";
import { formatDuration, welcomeActions, welcomeLabels, type WelcomeAction } from "@/lib/presenterhq/welcome";

const modeText: Record<WelcomeAction, string> = { watch: "Continuous narrated playback", present: "Cinematic scenes you advance", explore: "Read and interact at your own pace", initiatives: "Jump to the strategic initiatives" };

export function WelcomeScreen({ document: doc, branding, id, preview, publicView, revisionId, onAction, onClose }: { document: PresentationDocument; branding: Branding; id: string; preview: boolean; publicView: boolean; revisionId?: string; onAction: (a: WelcomeAction) => void; onClose: () => void }) {
  const w = doc.branding.welcome ?? {};
  const audio = doc.chapters.filter(c => !c.hidden && c.narration.audioAssetId).map(c => ({ audioAssetId: c.narration.audioAssetId }));
  const media = usePresentationMedia({ id, value: w.showDuration === false ? [] : audio, draft: preview, publicView, ...(revisionId ? { revisionId } : {}) });
  const [durations, setDurations] = useState<Record<string, number>>({});
  const total = Object.values(durations).reduce((a, b) => a + b, 0);
  const actions = welcomeActions(doc);
  return <div className="welcome-screen" role="dialog" aria-modal="true" aria-label="Welcome">
    {w.backgroundAssetId && <AssetImage assetId={w.backgroundAssetId} alt="" className="welcome-background" />}
    <Button variant="ghost" size="icon" className="welcome-close" aria-label="Close welcome screen" onClick={onClose}><X /></Button>
    <div className="welcome-content">
      {branding.logoAssetId && <AssetImage assetId={branding.logoAssetId} alt={`${doc.title} logo`} className="welcome-logo" />}
      <h1>{w.title?.trim() || doc.title}</h1>
      {(w.subtitle?.trim() || doc.subtitle) && <p className="welcome-subtitle">{w.subtitle?.trim() || doc.subtitle}</p>}
      {w.message && <p className="welcome-message">{w.message}</p>}
      {w.attribution && <p className="welcome-attribution">{w.attribution}</p>}
      {w.showDuration !== false && total > 0 && <p className="welcome-duration">Narration · {formatDuration(total)}</p>}
      <div className="welcome-actions">{actions.map((a, i) => <Button key={a} variant={i === 0 ? "default" : "outline"} onClick={() => onAction(a)}>{welcomeLabels[a]}</Button>)}</div>
      {w.showModes !== false && <ul className="welcome-modes">{actions.map(a => <li key={a}><strong>{welcomeLabels[a]}</strong> — {modeText[a]}</li>)}</ul>}
      {w.confidentiality && <p className="welcome-confidential">{w.confidentiality}</p>}
    </div>
    {audio.map(a => { const url = a.audioAssetId ? media.data?.[a.audioAssetId] : undefined; return url ? <audio key={a.audioAssetId} src={url} preload="metadata" hidden onLoadedMetadata={e => { const d = e.currentTarget.duration; if (Number.isFinite(d) && a.audioAssetId) setDurations(x => ({ ...x, [a.audioAssetId as string]: d })); }} /> : null; })}
  </div>;
}
