ALTER TABLE public.posts
  ADD COLUMN repost_of_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,
  ADD COLUMN repost_author_username text,
  ADD CONSTRAINT posts_repost_metadata_check CHECK (
    (repost_of_id IS NULL AND repost_author_username IS NULL)
    OR (repost_of_id IS NOT NULL AND repost_author_username IS NOT NULL)
  ),
  ADD CONSTRAINT posts_repost_media_check CHECK (
    repost_of_id IS NULL OR cardinality(media_paths) = 0
  );

GRANT INSERT (repost_of_id, repost_author_username) ON public.posts TO authenticated;

CREATE OR REPLACE FUNCTION public.validate_media_ownership()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    IF current_user IN ('postgres', 'service_role', 'supabase_admin') THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF TG_TABLE_NAME = 'posts' THEN
    IF NEW.user_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'You can only publish posts from your account';
    END IF;
    IF NEW.repost_of_id IS NOT NULL THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.posts source
        WHERE source.id = NEW.repost_of_id AND source.image_path = NEW.image_path
      ) THEN
        RAISE EXCEPTION 'Reposts must reference the original post media';
      END IF;
    ELSIF NEW.image_path NOT LIKE auth.uid()::text || '/%'
      OR NEW.image_path LIKE '%..%'
      OR position(chr(92) in NEW.image_path) > 0 THEN
      RAISE EXCEPTION 'You can only use your own uploaded photos';
    END IF;
    IF TG_OP = 'INSERT' THEN
      SELECT username, display_name INTO NEW.username, NEW.author_name
      FROM public.profiles WHERE id = auth.uid();
    END IF;
  ELSE
    IF NEW.avatar_path IS NOT NULL
      AND (NEW.avatar_path NOT LIKE auth.uid()::text || '/%' OR NEW.avatar_path LIKE '%..%' OR position(chr(92) in NEW.avatar_path) > 0) THEN
      RAISE EXCEPTION 'You can only use your own uploaded avatar';
    END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.validate_repost_attribution()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$
DECLARE
  original_username text;
  original_image_path text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.repost_of_id IS DISTINCT FROM NEW.repost_of_id
      OR OLD.repost_author_username IS DISTINCT FROM NEW.repost_author_username THEN
      RAISE EXCEPTION 'Repost attribution cannot be changed';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.repost_of_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT username, image_path INTO original_username, original_image_path
  FROM public.posts WHERE id = NEW.repost_of_id;
  IF NOT FOUND
    OR NEW.repost_author_username IS DISTINCT FROM original_username
    OR NEW.image_path IS DISTINCT FROM original_image_path
    OR cardinality(NEW.media_paths) <> 0 THEN
    RAISE EXCEPTION 'Invalid repost attribution';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER validate_repost_attribution
  BEFORE INSERT OR UPDATE OF repost_of_id, repost_author_username ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.validate_repost_attribution();
