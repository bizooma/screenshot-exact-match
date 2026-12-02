import { Type, AlignLeft, Image, Video, Quote, Info, TrendingUp, LayoutGrid, Table, CalendarDays, ChartColumn, Columns3, Minus, MoveVertical, MousePointer2 } from "lucide-react";
import { configSchemas, type BlockType, type ContentBlock } from "./studio-schema";
import { calculatorPreset } from "./calculator-presets";
export const blockRegistry = {
  calculator: { name: "Calculator", icon: TrendingUp, defaults: calculatorPreset("saas") },
  diagram: { name: "Interactive diagram", icon: LayoutGrid, defaults: { title: "Process", description: "", kind: "flow", centralEntity: "", selectedKey: null, nodes: ["Identify","Develop","Implement","Validate","Commercialize","Scale"].map(label=>({key:label.toLowerCase(),label,text:"",icon:""})), edges: ["identify","develop","implement","validate","commercialize"].map((from,i)=>({from,to:["develop","implement","validate","commercialize","scale"][i]??"scale",label:""})) } },
  initiative_selector: { name: "Initiative selector", icon: MousePointer2, defaults: { title:"Proposed initiatives",description:"",allowApprovals:false,initiatives:[{key:"initiative-1",title:"First initiative",description:"",category:"",priority:"medium",estimatedCost:null,estimatedTimeline:"",owner:"",objective:"",outcome:"",dependencies:[]}] } },
  roadmap: { name: "Interactive roadmap", icon: CalendarDays, defaults: { title:"Roadmap",description:"",selectedKey:null,periods:[{key:"q1",label:"Q1",title:"Foundation",text:"",initiatives:["Align priorities"],milestones:[]},{key:"q2",label:"Q2",title:"Momentum",text:"",initiatives:["Deliver milestones"],milestones:[]}] } },
  tabs: { name: "Interactive tabs", icon: Columns3, defaults: { title:"Perspectives",selectedKey:null,tabs:[{key:"current",label:"Current",title:"Current approach",text:"",icon:"",assetId:null,items:[]},{key:"proposed",label:"Proposed",title:"Proposed approach",text:"",icon:"",assetId:null,items:[]}] } },
  feedback: { name: "Viewer feedback", icon: Info, defaults: { title:"Your perspective",question:"What would you like to clarify?",allowClarification:true } },
  heading: { name: "Heading", icon: Type, defaults: { text: "A clear idea, beautifully told.", level: "h2" } },
  rich_text: { name: "Rich text", icon: AlignLeft, defaults: { text: "Start with your story. Make the important ideas **stand out**." } },
  image: { name: "Image", icon: Image, defaults: { assetId: null, alt: "", caption: "", aspect: "wide", fit: "cover" } },
  video: { name: "Video", icon: Video, defaults: { assetId: null, url: "", posterAssetId: null, captionsAssetId: null, title: "Presentation video" } },
  quote: { name: "Quote", icon: Quote, defaults: { text: "The best way to predict the future is to create it.", attribution: "Attribution", attributionTitle: "" } },
  callout: { name: "Callout", icon: Info, defaults: { title: "The key takeaway", text: "Bring the most important idea into focus.", icon: "info" } },
  kpi: { name: "KPI card", icon: TrendingUp, defaults: { label: "Metric", value: "0", text: "Supporting context", change: "", icon: "trend" } },
  card_grid: { name: "Card grid", icon: LayoutGrid, defaults: { columns: 3, items: [{ title: "First priority", text: "Your supporting detail.", assetId: null }, { title: "Second priority", text: "Your supporting detail.", assetId: null }, { title: "Third priority", text: "Your supporting detail.", assetId: null }] } },
  comparison: { name: "Comparison table", icon: Table, defaults: { columns: ["Criteria", "Today", "Tomorrow"], rows: [["Focus", "Current approach", "Future opportunity"], ["Outcome", "Baseline", "Target"]], highlighted: 2 } },
  timeline: { name: "Timeline", icon: CalendarDays, defaults: { orientation: "vertical", items: [{ label: "Q1", title: "Establish the foundation", text: "Align on goals and priorities." }, { label: "Q2", title: "Build momentum", text: "Deliver the first milestones." }, { label: "Q3", title: "Expand the impact", text: "Learn, adapt and grow." }] } },
  chart: { name: "Chart", icon: ChartColumn, defaults: { title: "Performance", kind: "bar", legend: true, items: [{ label: "Q1", value: 30 }, { label: "Q2", value: 45 }, { label: "Q3", value: 60 }, { label: "Q4", value: 80 }] } },
  columns: { name: "Column layout", icon: Columns3, defaults: { columns: 2, items: [{ title: "First perspective", text: "Your content." }, { title: "Second perspective", text: "Your content." }] } },
  divider: { name: "Divider", icon: Minus, defaults: {} },
  spacer: { name: "Spacer", icon: MoveVertical, defaults: { height: 40 } },
  cta: { name: "Call to action", icon: MousePointer2, defaults: { label: "Explore more", text: "Take the next step.", url: "https://presenterhq.com" } },
} satisfies Record<BlockType, { name: string; icon: typeof Type; defaults: Record<string, unknown> }>;
export function createBlock(type: BlockType): ContentBlock { return { id: crypto.randomUUID(), type, schemaVersion: 1, hidden: false, column: null, style: { tone: "default", alignment: "left", fontSize: "normal" }, config: structuredClone(blockRegistry[type].defaults) }; }
export function getBlockDefinition(type: BlockType) { return { ...blockRegistry[type], type, schemaVersion: 1, configurationSchema: configSchemas[type], supportedStyling: ["tone", "alignment", "fontSize"] as const }; }