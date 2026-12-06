REVOKE INSERT ON public.posts FROM authenticated;
GRANT INSERT (id, user_id, username, author_name, image_path, title, caption, telescope, camera, mount, exposure, media_paths, has_specs) ON public.posts TO authenticated;
REVOKE UPDATE (likes_base) ON public.posts FROM authenticated;