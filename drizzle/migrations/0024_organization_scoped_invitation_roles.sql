ALTER TABLE public.user_roles DROP CONSTRAINT user_roles_role_check;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_role_check CHECK (role IN ('owner','admin','creator','presenter','viewer','member'));

CREATE FUNCTION public.my_org_wide_organizations() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT organization_id FROM public.user_roles WHERE user_id = (SELECT auth.uid()) AND role IN ('creator','presenter','viewer')
$$;
REVOKE ALL ON FUNCTION public.my_org_wide_organizations() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_org_wide_organizations() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.my_workspaces() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT workspace_id FROM public.workspace_members WHERE user_id = (SELECT auth.uid())
  UNION SELECT id FROM public.workspaces WHERE organization_id IN (SELECT public.my_managed_organizations())
  UNION SELECT id FROM public.workspaces WHERE organization_id IN (SELECT public.my_org_wide_organizations())
$$;

CREATE OR REPLACE FUNCTION public.my_editable_workspaces() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT workspace_id FROM public.workspace_members WHERE user_id = (SELECT auth.uid()) AND role = 'editor'
  UNION SELECT id FROM public.workspaces WHERE organization_id IN (SELECT public.my_managed_organizations())
  UNION SELECT id FROM public.workspaces WHERE organization_id IN (SELECT organization_id FROM public.user_roles WHERE user_id = (SELECT auth.uid()) AND role = 'creator')
$$;

ALTER POLICY workspace_read ON public.workspaces USING (
  organization_id IN (SELECT public.my_managed_organizations())
  OR id IN (SELECT workspace_id FROM public.workspace_members WHERE user_id = (SELECT auth.uid()))
  OR organization_id IN (SELECT public.my_org_wide_organizations())
);

CREATE OR REPLACE FUNCTION public.accept_invitation(raw_token text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inv public.invitations; confirmed_email text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  SELECT email INTO confirmed_email FROM auth.users WHERE id=auth.uid() AND email_confirmed_at IS NOT NULL;
  SELECT * INTO inv FROM public.invitations WHERE token_hash=encode(sha256(convert_to(raw_token,'UTF8')),'hex') FOR UPDATE;
  IF inv.id IS NULL OR inv.expires_at<=now() OR inv.revoked_at IS NOT NULL OR inv.accepted_at IS NOT NULL THEN RAISE EXCEPTION 'Invitation expired or unavailable'; END IF;
  IF confirmed_email IS NULL OR lower(confirmed_email)<>inv.invited_email THEN RAISE EXCEPTION 'Sign in with the invited email address'; END IF;
  INSERT INTO public.user_roles(user_id,organization_id,role)
  VALUES(auth.uid(),inv.organization_id,CASE WHEN inv.workspace_id IS NULL THEN inv.assigned_role ELSE 'member' END)
  ON CONFLICT(organization_id,user_id) DO UPDATE SET role=EXCLUDED.role
  WHERE public.user_roles.role <> 'owner'
    AND array_position(ARRAY['member','viewer','presenter','creator','admin','owner']::text[], EXCLUDED.role)
      > array_position(ARRAY['member','viewer','presenter','creator','admin','owner']::text[], public.user_roles.role);
  IF inv.workspace_id IS NOT NULL THEN
    INSERT INTO public.workspace_members(organization_id,workspace_id,user_id,role)
    VALUES(inv.organization_id,inv.workspace_id,auth.uid(),CASE WHEN inv.assigned_role='creator' THEN 'editor' ELSE inv.assigned_role END)
    ON CONFLICT(workspace_id,user_id) DO UPDATE SET role=EXCLUDED.role
    WHERE array_position(ARRAY['viewer','presenter','editor']::text[], EXCLUDED.role)
      > array_position(ARRAY['viewer','presenter','editor']::text[], public.workspace_members.role);
  END IF;
  UPDATE public.invitations SET accepted_at=now() WHERE id=inv.id;
  INSERT INTO public.audit_logs(organization_id,user_id,action,resource_id) VALUES(inv.organization_id,auth.uid(),'invitation.accepted',inv.id);
  RETURN inv.organization_id;
END
$$;

UPDATE public.user_roles SET role = 'member' WHERE role = 'viewer' AND EXISTS (
  SELECT 1 FROM public.workspace_members WHERE workspace_members.organization_id = user_roles.organization_id AND workspace_members.user_id = user_roles.user_id
);