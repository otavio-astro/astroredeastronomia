CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('like','comment','moon_phase')),
  message text NOT NULL DEFAULT '',
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_user_idx ON public.notifications(user_id, created_at DESC);
GRANT SELECT, DELETE ON public.notifications TO authenticated;
GRANT UPDATE (read) ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own notifications read" ON public.notifications FOR SELECT TO authenticated USING (user_id = public.current_profile_id());
CREATE POLICY "Own notifications update" ON public.notifications FOR UPDATE TO authenticated USING (user_id = public.current_profile_id()) WITH CHECK (user_id = public.current_profile_id());
CREATE POLICY "Own notifications delete" ON public.notifications FOR DELETE TO authenticated USING (user_id = public.current_profile_id());

CREATE OR REPLACE FUNCTION public.notify_post_interaction()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE owner uuid; actor_name text;
BEGIN
  SELECT p.user_id INTO owner FROM public.posts p WHERE p.id = NEW.post_id;
  IF owner IS NULL OR NEW.user_id IS NULL OR owner = NEW.user_id THEN RETURN NEW; END IF;
  SELECT pr.display_name INTO actor_name FROM public.profiles pr WHERE pr.id = NEW.user_id;
  INSERT INTO public.notifications(user_id, actor_id, post_id, type, message)
  VALUES (owner, NEW.user_id, NEW.post_id,
    CASE WHEN TG_TABLE_NAME = 'post_likes' THEN 'like' ELSE 'comment' END,
    CASE WHEN TG_TABLE_NAME = 'post_likes' THEN coalesce(actor_name,'Alguém') || ' deu uma estrela no seu post'
         ELSE coalesce(actor_name,'Alguém') || ' comentou: ' || left(NEW.text, 80) END);
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.notify_post_interaction() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER notify_on_like AFTER INSERT ON public.post_likes FOR EACH ROW EXECUTE FUNCTION public.notify_post_interaction();
CREATE TRIGGER notify_on_comment AFTER INSERT ON public.post_comments FOR EACH ROW EXECUTE FUNCTION public.notify_post_interaction();

ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;