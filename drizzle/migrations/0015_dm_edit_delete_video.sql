ALTER TABLE public.messages DROP CONSTRAINT messages_content_check;
ALTER TABLE public.messages ADD CONSTRAINT messages_content_check CHECK (
  char_length(text) <= 1000
  AND (media_kind IS NULL OR media_kind IN ('image','audio','sticker','video'))
  AND (char_length(btrim(text)) > 0 OR media_kind IS NOT NULL)
  AND ((media_kind IN ('image','audio','video')) = (media_path IS NOT NULL))
);
GRANT UPDATE (text) ON public.messages TO authenticated;
GRANT DELETE ON public.messages TO authenticated;
CREATE POLICY "Senders edit own messages" ON public.messages FOR UPDATE TO authenticated
  USING (sender_id = public.current_profile_id()) WITH CHECK (sender_id = public.current_profile_id());
CREATE POLICY "Senders delete own messages" ON public.messages FOR DELETE TO authenticated
  USING (sender_id = public.current_profile_id());