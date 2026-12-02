import { queryOptions } from "@tanstack/react-query";
import { getStudio, getTemplates, getPrivatePresentation, getPublicPresentation } from "./studio.functions";
export const studioQuery = (id: string) => queryOptions({ queryKey: ["studio", id], queryFn: () => getStudio({ data: id }), staleTime: 15000 });
export const templatesQuery = queryOptions({ queryKey:["templates"], queryFn: () => getTemplates(), staleTime:60000 });
export const privatePlayerQuery = (id:string, revisionId?:string) => queryOptions({ queryKey:["published",id,revisionId ?? "current"], queryFn: () => getPrivatePresentation({data:{id,...(revisionId ? {revisionId} : {})}}), staleTime:0 });
export const publicPlayerQuery = (id:string) => queryOptions({ queryKey:["public-presentation",id], queryFn: () => getPublicPresentation({data:id}), staleTime:0 });