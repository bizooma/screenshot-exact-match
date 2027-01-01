ALTER TABLE public.media_assets ADD COLUMN workspace_id uuid NULL;
ALTER TABLE public.media_assets ADD CONSTRAINT media_assets_workspace_fkey FOREIGN KEY (organization_id, workspace_id) REFERENCES public.workspaces(organization_id, id) ON DELETE SET NULL (workspace_id);
ALTER TABLE public.media_assets ADD CONSTRAINT media_assets_workspace_path_check CHECK (workspace_id IS NULL OR (split_part(storage_path, '/', 2) = 'w' AND split_part(storage_path, '/', 3) = workspace_id::text));
CREATE INDEX media_assets_workspace_created_at_idx ON public.media_assets(workspace_id, created_at DESC);

CREATE FUNCTION public.can_edit_workspace_media_path(object_name text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT split_part(object_name, '/', 2) = 'w' AND EXISTS (
    SELECT 1 FROM public.workspaces w
    WHERE w.id::text = split_part(object_name, '/', 3)
      AND w.organization_id::text = split_part(object_name, '/', 1)
      AND w.id IN (SELECT public.my_editable_workspaces())
  );
$$;
REVOKE ALL ON FUNCTION public.can_edit_workspace_media_path(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_edit_workspace_media_path(text) TO authenticated, service_role;

DROP POLICY media_read ON public.media_assets;
CREATE POLICY media_read ON public.media_assets FOR SELECT TO authenticated USING (organization_id IN (SELECT public.my_creator_organizations()) OR workspace_id IN (SELECT public.my_editable_workspaces()));
DROP POLICY media_insert ON public.media_assets;
CREATE POLICY media_insert ON public.media_assets FOR INSERT TO authenticated WITH CHECK (uploaded_by = (SELECT auth.uid()) AND ((workspace_id IS NULL AND organization_id IN (SELECT public.my_creator_organizations())) OR (workspace_id IS NOT NULL AND workspace_id IN (SELECT public.my_editable_workspaces()))));
DROP POLICY media_delete ON public.media_assets;
CREATE POLICY media_delete ON public.media_assets FOR DELETE TO authenticated USING (organization_id IN (SELECT public.my_creator_organizations()) OR workspace_id IN (SELECT public.my_editable_workspaces()));

DROP POLICY asset_object_read ON storage.objects;
CREATE POLICY asset_object_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'presenterhq-media' AND (split_part(name, '/', 1) IN (SELECT public.my_creator_organizations()::text) OR public.can_edit_workspace_media_path(name)));
DROP POLICY asset_object_insert ON storage.objects;
CREATE POLICY asset_object_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'presenterhq-media' AND (split_part(name, '/', 1) IN (SELECT public.my_creator_organizations()::text) OR public.can_edit_workspace_media_path(name)));
DROP POLICY asset_object_delete ON storage.objects;
CREATE POLICY asset_object_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'presenterhq-media' AND (split_part(name, '/', 1) IN (SELECT public.my_creator_organizations()::text) OR public.can_edit_workspace_media_path(name)) AND NOT public.media_is_pinned(name));

CREATE FUNCTION public.read_draft_asset_paths(target uuid, assets uuid[]) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  p public.presentations;
  doc jsonb;
  paths jsonb;
BEGIN
  IF auth.uid() IS NULL OR target NOT IN (SELECT public.my_editable_presentations()) OR target IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF cardinality(assets) > 100 THEN
    RAISE EXCEPTION 'Too many assets';
  END IF;
  SELECT * INTO p FROM public.presentations WHERE id = target;
  doc := (public.read_presentation_draft(target))->'document';
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'path', a.storage_path)), '[]'::jsonb)
  INTO paths
  FROM public.media_assets a
  WHERE a.id = ANY(assets)
    AND a.organization_id = p.organization_id
    AND (
      a.id::text IN (
        SELECT lower(m[1]) FROM regexp_matches(doc::text, '"(?:assetId|posterAssetId|captionsAssetId|audioAssetId|backgroundAssetId|thumbnailAssetId|coverAssetId|logoAssetId)"\s*:\s*"([0-9a-fA-F-]{36})"', 'g') m
      )
      OR a.organization_id IN (SELECT public.my_creator_organizations())
      OR a.workspace_id IN (SELECT public.my_editable_workspaces())
    );
  RETURN paths;
END;
$$;
REVOKE ALL ON FUNCTION public.read_draft_asset_paths(uuid, uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.read_draft_asset_paths(uuid, uuid[]) TO authenticated, service_role;