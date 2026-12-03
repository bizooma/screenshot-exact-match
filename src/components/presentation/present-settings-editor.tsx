import type { Branding } from "@/lib/presenterhq/studio-schema";

export function PresentSettingsEditor({ branding, onChange }: { branding: Branding; onChange: (value: Branding) => void }) {
  const settings = branding.present ?? {};
  function change(update: Partial<NonNullable<Branding["present"]>>) { onChange({ ...branding, present: { ...settings, ...update } }); }
  return <details className="properties-section" open><summary>Present mode composition</summary>
    <label className="field">Composition<select value={settings.composition ?? "left"} onChange={e => change({ composition: e.target.value === "center" ? "center" : "left" })}><option value="left">Left aligned</option><option value="center">Centered</option></select></label>
    <label className="field">Background overlay · {Math.round((settings.overlay ?? .65) * 100)}%<input type="range" min="0" max="100" value={Math.round((settings.overlay ?? .65) * 100)} onChange={e => change({ overlay: Number(e.target.value) / 100 })} /></label>
    <label className="field">Hero headline<input maxLength={500} value={settings.headline ?? ""} onChange={e => change({ headline: e.target.value })} /></label>
    <label className="field">Eyebrow<input maxLength={500} value={settings.eyebrow ?? ""} onChange={e => change({ eyebrow: e.target.value })} /></label>
    <label className="field">Tagline<textarea rows={2} maxLength={2000} value={settings.tagline ?? ""} onChange={e => change({ tagline: e.target.value })} /></label>
    <label className="field">Footer credit<input maxLength={500} value={settings.footerCredit ?? ""} onChange={e => change({ footerCredit: e.target.value })} /></label>
    {([["showLogo", "Logo"], ["showTitle", "Chapter title / headline"], ["showSubtitle", "Subtitle"], ["showSummary", "Summary"], ["showSupporting", "Supporting content scenes"]] as const).map(([key, label]) => <label className="property-toggle" key={key}><input type="checkbox" checked={settings[key] !== false} onChange={e => change({ [key]: e.target.checked })} />{label}</label>)}
  </details>;
}