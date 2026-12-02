-- PresenterHQ database schema (Phase 2) — extracted from the applied migrations in drizzle/migrations.
-- Documentation only: contains table DDL, constraints, indexes, grants and access policies. No data, credentials or secrets.
-- Function bodies are omitted; their signatures are listed at the end. Policy expressions are the real ones.

-- ===== 0000_presenterhq_foundation.sql =====
CREATE TABLE public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, full_name text NOT NULL DEFAULT '', avatar_url text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated; GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING (id=(SELECT auth.uid()));
CREATE POLICY profiles_insert ON public.profiles FOR INSERT TO authenticated WITH CHECK (id=(SELECT auth.uid()));
CREATE POLICY profiles_update ON public.profiles FOR UPDATE TO authenticated USING (id=(SELECT auth.uid())) WITH CHECK(id=(SELECT auth.uid()));
CREATE TRIGGER presenterhq_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.create_profile();
CREATE TABLE public.organizations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK(length(name) BETWEEN 1 AND 120), slug text NOT NULL UNIQUE, branding jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.organizations TO authenticated; GRANT UPDATE(name,branding,updated_at) ON public.organizations TO authenticated; GRANT ALL ON public.organizations TO service_role;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.user_roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE, role text NOT NULL CHECK(role IN('owner','admin','creator','presenter','viewer')), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(organization_id,user_id));
GRANT SELECT ON public.user_roles TO authenticated; GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE INDEX roles_user_org ON public.user_roles(user_id,organization_id);
CREATE POLICY org_read ON public.organizations FOR SELECT TO authenticated USING(id IN(SELECT public.my_organizations()));
CREATE POLICY org_update ON public.organizations FOR UPDATE TO authenticated USING(id IN(SELECT public.my_managed_organizations())) WITH CHECK(id IN(SELECT public.my_managed_organizations()));
CREATE POLICY role_read ON public.user_roles FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()) OR organization_id IN(SELECT public.my_managed_organizations()));
CREATE TABLE public.workspaces (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE, name text NOT NULL CHECK(length(name) BETWEEN 1 AND 120), description text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(organization_id,id));
GRANT SELECT,INSERT,DELETE ON public.workspaces TO authenticated; GRANT UPDATE(name,description,updated_at) ON public.workspaces TO authenticated; GRANT ALL ON public.workspaces TO service_role;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
CREATE INDEX workspace_org ON public.workspaces(organization_id,created_at DESC);
CREATE TABLE public.workspace_members (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL, workspace_id uuid NOT NULL, user_id uuid NOT NULL, role text NOT NULL CHECK(role IN('editor','presenter','viewer')), created_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(organization_id,workspace_id) REFERENCES public.workspaces(organization_id,id) ON DELETE CASCADE, FOREIGN KEY(organization_id,user_id) REFERENCES public.user_roles(organization_id,user_id) ON DELETE CASCADE, UNIQUE(workspace_id,user_id));
GRANT SELECT ON public.workspace_members TO authenticated; GRANT ALL ON public.workspace_members TO service_role;
ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
CREATE INDEX workspace_member_user ON public.workspace_members(user_id,workspace_id); CREATE INDEX workspace_member_org ON public.workspace_members(organization_id,workspace_id);
CREATE POLICY workspace_read ON public.workspaces FOR SELECT TO authenticated USING(id IN(SELECT public.my_workspaces()));
CREATE POLICY workspace_insert ON public.workspaces FOR INSERT TO authenticated WITH CHECK(organization_id IN(SELECT public.my_managed_organizations()));
CREATE POLICY workspace_update ON public.workspaces FOR UPDATE TO authenticated USING(organization_id IN(SELECT public.my_managed_organizations())) WITH CHECK(organization_id IN(SELECT public.my_managed_organizations()));
CREATE POLICY workspace_delete ON public.workspaces FOR DELETE TO authenticated USING(organization_id IN(SELECT public.my_managed_organizations()));
CREATE POLICY workspace_member_read ON public.workspace_members FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()) OR organization_id IN(SELECT public.my_managed_organizations()));
CREATE TABLE public.presentations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL, workspace_id uuid NOT NULL, owner_id uuid NOT NULL, title text NOT NULL CHECK(length(title) BETWEEN 1 AND 200), subtitle text NOT NULL DEFAULT '', description text NOT NULL DEFAULT '', presentation_type text NOT NULL DEFAULT 'custom', status text NOT NULL DEFAULT 'draft' CHECK(status IN('draft','in_review','archived')), visibility text NOT NULL DEFAULT 'private' CHECK(visibility='private'), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(organization_id,workspace_id) REFERENCES public.workspaces(organization_id,id) ON DELETE CASCADE, UNIQUE(organization_id,id));
GRANT SELECT,INSERT,DELETE ON public.presentations TO authenticated; GRANT UPDATE(title,subtitle,description,presentation_type,status,updated_at) ON public.presentations TO authenticated; GRANT ALL ON public.presentations TO service_role;
ALTER TABLE public.presentations ENABLE ROW LEVEL SECURITY;
CREATE INDEX presentation_workspace ON public.presentations(workspace_id,updated_at DESC); CREATE INDEX presentation_org ON public.presentations(organization_id,id); CREATE INDEX presentation_owner ON public.presentations(owner_id);
CREATE POLICY presentation_read ON public.presentations FOR SELECT TO authenticated USING(workspace_id IN(SELECT public.my_workspaces()));
CREATE POLICY presentation_insert ON public.presentations FOR INSERT TO authenticated WITH CHECK(workspace_id IN(SELECT public.my_editable_workspaces()) AND owner_id=(SELECT auth.uid()));
CREATE POLICY presentation_update ON public.presentations FOR UPDATE TO authenticated USING(workspace_id IN(SELECT public.my_editable_workspaces())) WITH CHECK(workspace_id IN(SELECT public.my_editable_workspaces()));
CREATE POLICY presentation_delete ON public.presentations FOR DELETE TO authenticated USING(workspace_id IN(SELECT public.my_editable_workspaces()));
CREATE TABLE public.media_assets (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE, uploaded_by uuid NOT NULL, filename text NOT NULL, storage_path text NOT NULL UNIQUE, mime_type text NOT NULL, file_size bigint NOT NULL CHECK(file_size>0 AND file_size<=52428800), asset_type text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), CHECK(split_part(storage_path,'/',1)=organization_id::text));
GRANT SELECT,INSERT,DELETE ON public.media_assets TO authenticated; GRANT ALL ON public.media_assets TO service_role;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
CREATE INDEX media_org ON public.media_assets(organization_id,created_at DESC); CREATE INDEX media_uploader ON public.media_assets(uploaded_by);
CREATE POLICY media_read ON public.media_assets FOR SELECT TO authenticated USING(organization_id IN(SELECT public.my_creator_organizations()));
CREATE POLICY media_insert ON public.media_assets FOR INSERT TO authenticated WITH CHECK(organization_id IN(SELECT public.my_creator_organizations()) AND uploaded_by=(SELECT auth.uid()));
CREATE POLICY media_delete ON public.media_assets FOR DELETE TO authenticated USING(organization_id IN(SELECT public.my_creator_organizations()));
CREATE TABLE public.invitations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE, workspace_id uuid, invited_email text NOT NULL, assigned_role text NOT NULL CHECK(assigned_role IN('admin','creator','presenter','viewer')), token_hash text NOT NULL UNIQUE, expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days', accepted_at timestamptz, revoked_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(organization_id,workspace_id) REFERENCES public.workspaces(organization_id,id) ON DELETE CASCADE);
GRANT SELECT ON public.invitations TO authenticated; GRANT UPDATE(revoked_at) ON public.invitations TO authenticated; GRANT ALL ON public.invitations TO service_role;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
CREATE INDEX invitations_org ON public.invitations(organization_id,created_at DESC); CREATE INDEX invitations_workspace ON public.invitations(workspace_id);
CREATE POLICY invitation_read ON public.invitations FOR SELECT TO authenticated USING(organization_id IN(SELECT public.my_managed_organizations()));
CREATE POLICY invitation_revoke ON public.invitations FOR UPDATE TO authenticated USING(organization_id IN(SELECT public.my_managed_organizations())) WITH CHECK(organization_id IN(SELECT public.my_managed_organizations()));
CREATE TABLE public.audit_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE, user_id uuid NOT NULL, action text NOT NULL, resource_id uuid, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.audit_logs TO authenticated; GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE INDEX audit_org ON public.audit_logs(organization_id,created_at DESC); CREATE INDEX audit_user ON public.audit_logs(user_id);
CREATE POLICY audit_read ON public.audit_logs FOR SELECT TO authenticated USING(organization_id IN(SELECT public.my_managed_organizations()));
CREATE TABLE public.subscription_plans (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, slug text NOT NULL UNIQUE, monthly_price numeric NOT NULL CHECK(monthly_price>=0), presentation_limit int NOT NULL, workspace_limit int NOT NULL, provisional boolean NOT NULL DEFAULT true);
GRANT SELECT ON public.subscription_plans TO anon,authenticated; GRANT ALL ON public.subscription_plans TO service_role;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY plans_read ON public.subscription_plans FOR SELECT TO anon,authenticated USING(slug<>'internal');
CREATE POLICY asset_object_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='presenterhq-media' AND split_part(name,'/',1) IN(SELECT public.my_creator_organizations()::text));
CREATE POLICY asset_object_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='presenterhq-media' AND split_part(name,'/',1) IN(SELECT public.my_creator_organizations()::text));
CREATE POLICY asset_object_delete ON storage.objects FOR DELETE TO authenticated USING(bucket_id='presenterhq-media' AND split_part(name,'/',1) IN(SELECT public.my_creator_organizations()::text));
-- ===== 0001_index_tenant_relationships.sql =====
CREATE INDEX invitations_org_workspace ON public.invitations(organization_id,workspace_id);
CREATE INDEX presentations_org_workspace ON public.presentations(organization_id,workspace_id);
CREATE INDEX workspace_members_org_user ON public.workspace_members(organization_id,user_id);
-- ===== 0002_workspace_owner_read_path.sql =====
-- ===== 0003_presentation_studio_revisions.sql =====
ALTER TABLE public.presentations ADD COLUMN draft_version integer NOT NULL DEFAULT 0, ADD COLUMN branding jsonb NOT NULL DEFAULT '{}', ADD COLUMN cover_asset_id uuid REFERENCES public.media_assets(id) ON DELETE RESTRICT, ADD COLUMN published_revision_id uuid, ADD COLUMN publication_visibility text NOT NULL DEFAULT 'private' CHECK(publication_visibility IN ('private','public'));
CREATE INDEX presentation_cover ON public.presentations(cover_asset_id);
CREATE TABLE public.presentation_chapters(id uuid PRIMARY KEY, organization_id uuid NOT NULL, presentation_id uuid NOT NULL, position integer NOT NULL CHECK(position>=0), title text NOT NULL, subtitle text NOT NULL DEFAULT '', summary text NOT NULL DEFAULT '', layout text NOT NULL DEFAULT 'editorial', hidden boolean NOT NULL DEFAULT false, branding jsonb NOT NULL DEFAULT '{}', background_asset_id uuid REFERENCES public.media_assets(id) ON DELETE RESTRICT, thumbnail_asset_id uuid REFERENCES public.media_assets(id) ON DELETE RESTRICT, blocks jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(blocks)='array'), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), FOREIGN KEY(organization_id,presentation_id) REFERENCES public.presentations(organization_id,id) ON DELETE CASCADE, UNIQUE(presentation_id,position) DEFERRABLE INITIALLY DEFERRED);
GRANT SELECT ON public.presentation_chapters TO authenticated; GRANT ALL ON public.presentation_chapters TO service_role;
ALTER TABLE public.presentation_chapters ENABLE ROW LEVEL SECURITY;
CREATE INDEX chapter_presentation ON public.presentation_chapters(presentation_id,position); CREATE INDEX chapter_org ON public.presentation_chapters(organization_id); CREATE INDEX chapter_background ON public.presentation_chapters(background_asset_id); CREATE INDEX chapter_thumbnail ON public.presentation_chapters(thumbnail_asset_id);
CREATE POLICY chapter_read ON public.presentation_chapters FOR SELECT TO authenticated USING(presentation_id IN(SELECT public.my_editable_presentations()));
CREATE TABLE public.presentation_revisions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid NOT NULL,presentation_id uuid NOT NULL,revision_number integer NOT NULL,snapshot jsonb NOT NULL,published_by uuid NOT NULL,published_at timestamptz NOT NULL DEFAULT now(),FOREIGN KEY(organization_id,presentation_id) REFERENCES public.presentations(organization_id,id) ON DELETE CASCADE,UNIQUE(presentation_id,revision_number),UNIQUE(presentation_id,id));
GRANT SELECT ON public.presentation_revisions TO authenticated; GRANT ALL ON public.presentation_revisions TO service_role;
ALTER TABLE public.presentation_revisions ENABLE ROW LEVEL SECURITY;
CREATE INDEX revision_org ON public.presentation_revisions(organization_id); CREATE INDEX revision_publisher ON public.presentation_revisions(published_by); CREATE INDEX revision_history ON public.presentation_revisions(presentation_id,revision_number DESC);
ALTER TABLE public.presentations ADD CONSTRAINT current_revision_parent FOREIGN KEY(id,published_revision_id) REFERENCES public.presentation_revisions(presentation_id,id) DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX current_published_revision ON public.presentations(published_revision_id);
CREATE TABLE public.presentation_memberships(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),organization_id uuid NOT NULL,presentation_id uuid NOT NULL,invited_email text NOT NULL,user_id uuid,token_hash text NOT NULL UNIQUE,expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days',accepted_at timestamptz,revoked_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),FOREIGN KEY(organization_id,presentation_id) REFERENCES public.presentations(organization_id,id) ON DELETE CASCADE);
GRANT SELECT ON public.presentation_memberships TO authenticated; GRANT ALL ON public.presentation_memberships TO service_role;
ALTER TABLE public.presentation_memberships ENABLE ROW LEVEL SECURITY;
CREATE INDEX presentation_membership_user ON public.presentation_memberships(user_id,presentation_id); CREATE INDEX presentation_membership_parent ON public.presentation_memberships(presentation_id,created_at DESC); CREATE INDEX presentation_membership_org ON public.presentation_memberships(organization_id);
CREATE POLICY presentation_membership_read ON public.presentation_memberships FOR SELECT TO authenticated USING(presentation_id IN(SELECT public.my_editable_presentations()) OR user_id=(SELECT auth.uid()));
CREATE POLICY revision_read ON public.presentation_revisions FOR SELECT TO authenticated USING(presentation_id IN(SELECT public.my_editable_presentations()) OR (presentation_id IN(SELECT public.my_viewable_presentations()) AND id IN(SELECT published_revision_id FROM public.presentations WHERE status<>'archived')));
CREATE TABLE public.presentation_media_references(revision_id uuid NOT NULL REFERENCES public.presentation_revisions(id) ON DELETE CASCADE,asset_id uuid NOT NULL REFERENCES public.media_assets(id) ON DELETE RESTRICT,PRIMARY KEY(revision_id,asset_id));
GRANT SELECT ON public.presentation_media_references TO authenticated; GRANT ALL ON public.presentation_media_references TO service_role;
ALTER TABLE public.presentation_media_references ENABLE ROW LEVEL SECURITY;
CREATE INDEX revision_media_asset ON public.presentation_media_references(asset_id);
CREATE POLICY revision_media_read ON public.presentation_media_references FOR SELECT TO authenticated USING(revision_id IN(SELECT id FROM public.presentation_revisions));
DROP POLICY asset_object_delete ON storage.objects;
CREATE POLICY asset_object_delete ON storage.objects FOR DELETE TO authenticated USING(bucket_id='presenterhq-media' AND split_part(name,'/',1) IN(SELECT public.my_creator_organizations()::text) AND NOT public.media_is_pinned(name));
CREATE TABLE public.presentation_templates(id text PRIMARY KEY,name text NOT NULL,description text NOT NULL,presentation_type text NOT NULL,content jsonb NOT NULL DEFAULT '{}',schema_version integer NOT NULL DEFAULT 1);
GRANT SELECT ON public.presentation_templates TO authenticated; GRANT ALL ON public.presentation_templates TO service_role;
ALTER TABLE public.presentation_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY template_read ON public.presentation_templates FOR SELECT TO authenticated USING(true);
-- ===== 0004_studio_validation_and_asset_access.sql =====
CREATE INDEX chapter_tenant_parent ON public.presentation_chapters(organization_id,presentation_id);
CREATE INDEX membership_tenant_parent ON public.presentation_memberships(organization_id,presentation_id);
CREATE INDEX revision_tenant_parent ON public.presentation_revisions(organization_id,presentation_id);
CREATE INDEX presentation_current_parent ON public.presentations(id,published_revision_id);
CREATE TRIGGER presentation_metadata_version BEFORE UPDATE ON public.presentations FOR EACH ROW EXECUTE FUNCTION public.bump_presentation_version();
CREATE TRIGGER publication_validation BEFORE INSERT ON public.presentation_revisions FOR EACH ROW EXECUTE FUNCTION public.validate_publication_snapshot();
-- ===== 0005_record_publishing_user.sql =====
-- ===== 0006_optional_chapter_narration.sql =====
ALTER TABLE public.presentation_chapters ADD COLUMN narration jsonb NOT NULL DEFAULT '{}'::jsonb, ADD COLUMN signoff jsonb NOT NULL DEFAULT '{}'::jsonb;
-- ===== 0007_fix_narration_save_validation.sql =====

-- ===== Database functions (signatures only; SECURITY DEFINER where noted in the technical documentation) =====
-- public.accept_invitation(raw_token text) RETURNS uuid
-- public.accept_presentation_invitation(raw_token text) RETURNS uuid
-- public.authorized_presentation_asset(target uuid,asset uuid,historical_revision uuid DEFAULT NULL) RETURNS text
-- public.bump_presentation_version() RETURNS trigger
-- public.create_invitation(org_id uuid, email_address text, member_role text, target_workspace uuid DEFAULT NULL) RETURNS text
-- public.create_organization(org_name text) RETURNS uuid
-- public.create_profile() RETURNS trigger
-- public.invite_presentation_viewer(target uuid,email_address text) RETURNS text
-- public.media_is_pinned(asset_path text) RETURNS boolean
-- public.my_creator_organizations() RETURNS SETOF
-- public.my_editable_presentations() RETURNS SETOF
-- public.my_editable_workspaces() RETURNS SETOF
-- public.my_managed_organizations() RETURNS SETOF
-- public.my_organizations() RETURNS SETOF
-- public.my_viewable_presentations() RETURNS SETOF
-- public.my_workspaces() RETURNS SETOF
-- public.publish_presentation(target uuid,expected_version integer,visibility_setting text) RETURNS uuid
-- public.read_presentation_asset_paths(target uuid,assets uuid[],historical_revision uuid DEFAULT NULL) RETURNS jsonb
-- public.read_presentation_draft(target uuid) RETURNS jsonb
-- public.read_published_presentation(target uuid,historical_revision uuid DEFAULT NULL) RETURNS jsonb
-- public.remove_member(org_id uuid,member_id uuid) RETURNS void
-- public.revoke_presentation_viewer(membership uuid) RETURNS void
-- public.save_presentation_draft(target uuid,expected_version integer,document jsonb) RETURNS integer
-- public.unpublish_presentation(target uuid) RETURNS void
-- public.validate_presentation_document(doc jsonb) RETURNS void
-- public.validate_publication_snapshot() RETURNS trigger
