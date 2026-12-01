CREATE OR REPLACE FUNCTION public.notify_post_interaction()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE owner uuid; actor_name text; body text;
BEGIN
  SELECT p.user_id INTO owner FROM public.posts p WHERE p.id = NEW.post_id;
  IF owner IS NULL OR NEW.user_id IS NULL OR owner = NEW.user_id THEN RETURN NEW; END IF;
  SELECT coalesce(pr.display_name,'Alguém') INTO actor_name FROM public.profiles pr WHERE pr.id = NEW.user_id;
  IF TG_TABLE_NAME = 'post_likes' THEN
    INSERT INTO public.notifications(user_id, actor_id, post_id, type, message)
    VALUES (owner, NEW.user_id, NEW.post_id, 'like', coalesce(actor_name,'Alguém') || ' deu uma estrela no seu post');
  ELSE
    body := to_jsonb(NEW)->>'text';
    INSERT INTO public.notifications(user_id, actor_id, post_id, type, message)
    VALUES (owner, NEW.user_id, NEW.post_id, 'comment', coalesce(actor_name,'Alguém') || ' comentou: ' || left(coalesce(body,''), 80));
  END IF;
  RETURN NEW;
END $$;