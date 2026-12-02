import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { privatePlayerQuery } from "@/lib/presenterhq/studio-queries";
import { PresentationPlayer } from "@/components/presentation/presentation-player";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route=createFileRoute("/_authenticated/view/$presentationId")({validateSearch:(search:Record<string,unknown>):{revision?:string}=>{const result=z.string().uuid().safeParse(search["revision"]);return result.success?{revision:result.data}:{};},loaderDeps:({search})=>({revision:search.revision}),loader:({context,params,deps})=>context.queryClient.ensureQueryData(privatePlayerQuery(params.presentationId,deps.revision)),head:()=>pageHead("Private Presentation","View an authorized published PresenterHQ presentation.","/view",true),component:PrivatePlayerPage});
function PrivatePlayerPage(){const {presentationId}=Route.useParams();const {revision}=Route.useSearch();const {data}=useSuspenseQuery(privatePlayerQuery(presentationId,revision));const navigate=useNavigate();return <PresentationPlayer id={data.id} document={data.document} {...(revision?{revisionId:revision}:{})} onExit={()=>void navigate({to:"/app/presentations"})}/>;}