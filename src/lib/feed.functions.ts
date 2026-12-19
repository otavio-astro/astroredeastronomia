import { createServerFn } from "@tanstack/react-start";
import { requireActiveProfile } from "@/lib/profile-middleware";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Comment, FeedPost, GearItem, Profile } from "./astro";

import { ownsMediaPath, PROFILE_COLUMNS, SEARCH_COLUMNS, searchResult, realFollowerCount } from "./privacy";
import { safeInteractionError } from "./safe-error";

type PostRow = Database["public"]["Tables"]["posts"]["Row"];

function toFeedPost(
  p: PostRow,
  likes: { post_id: string; user_id: string }[],
  comments: { post_id: string }[],
  avatarByUsername: Map<string, string | null>,
  myId: string | null,
  repostSource: PostRow | null,
): FeedPost {
  const postLikes = likes.filter((l) => l.post_id === p.id);
  return {
    ...p,
    like_count: p.likes_base + postLikes.length,
    comment_count: comments.filter((c) => c.post_id === p.id).length,
    liked_by_me: !!myId && postLikes.some((l) => l.user_id === myId),
    author_avatar_path: avatarByUsername.get(p.username) ?? null,
    repost_source: repostSource,
  };
}

async function enrichFeedPosts(
  sb: import("@supabase/supabase-js").SupabaseClient<Database>,
  rows: PostRow[],
  userId: string,
): Promise<FeedPost[]> {
  const ids = rows.map((p) => p.id);
  const repostIds = [...new Set(rows.flatMap((p) => (p.repost_of_id ? [p.repost_of_id] : [])))];
  const [{ data: likes }, { data: comments }, { data: profiles }, { data: sources, error: sourceError }] = await Promise.all([
    ids.length ? sb.from("post_likes").select("post_id, user_id").in("post_id", ids) : { data: [] },
    ids.length ? sb.from("post_comments").select("post_id").in("post_id", ids) : { data: [] },
    sb.from("profiles").select("username, avatar_path"),
    repostIds.length ? sb.from("posts").select("*").in("id", repostIds) : { data: [], error: null },
  ]);
  if (sourceError) throw new Error(sourceError.message);
  const avatarByUsername = new Map((profiles ?? []).map((p) => [p.username, p.avatar_path]));
  const sourceById = new Map((sources ?? []).map((source) => [source.id, source]));
  return rows.map((p) => toFeedPost(p, likes ?? [], comments ?? [], avatarByUsername, userId, sourceById.get(p.repost_of_id ?? "") ?? null));
}

async function loadFeed(sb: import("@supabase/supabase-js").SupabaseClient<Database>, userId: string): Promise<FeedPost[]> {
  const { data: posts, error } = await sb.from("posts").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return enrichFeedPosts(sb, posts ?? [], userId);
}



export const getFeedAuthed = createServerFn({ method: "GET" })
  .middleware([requireActiveProfile])
  .handler(async ({ context }) => loadFeed(context.supabase, context.profileId));

export const getComments = createServerFn({ method: "GET" })
  .middleware([requireActiveProfile])
  .inputValidator((input: { postId: string }) => z.object({ postId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<Comment[]> => {
    const { data: rows, error } = await context.supabase
      .from("post_comments")
      .select("id, post_id, user_id, username, text, created_at, parent_id")
      .eq("post_id", data.postId)
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const searchProfiles = createServerFn({ method: "GET" })
  .middleware([requireActiveProfile])
  .inputValidator((input: { q: string }) => z.object({ q: z.string().min(1).max(50) }).parse(input))
  .handler(async ({ data, context }) => {
    const term = data.q.trim().replace(/^@+/, "").replace(/[%_\\,()]/g, "");
    if (!term) return [];
    // Public search: only public profile columns are returned (no email, no ids beyond uuid).
    const { data: rows, error } = await context.supabase
      .from("profiles")
      .select(SEARCH_COLUMNS)
      .ilike("username", `%${term}%`)
      .order("username", { ascending: true })
      .limit(50);
    if (error) throw new Error(error.message);
    return (rows ?? []).map(searchResult);
  });

export const getProfileByUsername = createServerFn({ method: "GET" })
  .middleware([requireActiveProfile])
  .inputValidator((input: { username: string }) => z.object({ username: z.string().min(1).max(40) }).parse(input))
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const { data: profile, error } = await sb.from("profiles").select(PROFILE_COLUMNS).eq("username", data.username).maybeSingle();
    if (error) throw new Error(error.message);
    if (!profile) return null;
    const [{ data: gear }, { count: followers }, { count: following }, { count: posts }] = await Promise.all([
      sb.from("gear_items").select("*").eq("user_id", profile.id).order("position", { ascending: true }),
      sb.from("follows").select("*", { count: "exact", head: true }).eq("following_id", profile.id),
      sb.from("follows").select("*", { count: "exact", head: true }).eq("follower_id", profile.id),
      sb.from("posts").select("*", { count: "exact", head: true }).eq("user_id", profile.id),
    ]);
    return {
      profile: profile as Omit<Profile, "location">,
      gear: (gear ?? []) as GearItem[],
      followers: realFollowerCount(followers),
      following: following ?? 0,
      postCount: posts ?? 0,
    };
  });

export const getProfileExtras = createServerFn({ method: "GET" })
  .middleware([requireActiveProfile])
  .inputValidator((input: { profileId: string }) => z.object({ profileId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("follows")
      .select("follower_id")
      .eq("follower_id", context.profileId)
      .eq("following_id", data.profileId)
      .maybeSingle();
    return { isFollowing: !!row };
  });

export const getFollowingIds = createServerFn({ method: "GET" })
  .middleware([requireActiveProfile])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("follows").select("following_id").eq("follower_id", context.profileId);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => r.following_id);
  });

export const toggleLike = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((input: { postId: string; like: boolean }) =>
    z.object({ postId: z.string().uuid(), like: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    if (data.like) {
      const { error } = await context.supabase.from("post_likes").insert({ post_id: data.postId, user_id: context.profileId });
      if (error) {
        const failure = safeInteractionError(error, "Não foi possível curtir esta publicação.", true);
        if (failure) throw failure;
      }
    } else {
      const { error } = await context.supabase.from("post_likes").delete().eq("post_id", data.postId).eq("user_id", context.profileId);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

export const addComment = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((input: { postId: string; text: string; parentId?: string | null }) =>
    z.object({ postId: z.string().uuid(), text: z.string().min(1).max(500), parentId: z.string().uuid().nullish() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: profile } = await context.supabase.from("profiles").select("username").eq("id", context.profileId).single();
    const { error } = await context.supabase.from("post_comments").insert({
      post_id: data.postId,
      user_id: context.profileId,
      username: profile?.username ?? "astronomo",
      text: data.text,
      parent_id: data.parentId ?? null,
    });
    if (error) throw safeInteractionError(error, "Não foi possível comentar nesta publicação.");
    return { ok: true };
  });

export const editComment = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((input: { id: string; text: string }) =>
    z.object({ id: z.string().uuid(), text: z.string().trim().min(1).max(500) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("post_comments").update({ text: data.text }).eq("id", data.id).eq("user_id", context.profileId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteComment = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("post_comments").delete().eq("id", data.id).eq("user_id", context.profileId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const toggleFollow = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((input: { profileId: string; follow: boolean }) =>
    z.object({ profileId: z.string().uuid(), follow: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    if (data.profileId === context.profileId) throw new Error("Você não pode observar a si mesmo.");
    if (data.follow) {
      const { error } = await context.supabase
        .from("follows")
        .insert({ follower_id: context.profileId, following_id: data.profileId });
      if (error) {
        const failure = safeInteractionError(error, "Não foi possível observar este perfil.", true);
        if (failure) throw failure;
      }
    } else {
      const { error } = await context.supabase
        .from("follows")
        .delete()
        .eq("follower_id", context.profileId)
        .eq("following_id", data.profileId);
      if (error) throw new Error(error.message);
    }
    return { ok: true };
  });

const postInput = z.object({
  imagePath: z.string().min(1).max(300),
  mediaPaths: z.array(z.string().max(300)).min(1).max(5),
  title: z.string().min(1).max(120),
  caption: z.string().max(1000).default(""),
  telescope: z.string().max(120).default("—"),
  camera: z.string().max(120).default("—"),
  mount: z.string().max(120).default("—"),
  exposure: z.string().max(120).default("—"),
  hasSpecs: z.boolean().default(true),
});

export const createPost = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((input: z.infer<typeof postInput>) => postInput.parse(input))
  .handler(async ({ data, context }) => {
    if (!data.mediaPaths.every((p) => ownsMediaPath(context.profileId, p)) || !ownsMediaPath(context.profileId, data.imagePath)) throw new Error("Você só pode publicar fotos enviadas pela sua conta.");
    const { data: profile } = await context.supabase
      .from("profiles")
      .select("username, display_name")
      .eq("id", context.profileId)
      .single();
    if (!profile) throw new Error("Perfil não encontrado.");
    const { data: row, error } = await context.supabase
      .from("posts")
      .insert({
        user_id: context.profileId,
        username: profile.username,
        author_name: profile.display_name,
        image_path: data.imagePath,
        media_paths: data.mediaPaths,
        title: data.title,
        caption: data.caption,
        telescope: data.telescope || "—",
        camera: data.camera || "—",
        mount: data.mount || "—",
        exposure: data.exposure || "—",
        has_specs: data.hasSpecs,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: row.id };
  });

export const createRepost = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((input: { postId: string; title: string }) =>
    z.object({ postId: z.string().uuid(), title: z.string().trim().min(1).max(120) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const sb = context.supabase;
    const { data: selectedPost, error: postError } = await sb.from("posts").select("*").eq("id", data.postId).single();
    if (postError || !selectedPost) throw new Error("A publicação original não foi encontrada.");
    const original = selectedPost.repost_of_id
      ? await sb.from("posts").select("*").eq("id", selectedPost.repost_of_id).single()
      : { data: selectedPost, error: null };
    if (original.error || !original.data) throw new Error("A publicação original não foi encontrada.");
    const { data: profile, error: profileError } = await sb
      .from("profiles")
      .select("username, display_name")
      .eq("id", context.profileId)
      .single();
    if (profileError || !profile) throw new Error("Perfil não encontrado.");
    const { data: row, error } = await sb
      .from("posts")
      .insert({
        user_id: context.profileId,
        username: profile.username,
        author_name: profile.display_name,
        image_path: original.data.image_path,
        media_paths: [],
        title: data.title,
        caption: "",
        telescope: "—",
        camera: "—",
        mount: "—",
        exposure: "—",
        has_specs: false,
        repost_of_id: original.data.id,
        repost_author_username: original.data.username,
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
  .middleware([requireActiveProfile])
  .inputValidator((input: z.infer<typeof profileInput>) => profileInput.parse(input))
  .handler(async ({ data, context }) => {
    if (data.avatar_path && !ownsMediaPath(context.profileId, data.avatar_path)) throw new Error("Você só pode usar uma foto enviada pela sua conta.");
    const { error } = await context.supabase
      .from("profiles")
      .update({
        display_name: data.display_name,
        bio: data.bio,
        location: data.location,
        kind: data.kind,
        ...(data.avatar_path !== undefined ? { avatar_path: data.avatar_path } : {}),
      })
      .eq("id", context.profileId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const gearInput = z.object({
  type: z.enum(["Telescópio", "Lente", "Câmera", "Montagem", "Filtro", "Motorização"]),
  name: z.string().min(1).max(120),
  detail: z.string().max(160).default(""),
});

export const addGear = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((input: z.infer<typeof gearInput>) => gearInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: max } = await context.supabase
      .from("gear_items")
      .select("position")
      .eq("user_id", context.profileId)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await context.supabase.from("gear_items").insert({
      user_id: context.profileId,
      type: data.type,
      name: data.name,
      detail: data.detail,
      position: (max?.position ?? -1) + 1,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteGear = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("gear_items").delete().eq("id", data.id).eq("user_id", context.profileId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const editPost = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((i: { id: string; title: string; caption: string }) =>
    z.object({ id: z.string().uuid(), title: z.string().trim().min(1).max(120), caption: z.string().max(1000) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("posts").update({ title: data.title, caption: data.caption }).eq("id", data.id).eq("user_id", context.profileId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
export const getPostsByTag = createServerFn({ method: "GET" })
  .middleware([requireActiveProfile])
  .inputValidator((input: { tag: string }) => z.object({ tag: z.string().min(1).max(60) }).parse(input))
  .handler(async ({ data, context }): Promise<FeedPost[]> => {
    const cleanTag = data.tag.trim().replace(/^#+/, "").replace(/[%_\\,()]/g, "");
    if (!cleanTag) return [];
    const sb = context.supabase;
    const { data: posts, error } = await sb
      .from("posts")
      .select("*")
      .ilike("caption", `%#${cleanTag}%`)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    // Filtra para garantir que #lua não traga #luacheia por engano
    const rows = (posts ?? []).filter((p) => {
      const regex = new RegExp(`(^|\\s)#${cleanTag}(?![a-zA-Z0-9_À-ÿ])`, "i");
      return regex.test(p.caption);
    });

    return enrichFeedPosts(sb, rows, context.profileId);
  });


export const deletePost = createServerFn({ method: "POST" })
  .middleware([requireActiveProfile])
  .inputValidator((i: { id: string }) => z.object({ id: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("posts").delete().eq("id", data.id).eq("user_id", context.profileId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
