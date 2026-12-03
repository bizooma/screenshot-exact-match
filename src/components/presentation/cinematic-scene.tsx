import { useContext, type CSSProperties } from "react";
import { AssetImage, BlockView, MediaContext, NarrationSyncContext } from "./content-renderer";
import { cueState } from "@/lib/presenterhq/readiness";
import type { Branding, Chapter, ContentBlock } from "@/lib/presenterhq/studio-schema";

export function CinematicScene({ chapter, branding, blocks, hero }: { chapter: Chapter; branding: Branding; blocks: ContentBlock[]; hero: boolean }) {
  const media = useContext(MediaContext), sync = useContext(NarrationSyncContext);
  const settings = { ...branding.present, ...chapter.branding.present };
  const imageBlock = chapter.layout === "hero" ? chapter.blocks.find(b => b.type === "image" && !b.hidden && b.viewingMode !== "explore") : undefined;
  const imageId = imageBlock?.config["assetId"];
  const background = (chapter.backgroundAssetId ? media[chapter.backgroundAssetId] : undefined) ?? (typeof imageId === "string" ? media[imageId] : undefined);
  return <article className={`cinematic-scene ${hero ? "cinematic-hero" : "cinematic-content"}`} data-composition={settings.composition ?? "left"} style={{ "--cinematic-overlay": settings.overlay ?? .65 } as CSSProperties}>
    {hero && background && <img className="cinematic-background" src={background} alt="" />}
    {hero ? <div className="cinematic-composition">
      {settings.showLogo !== false && branding.logoAssetId && <AssetImage className="cinematic-logo" assetId={branding.logoAssetId} alt="Presentation logo" />}
      {settings.eyebrow && <p className="cinematic-eyebrow">{settings.eyebrow}</p>}
      {settings.showSummary !== false && chapter.summary && <p className="cinematic-summary">{chapter.summary}</p>}
      {settings.showTitle !== false && <h1>{settings.headline || chapter.title}</h1>}
      {settings.showSubtitle !== false && chapter.subtitle && <p className="cinematic-subtitle">{chapter.subtitle}</p>}
      {settings.tagline && <p className="cinematic-tagline">{settings.tagline}</p>}
      {settings.footerCredit && <p className="cinematic-credit">{settings.footerCredit}</p>}
    </div> : <div className="cinematic-content-inner">
      {settings.showTitle !== false && <h2 className="cinematic-content-title">{chapter.title}</h2>}
      <div className="cinematic-blocks">{blocks.map(block => <div className="canvas-block" key={block.id} data-sync={cueState(sync.cues, block.id, sync.time, sync.active)}><BlockView block={block} /></div>)}</div>
    </div>}
  </article>;
}