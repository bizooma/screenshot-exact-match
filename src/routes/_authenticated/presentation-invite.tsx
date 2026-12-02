import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/marketing/brand";
import { acceptViewer } from "@/lib/presenterhq/studio.functions";
import { pageHead } from "@/lib/presenterhq/seo";
export const Route=createFileRoute("/_authenticated/presentation-invite")({validateSearch:(s:Record<string,unknown>):{token?:string}=>typeof s["token"]==="string"?{token:s["token"]}:{},head:()=>pageHead("Presentation Invitation","Accept a private PresenterHQ presentation viewing invitation.","/presentation-invite",true),component:ViewerInvitation});
function ViewerInvitation(){const {token}=Route.useSearch();const [busy,setBusy]=useState(false),[error,setError]=useState("");const accept=useServerFn(acceptViewer),navigate=useNavigate();return <main className="viewer-invitation"><Brand/><h1>You’re invited to explore.</h1><p>Accept with the matching verified email address.</p>{error&&<p role="alert" className="text-destructive">{error}</p>}<Button disabled={!token||busy} onClick={async()=>{if(!token)return;setBusy(true);try{const id=await accept({data:token});if(!id)throw new Error("Invitation unavailable.");await navigate({to:"/view/$presentationId",params:{presentationId:id}});}catch(e){setError(e instanceof Error?e.message:"Unable to accept.");}finally{setBusy(false);}}}>{busy?"Accepting…":"Accept invitation"}</Button></main>;}