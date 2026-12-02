CREATE INDEX invitations_org_workspace ON public.invitations(organization_id,workspace_id);
CREATE INDEX presentations_org_workspace ON public.presentations(organization_id,workspace_id);
CREATE INDEX workspace_members_org_user ON public.workspace_members(organization_id,user_id);