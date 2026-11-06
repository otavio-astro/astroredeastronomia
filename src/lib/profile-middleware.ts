import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Adds the active profile (one login can own up to 3 profiles).
export const requireActiveProfile = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { data, error } = await context.supabase.rpc("current_profile_id");
    if (error || !data) throw new Error("Conta ativa não encontrada.");
    return next({ context: { profileId: data as string } });
  });
