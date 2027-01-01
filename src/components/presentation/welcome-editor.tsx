import type { Branding, WelcomeSettings } from "@/lib/presenterhq/studio-schema";
import { welcomeLabels, type WelcomeAction } from "@/lib/presenterhq/welcome";
import { MediaPicker, type StudioAsset } from "./media-picker";

/** Presentation-level welcome screen settings, stored with the presentation's branding. */
export function WelcomeEditor({ branding, onChange, assets, organizationId,workspaceId, presentationId }: { branding: Branding; onChange: (value: Branding) => void; assets: StudioAsset[]; organizationId: string; workspaceId: string; presentationId: string }) {
  const w: WelcomeSettings = branding.welcome ?? {};
  const change = (patch: Partial<WelcomeSettings>) => onChange({ ...branding, welcome: { ...w, ...patch } });
  const text = (key: "title" | "subtitle" | "attribution" | "confidentiality", label: string, max: number, hint?: string) => <label className="field">{label}{hint && <span className="text-xs text-muted-foreground">{hint}</span>}<input maxLength={max} value={w[key] ?? ""} onChange={e => change({ [key]: e.target.value })} /></label>;
  return <section className="welcome-editor" aria-label="Welcome screen">
    <label className="property-toggle"><input type="checkbox" checked={w.enabled === true} onChange={e => change({ enabled: e.target.checked })} />Show a welcome screen before the presentation</label>
    <p className="text-xs text-muted-foreground">Uses this presentation's branding and logo. Leave title or subtitle blank to use the presentation's own.</p>
    {text("title", "Title", 200)}
    {text("subtitle", "Subtitle", 500)}
    <label className="field">Personal welcome message<textarea rows={4} maxLength={5000} value={w.message ?? ""} onChange={e => change({ message: e.target.value })} /></label>
    {text("attribution", "Creator attribution", 500, "For example, “Prepared by …”")}
    {text("confidentiality", "Confidentiality statement", 2000)}
    <MediaPicker label="Welcome background image" value={w.backgroundAssetId} onChange={v => change({ backgroundAssetId: v })} assets={assets} organizationId={organizationId} workspaceId={workspaceId} presentationId={presentationId} />
    <label className="property-toggle"><input type="checkbox" checked={w.showDuration !== false} onChange={e => change({ showDuration: e.target.checked })} />Show estimated narration duration</label>
    <label className="property-toggle"><input type="checkbox" checked={w.showModes !== false} onChange={e => change({ showModes: e.target.checked })} />Describe available viewing modes</label>
    <fieldset className="properties-section"><legend>Options offered to viewers</legend>
      <p className="text-xs text-muted-foreground">Only options this presentation supports appear: Watch needs at least one narration recording; initiatives need an initiative block.</p>
      {(Object.keys(welcomeLabels) as WelcomeAction[]).map(key => <label className="property-toggle" key={key}><input type="checkbox" checked={w.options?.[key] !== false} onChange={e => change({ options: { ...w.options, [key]: e.target.checked } })} />{welcomeLabels[key]}</label>)}
    </fieldset>
  </section>;
}
