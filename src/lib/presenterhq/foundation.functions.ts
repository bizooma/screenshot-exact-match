import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { validMediaLocation } from "./rules";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
const id = z.string().uuid();
const name = z.string().trim().min(1).max(120);
function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}
export const getFoundation = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = context.supabase;
    const [orgs, roles, workspaces, presentations, media, invitations, profile, editable] = await Promise.all(
      [
        db.from("organizations").select("id,name,branding").order("created_at"),
        db.from("user_roles").select("user_id,organization_id,role"),
        db
          .from("workspaces")
          .select("id,organization_id,name,description")
          .order("created_at", { ascending: false }),
        db
          .from("presentations")
          .select(
            "id,organization_id,workspace_id,title,subtitle,description,presentation_type,status,updated_at,draft_version,cover_asset_id,published_revision_id,publication_visibility,presentation_chapters(count)",
          )
          .order("updated_at", { ascending: false })
          .limit(100),
        db
          .from("media_assets")
          .select(
            "id,organization_id,workspace_id,filename,storage_path,mime_type,file_size,asset_type,created_at",
          )
          .order("created_at", { ascending: false })
          .limit(100),
        db
          .from("invitations")
          .select(
            "id,organization_id,workspace_id,invited_email,assigned_role,expires_at,accepted_at,revoked_at",
          )
          .order("created_at", { ascending: false })
          .limit(100),
        db.from("profiles").select("full_name,avatar_url").eq("id", context.userId).maybeSingle(),
        db.rpc("my_editable_workspaces"),
      ],
    );
    for (const result of [orgs, roles, workspaces, presentations, media, invitations, profile, editable])
      check(result.error);
    return {
      organizations: orgs.data ?? [],
      roles: roles.data ?? [],
      workspaces: workspaces.data ?? [],
      presentations: presentations.data ?? [],
      media: media.data ?? [],
      invitations: invitations.data ?? [],
      profile: profile.data,
      userId: context.userId,
      editableWorkspaceIds: editable.data ?? [],
    };
  });
export const getSummary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(id)
  .handler(async ({ data: orgId, context }) => {
    const [active, archived, workspaces, media] = await Promise.all([
      context.supabase
        .from("presentations")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", orgId)
        .neq("status", "archived"),
      context.supabase
        .from("presentations")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", orgId)
        .eq("status", "archived"),
      context.supabase
        .from("workspaces")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", orgId),
      context.supabase
        .from("media_assets")
        .select("id", { count: "exact", head: true })
        .eq("organization_id", orgId),
    ]);
    for (const result of [active, archived, workspaces, media]) check(result.error);
    return {
      active: active.count ?? 0,
      archived: archived.count ?? 0,
      workspaces: workspaces.count ?? 0,
      media: media.count ?? 0,
    };
  });
export const createOrganization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(name)
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("create_organization", { org_name: data });
    check(result.error);
    return result.data;
  });
export const createWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ organization_id: id, name, description: z.string().max(1000) }))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.from("workspaces").insert(data).select("id").single();
    check(result.error);
    return result.data;
  });
export const createPresentation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      organization_id: id,
      workspace_id: id,
      title: z.string().trim().min(1).max(200),
      presentation_type: z.enum([
        "strategic_plan",
        "marketing_plan",
        "proposal",
        "annual_report",
        "custom",
      ]),
    }),
  )
  .handler(async ({ data, context }) => {
    const result = await context.supabase
      .from("presentations")
      .insert({ ...data, owner_id: context.userId })
      .select("id")
      .single();
    check(result.error);
    return result.data;
  });
export const updatePresentation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      id,
      updated_at: z.string(),
      title: z.string().trim().min(1).max(200),
      subtitle: z.string().max(500),
      description: z.string().max(5000),
      status: z.enum(["draft", "in_review", "archived"]),
    }),
  )
  .handler(async ({ data, context }) => {
    const { id: recordId, updated_at, ...fields } = data;
    const result = await context.supabase
      .from("presentations")
      .update({ ...fields, updated_at: new Date().toISOString() })
      .eq("id", recordId)
      .eq("updated_at", updated_at)
      .select("id")
      .maybeSingle();
    check(result.error);
    if (!result.data)
      throw new Error("This draft changed or is no longer editable. Refresh before saving.");
    return result.data;
  });
export const deletePresentation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(id)
  .handler(async ({ data, context }) => {
    const result = await context.supabase
      .from("presentations")
      .delete()
      .eq("id", data)
      .select("id")
      .maybeSingle();
    check(result.error);
    if (!result.data) throw new Error("Presentation unavailable.");
    return { ok: true };
  });
export const makeInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      organization_id: id,
      email: z.email(),
      role: z.enum(["admin", "creator", "presenter", "viewer"]),
      workspace_id: id.nullable(),
    }),
  )
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("create_invitation", {
      org_id: data.organization_id,
      email_address: data.email,
      member_role: data.role,
      ...(data.workspace_id ? { target_workspace: data.workspace_id } : {}),
    });
    check(result.error);
    return result.data;
  });
export const acceptInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.string().min(20).max(200))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("accept_invitation", { raw_token: data });
    check(result.error);
    return result.data;
  });
export const revokeInvitation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(id)
  .handler(async ({ data, context }) => {
    const result = await context.supabase
      .from("invitations")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", data)
      .select("id")
      .maybeSingle();
    check(result.error);
    if (!result.data) throw new Error("Invitation unavailable.");
    return { ok: true };
  });
export const removeMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ organization_id: id, user_id: id }))
  .handler(async ({ data, context }) => {
    const result = await context.supabase.rpc("remove_member", {
      org_id: data.organization_id,
      member_id: data.user_id,
    });
    check(result.error);
    return { ok: true };
  });
export const saveSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      organization_id: id,
      name,
      brand_name: z.string().max(120),
      full_name: z.string().max(120),
    }),
  )
  .handler(async ({ data, context }) => {
    const org = await context.supabase
      .from("organizations")
      .update({
        name: data.name,
        branding: { brand_name: data.brand_name },
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.organization_id)
      .select("id")
      .maybeSingle();
    check(org.error);
    if (!org.data)
      throw new Error("Only organization owners or administrators can change branding.");
    const profile = await context.supabase
      .from("profiles")
      .update({ full_name: data.full_name, updated_at: new Date().toISOString() })
      .eq("id", context.userId);
    check(profile.error);
    return { ok: true };
  });
export const registerMedia = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      organization_id: id,
      workspace_id: id.nullable().optional(),
      filename: z.string().min(1).max(250),
      storage_path: z.string().max(600),
      mime_type: z.string(),
      file_size: z.number().int().positive().max(52428800),
      asset_type: z.enum(["image", "audio", "video", "document", "captions"]),
    }).refine(validMediaLocation, { message: "Invalid media location.", path: ["storage_path"] }),
  )
  .handler(async ({ data, context }) => {
    const result = await context.supabase
      .from("media_assets")
      .insert({ ...data, workspace_id: data.workspace_id ?? null, uploaded_by: context.userId })
      .select("id")
      .single();
    check(result.error);
    return result.data;
  });
export const deleteMediaRecord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(id)
  .handler(async ({ data, context }) => {
    const result = await context.supabase
      .from("media_assets")
      .delete()
      .eq("id", data)
      .select("id")
      .maybeSingle();
    check(result.error);
    if (!result.data) throw new Error("Media unavailable.");
    return { ok: true };
  });

export const updateWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id, name, description: z.string().max(1000) }))
  .handler(async ({ data, context }) => {
    const result = await context.supabase
      .from("workspaces")
      .update({
        name: data.name,
        description: data.description,
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.id)
      .select("id")
      .maybeSingle();
    check(result.error);
    if (!result.data) throw new Error("Only organization managers can edit this workspace.");
    return { ok: true };
  });
export const deleteWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(id)
  .handler(async ({ data, context }) => {
    const result = await context.supabase
      .from("workspaces")
      .delete()
      .eq("id", data)
      .select("id")
      .maybeSingle();
    check(result.error);
    if (!result.data) throw new Error("Workspace unavailable.");
    return { ok: true };
  });
export const saveProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.string().max(120))
  .handler(async ({ data, context }) => {
    const result = await context.supabase
      .from("profiles")
      .update({ full_name: data, updated_at: new Date().toISOString() })
      .eq("id", context.userId);
    check(result.error);
    return { ok: true };
  });
export const duplicatePresentation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(id)
  .handler(async ({ data, context }) => {
    const source = await context.supabase
      .from("presentations")
      .select("organization_id,workspace_id,title,subtitle,description,presentation_type")
      .eq("id", data)
      .single();
    check(source.error);
    if (!source.data) throw new Error("Presentation unavailable.");
    const result = await context.supabase
      .from("presentations")
      .insert({
        ...source.data,
        title: `${source.data.title.slice(0, 190)} (copy)`,
        owner_id: context.userId,
      })
      .select("id")
      .single();
    check(result.error);
    return result.data;
  });
