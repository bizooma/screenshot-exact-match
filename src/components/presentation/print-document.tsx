import { BlockView, MediaContext, presentationStyle } from "./content-renderer";
import { AssetImage } from "./content-renderer";
import type { Branding, ContentBlock, PresentationDocument } from "@/lib/presenterhq/studio-schema";
import { interactiveSchemas } from "@/lib/presenterhq/interactive-schema";
import { DEFAULT_CONFIDENTIALITY, printableBlocks, printableChapters, staticCalculator } from "@/lib/presenterhq/print-export";

function StaticBlock({ block }: { block: ContentBlock }) {
  const c = block.config;
  switch (block.type) {
    case "calculator": { const p = interactiveSchemas.calculator.safeParse(c); if (!p.success) return null; let s; try { s = staticCalculator(p.data); } catch { return null; } return <section className="print-static"><h3>{p.data.title}</h3>{p.data.description && <p>{p.data.description}</p>}<table><caption>Original assumptions</caption><tbody>{s.assumptions.map(a => <tr key={a.label}><th>{a.label}</th><td>{a.value}</td></tr>)}</tbody></table><table><caption>Calculated results</caption><tbody>{s.results.map(r => <tr key={r.label}><th>{r.label}</th><td>{r.value}</td></tr>)}</tbody></table><p className="print-note">{p.data.disclaimer} Printed with the original default assumptions.</p></section>; }
    case "diagram": { const p = interactiveSchemas.diagram.safeParse(c); if (!p.success) return null; const d = p.data; const name = (k: string) => d.nodes.find(n => n.key === k)?.label ?? k; return <section className="print-static"><h3>{d.title}</h3>{d.description && <p>{d.description}</p>}{d.centralEntity && <p><strong>{d.centralEntity}</strong></p>}<ul>{d.nodes.map(n => <li key={n.key}><strong>{n.label}</strong>{n.text && ` — ${n.text}`}</li>)}</ul>{d.edges.length > 0 && <ul className="print-edges">{d.edges.map((e, i) => <li key={i}>{name(e.from)} → {name(e.to)}{e.label && ` (${e.label})`}</li>)}</ul>}</section>; }
    case "roadmap": { const p = interactiveSchemas.roadmap.safeParse(c); if (!p.success) return null; return <section className="print-static"><h3>{p.data.title}</h3>{p.data.description && <p>{p.data.description}</p>}{p.data.periods.map(x => <div key={x.key} className="print-period"><h4>{x.label} · {x.title}</h4>{x.text && <p>{x.text}</p>}{x.initiatives.length > 0 && <p><strong>Initiatives:</strong> {x.initiatives.join("; ")}</p>}{x.milestones.length > 0 && <p><strong>Milestones:</strong> {x.milestones.join("; ")}</p>}</div>)}</section>; }
    case "tabs": { const p = interactiveSchemas.tabs.safeParse(c); if (!p.success) return null; return <section className="print-static"><h3>{p.data.title}</h3>{p.data.tabs.map(t => <div key={t.key} className="print-period"><h4>{t.label}{t.title && t.title !== t.label ? ` · ${t.title}` : ""}</h4>{t.assetId && <AssetImage assetId={t.assetId} alt="" />}{t.text && <p>{t.text}</p>}{t.items.length > 0 && <ul>{t.items.map(i => <li key={i}>{i}</li>)}</ul>}</div>)}</section>; }
    case "initiative_selector": { const p = interactiveSchemas.initiative_selector.safeParse(c); if (!p.success) return null; return <section className="print-static"><h3>{p.data.title}</h3>{p.data.description && <p>{p.data.description}</p>}<table><thead><tr><th>Initiative</th><th>Priority</th><th>Timeline</th><th>Owner</th></tr></thead><tbody>{p.data.initiatives.map(i => <tr key={i.key}><td><strong>{i.title}</strong>{i.description && <div>{i.description}</div>}{i.outcome && <div><em>Outcome:</em> {i.outcome}</div>}</td><td>{i.priority}</td><td>{i.estimatedTimeline}</td><td>{i.owner}</td></tr>)}</tbody></table></section>; }
    case "video": return <section className="print-static"><p><strong>Video:</strong> {String(c["title"] ?? "")}{typeof c["url"] === "string" && c["url"] ? ` — ${c["url"]}` : " (available in the online presentation)"}</p></section>;
    case "cta": return <section className="print-static"><p><strong>{String(c["label"] ?? "")}</strong>{c["text"] ? ` — ${String(c["text"])}` : ""}{c["url"] ? ` (${String(c["url"])})` : ""}</p></section>;
    default: return <BlockView block={block} />;
  }
}

/** Static, printable rendering of a presentation. Excludes private scripts, production notes, feedback and approvals. */
export function PrintDocument({ document: doc, branding, media }: { document: PresentationDocument; branding: Branding; media: Record<string, string> }) {
  const chapters = printableChapters(doc); const footer = doc.branding.welcome?.confidentiality?.trim() || DEFAULT_CONFIDENTIALITY;
  return <MediaContext value={media}><div className="print-document presentation-surface" data-theme="light" style={presentationStyle({ ...branding, theme: "light" })}>
    <section className="print-cover">{branding.logoAssetId && <AssetImage assetId={branding.logoAssetId} alt={`${doc.title} logo`} className="print-logo" />}<h1>{doc.title}</h1>{doc.subtitle && <p className="print-subtitle">{doc.subtitle}</p>}{doc.description && <p>{doc.description}</p>}{doc.coverAssetId && <AssetImage assetId={doc.coverAssetId} alt="" className="print-cover-image" />}{doc.branding.welcome?.attribution && <p>{doc.branding.welcome.attribution}</p>}<p className="print-confidential">{footer}</p></section>
    <section className="print-toc"><h2>Contents</h2><ol>{chapters.map(c => <li key={c.id}><a href={`#print-${c.id}`}>{c.title}</a></li>)}</ol></section>
    {chapters.map((c, i) => <section className="print-chapter" id={`print-${c.id}`} key={c.id}><header><span>Chapter {String(i + 1).padStart(2, "0")}</span><h2>{c.title}</h2>{c.subtitle && <p className="print-subtitle">{c.subtitle}</p>}{c.summary && <p>{c.summary}</p>}</header>{printableBlocks(c.blocks).map(b => <div className="print-block" key={b.id}><StaticBlock block={b} /></div>)}</section>)}
    <footer className="print-footer">{footer}</footer>
  </div></MediaContext>;
}
