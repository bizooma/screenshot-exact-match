// presenterhq-block-types.ts — Phase 2 reference copy of the ACTUAL runtime definitions.
// Source of truth: src/lib/presenterhq/studio-schema.ts (copied verbatim below) and the defaults in
// src/lib/presenterhq/block-registry.ts (reproduced without UI icons). Documentation only — not imported by the app.

import { z } from "zod";

export const blockTypes = ["heading", "rich_text", "image", "video", "quote", "callout", "kpi", "card_grid", "comparison", "timeline", "chart", "columns", "divider", "spacer", "cta"] as const;
export type BlockType = typeof blockTypes[number];
export const chapterLayouts = ["hero", "editorial", "split", "media", "dashboard", "comparison", "timeline", "summary", "closing", "custom"] as const;
const text = z.string().max(20000);
const asset = z.string().uuid().nullable().optional();
export function safeUrl(value: string) {
  try { const u = new URL(value); return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password; } catch { return false; }
}
export function approvedVideo(value: string) {
  try { const u = new URL(value); return u.protocol === "https:" && ["www.youtube.com", "youtube.com", "youtu.be", "player.vimeo.com", "vimeo.com"].includes(u.hostname); } catch { return false; }
}
const url = z.string().max(2000).refine(v => !v || safeUrl(v), "Use a safe http or https URL.");
const tone = z.enum(["default", "primary", "secondary", "accent", "muted"]);
const item = z.object({ title: text, text: text, label: text.optional(), value: z.number().finite().optional(), assetId: asset, icon: z.string().max(40).optional() });
export const configSchemas: Record<BlockType, z.ZodType> = {
  heading: z.object({ text, level: z.enum(["h1", "h2", "h3", "h4"]) }),
  rich_text: z.object({ text }),
  image: z.object({ assetId: asset, alt: text, caption: text, aspect: z.enum(["auto", "wide", "square", "portrait"]), fit: z.enum(["cover", "contain"]), url: url.optional() }),
  video: z.object({ assetId: asset, url: z.string().max(2000).refine(v => !v || approvedVideo(v), "Use YouTube or Vimeo."), posterAssetId: asset, captionsAssetId: asset, title: text }),
  quote: z.object({ text, attribution: text, attributionTitle: text }),
  callout: z.object({ title: text, text, icon: z.string().max(40) }),
  kpi: z.object({ label: text, value: text, text, change: text, icon: z.string().max(40) }),
  card_grid: z.object({ items: z.array(item).max(24), columns: z.number().int().min(1).max(3) }),
  comparison: z.object({ columns: z.array(text).min(2).max(8), rows: z.array(z.array(text).max(8)).max(100), highlighted: z.number().int().min(-1).max(7) }),
  timeline: z.object({ items: z.array(item).max(30), orientation: z.enum(["vertical", "horizontal"]) }),
  chart: z.object({ title: text, kind: z.enum(["bar", "line", "pie", "donut"]), items: z.array(z.object({ label: text, value: z.number().finite() })).min(1).max(100), legend: z.boolean() }),
  columns: z.object({ columns: z.number().int().min(2).max(3), items: z.array(item).min(2).max(3) }),
  divider: z.object({}),
  spacer: z.object({ height: z.number().int().min(8).max(240) }),
  cta: z.object({ label: text, text, url }),
};
export const brandingSchema = z.object({
  theme: z.enum(["light", "dark"]).optional(),
  primary: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), secondary: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), accent: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  background: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(), text: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  font: z.enum(["Inter", "Georgia", "Arial"]).optional(), headingStyle: z.enum(["regular", "bold"]).optional(), radius: z.number().min(0).max(24).optional(), logoAssetId: asset,
});
export type Branding = z.infer<typeof brandingSchema>;
export const blockSchema = z.object({
  id: z.string().uuid(), type: z.enum(blockTypes), schemaVersion: z.literal(1), hidden: z.boolean().default(false),
  column: z.number().int().min(0).max(2).nullable().default(null),
  style: z.object({ tone: tone.default("default"), alignment: z.enum(["left", "center", "right"]).default("left"), fontSize: z.enum(["small", "normal", "large"]).default("normal") }).default({ tone: "default", alignment: "left", fontSize: "normal" }),
  config: z.record(z.string(), z.json()),
}).superRefine((b, ctx) => {
  const result = configSchemas[b.type].safeParse(b.config);
  if (!result.success) for (const issue of result.error.issues) ctx.addIssue({ code: "custom", message: issue.message, path: ["config", ...issue.path] });
});
export type ContentBlock = z.infer<typeof blockSchema>;
export const cueActions = ["reveal", "highlight"] as const;
export const narrationCueSchema = z.object({ id: z.string().uuid(), time: z.number().finite().min(0).max(36000), blockId: z.string().uuid(), action: z.enum(cueActions) });
export type NarrationCue = z.infer<typeof narrationCueSchema>;
export const narrationSchema = z.object({ audioAssetId: asset, captionsAssetId: asset, script: z.string().max(50000).default(""), transcript: z.string().max(50000).default(""), syncEnabled: z.boolean().default(false), cues: z.array(narrationCueSchema).max(200).default([]) });
export type Narration = z.infer<typeof narrationSchema>;
export const signoffSchema = z.object({ content: z.boolean().default(false), visuals: z.boolean().default(false), interactive: z.boolean().default(false) });
export type Signoff = z.infer<typeof signoffSchema>;
export const emptyNarration = (): Narration => ({ script: "", transcript: "", syncEnabled: false, cues: [] });
export const chapterSchema = z.object({ id: z.string().uuid(), title: z.string().trim().min(1).max(200), subtitle: z.string().max(500).default(""), summary: z.string().max(2000).default(""), layout: z.enum(chapterLayouts).default("editorial"), hidden: z.boolean().default(false), branding: brandingSchema.default({}), backgroundAssetId: asset, thumbnailAssetId: asset, blocks: z.array(blockSchema).max(100), narration: narrationSchema.default(emptyNarration), signoff: signoffSchema.default({ content: false, visuals: false, interactive: false }) });
export type Chapter = z.infer<typeof chapterSchema>;
export const documentSchema = z.object({ title: z.string().trim().min(1).max(200), subtitle: z.string().max(500).default(""), description: z.string().max(5000).default(""), coverAssetId: asset, branding: brandingSchema.default({}), chapters: z.array(chapterSchema).max(100) }).superRefine((doc, ctx) => {
  const ids = doc.chapters.flatMap(c => [c.id, ...c.blocks.map(b => b.id)]);
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "Every chapter and block needs a unique identifier." });
});
export type PresentationDocument = z.infer<typeof documentSchema>;
export function newChapter(title = "Untitled chapter"): Chapter { return { id: crypto.randomUUID(), title, subtitle: "", summary: "", layout: "editorial", hidden: false, branding: {}, blocks: [], narration: emptyNarration(), signoff: { content: false, visuals: false, interactive: false } }; }
export function cloneChapter(c: Chapter): Chapter { return { ...structuredClone(c), id: crypto.randomUUID(), title: `${c.title} (copy)`, ...(()=>{ const ids=new Map(c.blocks.map(b=>[b.id,crypto.randomUUID()])); return { blocks: c.blocks.map(b => ({ ...structuredClone(b), id: ids.get(b.id) ?? crypto.randomUUID() })), narration: { ...structuredClone(c.narration), cues: c.narration.cues.flatMap(q => { const blockId=ids.get(q.blockId); return blockId ? [{ ...q, id: crypto.randomUUID(), blockId }] : []; }) } }; })() }; }
export function moveItem<T>(items: T[], from: number, to: number): T[] { if (from < 0 || to < 0 || from >= items.length || to >= items.length) return items; const copy = [...items]; const [item] = copy.splice(from, 1); if (item === undefined) return items; copy.splice(to, 0, item); return copy; }
export function contrastRatio(a: string, b: string) { const lum = (s: string) => { const v = [1,3,5].map(i => parseInt(s.slice(i,i+2),16)/255).map(x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4); return (v[0] ?? 0)*.2126+(v[1] ?? 0)*.7152+(v[2] ?? 0)*.0722; }; const x=lum(a),y=lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); }
export function collectAssetIds(value:unknown):string[] { const ids=new Set<string>(); const visit=(v:unknown)=>{ if(Array.isArray(v)){v.forEach(visit);return;} if(v&&typeof v==="object") for(const [key,item] of Object.entries(v)){ if(/AssetId$|^assetId$/.test(key)&&typeof item==="string"&&z.string().uuid().safeParse(item).success) ids.add(item); else visit(item); } }; visit(value);return [...ids]; }
// ---- Block defaults used when a creator adds a block (block-registry.ts) ----
export const blockDefaults = {
  "heading": {
    "name": "Heading",
    "defaults": {
      "text": "A clear idea, beautifully told.",
      "level": "h2"
    }
  },
  "rich_text": {
    "name": "Rich text",
    "defaults": {
      "text": "Start with your story. Make the important ideas **stand out**."
    }
  },
  "image": {
    "name": "Image",
    "defaults": {
      "assetId": null,
      "alt": "",
      "caption": "",
      "aspect": "wide",
      "fit": "cover"
    }
  },
  "video": {
    "name": "Video",
    "defaults": {
      "assetId": null,
      "url": "",
      "posterAssetId": null,
      "captionsAssetId": null,
      "title": "Presentation video"
    }
  },
  "quote": {
    "name": "Quote",
    "defaults": {
      "text": "The best way to predict the future is to create it.",
      "attribution": "Attribution",
      "attributionTitle": ""
    }
  },
  "callout": {
    "name": "Callout",
    "defaults": {
      "title": "The key takeaway",
      "text": "Bring the most important idea into focus.",
      "icon": "info"
    }
  },
  "kpi": {
    "name": "KPI card",
    "defaults": {
      "label": "Metric",
      "value": "0",
      "text": "Supporting context",
      "change": "",
      "icon": "trend"
    }
  },
  "card_grid": {
    "name": "Card grid",
    "defaults": {
      "columns": 3,
      "items": [
        {
          "title": "First priority",
          "text": "Your supporting detail.",
          "assetId": null
        },
        {
          "title": "Second priority",
          "text": "Your supporting detail.",
          "assetId": null
        },
        {
          "title": "Third priority",
          "text": "Your supporting detail.",
          "assetId": null
        }
      ]
    }
  },
  "comparison": {
    "name": "Comparison table",
    "defaults": {
      "columns": [
        "Criteria",
        "Today",
        "Tomorrow"
      ],
      "rows": [
        [
          "Focus",
          "Current approach",
          "Future opportunity"
        ],
        [
          "Outcome",
          "Baseline",
          "Target"
        ]
      ],
      "highlighted": 2
    }
  },
  "timeline": {
    "name": "Timeline",
    "defaults": {
      "orientation": "vertical",
      "items": [
        {
          "label": "Q1",
          "title": "Establish the foundation",
          "text": "Align on goals and priorities."
        },
        {
          "label": "Q2",
          "title": "Build momentum",
          "text": "Deliver the first milestones."
        },
        {
          "label": "Q3",
          "title": "Expand the impact",
          "text": "Learn, adapt and grow."
        }
      ]
    }
  },
  "chart": {
    "name": "Chart",
    "defaults": {
      "title": "Performance",
      "kind": "bar",
      "legend": true,
      "items": [
        {
          "label": "Q1",
          "value": 30
        },
        {
          "label": "Q2",
          "value": 45
        },
        {
          "label": "Q3",
          "value": 60
        },
        {
          "label": "Q4",
          "value": 80
        }
      ]
    }
  },
  "columns": {
    "name": "Column layout",
    "defaults": {
      "columns": 2,
      "items": [
        {
          "title": "First perspective",
          "text": "Your content."
        },
        {
          "title": "Second perspective",
          "text": "Your content."
        }
      ]
    }
  },
  "divider": {
    "name": "Divider",
    "defaults": {}
  },
  "spacer": {
    "name": "Spacer",
    "defaults": {
      "height": 40
    }
  },
  "cta": {
    "name": "Call to action",
    "defaults": {
      "label": "Explore more",
      "text": "Take the next step.",
      "url": "https://presenterhq.com"
    }
  }
} as const satisfies Record<BlockType, { name: string; defaults: Record<string, unknown> }>;

// ---- Production readiness (src/lib/presenterhq/readiness.ts) ----

export type ReadinessStatus = "ready" | "in_progress" | "not_started" | "optional" | "not_needed";
export type ReadinessArea = "content" | "visuals" | "interactive" | "narration" | "captions";
