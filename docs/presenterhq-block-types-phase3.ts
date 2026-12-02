// Provisional reference; runtime schemas remain authoritative.
export type BlockType = 'heading'|'rich_text'|'image'|'video'|'quote'|'callout'|'kpi'|'card_grid'|'comparison'|'timeline'|'chart'|'columns'|'divider'|'spacer'|'cta'|'calculator'|'diagram'|'initiative_selector'|'roadmap'|'tabs'|'feedback';
export type MediaReference = { $media: string } | null;
export type PortableBlock = {key:string;type:BlockType;schemaVersion:1;hidden?:boolean;column?:0|1|2|null;style?:{tone?:'default'|'primary'|'secondary'|'accent'|'muted';alignment?:'left'|'center'|'right';fontSize?:'small'|'normal'|'large'};config:Record<string,unknown>};
export type PortableEnvelope = {format:'presenterhq.portable';formatVersion:'1.0.0';contentSchemaVersion:1;presentation:Record<string,unknown>;media?:Record<string,unknown>[];productionNotes?:Record<string,unknown>[];generator?:{tool:string;createdAt?:string}};
// Complete per-type configuration definitions are in presenterhq-block-registry-phase3.json.
