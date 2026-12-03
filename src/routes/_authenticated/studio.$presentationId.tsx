import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { studioQuery } from "@/lib/presenterhq/studio-queries";
import { Studio } from "@/components/presentation/studio";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route=createFileRoute("/_authenticated/studio/$presentationId")({loader:({context,params})=>context.queryClient.ensureQueryData(studioQuery(params.presentationId)),head:()=>pageHead("Presentation Studio","Create and edit private chapters, content blocks and presentation branding.","/studio",true),errorComponent:()=><div className="empty-state"><h2>This presentation is not available to edit.</h2><p>You need creator access in its organization.</p></div>,component:StudioPage});
function StudioPage(){const {presentationId}=Route.useParams();const {data}=useSuspenseQuery(studioQuery(presentationId));return <Studio key={data.id} packet={data}/>;}