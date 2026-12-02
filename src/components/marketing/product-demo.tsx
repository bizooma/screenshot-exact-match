import { PresentationPlayer } from "@/components/presentation/presentation-player";
import { createBlock } from "@/lib/presenterhq/block-registry";
import { newChapter, type PresentationDocument, type BlockType } from "@/lib/presenterhq/studio-schema";
import city from "@/assets/presenter-city.asset.json";
import video from "@/assets/northstar-growth-demo.mp4.asset.json";
const imageId="a1000000-0000-4000-8000-000000000001",videoId="a1000000-0000-4000-8000-000000000002";
function demoDocument():PresentationDocument {
  let serial=0;
  const block=(type:BlockType)=>{const b=createBlock(type);b.id=`b1000000-0000-4000-8000-${String(++serial).padStart(12,"0")}`;return b;};
  const chapters=["The vision","The opportunity","Our approach","The road ahead"].map((title,i)=>{const c=newChapter(title);c.id=`c1000000-0000-4000-8000-${String(i+1).padStart(12,"0")}`;return c;});
  const [vision,opportunity,approach,road]=chapters;
  if(!vision||!opportunity||!approach||!road)throw new Error("Missing demonstration chapters");
  vision.title="The future, by design.";vision.layout="hero";vision.branding={theme:"dark"};vision.backgroundAssetId=imageId;vision.summary="Northstar · A fictional vision for tomorrow";vision.subtitle="Connect people, ideas and spaces. A shared ambition becomes the starting point for a better future.";
  const intro=block("rich_text");intro.config["text"]="A new perspective on the places we build, the ideas we share, and the possibilities ahead. **Illustrative demonstration — not actual business results.**";vision.blocks=[intro];
  opportunity.title="Make room for possibility.";opportunity.summary="Illustrative performance · Demonstration data";const kpi=block("kpi");kpi.config={label:"Illustrative growth",value:"24%",text:"Fictional demonstration data",change:"+6 percentage points",icon:"trend"};const chart=block("chart");chart.config["title"]="Illustrative momentum";opportunity.blocks=[kpi,chart];
  approach.title="Ideas become experiences.";approach.summary="From vision to action";const compare=block("comparison");const film=block("video");film.config["assetId"]=videoId;film.config["title"]="Growth in nature — CC0 illustrative video";film.config["posterAssetId"]=imageId;const pic=block("image");pic.config["assetId"]=imageId;pic.config["alt"]="Illustrative riverside architecture";pic.config["caption"]="Fictional Northstar visual study";approach.blocks=[compare,pic,film];
  road.title="Build what comes next.";road.summary="The next chapter";road.blocks=[block("timeline"),block("cta")];
  return {title:"Northstar — Future by Design",subtitle:"Fictional product demonstration",description:"Illustrative demonstration with sample data.",branding:{theme:"dark"},chapters};
}
const document=demoDocument();
export function ProductDemo(){return <PresentationPlayer document={document} compact mediaUrls={{[imageId]:city.url,[videoId]:video.url}}/>;}
