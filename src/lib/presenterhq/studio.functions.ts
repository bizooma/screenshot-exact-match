import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";
import { brandingSchema, documentSchema, cloneChapter, type PresentationDocument } from "./studio-schema";
import { exportPortable, preparePortable } from "./portable";
import { templateDocument } from "./templates";
const id = z.string().uuid();
function checked<T>(result: { data: T; error: { message: string } | null }): T { if (result.error) throw new Error(result.error.message); return result.data; }
const draftPacket = z.object({ id, organizationId: id, workspaceId: id, version: z.number(), publishedRevisionId: id.nullable(), publicationVisibility: z.enum(["private", "public"]), organizationBranding: brandingSchema, document: documentSchema });
const publishedPacket = z.object({ id, revisionId: id, revisionNumber: z.number(), publishedAt: z.string(), document: documentSchema });
export type DraftPacket = z.infer<typeof draftPacket>;
export type PublishedPacket = z.infer<typeof publishedPacket>;
export const getStudio = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator(id).handler(async ({ data, context }) => {
  const draft = draftPacket.parse(checked(await context.supabase.rpc("read_presentation_draft", { target: data })));
  const [history, invitations, assets] = await Promise.all([
    context.supabase.from("presentation_revisions").select("id,revision_number,published_at,published_by").eq("presentation_id", data).order("revision_number", { ascending: false }).limit(100),
    context.supabase.from("presentation_memberships").select("id,invited_email,accepted_at,revoked_at,expires_at").eq("presentation_id", data).order("created_at", { ascending: false }).limit(100),
    context.supabase.from("media_assets").select("id,filename,storage_path,mime_type,asset_type").eq("organization_id", draft.organizationId).order("created_at", { ascending: false }).limit(200),
  ]);
  return { ...draft, history: checked(history) ?? [], invitations: checked(invitations) ?? [], assets: checked(assets) ?? [] };
});
export const saveStudio = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id, version: z.number().int().nonnegative(), document: documentSchema, copies: z.array(z.object({from:id,to:id})).max(1000).default([]) })).handler(async ({ data, context }) => {
  const version = checked(await context.supabase.rpc("save_draft_with_copies", { target: data.id, expected_version: data.version, document: JSON.parse(JSON.stringify(data.document)) as Json, copies: data.copies }));
  if(version===null)throw new Error("Unable to save this draft.");
  return { version };
});
export const publishStudio = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id, version: z.number().int().nonnegative(), visibility: z.enum(["private", "public"]) })).handler(async ({ data, context }) => {
  // Validate the persisted document, not a client-provided publication payload.
  const draft = draftPacket.parse(checked(await context.supabase.rpc("read_presentation_draft", { target: data.id })));
  const prepared=checked(await context.supabase.rpc("prepare_production_publication",{target:data.id,doc:JSON.parse(JSON.stringify(draft.document)) as Json}));
  const publishDocument=documentSchema.parse(prepared);
  for (const c of publishDocument.chapters.filter(c => !c.hidden)) for (const b of c.blocks.filter(b => !b.hidden)) {
    if (b.type === "image" && !b.config["assetId"]) throw new Error("Choose an image for every image block before publishing.");
    if (b.type === "image" && !String(b.config["alt"] ?? "").trim()) throw new Error("Add alternative text to every image before publishing.");
    if (b.type === "video" && !b.config["assetId"] && !b.config["url"]) throw new Error("Choose a video before publishing.");
    if (b.type === "cta" && !b.config["url"]) throw new Error("Add a destination to every call to action.");
  }
  const revisionId = checked(await context.supabase.rpc("publish_presentation", { target: data.id, expected_version: data.version, visibility_setting: data.visibility }));
  return { revisionId };
});
export const unpublishStudio = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(id).handler(async ({ data, context }) => { checked(await context.supabase.rpc("unpublish_presentation", { target: data })); return { ok: true }; });
export const getPrivatePresentation = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id, revisionId: id.optional() })).handler(async ({ data, context }) => publishedPacket.parse(checked(await context.supabase.rpc("read_published_presentation", { target: data.id, ...(data.revisionId ? { historical_revision: data.revisionId } : {}) }))));
export const getPublicPresentation = createServerFn({ method: "GET" }).inputValidator(id).handler(async ({ data }) => {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"];
  if (!key || !url) throw new Error("Presentation service unavailable.");
  const db = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h }); } } });
  try { return publishedPacket.parse(checked(await db.rpc("read_published_presentation", { target: data }))); } catch { return null; }
});
export const getPrivateAsset = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator(z.object({ presentationId: id, assetId: id, revisionId: id.optional(), draft: z.boolean().default(false) })).handler(async ({ data, context }) => {
  let path: string;
  if (data.draft) {
    const packet = draftPacket.parse(checked(await context.supabase.rpc("read_presentation_draft", { target: data.presentationId })));
    const asset = checked(await context.supabase.from("media_assets").select("storage_path").eq("id", data.assetId).eq("organization_id", packet.organizationId).single());
    if (!asset) throw new Error("Media unavailable.");
    path = asset.storage_path;
  } else {
    const authorized=checked(await context.supabase.rpc("authorized_presentation_asset", { target: data.presentationId, asset: data.assetId, ...(data.revisionId ? { historical_revision: data.revisionId } : {}) }));
    if(!authorized)throw new Error("Media unavailable.");path=authorized;
  }
  // Authorization above limits this privileged signing operation to the exact authorized asset.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const signed = checked(await supabaseAdmin.storage.from("presenterhq-media").createSignedUrl(path, 300));
  const publicHost = import.meta.env['VITE_SUPABASE_URL'];
  if(!signed)throw new Error("Media unavailable.");
  const signedUrl = new URL(signed.signedUrl);
  return { url: `${publicHost}${signedUrl.pathname}${signedUrl.search}` };
});
export const inviteViewer = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(z.object({ id, email: z.email() })).handler(async ({ data, context }) => checked(await context.supabase.rpc("invite_presentation_viewer", { target: data.id, email_address: data.email })));
export const acceptViewer = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(z.string().min(20).max(200)).handler(async ({ data, context }) => checked(await context.supabase.rpc("accept_presentation_invitation", { raw_token: data })));
export const revokeViewer = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(id).handler(async ({ data, context }) => { checked(await context.supabase.rpc("revoke_presentation_viewer", { membership: data })); return { ok: true }; });
export const getTemplates = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => checked(await context.supabase.from("presentation_templates").select("id,name,description,presentation_type,content").order("name").limit(20)) ?? []);
export const createFromTemplate = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(z.object({ organizationId: id, workspaceId: id, title: z.string().trim().min(1).max(200), templateId: z.string().max(100), presentationType: z.enum(["custom", "strategic_plan", "marketing_plan", "proposal", "annual_report"]) })).handler(async ({ data, context }) => {
  let document: PresentationDocument = { title: data.title, subtitle: "", description: "", branding: {}, chapters: [] };
  if (data.templateId) {
    const template = checked(await context.supabase.from("presentation_templates").select("id,content").eq("id", data.templateId).single());
    const content = z.object({ titles: z.array(z.string()) }).parse(template?.content);
    document = templateDocument(data.title, template?.id ?? "", content.titles);
  }
  const p = checked(await context.supabase.from("presentations").insert({ organization_id: data.organizationId, workspace_id: data.workspaceId, owner_id: context.userId, title: data.title, presentation_type: data.presentationType }).select("id").single());
  if (!p) throw new Error("Unable to create presentation.");
  try { checked(await context.supabase.rpc("save_presentation_draft", { target: p.id, expected_version: 0, document: JSON.parse(JSON.stringify(document)) as Json })); } catch(e) { await context.supabase.from("presentations").delete().eq("id", p.id); throw e; }
  return p;
});
export const duplicateStudio = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(id).handler(async ({ data, context }) => {
  const source = draftPacket.parse(checked(await context.supabase.rpc("read_presentation_draft", { target: data })));

  const production=checked(await context.supabase.rpc("read_production_metadata",{target:data}));
  const imported=preparePortable(JSON.stringify(exportPortable(source.document, production as Parameters<typeof exportPortable>[1])));
  const doc:PresentationDocument={...structuredClone(source.document),title:`${source.document.title.slice(0,190)} (copy)`,chapters:source.document.chapters.map((c,i)=>{const mapped=imported.document.chapters[i];if(!mapped)return cloneChapter(c);return {...structuredClone(c),id:mapped.id,signoff:{content:false,visuals:false,interactive:false},blocks:c.blocks.map((b,j)=>({...structuredClone(b),id:mapped.blocks[j]?.id??crypto.randomUUID()})),narration:{...structuredClone(c.narration),cues:mapped.narration.cues}};})};
  const usages=imported.usages.map(u=>{let value:unknown=u.chapterId?doc.chapters.find(c=>c.id===u.chapterId):doc;if(u.blockId&&value&&typeof value==='object'&&'blocks' in value)value=(value as PresentationDocument['chapters'][number]).blocks.find(b=>b.id===u.blockId);for(const part of u.propertyPath){if(value&&typeof value==='object')value=(value as Record<string,unknown>)[part];else value=null;}return {...u,assetId:typeof value==='string'?value:null,status:typeof value==='string'?'assigned':'awaiting'};});
  const result=checked(await context.supabase.rpc("import_portable_presentation",{destination:source.workspaceId,document:JSON.parse(JSON.stringify(doc)) as Json,metadata:JSON.parse(JSON.stringify({media:imported.media,usages,notes:imported.notes})) as Json,report:{...imported.report,source:'duplicate'}}));
  if(!result)throw new Error("Unable to duplicate presentation.");
  return {id:result};
});
const mediaRequest=z.object({presentationId:id,assetIds:z.array(id).max(100),revisionId:id.optional(),draft:z.boolean().default(false)});
const pathsSchema=z.array(z.object({id,path:z.string()}));
export const getPrivateMediaUrls=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).inputValidator(mediaRequest).handler(async({data,context})=>{
  let paths:{id:string;path:string}[];
  if(data.draft){const p=draftPacket.parse(checked(await context.supabase.rpc("read_presentation_draft",{target:data.presentationId})));paths=(checked(await context.supabase.from("media_assets").select("id,storage_path").eq("organization_id",p.organizationId).in("id",data.assetIds).limit(100))??[]).map(a=>({id:a.id,path:a.storage_path}));}
  else{
    // Invited viewers may read only the current revision; the player always sends its resolved revision ID, so fall back to the current-revision read when the historical (editor-only) read is refused.
    const historical=data.revisionId?await context.supabase.rpc("read_presentation_asset_paths",{target:data.presentationId,assets:data.assetIds,historical_revision:data.revisionId}):null;
    paths=pathsSchema.parse(historical&&!historical.error?historical.data:checked(await context.supabase.rpc("read_presentation_asset_paths",{target:data.presentationId,assets:data.assetIds})));
  }
  if(!paths.length)return {};
  const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
  const signed=checked(await supabaseAdmin.storage.from("presenterhq-media").createSignedUrls(paths.map(p=>p.path),300));const result:Record<string,string>={};
  for(const row of signed??[]){const a=paths.find(p=>p.path===row.path);if(a&&row.signedUrl){const u=new URL(row.signedUrl);result[a.id]=`${import.meta.env['VITE_SUPABASE_URL']}${u.pathname}${u.search}`;}}
  return result;
});
export const getPublicMediaUrls=createServerFn({method:"GET"}).inputValidator(mediaRequest.omit({draft:true,revisionId:true})).handler(async({data})=>{
  const key=process.env["SUPABASE_PUBLISHABLE_KEY"],url=process.env["SUPABASE_URL"];if(!key||!url)throw new Error("Media service unavailable.");
  const db=createClient<Database>(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>{const h=new Headers(init?.headers);if(key.startsWith("sb_")&&h.get("Authorization")===`Bearer ${key}`)h.delete("Authorization");h.set("apikey",key);return fetch(input,{...init,headers:h});}}});
  const paths=pathsSchema.parse(checked(await db.rpc("read_presentation_asset_paths",{target:data.presentationId,assets:data.assetIds})));
  if(!paths.length)return {};
  const {supabaseAdmin}=await import("@/integrations/supabase/client.server");const signed=checked(await supabaseAdmin.storage.from("presenterhq-media").createSignedUrls(paths.map(p=>p.path),300));const result:Record<string,string>={};
  for(const row of signed??[]){const a=paths.find(p=>p.path===row.path);if(a&&row.signedUrl){const u=new URL(row.signedUrl);result[a.id]=`${import.meta.env['VITE_SUPABASE_URL']}${u.pathname}${u.search}`;}}
  return result;
});