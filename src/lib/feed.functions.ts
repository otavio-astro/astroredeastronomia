import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Comment, FeedPost, GearItem, Profile } from "./astro";

// Server publishable client for public reads (RLS: anon SELECT policies).
function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

type PostRow = Database["public"]["Tables"]["posts"]["Row"];

function toFeedPost(
  p: PostRow,
  likes: { post_id: string; user_id: string }[],
  comments: { post_id: string }[],
  avatarByUsername: Map<string, string | null>,
  myId: string | null,
): FeedPost {
  const postLikes = likes.filter((l) => l.post_id === p.id);
  return {
    ...p,
    like_count: p.likes_base + postLikes.length,
    comment_count: comments.filter((c) => c.post_id === p.id).length,
    liked_by_me: !!myId && postLikes.some((l) => l.user_id === myId),
    author_avatar_path: avatarByUsername.get(p.username) ?? null,
  };
}

async function loadFeed(userId: string | null): Promise<FeedPost[]> {
  const sb = publicClient();
  const { data: posts, error } = await sb.from("posts").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const rows = posts ?? [];
  const ids = rows.map((p) => p.id);
  const [{ data: likes }, { data: comments }, { data: profiles }] = await Promise.all([
    ids.length ? sb.from("post_likes").select("post_id, user_id").in("post_id", ids) : { data: [] },
    ids.length ? sb.from("post_comments").select("post_id").in("post_id", ids) : { data: [] },
    sb.from("profiles").select("username, avatar_path"),
  ]);
  const avatarByUsername = new Map((profiles ?? []).map((p) => [p.username, p.avatar_path]));
  return rows.map((p) => toFeedPost(p, likes ?? [], comments ?? [], avatarByUsername, userId));
}

export const getFeed = createServerFn({ method: "GET" }).handler(async () => loadFeed(null));

export const getFeedAuthed = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => loadFeed(context.userId));

export const getComments = createServerFn({ method: "GET" })
  .inputValidator((input: { postId: string }) => z.object({ postId: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<Comment[]> => {
    const { data: rows, error } = await publicClient()
      .from("post_comments")
      .select("id, post_id, username, text, created_at")
      .eq("post_id", data.postId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const searchProfiles = createServerFn({ method: "GET" })
  .inputValidator((input: { q: string }) => z.object({ q: z.string().min(1).max(50) }).parse(input))
  .handler(async ({ data }): Promise<Profile[]> => {
    const term = data.q.trim();
    if (!term) return [];
    // Public search: only public profile columns are returned (no email, no ids beyond uuid).
    const { data: rows, error } = await publicClient()
      .from("profiles")
      .select("id, username, display_name, bio, location, avatar_path, kind, base_followers")
      .ilike("username", `%${term}%`)
      .order("username", { ascending: true })
      .limit(50);
    if (error) throw new Error(error.message);
    return (rows ?? []) as Profile[];
  });

export const getProfileByUsername = createServerFn({ method: "GET" })
  .inputValidator((input: { username: string }) => z.object({ username: z.string().min(1).max(40) }).parse(input))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const { data: profile, error } = await sb.from("profiles").select("*").eq("username", data.username).maybeSingle();
    if (error) throw new Error(error.message);
    if (!profile) return null;
    const [{ data: gear }, { count: followers }, { count: following }, { count: posts }] = await Promise.all([
      sb.from("gear_items").select("*").eq("user_id", profile.id).order("position", { ascending: true }),
      sb.from("follows").select("*", { count: "exact", head: true }).eq("following_id", profile.id),
      sb.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", profile.id),
      sb.from("posts").select("*", { count: "exact", head: true }).eq("user_id", profile.id),
    ]);
    return {
      profile: profile as Profile,
      gear: (gear ?? []) as GearItem[],
      followers: (followers ?? 0) + profile.base_followers,
      following: following ?? 0,
      postCount: posts ?? 0,
    };
  });

export const getProfileExtras = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { profileId: string }) => z.object({ profileId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("follows")
      .select("follower_id")
      .eq("follower_id", context.userId)
      .eq("following_id", data.profileId)
      .maybeSingle();
    return { isFollowing: !!row };
  });

export const getFollowingIds = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("follows").select("following_id").eq("follower_id", context.userId);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => r.following_id);
  });

export const toggleLike = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postId: string; like: boolean }) =>
    z.object({ postId: z.string().uuid(), like: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    if (data.like) {
      const { error } = await context.supabase.from("post_likes").insert({ post_id: data.postId, user_id: context.userId });
      if (error && error.code !== "23505") throw new Error(error.message);
    } else {
      const { error } = await context.supabase.from("post_likes").delete().eq("post_id", data.postId).eq("user_id", context.userId);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const addComment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { postId: string; text: string }) =>
    z.object({ postId: z.string().uuid(), text: z.string().min(1).max(500) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: profile } = await context.supabase.from("profiles").select("username").eq("id", context.userId).single();
    const { error } = await context.supabase.from("post_comments").insert({
      post_id: data.postId,
      user_id: context.userId,
      username: profile?.username ?? "astronomo",
      text: data.text,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const toggleFollow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { profileId: string; follow: boolean }) =>
    z.object({ profileId: z.string().uuid(), follow: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    if (data.profileId === context.userId) throw new Error("Você não pode observar a si mesmo.");
    if (data.follow) {
      const { error } = await context.supabase
        .from("follows")
        .insert({ follower_id: context.userId, following_id: data.profileId });
      if (error && error.code !== "23505") throw new Error(error.message);
    } else {
      const { error } = await context.supabase
        .from("follows")
        .delete()
        .eq("follower_id", context.userId)
        .eq("following_id", data.profileId);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

const postInput = z.object({
  imagePath: z.string().min(1).max(300),
  title: z.string().min(1).max(120),
  caption: z.string().max(1000).default(""),
  telescope: z.string().max(120).default("—"),
  camera: z.string().max(120).default("—"),
  mount: z.string().max(120).default("—"),
  exposure: z.string().max(120).default("—"),
});

export const createPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof postInput>) => postInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("username, display_name")
      .eq("id", context.userId)
      .single();
    if (!profile) throw new Error("Perfil não encontrado.");
    const { data: row, error } = await context.supabase
      .from("posts")
      .insert({
        user_id: context.userId,
        username: profile.username,
        author_name: profile.display_name,
        image_path: data.imagePath,
        title: data.title,
        caption: data.caption,
        telescope: data.telescope || "—",
        camera: data.camera || "—",
        mount: data.mount || "—",
        exposure: data.exposure || "—",
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

const profileInput = z.object({
  display_name: z.string().min(1).max(80),
  bio: z.string().max(300).default(""),
  location: z.string().max(120).default(""),
  kind: z.string().max(60).nullable().default(null),
  avatar_path: z.string().max(300).nullable().optional(),
});

export const updateProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof profileInput>) => profileInput.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("profiles")
      .update({
        display_name: data.display_name,
        bio: data.bio,
        location: data.location,
        kind: data.kind,
        ...(data.avatar_path !== undefined ? { avatar_path: data.avatar_path } : {}),
      })
      .eq("id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const gearInput = z.object({
  type: z.enum(["Telescópio", "Lente", "Câmera", "Montagem"]),
  name: z.string().min(1).max(120),
  detail: z.string().max(160).default(""),
});

export const addGear = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof gearInput>) => gearInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: max } = await context.supabase
      .from("gear_items")
      .select("position")
      .eq("user_id", context.userId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await context.supabase.from("gear_items").insert({
      user_id: context.userId,
      type: data.type,
      name: data.name,
      detail: data.detail,
      position: (max?.position ?? -1) + 1,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteGear = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("gear_items").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
