import { createBlock } from "./block-registry";
import { newChapter, type PresentationDocument } from "./studio-schema";
export function templateDocument(title: string, templateId: string, titles: string[]): PresentationDocument {
  const chapters = titles.map((heading, i) => {
    const chapter = newChapter(heading);
    chapter.subtitle = "Demonstration content — replace with your approved information.";
    chapter.summary = `Illustrative ${heading.toLowerCase()} chapter.`;
    chapter.layout = i === 0 ? "hero" : i === titles.length-1 ? "closing" : heading.includes("dashboard") ? "dashboard" : "editorial";
    const body = createBlock("rich_text"); body.config["text"] = `## ${heading}\n\nDescribe your ${heading.toLowerCase()} here. This starter content is **demonstration data**, not actual business results.`;
    chapter.blocks = [body];
    if (/roadmap|Timeline/i.test(heading)) chapter.blocks.push(createBlock("timeline"));
    else if (/Investment/i.test(heading)) { const kpi=createBlock("kpi"); kpi.config={label:"Illustrative investment",value:"$100,000",text:"Demonstration only — replace before sharing.",change:"",icon:"trend"}; chapter.blocks.push(kpi); }
    else if (/Performance|dashboard|Market/i.test(heading)) { chapter.blocks.push(createBlock("chart")); const kpi=createBlock("kpi"); kpi.config["label"]="Demonstration growth"; kpi.config["value"]="24%"; kpi.config["text"]="Illustrative sample only"; chapter.blocks.push(kpi); }
    else if (/Scope|objectives|priorities|initiatives/i.test(heading)) chapter.blocks.push(createBlock("card_grid"));
    else if (i === titles.length-1) chapter.blocks.push(createBlock("cta"));
    return chapter;
  });
  return { title, subtitle: "Demonstration starter presentation", description: `${templateId} template — independent editable content.`, branding: { theme:"light" }, chapters };
}