CREATE OR REPLACE FUNCTION public.delete_secondary_profile(profile_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Login necessário'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = profile_id AND owner_id = auth.uid()) THEN RAISE EXCEPTION 'Conta não encontrada.'; END IF;
  IF profile_id = auth.uid() THEN RAISE EXCEPTION 'A conta principal não pode ser apagada.'; END IF;
  IF profile_id = public.current_profile_id() THEN RAISE EXCEPTION 'Troque para outra conta antes de apagar esta.'; END IF;
  DELETE FROM public.notifications WHERE user_id = profile_id OR actor_id = profile_id OR post_id IN (SELECT id FROM public.posts WHERE user_id = profile_id);
  DELETE FROM public.post_likes WHERE user_id = profile_id OR post_id IN (SELECT id FROM public.posts WHERE user_id = profile_id);
  DELETE FROM public.post_comments WHERE user_id = profile_id OR post_id IN (SELECT id FROM public.posts WHERE user_id = profile_id);
  DELETE FROM public.posts WHERE user_id = profile_id;
  DELETE FROM public.gear_items WHERE user_id = profile_id;
  DELETE FROM public.follows WHERE follower_id = profile_id OR following_id = profile_id;
  DELETE FROM public.messages WHERE sender_id = profile_id OR recipient_id = profile_id;
  DELETE FROM public.profiles WHERE id = profile_id;
END $$;
REVOKE ALL ON FUNCTION public.delete_secondary_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_secondary_profile(uuid) TO authenticated;