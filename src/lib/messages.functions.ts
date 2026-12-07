import { createServerFn } from "@tanstack/react-start";
import { requireActiveProfile } from "@/lib/profile-middleware";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ChatContact = { id: string; username: string; display_name: string; avatar_path: string | null; last_text: string | null; last_at: string | null };
export type ChatMessage = { id: string; sender_id: string; text: string; media_path: string | null; media_kind: string | null; created_at: string; mine: boolean };

// Conversations list = everyone the user is observing (only they can be messaged).
export const getChatContacts = createServerFn({ method: "GET" })
  .middleware([requireActiveProfile])
  .handler(async ({ context }): Promise<ChatContact[]> => {
    const sb = context.supabase;
    const { data: f, error } = await sb.from("follows").select("following_id").eq("follower_id", context.profileId);
    if (error) throw new Error(error.message);
    const ids = (f ?? []).map((r) => r.following_id);
    if (!ids.length) return [];
    const [{ data: profiles }, { data: msgs }] = await Promise.all([
      sb.from("profiles").select("id, username, display_name, avatar_path").in("id", ids),
      sb.from("messages").select("sender_id, recipient_id, text, created_at")
        .or(`sender_id.eq.${context.profileId},recipient_id.eq.${context.profileId}`)
        .order("created_at", { ascending: false }).limit(500),
    ]);
    const list = (profiles ?? []).map((p) => {
      const last = (msgs ?? []).find((m) => m.sender_id === p.id || m.recipient_id === p.id);
      return { ...p, last_text: last?.text ?? null, last_at: last?.created_at ?? null };
    });
    return list.sort((a, b) => (b.last_at ?? "").localeCompare(a.last_at ?? "") || a.username.localeCompare(b.username));
  });

export const getChat = createServerFn({ method: "GET" })
  .middleware([requireActiveProfile])
  .inputValidator((i: { username: string }) => z.object({ username: z.string().min(1).max(40) }).parse(i))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const { data: other } = await sb.from("profiles").select("id, username, display_name, avatar_path").eq("username", data.username).maybeSingle();
    if (!other) return null;
    const me = context.profileId;
    const [{ data: follow }, { data: msgs, error }] = await Promise.all([
      sb.from("follows").select("follower_id").eq("follower_id", me).eq("following_id", other.id).maybeSingle(),
      sb.from("messages").select("id, sender_id, text, created_at, media_path, media_kind")
        .or(`and(sender_id.eq.${me},recipient_id.eq.${other.id}),and(sender_id.eq.${other.id},recipient_id.eq.${me})`)
        .order("created_at", { ascending: false }).limit(500),
    ]);
    if (error) throw new Error(error.message);
    return {
      other,
      canSend: !!follow,
      messages: (msgs ?? []).reverse().map((m): ChatMessage => ({ ...m, mine: m.sender_id === me })),
    };
  });

export const sendMessage = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((i: { recipientId: string; text: string; mediaPath?: string | null; mediaKind?: "image" | "audio" | "sticker" | "video" | null }) =>
    z.object({ recipientId: z.string().uuid(), text: z.string().trim().max(1000), mediaPath: z.string().max(300).nullish(), mediaKind: z.enum(["image", "audio", "sticker", "video"]).nullish() })
      .refine((v) => v.text.length > 0 || !!v.mediaKind).parse(i))
  .handler(async ({ data, context }) => {
    if (data.mediaPath && !data.mediaPath.startsWith(`${context.profileId}/dm/`)) throw new Error("Arquivo inválido.");
    const { error } = await context.supabase.from("messages").insert({ sender_id: context.profileId, recipient_id: data.recipientId, text: data.text, media_path: data.mediaPath ?? null, media_kind: data.mediaKind ?? null });
    if (error) throw new Error(error.code === "42501" ? "Você precisa observar este astrônomo para enviar mensagens." : "Não foi possível enviar a mensagem.");
    return { ok: true };
  });

export const editMessage = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((i: { id: string; text: string }) => z.object({ id: z.string().uuid(), text: z.string().trim().min(1).max(1000) }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from("messages").update({ text: data.text })
      .eq("id", data.id).eq("sender_id", context.profileId).is("media_kind", null).select("id");
    if (error || !rows?.length) throw new Error("Não foi possível editar a mensagem.");
    return { ok: true };
  });

export const deleteMessage = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((i: { id: string }) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from("messages").delete()
      .eq("id", data.id).eq("sender_id", context.profileId).select("id");
    if (error || !rows?.length) throw new Error("Não foi possível apagar a mensagem.");
    return { ok: true };
  });
