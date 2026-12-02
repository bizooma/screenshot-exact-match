import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { registerMedia } from "@/lib/presenterhq/foundation.functions";
import { validateMedia } from "@/lib/presenterhq/rules";
export type StudioAsset={id:string;filename:string;storage_path:string;mime_type:string;asset_type:string};
export function MediaPicker({label,value,onChange,assets,organizationId,kind="image",presentationId}:{label:string;value:string|null|undefined;onChange:(value:string|null)=>void;assets:StudioAsset[];organizationId:string;kind?:"image"|"video"|"captions";presentationId:string}){
  const input=useRef<HTMLInputElement>(null),[busy,setBusy]=useState(false);const latestChange=useRef(onChange);latestChange.current=onChange;const register=useServerFn(registerMedia);const query=useQueryClient();const [added,setAdded]=useState<StudioAsset[]>([]);
  async function upload(file:File){const error=validateMedia(file.type,file.size);if(error){toast.error(error);return;}if(kind==="image"&&!file.type.startsWith("image/")||kind==="video"&&!file.type.startsWith("video/")||kind==="captions"&&file.type!=="text/vtt"){toast.error(`Choose a ${kind} file.`);return;}setBusy(true);const path=`${organizationId}/${crypto.randomUUID()}/${file.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;
    try{const result=await supabase.storage.from("presenterhq-media").upload(path,file,{contentType:file.type});if(result.error)throw result.error;try{const record=await register({data:{organization_id:organizationId,filename:file.name,storage_path:path,mime_type:file.type,file_size:file.size,asset_type:kind}});if(!record)throw new Error("Upload could not be registered.");setAdded(a=>[...a,{id:record.id,filename:file.name,storage_path:path,mime_type:file.type,asset_type:kind}]);latestChange.current(record.id);await query.invalidateQueries({queryKey:["studio",presentationId]});await query.invalidateQueries({queryKey:["foundation"]});}catch(e){await supabase.storage.from("presenterhq-media").remove([path]);throw e;}}catch(e){toast.error(e instanceof Error?e.message:"Upload failed.");}finally{setBusy(false);if(input.current)input.current.value="";}}
  const choices=[...assets,...added.filter(a=>!assets.some(b=>b.id===a.id))].filter(a=>a.asset_type===kind);
  return <div className="media-picker"><label className="field">{label}<select value={value??""} onChange={e=>onChange(e.target.value||null)}><option value="">None selected</option>{choices.map(a=><option key={a.id} value={a.id}>{a.filename}</option>)}</select></label><Button variant="outline" size="sm" disabled={busy} onClick={()=>input.current?.click()}><Upload/>{busy?"Uploading…":"Upload"}</Button><input type="file" className="hidden" ref={input} accept={kind==="image"?"image/png,image/jpeg,image/webp":kind==="video"?"video/mp4":"text/vtt"} onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);}}/></div>;
}