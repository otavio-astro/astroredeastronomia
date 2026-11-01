REVOKE ALL ON public.profiles, public.posts, public.gear_items, public.post_likes, public.post_comments, public.follows FROM anon;
ALTER POLICY "Profiles are public" ON public.profiles TO authenticated USING (auth.uid() IS NOT NULL);
ALTER POLICY "Posts are public" ON public.posts TO authenticated USING (auth.uid() IS NOT NULL);
ALTER POLICY "Gear is public" ON public.gear_items TO authenticated USING (auth.uid() IS NOT NULL);
ALTER POLICY "Likes are public" ON public.post_likes TO authenticated USING (auth.uid() IS NOT NULL);
ALTER POLICY "Comments are public" ON public.post_comments TO authenticated USING (auth.uid() IS NOT NULL);
ALTER POLICY "Follows are public" ON public.follows TO authenticated USING (auth.uid() IS NOT NULL);
REVOKE SELECT, INSERT, UPDATE, DELETE ON public.profiles FROM authenticated;
GRANT SELECT (id, username, display_name, bio, avatar_path, kind) ON public.profiles TO authenticated;
GRANT UPDATE (display_name, bio, location, kind, avatar_path) ON public.profiles TO authenticated;
REVOKE INSERT, UPDATE ON public.posts FROM authenticated;
GRANT INSERT (user_id, username, author_name, image_path, title, caption, telescope, camera, mount, exposure) ON public.posts TO authenticated;
GRANT UPDATE (title, caption, telescope, camera, mount, exposure) ON public.posts TO authenticated;
COMMENT ON COLUMN public.profiles.base_followers IS 'DEPRECATED: follower counts use actual follows only; never user editable';
CREATE OR REPLACE FUNCTION public.get_own_profile()
RETURNS TABLE (id uuid, username text, display_name text, bio text, location text, avatar_path text, kind text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT p.id, p.username, p.display_name, p.bio, p.location, p.avatar_path, p.kind FROM public.profiles p WHERE p.id = auth.uid() $$;
REVOKE ALL ON FUNCTION public.get_own_profile() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_own_profile() TO authenticated;
CREATE OR REPLACE FUNCTION public.validate_media_ownership()
RETURNS trigger LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    IF current_user IN ('postgres', 'service_role', 'supabase_admin') THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF TG_TABLE_NAME = 'posts' THEN
    IF NEW.user_id IS DISTINCT FROM auth.uid() OR NEW.image_path NOT LIKE auth.uid()::text || '/%' OR NEW.image_path LIKE '%..%' OR position(chr(92) in NEW.image_path) > 0 THEN
      RAISE EXCEPTION 'You can only use your own uploaded photos';
    END IF;
    IF TG_OP = 'INSERT' THEN
      SELECT username, display_name INTO NEW.username, NEW.author_name FROM public.profiles WHERE id = auth.uid();
    END IF;
  ELSE
    IF NEW.avatar_path IS NOT NULL AND (NEW.avatar_path NOT LIKE auth.uid()::text || '/%' OR NEW.avatar_path LIKE '%..%' OR position(chr(92) in NEW.avatar_path) > 0) THEN
      RAISE EXCEPTION 'You can only use your own uploaded avatar';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER validate_post_media BEFORE INSERT OR UPDATE OF image_path, user_id ON public.posts FOR EACH ROW EXECUTE FUNCTION public.validate_media_ownership();
CREATE TRIGGER validate_avatar_media BEFORE INSERT OR UPDATE OF avatar_path ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.validate_media_ownership();
ALTER POLICY "Authenticated read files" ON storage.objects USING (bucket_id IN ('posts', 'avatars') AND (storage.foldername(name))[1] = auth.uid()::text);
ALTER POLICY "Users update own files" ON storage.objects WITH CHECK (bucket_id IN ('posts', 'avatars') AND (storage.foldername(name))[1] = auth.uid()::text);