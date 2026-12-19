// Shared client-safe types and helpers for Astro Rede.

export type Profile = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  location: string;
  avatar_path: string | null;
  kind: string | null;
};

export type GearItem = {
  id: string;
  user_id: string;
  type: string;
  name: string;
  detail: string;
  position: number;
};

export type Comment = {
  id: string;
  post_id: string;
  user_id: string | null;
  username: string;
  text: string;
  created_at: string;
  parent_id: string | null;
};

export type FeedPost = {
  id: string;
  user_id: string | null;
  username: string;
  author_name: string;
  image_path: string;
  media_paths: string[];
  title: string;
  caption: string;
  telescope: string;
  camera: string;
  mount: string;
  exposure: string;
  likes_base: number;
  has_specs: boolean;
  created_at: string;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
  author_avatar_path: string | null;
  repost_of_id: string | null;
  repost_author_username: string | null;
  repost_source: Pick<FeedPost, "id" | "username" | "author_name" | "image_path" | "media_paths" | "title" | "caption"> | null;
};

// Images live in private storage buckets and are streamed by the app itself.
export const mediaUrl = (bucket: "posts" | "avatars", path: string) =>
  `/api/public/media/${bucket}/${path}`;

export const initials = (name: string) =>
  name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("");

export function timeAgo(iso: string): string {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "agora";
  const m = Math.floor(s / 60);
  if (m < 60) return `há ${m}min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  if (d === 1) return "ontem";
  if (d < 30) return `há ${d} dias`;
  return new Date(iso).toLocaleDateString("pt-BR");
}

export const isAudioPath = (path: string) => /\.(weba|m4a|mp3|ogg|wav)$/i.test(path);
export const isVideoPath = (path: string) => /\.(mp4|webm|mov)$/i.test(path);
export const postMedia = (post: { image_path: string; media_paths?: string[] | null }) =>
  post.media_paths && post.media_paths.length > 0 ? post.media_paths : [post.image_path];
export const HASHTAG_REGEX = /(^|\s)(#[a-zA-Z0-9_À-ÿ]+)/g;

export function extractHashtags(text: string): string[] {
  const matches = text.match(/(?:^|\s)(#[a-zA-Z0-9_À-ÿ]+)/g) ?? [];
  const unique = new Set(matches.map((m) => m.trim().slice(1).toLowerCase()));
  return Array.from(unique);
}

export function extractMentions(text: string): string[] {
  const matches = text.match(/(?:^|\s)(@[a-z0-9._-]{3,40})/gi) ?? [];
  const unique = new Set(matches.map((m) => m.trim().slice(1).toLowerCase()));
  return Array.from(unique);
}

export function parsePostText(text: string): { text: string; type: "text" | "mention" | "hashtag" }[] {
  const parts: { text: string; type: "text" | "mention" | "hashtag" }[] = [];
  const append = (value: string, type: "text" | "mention" | "hashtag") => {
    const previous = parts.at(-1);
    if (type === "text" && previous?.type === "text") previous.text += value;
    else parts.push({ text: value, type });
  };
  const pattern = /(^|[^a-z0-9_@])(@[a-z0-9._-]{3,40}|#[a-zA-Z0-9_À-ÿ]+)/gi;
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const index = match.index;
    const prefix = match[1] ?? "";
    const token = match[2] ?? "";
    if (index > cursor) append(text.slice(cursor, index), "text");
    if (prefix) append(prefix, "text");
    append(token, token.startsWith("@") ? "mention" : "hashtag");
    cursor = index + match[0].length;
  }
  if (cursor < text.length) append(text.slice(cursor), "text");
  return parts;
}

const REPOST_PREFIX = /^\[\[repost:([a-z0-9._-]+)\]\]\n?/i;

export function parseRepostCaption(caption: string): {
  repostAuthor: string | null;
  cleanCaption: string;
} {
  const match = caption.match(REPOST_PREFIX);
  if (!match) return { repostAuthor: null, cleanCaption: caption };
  return {
    repostAuthor: match[1]?.toLowerCase() ?? "",
    cleanCaption: caption.replace(REPOST_PREFIX, ""),
  };
}

export function formatRepostCaption(repostAuthor: string | null, cleanCaption: string): string {
  if (!repostAuthor) return cleanCaption;
  return `[[repost:${repostAuthor.toLowerCase()}]]\n${cleanCaption}`;
}
