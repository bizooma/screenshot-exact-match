CREATE FUNCTION public.match_production_media(org uuid, file_names text[]) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb:='[]'::jsonb; p record; doc jsonb; m jsonb; u jsonb; names text[]; locs jsonb; path text[]; ci int; bi int; cur text; ctitle text;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Not authorized'; END IF;
 IF file_names IS NULL OR cardinality(file_names)>200 THEN RAISE EXCEPTION 'Provide up to 200 file names'; END IF;
 SELECT coalesce(array_agg(DISTINCT lower(btrim(x))),ARRAY[]::text[]) INTO names FROM unnest(file_names) x WHERE length(btrim(x)) BETWEEN 1 AND 200;
 IF cardinality(names)=0 THEN RETURN result; END IF;
 FOR p IN SELECT pr.id,pr.title,pr.production_metadata AS meta FROM public.presentations pr WHERE pr.organization_id=org AND pr.id IN (SELECT public.my_editable_presentations()) AND jsonb_typeof(pr.production_metadata->'media')='array' LOOP
  doc:=NULL;
  FOR m IN SELECT value FROM jsonb_array_elements(p.meta->'media') WHERE coalesce(value->>'fileName','')<>'' AND lower(btrim(value->>'fileName'))=ANY(names) LOOP
   IF doc IS NULL THEN doc:=(public.read_presentation_draft(p.id))->'document'; END IF;
   locs:='[]'::jsonb;
   FOR u IN SELECT value FROM jsonb_array_elements(coalesce(p.meta->'usages','[]'::jsonb)) WHERE value->>'mediaKey'=m->>'key' LOOP
    ci:=NULL;bi:=NULL;cur:=NULL;ctitle:=NULL;
    SELECT array_agg(x) INTO path FROM jsonb_array_elements_text(u->'propertyPath') x;
    IF u->>'chapterId' IS NOT NULL THEN
     SELECT ord::int-1,item->>'title' INTO ci,ctitle FROM jsonb_array_elements(doc->'chapters') WITH ORDINALITY c(item,ord) WHERE item->>'id'=u->>'chapterId';
     IF ci IS NULL THEN CONTINUE; END IF;
     IF u->>'blockId' IS NOT NULL THEN
      SELECT ord::int-1 INTO bi FROM jsonb_array_elements(doc->'chapters'->ci->'blocks') WITH ORDINALITY b(item,ord) WHERE item->>'id'=u->>'blockId';
      IF bi IS NULL THEN CONTINUE; END IF;
      path:=ARRAY['chapters',ci::text,'blocks',bi::text]||path;
     ELSE path:=ARRAY['chapters',ci::text]||path; END IF;
    END IF;
    cur:=doc#>>path;
    locs:=locs||jsonb_build_array(jsonb_build_object('chapterId',u->>'chapterId','chapterNumber',CASE WHEN ci IS NULL THEN NULL ELSE ci+1 END,'chapterTitle',ctitle,'blockId',u->>'blockId','propertyPath',u->'propertyPath','currentAssetId',cur));
   END LOOP;
   result:=result||jsonb_build_array(jsonb_build_object('fileName',lower(btrim(m->>'fileName')),'presentationId',p.id,'presentationTitle',p.title,'mediaKey',m->>'key','kind',m->>'kind','description',coalesce(m->>'description',''),'required',coalesce((m->>'required')::boolean,true),'locations',locs));
  END LOOP;
 END LOOP;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.match_production_media(uuid,text[]) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.match_production_media(uuid,text[]) TO authenticated;