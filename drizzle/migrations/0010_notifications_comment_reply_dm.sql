DELETE FROM public.notifications WHERE type <> 'comment';
DO $$ DECLARE c record; BEGIN
  FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='public.notifications'::regclass AND contype='c' LOOP
    EXECUTE format('ALTER TABLE public.notifications DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check CHECK (type IN ('comment','reply','direct_message'));
ALTER TABLE public.post_comments ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES public.post_comments(id) ON DELETE CASCADE;
DROP TRIGGER IF EXISTS notify_on_like ON public.post_likes;

CREATE OR REPLACE FUNCTION public.notify_post_interaction()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE owner uuid; parent_author uuid; actor text;
BEGIN
  IF TG_TABLE_NAME <> 'post_comments' OR NEW.user_id IS NULL THEN RETURN NEW; END IF;
  SELECT username INTO actor FROM public.profiles WHERE id = NEW.user_id;
  IF NEW.parent_id IS NOT NULL THEN
    SELECT user_id INTO parent_author FROM public.post_comments WHERE id = NEW.parent_id;
    IF parent_author IS NOT NULL AND parent_author <> NEW.user_id THEN
      INSERT INTO public.notifications(user_id, actor_id, post_id, type, message)
      VALUES (parent_author, NEW.user_id, NEW.post_id, 'reply', '@' || coalesce(actor,'alguém') || ' respondeu seu comentário');
    END IF;
  END IF;
  SELECT user_id INTO owner FROM public.posts WHERE id = NEW.post_id;
  IF owner IS NOT NULL AND owner <> NEW.user_id AND owner IS DISTINCT FROM parent_author THEN
    INSERT INTO public.notifications(user_id, actor_id, post_id, type, message)
    VALUES (owner, NEW.user_id, NEW.post_id, 'comment', '@' || coalesce(actor,'alguém') || ' comentou no seu post');
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.notify_direct_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE actor text;
BEGIN
  IF NEW.sender_id = NEW.recipient_id THEN RETURN NEW; END IF;
  SELECT username INTO actor FROM public.profiles WHERE id = NEW.sender_id;
  INSERT INTO public.notifications(user_id, actor_id, type, message)
  VALUES (NEW.recipient_id, NEW.sender_id, 'direct_message', '@' || coalesce(actor,'alguém') || ' enviou uma mensagem');
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.notify_direct_message() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS notify_on_message ON public.messages;
CREATE TRIGGER notify_on_message AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.notify_direct_message();