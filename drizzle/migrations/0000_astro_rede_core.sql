-- Profiles (one per auth user)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  avatar_path TEXT,
  kind TEXT,
  base_followers INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profiles are public" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, username, display_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', 'astro_' || substr(NEW.id::text, 1, 8)),
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'username', 'Astrônomo')
  );
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Gear garage
CREATE TABLE public.gear_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.gear_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.gear_items TO authenticated;
GRANT ALL ON public.gear_items TO service_role;
ALTER TABLE public.gear_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Gear is public" ON public.gear_items FOR SELECT USING (true);
CREATE POLICY "Users insert own gear" ON public.gear_items FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own gear" ON public.gear_items FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own gear" ON public.gear_items FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Posts
CREATE TABLE public.posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  username TEXT NOT NULL,
  author_name TEXT NOT NULL,
  image_path TEXT NOT NULL,
  title TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  telescope TEXT NOT NULL DEFAULT '—',
  camera TEXT NOT NULL DEFAULT '—',
  mount TEXT NOT NULL DEFAULT '—',
  exposure TEXT NOT NULL DEFAULT '—',
  likes_base INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.posts TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.posts TO authenticated;
GRANT ALL ON public.posts TO service_role;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Posts are public" ON public.posts FOR SELECT USING (true);
CREATE POLICY "Users insert own posts" ON public.posts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own posts" ON public.posts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own posts" ON public.posts FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Likes (stars)
CREATE TABLE public.post_likes (
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
GRANT SELECT ON public.post_likes TO anon;
GRANT SELECT, INSERT, DELETE ON public.post_likes TO authenticated;
GRANT ALL ON public.post_likes TO service_role;
ALTER TABLE public.post_likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Likes are public" ON public.post_likes FOR SELECT USING (true);
CREATE POLICY "Users like" ON public.post_likes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users unlike" ON public.post_likes FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Comments
CREATE TABLE public.post_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  username TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.post_comments TO anon;
GRANT SELECT, INSERT, DELETE ON public.post_comments TO authenticated;
GRANT ALL ON public.post_comments TO service_role;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Comments are public" ON public.post_comments FOR SELECT USING (true);
CREATE POLICY "Users comment" ON public.post_comments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own comments" ON public.post_comments FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- Follows (Observar Astrônomo)
CREATE TABLE public.follows (
  follower_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id <> following_id)
);
GRANT SELECT ON public.follows TO anon;
GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated;
GRANT ALL ON public.follows TO service_role;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Follows are public" ON public.follows FOR SELECT USING (true);
CREATE POLICY "Users follow" ON public.follows FOR INSERT TO authenticated WITH CHECK (auth.uid() = follower_id);
CREATE POLICY "Users unfollow" ON public.follows FOR DELETE TO authenticated USING (auth.uid() = follower_id);

-- Storage policies: authenticated users manage files in their own folder
CREATE POLICY "Users upload own post images" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('posts', 'avatars') AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users update own files" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id IN ('posts', 'avatars') AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Users delete own files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id IN ('posts', 'avatars') AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Authenticated read files" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('posts', 'avatars'));

-- Seed posts (demo community content)
INSERT INTO public.posts (username, author_name, image_path, title, caption, telescope, camera, mount, exposure, likes_base, created_at) VALUES
  ('deepfield.rafa', 'Rafael Nunes', 'seed/andromeda.jpg', 'M31 · Galáxia de Andrômeda', '12 horas integradas em 3 noites. As faixas de poeira finalmente apareceram!', 'Takahashi FSQ-106', 'QHY268M', '10Micron GM1000', '144 × 300s (12h)', 1284, now() - interval '2 hours'),
  ('otavio.ceu', 'Otávio Gonçalves', 'seed/orion.jpg', 'M42 · Nebulosa de Órion', 'HDR combinando 30s e 180s para preservar o Trapézio.', 'Esprit 100ED', 'ASI2600MC Pro', 'EQ6-R Pro', '60 × 180s + 40 × 30s', 932, now() - interval '5 hours'),
  ('luna.lab', 'Marina Luz', 'seed/moon.jpg', 'Terminador lunar · Mare Imbrium', 'Melhor seeing do ano. Stack dos 15% melhores frames de 8000.', 'EdgeHD 9.25', 'ASI462MC', 'iOptron CEM40', '8000 frames · 4ms', 611, now() - interval '1 day'),
  ('deepfield.rafa', 'Rafael Nunes', 'seed/milkyway.jpg', 'Núcleo da Via Láctea', 'Rastreamento com star tracker sobre o deserto.', 'Sigma 14mm f/1.8', 'Sony A7 III (mod)', 'Star Adventurer GTi', '20 × 120s · ISO 800', 2050, now() - interval '2 days');

INSERT INTO public.post_comments (post_id, username, text, created_at)
  SELECT id, 'luna.lab', 'Que nitidez nos braços! 🤩', now() - interval '1 hour' FROM public.posts WHERE title = 'M31 · Galáxia de Andrômeda';
INSERT INTO public.post_comments (post_id, username, text, created_at)
  SELECT id, 'deepfield.rafa', 'Cores perfeitas, bem natural.', now() - interval '3 hours' FROM public.posts WHERE title = 'M42 · Nebulosa de Órion';
INSERT INTO public.post_comments (post_id, username, text, created_at)
  SELECT id, 'otavio.ceu', 'Esse céu do Atacama é surreal.', now() - interval '1 day' FROM public.posts WHERE title = 'Núcleo da Via Láctea';