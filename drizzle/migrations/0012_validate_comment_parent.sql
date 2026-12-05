CREATE OR REPLACE FUNCTION public.validate_comment_parent() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.parent_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.post_comments WHERE id = NEW.parent_id AND post_id = NEW.post_id) THEN
    RAISE EXCEPTION 'Resposta inválida.';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.validate_comment_parent() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS validate_comment_parent ON public.post_comments;
CREATE TRIGGER validate_comment_parent BEFORE INSERT OR UPDATE OF parent_id, post_id ON public.post_comments FOR EACH ROW EXECUTE FUNCTION public.validate_comment_parent();
REVOKE UPDATE (parent_id, post_id) ON public.post_comments FROM authenticated;