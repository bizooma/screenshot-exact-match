import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { studioQuery } from "@/lib/presenterhq/studio-queries";
import { PresentationPlayer } from "@/components/presentation/presentation-player";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route=createFileRoute("/_authenticated/preview/$presentationId")({loader:({context,params})=>context.queryClient.ensureQueryData({...studioQuery(params.presentationId),staleTime:0}),head:()=>pageHead("Draft Preview","Preview your private draft using the PresenterHQ presentation player.","/preview",true),errorComponent:()=><div className="empty-state"><h2>This draft is not available to preview.</h2><p>You need creator access in its organization.</p></div>,component:PreviewPage});
function PreviewPage(){const {presentationId}=Route.useParams();const {data}=useSuspenseQuery(studioQuery(presentationId));const navigate=useNavigate();return <PresentationPlayer id={data.id} document={data.document} organizationBranding={data.organizationBranding} preview onExit={()=>void navigate({to:"/studio/$presentationId",params:{presentationId}})}/>;}