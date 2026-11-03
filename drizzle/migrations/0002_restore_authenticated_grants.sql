GRANT SELECT, INSERT, DELETE ON public.posts, public.post_likes, public.post_comments, public.follows TO authenticated;
GRANT UPDATE (title, caption, telescope, camera, mount, exposure) ON public.posts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gear_items TO authenticated;
GRANT SELECT (id, username, display_name, bio, avatar_path, kind, created_at) ON public.profiles TO authenticated;
GRANT INSERT ON public.profiles TO authenticated;
GRANT UPDATE (display_name, bio, location, kind, avatar_path) ON public.profiles TO authenticated;
GRANT ALL ON public.posts, public.post_likes, public.post_comments, public.follows, public.gear_items, public.profiles TO service_role;
GRANT EXECUTE ON FUNCTION public.get_own_profile() TO authenticated;