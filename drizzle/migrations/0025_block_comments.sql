ALTER TABLE public.presentation_feedback
  DROP CONSTRAINT presentation_feedback_kind_check,
  ADD CONSTRAINT presentation_feedback_kind_check CHECK (kind = ANY (ARRAY['general'::text, 'chapter'::text, 'clarification'::text, 'initiative'::text, 'block'::text]));

CREATE INDEX feedback_block ON public.presentation_feedback (presentation_id, revision_id, block_id);

CREATE FUNCTION public.submit_block_comment(target uuid, revision uuid, block uuid, message text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  p public.presentations;
  doc jsonb;
  b jsonb;
  c jsonb;
  result uuid;
BEGIN
  p := public.assert_current_viewer(target, revision);
  PERFORM public.consume_request_budget('feedback');
  IF message IS NULL OR length(trim(message)) NOT BETWEEN 1 AND 5000 THEN
    RAISE EXCEPTION 'Invalid comment';
  END IF;
  SELECT r.snapshot INTO doc FROM public.presentation_revisions r WHERE r.id = revision AND r.presentation_id = target;
  IF (doc->'branding'->'review'->>'blockComments') IS DISTINCT FROM 'true' THEN
    RAISE EXCEPTION 'Block comments are not enabled';
  END IF;
  IF block IS NOT NULL THEN
    SELECT x.item, ch.item INTO b, c
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(doc->'chapters') = 'array' THEN doc->'chapters' ELSE '[]'::jsonb END) ch(item)
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(ch.item->'blocks') = 'array' THEN ch.item->'blocks' ELSE '[]'::jsonb END) x(item)
    WHERE x.item->>'id' = block::text
    LIMIT 1;
  END IF;
  IF b IS NULL OR b->'hidden' = 'true'::jsonb OR c->'hidden' = 'true'::jsonb THEN
    RAISE EXCEPTION 'Unknown block';
  END IF;
  IF b->>'type' IN ('feedback', 'divider', 'spacer') THEN
    RAISE EXCEPTION 'Comments are not available on this block';
  END IF;
  INSERT INTO public.presentation_feedback (organization_id, presentation_id, revision_id, chapter_id, block_id, user_id, kind, body)
  VALUES (p.organization_id, target, revision, (c->>'id')::uuid, block, auth.uid(), 'block', trim(message))
  RETURNING id INTO result;
  RETURN result;
END
$$;

REVOKE ALL ON FUNCTION public.submit_block_comment(uuid, uuid, uuid, text) FROM public, anon;

GRANT EXECUTE ON FUNCTION public.submit_block_comment(uuid, uuid, uuid, text) TO authenticated, service_role;