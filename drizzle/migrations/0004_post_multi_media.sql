ALTER TABLE public.posts ADD COLUMN media_paths text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.posts ADD CONSTRAINT posts_media_paths_max CHECK (cardinality(media_paths) <= 5);
CREATE OR REPLACE FUNCTION public.validate_post_media_paths()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$
DECLARE p text;
BEGIN
  IF auth.uid() IS NULL THEN
    IF current_user IN ('postgres', 'service_role', 'supabase_admin') THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Authentication required';
  END IF;
  FOREACH p IN ARRAY NEW.media_paths LOOP
    IF p NOT LIKE auth.uid()::text || '/%' OR p LIKE '%..%' OR position(chr(92) in p) > 0 THEN
      RAISE EXCEPTION 'You can only use your own uploaded media';
    END IF;
  END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER validate_post_media_paths BEFORE INSERT OR UPDATE OF media_paths ON public.posts FOR EACH ROW EXECUTE FUNCTION public.validate_post_media_paths();
CREATE INDEX posts_media_paths_idx ON public.posts USING gin (media_paths);