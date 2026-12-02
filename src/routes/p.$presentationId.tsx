import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { PresentationPlayer } from "@/components/presentation/presentation-player";
import { publicPlayerQuery } from "@/lib/presenterhq/studio-queries";
import { pageHead } from "@/lib/presenterhq/seo";
import { Button } from "@/components/ui/button";
export const Route=createFileRoute("/p/$presentationId")({loader:({context,params})=>context.queryClient.ensureQueryData(publicPlayerQuery(params.presentationId)),head:({loaderData})=>pageHead(loaderData?.document.title??"Presentation Unavailable",loaderData?.document.subtitle||"Explore a publicly published PresenterHQ presentation.","/p",!loaderData),component:PublicPlayerPage});
function PublicPlayerPage(){const {presentationId}=Route.useParams();const {data}=useSuspenseQuery(publicPlayerQuery(presentationId));return data?<PresentationPlayer id={data.id} document={data.document} publicView/>:<main className="viewer-invitation"><h1>Presentation unavailable.</h1><p>This presentation may be private, archived or unpublished.</p><Button asChild><Link to="/auth">Sign in to view private presentations</Link></Button></main>;}