import { createFileRoute } from "@tanstack/react-router";

// Streams images from the private storage buckets. The path is only served
// when it is referenced by a public row (a post image or a profile avatar)
// or belongs to the seeded demo content.
export const Route = createFileRoute("/api/public/media/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const splat = params._splat ?? "";
        const [bucket, ...rest] = splat.split("/");
        const path = rest.join("/");
        if ((bucket !== "posts" && bucket !== "avatars") || !path || path.includes("..")) {
          return new Response("Not found", { status: 404 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        if (!path.startsWith("seed/")) {
          const { data: found } =
            bucket === "posts"
              ? await supabaseAdmin.from("posts").select("id").eq("image_path", path).limit(1)
              : await supabaseAdmin.from("profiles").select("id").eq("avatar_path", path).limit(1);
          if (!found || found.length === 0) return new Response("Not found", { status: 404 });
        }

        const { data, error } = await supabaseAdmin.storage.from(bucket).download(path);
        if (error || !data) return new Response("Not found", { status: 404 });

        const type = path.endsWith(".png") ? "image/png" : path.endsWith(".webp") ? "image/webp" : "image/jpeg";
        return new Response(data, {
          headers: {
            "Content-Type": type,
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
