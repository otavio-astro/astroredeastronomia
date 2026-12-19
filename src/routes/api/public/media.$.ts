import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// Streams images from the private storage buckets. The path is only served
// when it is referenced by a public row (a post image or a profile avatar)
// or belongs to the seeded demo content.
export const Route = createFileRoute("/api/public/media/$")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const auth = request.headers.get("authorization");
        if (!auth?.startsWith("Bearer ")) return new Response("Unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });
        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !key) return new Response("Unavailable", { status: 503 });
        const viewer = createClient<Database>(url, key, {
          auth: { persistSession: false, autoRefreshToken: false },
          global: { headers: { apikey: key, Authorization: auth } },
        });
        const { data: identity, error: authError } = await viewer.auth.getUser(auth.slice(7));
        if (authError || !identity.user) return new Response("Unauthorized", { status: 401, headers: { "Cache-Control": "no-store" } });
        const splat = params._splat ?? "";
        const [bucket, ...rest] = splat.split("/");
        const path = rest.join("/");
        if ((bucket !== "posts" && bucket !== "avatars") || !path || path.includes("..")) {
          return new Response("Not found", { status: 404 });
        }

        // Only published references are readable, never arbitrary uploaded files.
        const { data: found } =
            bucket === "posts"
              ? await (async () => {
                  const ownerId = path.split("/", 1)[0] ?? "";
                  const first = ownerId === "seed"
                    ? await viewer.from("posts").select("id, user_id").eq("image_path", path).is("user_id", null).limit(1)
                    : await viewer.from("posts").select("id, user_id").eq("image_path", path).eq("user_id", ownerId).limit(1);
                  if (first.data && first.data.length > 0) return first;
                  const second = ownerId === "seed"
                    ? await viewer.from("posts").select("id, user_id").contains("media_paths", [path]).is("user_id", null).limit(1)
                    : await viewer.from("posts").select("id, user_id").contains("media_paths", [path]).eq("user_id", ownerId).limit(1);
                  if (second.data && second.data.length > 0) return second;
                  // Direct message attachments: RLS only returns messages the viewer takes part in.
                  const dm = await viewer.from("messages").select("id, sender_id").eq("media_path", path).limit(1);
                  return { data: (dm.data ?? []).map((m) => ({ id: m.id, user_id: m.sender_id })) };
                })()
              : await viewer.from("profiles").select("id").eq("avatar_path", path).limit(1);
        if (!found || found.length === 0) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
        const referenced = found[0];
        if (!referenced) return new Response("Not found", { status: 404 });
        const owner = bucket === "posts" && "user_id" in referenced ? referenced.user_id : referenced.id;
        if (path.startsWith("seed/")) {
          if (bucket !== "posts" || owner !== null) return new Response("Not found", { status: 404 });
        } else if (!owner || !path.startsWith(`${owner}/`)) {
          return new Response("Not found", { status: 404 });
        }

        // Privileged storage access follows verified member + visible reference checks.
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data, error } = await supabaseAdmin.storage.from(bucket).download(path);
        if (error || !data) return new Response("Not found", { status: 404 });

        const lower = path.toLowerCase();
        const type = lower.endsWith(".gif") ? "image/gif" : lower.endsWith(".weba") ? "audio/webm" : lower.endsWith(".m4a") ? "audio/mp4" : lower.endsWith(".mp3") ? "audio/mpeg" : lower.endsWith(".ogg") ? "audio/ogg" : lower.endsWith(".wav") ? "audio/wav" : lower.endsWith(".mp4") ? "video/mp4" : lower.endsWith(".webm") ? "video/webm" : lower.endsWith(".mov") ? "video/quicktime" : path.endsWith(".png") ? "image/png" : path.endsWith(".webp") ? "image/webp" : "image/jpeg";
        return new Response(data, {
          headers: {
            "Content-Type": type,
            "Cache-Control": "private, no-store",
            "Vary": "Authorization",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
