ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS media_path text, ADD COLUMN IF NOT EXISTS media_kind text;
ALTER TABLE public.messages ALTER COLUMN text SET DEFAULT '';
DO $$ DECLARE c record; BEGIN
  FOR c IN SELECT conname FROM pg_constraint WHERE conrelid='public.messages'::regclass AND contype='c' AND pg_get_constraintdef(oid) ILIKE '%text%' LOOP
    EXECUTE format('ALTER TABLE public.messages DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;
ALTER TABLE public.messages ADD CONSTRAINT messages_content_check CHECK (
  char_length(text) <= 1000
  AND (media_kind IS NULL OR media_kind IN ('image','audio','sticker'))
  AND (char_length(btrim(text)) > 0 OR media_kind IS NOT NULL)
  AND ((media_kind IN ('image','audio')) = (media_path IS NOT NULL))
);
CREATE OR REPLACE FUNCTION public.validate_message_media() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.media_path IS NOT NULL AND (NEW.media_path NOT LIKE NEW.sender_id::text || '/dm/%' OR NEW.media_path LIKE '%..%' OR position(chr(92) in NEW.media_path) > 0) THEN
    RAISE EXCEPTION 'Você só pode enviar arquivos desta conta.';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS validate_message_media ON public.messages;
CREATE TRIGGER validate_message_media BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.validate_message_media();
GRANT INSERT (media_path, media_kind) ON public.messages TO authenticated;
GRANT SELECT (media_path, media_kind) ON public.messages TO authenticated;

ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS has_specs boolean NOT NULL DEFAULT true;
GRANT SELECT (has_specs), INSERT (has_specs) ON public.posts TO authenticated;