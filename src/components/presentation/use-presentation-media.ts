import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getPrivateMediaUrls, getPublicMediaUrls } from "@/lib/presenterhq/studio.functions";
import { collectAssetIds } from "@/lib/presenterhq/studio-schema";
export function usePresentationMedia({id,value,draft=false,publicView=false,revisionId}:{id:string;value:unknown;draft?:boolean;publicView?:boolean;revisionId?:string}){
  const privateFn=useServerFn(getPrivateMediaUrls),publicFn=useServerFn(getPublicMediaUrls);const assetIds=collectAssetIds(value).sort();
  return useQuery({queryKey:["presentation-media",id,publicView,draft,revisionId??"current",assetIds],queryFn:()=>publicView?publicFn({data:{presentationId:id,assetIds}}):privateFn({data:{presentationId:id,assetIds,draft,...(revisionId?{revisionId}:{})}}),enabled:assetIds.length>0&&!!id,staleTime:120000,refetchInterval:180000,refetchOnWindowFocus:true});
}