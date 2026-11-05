ALTER TABLE public.profiles ADD COLUMN owner_id uuid;
UPDATE public.profiles SET owner_id = id WHERE owner_id IS NULL;
ALTER TABLE public.profiles DROP CONSTRAINT profiles_id_fkey;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX profiles_owner_idx ON public.profiles(owner_id);
CREATE TABLE public.account_settings (owner_id uuid PRIMARY KEY, active_profile_id uuid NOT NULL REFERENCES public.profiles(id));
GRANT SELECT ON public.account_settings TO authenticated;
GRANT ALL ON public.account_settings TO service_role;
ALTER TABLE public.account_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own account settings" ON public.account_settings FOR SELECT TO authenticated USING (owner_id = auth.uid());
INSERT INTO public.account_settings(owner_id, active_profile_id) SELECT owner_id, id FROM public.profiles;
CREATE OR REPLACE FUNCTION public.current_profile_id() RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT p.id FROM public.account_settings s JOIN public.profiles p ON p.id = s.active_profile_id AND p.owner_id = s.owner_id WHERE s.owner_id = auth.uid() $$;
REVOKE ALL ON FUNCTION public.current_profile_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_profile_id() TO authenticated;
CREATE OR REPLACE FUNCTION public.owns_profile(profile_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id = profile_id AND owner_id = auth.uid()) $$;
REVOKE ALL ON FUNCTION public.owns_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owns_profile(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.enforce_profile_limit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN
 IF NEW.owner_id IS NULL THEN NEW.owner_id := auth.uid(); END IF;
 IF NEW.owner_id IS NULL THEN RAISE EXCEPTION 'Login necessário'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.owner_id::text, 0));
 IF (SELECT count(*) FROM public.profiles WHERE owner_id = NEW.owner_id) >= 3 THEN RAISE EXCEPTION 'Este e-mail já tem 3 contas.'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER enforce_profile_limit BEFORE INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_limit();
REVOKE INSERT ON public.profiles FROM authenticated;
REVOKE INSERT (id, username, display_name, bio, location, avatar_path, kind) ON public.profiles FROM authenticated;
CREATE OR REPLACE FUNCTION public.list_own_profiles() RETURNS TABLE (id uuid, username text, display_name text, bio text, location text, avatar_path text, kind text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT p.id,p.username,p.display_name,p.bio,p.location,p.avatar_path,p.kind FROM public.profiles p WHERE p.owner_id = auth.uid() ORDER BY p.created_at,p.id $$;
REVOKE ALL ON FUNCTION public.list_own_profiles() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_own_profiles() TO authenticated;
CREATE OR REPLACE FUNCTION public.get_own_profile() RETURNS TABLE (id uuid, username text, display_name text, bio text, location text, avatar_path text, kind text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT p.id,p.username,p.display_name,p.bio,p.location,p.avatar_path,p.kind FROM public.profiles p WHERE p.id = public.current_profile_id() AND p.owner_id = auth.uid() $$;
CREATE OR REPLACE FUNCTION public.switch_profile(profile_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN
 IF auth.uid() IS NULL OR NOT public.owns_profile(profile_id) THEN RAISE EXCEPTION 'Conta não pertence a este login'; END IF;
 INSERT INTO public.account_settings(owner_id, active_profile_id) VALUES(auth.uid(),profile_id) ON CONFLICT(owner_id) DO UPDATE SET active_profile_id = EXCLUDED.active_profile_id;
END $$;
REVOKE ALL ON FUNCTION public.switch_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.switch_profile(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.create_secondary_profile(new_username text, new_display_name text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ DECLARE profile_id uuid := gen_random_uuid(); BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Login necessário'; END IF;
 IF new_username IS NULL OR new_display_name IS NULL OR new_username !~ '^[a-z0-9._-]{3,40}$' OR char_length(trim(new_display_name)) NOT BETWEEN 1 AND 80 THEN RAISE EXCEPTION 'Preencha um nome e um usuário válido (3 a 40 caracteres).'; END IF;
 INSERT INTO public.profiles(id,owner_id,username,display_name) VALUES(profile_id,auth.uid(),new_username,trim(new_display_name));
 RETURN profile_id;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'Este nome de usuário já está em uso.';
END $$;
REVOKE ALL ON FUNCTION public.create_secondary_profile(text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_secondary_profile(text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN
 INSERT INTO public.profiles(id,owner_id,username,display_name) VALUES(NEW.id,NEW.id,COALESCE(NEW.raw_user_meta_data->>'username','astro_' || substr(NEW.id::text,1,8)),COALESCE(NEW.raw_user_meta_data->>'display_name',NEW.raw_user_meta_data->>'username','Astrônomo'));
 INSERT INTO public.account_settings(owner_id,active_profile_id) VALUES(NEW.id,NEW.id);
 RETURN NEW;
END $$;
ALTER POLICY "Users insert own profile" ON public.profiles WITH CHECK (false);
ALTER POLICY "Users update own profile" ON public.profiles USING (id = public.current_profile_id()) WITH CHECK (id = public.current_profile_id());
ALTER POLICY "Users insert own gear" ON public.gear_items WITH CHECK (user_id = public.current_profile_id());
ALTER POLICY "Users update own gear" ON public.gear_items USING (user_id = public.current_profile_id()) WITH CHECK (user_id = public.current_profile_id());
ALTER POLICY "Users delete own gear" ON public.gear_items USING (user_id = public.current_profile_id());
ALTER POLICY "Users insert own posts" ON public.posts WITH CHECK (user_id = public.current_profile_id());
ALTER POLICY "Users update own posts" ON public.posts USING (user_id = public.current_profile_id()) WITH CHECK (user_id = public.current_profile_id());
ALTER POLICY "Users delete own posts" ON public.posts USING (user_id = public.current_profile_id());
ALTER POLICY "Users like" ON public.post_likes WITH CHECK (user_id = public.current_profile_id());
ALTER POLICY "Users unlike" ON public.post_likes USING (user_id = public.current_profile_id());
ALTER POLICY "Users comment" ON public.post_comments WITH CHECK (user_id = public.current_profile_id());
ALTER POLICY "Users delete own comments" ON public.post_comments USING (user_id = public.current_profile_id());
ALTER POLICY "Users follow" ON public.follows WITH CHECK (follower_id = public.current_profile_id());
ALTER POLICY "Users unfollow" ON public.follows USING (follower_id = public.current_profile_id());
ALTER POLICY "Participants read messages" ON public.messages USING (sender_id = public.current_profile_id() OR recipient_id = public.current_profile_id());
ALTER POLICY "Send only to observed profiles" ON public.messages WITH CHECK (sender_id = public.current_profile_id() AND EXISTS(SELECT 1 FROM public.follows f WHERE f.follower_id = public.current_profile_id() AND f.following_id = recipient_id));
CREATE OR REPLACE FUNCTION public.validate_media_ownership() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ DECLARE me uuid := public.current_profile_id(); BEGIN
 IF auth.uid() IS NULL THEN
  IF current_user IN ('postgres','service_role','supabase_admin') THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'Authentication required';
 END IF;
 IF TG_TABLE_NAME = 'posts' THEN
  IF NEW.user_id IS DISTINCT FROM me OR NEW.image_path NOT LIKE me::text || '/%' OR NEW.image_path LIKE '%..%' OR position(chr(92) in NEW.image_path) > 0 THEN RAISE EXCEPTION 'Você só pode usar fotos desta conta.'; END IF;
  IF TG_OP = 'INSERT' THEN SELECT username,display_name INTO NEW.username,NEW.author_name FROM public.profiles WHERE id = me; END IF;
 ELSE
  IF NEW.avatar_path IS NOT NULL AND (NEW.id IS DISTINCT FROM me OR NEW.avatar_path NOT LIKE me::text || '/%' OR NEW.avatar_path LIKE '%..%' OR position(chr(92) in NEW.avatar_path) > 0) THEN RAISE EXCEPTION 'Você só pode usar fotos desta conta.'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.validate_post_media_paths() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ DECLARE p text; me uuid := public.current_profile_id(); BEGIN
 IF auth.uid() IS NULL THEN
  IF current_user IN ('postgres','service_role','supabase_admin') THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'Authentication required';
 END IF;
 FOREACH p IN ARRAY NEW.media_paths LOOP
  IF me IS NULL OR p NOT LIKE me::text || '/%' OR p LIKE '%..%' OR position(chr(92) in p) > 0 THEN RAISE EXCEPTION 'Você só pode usar fotos desta conta.'; END IF;
 END LOOP;
 RETURN NEW;
END $$;
ALTER POLICY "Users upload own post images" ON storage.objects WITH CHECK (bucket_id IN ('posts','avatars') AND (storage.foldername(name))[1] = public.current_profile_id()::text);
ALTER POLICY "Users update own files" ON storage.objects USING (bucket_id IN ('posts','avatars') AND (storage.foldername(name))[1] = public.current_profile_id()::text) WITH CHECK (bucket_id IN ('posts','avatars') AND (storage.foldername(name))[1] = public.current_profile_id()::text);
ALTER POLICY "Users delete own files" ON storage.objects USING (bucket_id IN ('posts','avatars') AND (storage.foldername(name))[1] = public.current_profile_id()::text);
ALTER POLICY "Authenticated read files" ON storage.objects USING (bucket_id IN ('posts','avatars') AND (storage.foldername(name))[1] = public.current_profile_id()::text);