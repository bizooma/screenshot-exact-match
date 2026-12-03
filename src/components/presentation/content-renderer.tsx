import { createContext, useContext, type CSSProperties, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, Legend, CartesianGrid } from "recharts";
import { ArrowUpRight, Image as ImageIcon, Video as VideoIcon, TrendingUp, Info, Target, CheckCircle2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InteractiveBlock, InteractiveMediaContext, InteractionContext } from "./interactive-blocks";
import { cueState } from "@/lib/presenterhq/readiness";
import { safeUrl, approvedVideo, brandingSchema, contrastRatio, type Branding, type Chapter, type ContentBlock } from "@/lib/presenterhq/studio-schema";
import { visibleInMode } from "@/lib/presenterhq/present-scenes";

export const ProductionPlaceholderContext = createContext<Record<string, string>>({});
export const MediaContext = createContext<Record<string, string>>({});
const noRequiredMedia = new Set<string>();
export const UnfinishedMediaContext = createContext<{ hideOptional: boolean; requiredBlockIds: ReadonlySet<string> }>({ hideOptional: false, requiredBlockIds: noRequiredMedia });
const BlockIdentityContext = createContext("");
export type SyncState = { active: boolean; time: number; cues: { time: number; blockId: string; action: "reveal" | "highlight" }[] };
export const NarrationSyncContext = createContext<SyncState>({ active: false, time: 0, cues: [] });

function str(config: Record<string, unknown>, key: string) { const value = config[key]; return typeof value === "string" ? value : ""; }
function list(config: Record<string, unknown>, key = "items"): Record<string, unknown>[] { const value = config[key]; return Array.isArray(value) ? value.filter((x): x is Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x)) : []; }
export function RichContent({ text }: { text: string }) { return <div className="presentation-prose"><ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml urlTransform={value => safeUrl(value) ? value : ""} components={{ a: ({ children, href }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> }}>{text}</ReactMarkdown></div>; }
function ClientIcon({ name }: { name: string }) { const Icon = name === "target" ? Target : name === "check" ? CheckCircle2 : name === "star" ? Star : name === "trend" ? TrendingUp : Info; return <Icon size={22} />; }

export function AssetImage({ assetId, url, alt, className }: { assetId?: string; url?: string; alt: string; className?: string }) {
  const media = useContext(MediaContext);
  const unfinished = useContext(UnfinishedMediaContext);
  const blockId = useContext(BlockIdentityContext);
  const src = (assetId ? media[assetId] : undefined) ?? (url && safeUrl(url) ? url : undefined);
  if (!src && unfinished.hideOptional && !unfinished.requiredBlockIds.has(blockId)) return null;
  return src ? <img src={src} alt={alt} loading="lazy" decoding="async" className={className} /> : <div className="presentation-media-placeholder"><ImageIcon /><span>Image</span></div>;
}

function VideoContent({ block }: { block: ContentBlock }) {
  const media = useContext(MediaContext);
  const c = block.config;
  const assetId = str(c, "assetId"), external = str(c, "url");
  const src = media[assetId];
  const poster = media[str(c, "posterAssetId")];
  const captions = media[str(c, "captionsAssetId")];
  if (src) return <video controls playsInline preload="metadata" poster={poster} aria-label={str(c, "title")}><source src={src} />{captions && <track kind="captions" src={captions} srcLang="en" label="English" default />}</video>;
  if (external && approvedVideo(external)) {
    const u = new URL(external);
    let embed = "";
    if (u.hostname.includes("vimeo")) { const n = u.pathname.split("/").filter(Boolean).pop(); if (n && /^\d+$/.test(n)) embed = `https://player.vimeo.com/video/${n}`; }
    else { const n = u.hostname === "youtu.be" ? u.pathname.slice(1) : u.searchParams.get("v") ?? u.pathname.split("/").pop(); if (n && /^[a-zA-Z0-9_-]{6,20}$/.test(n)) embed = `https://www.youtube-nocookie.com/embed/${n}`; }
    return embed ? <iframe src={embed} title={str(c, "title")} loading="lazy" allow="fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /> : <p>Choose a valid video.</p>;
  }
  return <div className="presentation-media-placeholder"><VideoIcon /><span>Video</span></div>;
}

function ChartContent({ block }: { block: ContentBlock }) {
  const c = block.config;
  const data = list(c).map(i => ({ label: str(i, "label"), value: typeof i["value"] === "number" ? i["value"] : 0 }));
  const kind = str(c, "kind");
  const colors = ["var(--presentation-primary)", "var(--presentation-accent)", "var(--presentation-secondary)", "var(--chart-4)", "var(--chart-5)"];
  return <figure className="presentation-chart"><figcaption>{str(c, "title")}</figcaption><div className="presentation-chart-plot" role="img" aria-label={`${str(c, "title")}: ${data.map(x => `${x.label}, ${x.value}`).join("; ")}`}><ResponsiveContainer width="100%" height="100%">{kind === "bar" ? <BarChart data={data}><CartesianGrid stroke="var(--presentation-border)" vertical={false} /><XAxis dataKey="label" stroke="var(--presentation-text)" /><YAxis stroke="var(--presentation-text)" /><Tooltip />{Boolean(c["legend"]) && <Legend />}<Bar dataKey="value" name={str(c, "title")} fill="var(--presentation-primary)" radius={[4, 4, 0, 0]} /></BarChart> : kind === "line" ? <LineChart data={data}><CartesianGrid stroke="var(--presentation-border)" vertical={false} /><XAxis dataKey="label" stroke="var(--presentation-text)" /><YAxis stroke="var(--presentation-text)" /><Tooltip />{Boolean(c["legend"]) && <Legend />}<Line type="monotone" dataKey="value" name={str(c, "title")} stroke="var(--presentation-primary)" strokeWidth={3} isAnimationActive={false} /></LineChart> : <PieChart><Pie data={data} dataKey="value" nameKey="label" outerRadius={95} innerRadius={kind === "donut" ? 60 : 0} isAnimationActive={false}>{data.map((x, i) => <Cell key={`${x.label}-${i}`} fill={colors[i % colors.length]} />)}</Pie><Tooltip />{Boolean(c["legend"]) && <Legend />}</PieChart>}</ResponsiveContainer></div><details><summary>View chart data</summary><table><thead><tr><th>Label</th><th>Value</th></tr></thead><tbody>{data.map((x, i) => <tr key={i}><td>{x.label}</td><td>{x.value}</td></tr>)}</tbody></table></details></figure>;
}

export function BlockView({ block }: { block: ContentBlock }) {
  const c = block.config;
  const media = useContext(MediaContext);
  const interactions = useContext(InteractionContext);
  const placeholder = useContext(ProductionPlaceholderContext)[block.id];
  const unfinished = useContext(UnfinishedMediaContext);
  const required = unfinished.requiredBlockIds.has(block.id);
  const assetId = str(c, "assetId"), externalUrl = str(c, "url");
  const resolvedVisual = block.type === "image" ? Boolean(media[assetId] || safeUrl(externalUrl)) : block.type === "video" ? Boolean(media[assetId] || approvedVideo(externalUrl)) : true;
  if (unfinished.hideOptional && !required && (block.type === "image" || block.type === "video") && !resolvedVisual) return null;

  let content: ReactNode;
  switch (block.type) {
    case "calculator": case "diagram": case "initiative_selector": case "roadmap": case "tabs": case "feedback": content = <InteractiveMediaContext value={media}><InteractiveBlock key={block.id + JSON.stringify(block.config)} block={block} /></InteractiveMediaContext>; break;
    case "heading": { const Tag = ["h1", "h2", "h3", "h4"].includes(str(c, "level")) ? str(c, "level") as "h1" | "h2" | "h3" | "h4" : "h2"; content = <Tag>{str(c, "text")}</Tag>; break; }
    case "rich_text": content = <RichContent text={str(c, "text")} />; break;
    case "image": content = <figure className={`presentation-image aspect-${str(c, "aspect")} fit-${str(c, "fit")}`}><AssetImage assetId={assetId} url={externalUrl} alt={str(c, "alt")} />{str(c, "caption") && <figcaption>{str(c, "caption")}</figcaption>}</figure>; break;
    case "video": content = <VideoContent block={block} />; break;
    case "quote": content = <blockquote className="presentation-quote"><p>“{str(c, "text")}”</p><footer>{str(c, "attribution")}{str(c, "attributionTitle") && <span> · {str(c, "attributionTitle")}</span>}</footer></blockquote>; break;
    case "callout": content = <aside className="presentation-callout"><ClientIcon name={str(c, "icon")} /><div><h3>{str(c, "title")}</h3><RichContent text={str(c, "text")} /></div></aside>; break;
    case "kpi": content = <article className="presentation-kpi"><div className="flex justify-between gap-3"><span>{str(c, "label")}</span><ClientIcon name={str(c, "icon")} /></div><strong>{str(c, "value")}</strong>{str(c, "change") && <b>{str(c, "change")}</b>}<p>{str(c, "text")}</p></article>; break;
    case "card_grid": content = <div className={`presentation-grid cols-${Number(c["columns"]) || 3}`}>{list(c).map((item, i) => <article className="presentation-card" key={i}>{str(item, "assetId") && <AssetImage assetId={str(item, "assetId")} alt={str(item, "title")} />}<ClientIcon name={str(item, "icon")} /><h3>{str(item, "title")}</h3><RichContent text={str(item, "text")} /></article>)}</div>; break;
    case "comparison": { const cols = Array.isArray(c["columns"]) ? c["columns"] : []; const rows = Array.isArray(c["rows"]) ? c["rows"] : []; content = <div className="presentation-table-scroll" tabIndex={0} aria-label="Comparison table"><table><thead><tr>{cols.map((x, i) => <th key={i} data-highlight={i === c["highlighted"]}>{String(x)}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={i}>{Array.isArray(row) && row.map((x, j) => <td key={j} data-highlight={j === c["highlighted"]}>{String(x)}</td>)}</tr>)}</tbody></table></div>; break; }
    case "timeline": content = <ol className={`presentation-timeline orientation-${str(c, "orientation")}`}>{list(c).map((item, i) => <li key={i}><span>{str(item, "label")}</span><h3>{str(item, "title")}</h3><RichContent text={str(item, "text")} /></li>)}</ol>; break;
    case "chart": content = <ChartContent block={block} />; break;
    case "columns": content = <div className={`presentation-grid cols-${Number(c["columns"]) || 2}`}>{list(c).map((item, i) => <section key={i}><h3>{str(item, "title")}</h3><RichContent text={str(item, "text")} /></section>)}</div>; break;
    case "divider": content = <hr />; break;
    case "spacer": content = <div style={{ height: Math.min(240, Math.max(8, Number(c["height"]) || 40)) }} />; break;
    case "cta": content = <div className="presentation-cta"><p>{str(c, "text")}</p>{safeUrl(str(c, "url")) ? <Button asChild><a href={str(c, "url")} onClick={() => interactions.event("cta_clicked", block.id)} target="_blank" rel="noopener noreferrer">{str(c, "label")}<ArrowUpRight /></a></Button> : <span>{str(c, "label")}</span>}</div>; break;
  }
  if (placeholder && ["image", "video"].includes(block.type) && !assetId && !externalUrl) content = <div className="presentation-media-placeholder"><ImageIcon /><span>{placeholder}</span></div>;
  return <BlockIdentityContext value={block.id}><div className={`content-block tone-${block.style.tone} align-${block.style.alignment} size-${block.style.fontSize}`} data-block-type={block.type}>{content}</div></BlockIdentityContext>;
}

export function presentationStyle(brand: Branding): CSSProperties {
  const b = brandingSchema.parse(brand); const styles: Record<string, string | number> = {};
  if (b.primary) styles["--presentation-primary"] = b.primary;
  if (b.secondary) styles["--presentation-secondary"] = b.secondary;
  if (b.accent) styles["--presentation-accent"] = b.accent;
  if (b.background) styles["--presentation-background"] = b.background;
  if (b.text && (!b.background || contrastRatio(b.text, b.background) >= 4.5)) styles["--presentation-text"] = b.text;
  if (b.font) styles["--presentation-font"] = b.font;
  if (b.headingStyle) styles["--presentation-heading-weight"] = b.headingStyle === "bold" ? 700 : 500;
  if (b.radius !== undefined) styles["--presentation-radius"] = `${b.radius}px`;
  return styles as CSSProperties;
}

export function ChapterCanvas({ chapter, branding, selectedBlock, onSelect, showHidden = false, blockTools, wrapBlock }: { chapter: Chapter; branding: Branding; selectedBlock?: string; onSelect?: (id: string) => void; showHidden?: boolean; blockTools?: (block: ContentBlock, index: number) => ReactNode; wrapBlock?: (node: ReactNode, block: ContentBlock, index: number) => ReactNode }) {
  const brand = { ...branding, ...chapter.branding }; const media = useContext(MediaContext); const sync = useContext(NarrationSyncContext); const heroImage = chapter.layout === "hero" ? chapter.blocks.find(b => b.type === "image") : undefined; const background = chapter.backgroundAssetId ? media[chapter.backgroundAssetId] : heroImage ? media[str(heroImage.config, "assetId")] : undefined;
  return <article className={`presentation-surface chapter-canvas layout-${chapter.layout}`} data-theme={brand.theme ?? "light"} style={presentationStyle(brand)}>
    {background && <img className="chapter-background" src={background} alt="" />}
    <div className="chapter-inner"><header className="chapter-heading"><span className="chapter-kicker">{chapter.summary}</span><h1>{chapter.title}</h1>{chapter.subtitle && <p>{chapter.subtitle}</p>}</header>
      <div className={`chapter-blocks ${["dashboard", "split", "comparison"].includes(chapter.layout) ? "chapter-block-grid" : ""}`}>{chapter.blocks.filter(b => showHidden || visibleInMode(b, "explore")).map((block, i) => { const node = <div key={block.id} className={`canvas-block ${onSelect ? "editable-block" : ""} ${block.hidden ? "is-hidden" : ""}`} data-selected={selectedBlock === block.id} data-column={block.column ?? "auto"} data-sync={cueState(sync.cues, block.id, sync.time, sync.active)} onClick={onSelect ? () => onSelect(block.id) : undefined} onKeyDown={onSelect ? (e) => { if (e.key === "Enter") onSelect(block.id); } : undefined} role={onSelect ? "group" : undefined} tabIndex={onSelect ? 0 : undefined} aria-label={onSelect ? `Select ${block.type.replace("_", " ")} block` : undefined}><BlockView block={block} />{blockTools?.(block, i)}</div>; return wrapBlock ? wrapBlock(node, block, i) : node; })}</div></div>
  </article>;
}
