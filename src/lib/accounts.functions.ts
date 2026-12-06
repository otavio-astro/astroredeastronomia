import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireActiveProfile } from "@/lib/profile-middleware";

export const listMyAccounts = createServerFn({ method: "GET" })
  .middleware([requireActiveProfile])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("list_own_profiles");
    if (error) throw new Error(error.message);
    return { activeId: context.profileId, accounts: (data ?? []).map((p) => ({ id: p.id, username: p.username, display_name: p.display_name, avatar_path: p.avatar_path })) };
  });

export const createAccount = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((i: { username: string; displayName: string }) =>
    z.object({ username: z.string().regex(/^[a-z0-9._-]{3,40}$/, "Use 3 a 40 letras minúsculas, números, _ ou ."), displayName: z.string().trim().min(1).max(80) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("create_secondary_profile", { new_username: data.username, new_display_name: data.displayName });
    if (error) throw new Error(error.code === "23505" ? "Nome de usuário já utilizado. Tente outro." : error.message);
    return { id: id as string };
  });

export const switchAccount = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((i: { profileId: string }) => z.object({ profileId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("switch_profile", { profile_id: data.profileId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteAccount = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((i: { profileId: string }) => z.object({ profileId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("delete_secondary_profile", { profile_id: data.profileId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
