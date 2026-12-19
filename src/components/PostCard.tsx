import { VerifiedBadge } from "@/components/VerifiedBadge";
import { useState, useRef, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Star, MessageCircle, Send, Telescope, Camera, Compass, Timer, MoreHorizontal, Pencil, Trash2, Repeat2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { PostMedia } from "./PostMedia";
import { parsePostText, timeAgo, type FeedPost } from "@/lib/astro";
import { CommentThread } from "@/components/CommentThread";
import { editPost, deletePost, addComment, getComments, editComment, deleteComment, toggleLike, createRepost } from "@/lib/feed.functions";
import { Avatar } from "./Avatar";

function postTextParts(text: string): ReactNode[] {
  return parsePostText(text).map(({ text: part, type }, i) => {
    if (type === "mention") {
      return <Link key={i} to="/perfil/$username" params={{ username: part.slice(1).toLowerCase() }} className="font-medium text-primary hover:underline">{part}</Link>;
    }
    if (type === "hashtag") {
      return <Link key={i} to="/tag/$tag" params={{ tag: part.slice(1).toLowerCase() }} className="font-medium text-primary hover:underline">{part}</Link>;
    }
    return <span key={i}>{part}</span>;
  });
}

function CaptionWithHashtags({ text }: { text: string }) {
  return (
    <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
      {postTextParts(text)}
    </p>
  );
}

export function PostCard({ post }: { post: FeedPost }) {
  const queryClient = useQueryClient();
  const [liked, setLiked] = useState(post.liked_by_me);
  const [likeCount, setLikeCount] = useState(post.like_count);
  const [showComments, setShowComments] = useState(false);
  const [showRepost, setShowRepost] = useState(false);
  const [repostTitle, setRepostTitle] = useState("");
  const [repostError, setRepostError] = useState("");
  const [reposting, setReposting] = useState(false);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [shared, setShared] = useState(false);
  const [sending, setSending] = useState(false);
  const { profile } = useAuth();
  const mine = !!profile && post.user_id === profile.id;
  const [menu, setMenu] = useState(false);
  const [editC, setEditC] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const reloadComments = () => queryClient.invalidateQueries({ queryKey: ["comments", post.id] });
  const saveComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editC || !editText.trim()) return;
    await editComment({ data: { id: editC, text: editText.trim() } });
    setEditC(null);
    await reloadComments();
  };
  const removeComment = async (id: string) => {
    if (!confirm("Apagar este comentário?")) return;
    await deleteComment({ data: { id } });
    await reloadComments();
  };
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(post.title);
  const [caption, setCaption] = useState(post.caption);
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["feed"] });
    queryClient.invalidateQueries({ queryKey: ["tag"] });
  };
  const onDelete = async () => {
    setMenu(false);
    if (!confirm("Apagar esta publicação?")) return;
    await deletePost({ data: { id: post.id } });
    await refresh();
  };
  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await editPost({ data: { id: post.id, title, caption } });
    setEditing(false);
    await refresh();
  };
  const onRepost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repostTitle.trim() || reposting) return;
    setReposting(true);
    setRepostError("");
    try {
      await createRepost({ data: { postId: post.repost_source?.id ?? post.id, title: repostTitle.trim() } });
      setShowRepost(false);
      setRepostTitle("");
      await refresh();
    } catch (error) {
      setRepostError(error instanceof Error ? error.message : "Não foi possível repostar.");
    } finally {
      setReposting(false);
    }
  };

  const { data: comments } = useQuery({
    queryKey: ["comments", post.id],
    queryFn: () => getComments({ data: { postId: post.id } }),
    enabled: showComments,
  });

  const share = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) await navigator.share({ title: post.title, url });
      else await navigator.clipboard.writeText(url);
      setShared(true);
      setTimeout(() => setShared(false), 1800);
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        toast.error(error instanceof Error ? error.message : "Não foi possível compartilhar.");
      }
    }
  };

  const onLike = () => {
    const next = !liked;
    setLiked(next);
    setLikeCount((c) => c + (next ? 1 : -1));
    void toggleLike({ data: { postId: post.id, like: next } }).catch(() => {
      setLiked(!next);
      setLikeCount((c) => c + (next ? -1 : 1));
    });
  };

  const onComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      await addComment({ data: { postId: post.id, text: text.trim(), parentId: replyTo } });
      setText(""); setReplyTo(null);
      await queryClient.invalidateQueries({ queryKey: ["comments", post.id] });
    } finally {
      setSending(false);
    }
  };

  const specs = [
    { icon: Telescope, label: "Telescópio", value: post.telescope },
    { icon: Camera, label: "Câmera", value: post.camera },
    { icon: Compass, label: "Montagem", value: post.mount },
    { icon: Timer, label: "Exposição", value: post.exposure },
  ];

  return (
    <article className="glass-card overflow-hidden rounded-3xl">
      <header className="flex items-center gap-3 p-4">
        <Link to="/perfil/$username" params={{ username: post.username }} className="flex items-center gap-3">
          <Avatar name={post.author_name} avatarPath={post.author_avatar_path} />
          <div>
            <p className="font-display text-sm font-semibold">{post.author_name}</p>
            <p className="text-xs text-muted-foreground">@{post.username} <VerifiedBadge username={post.username} /> · {timeAgo(post.created_at)}</p>
          </div>
        </Link>
        {mine && (
          <div className="relative ml-auto">
            <button onClick={() => setMenu(!menu)} aria-label="Opções da publicação" className="rounded-full p-1 hover:bg-secondary"><MoreHorizontal className="h-5 w-5" /></button>
            {menu && (
              <div className="glass-card absolute right-0 z-20 mt-1 w-36 overflow-hidden rounded-xl text-sm">
                <button onClick={() => { setMenu(false); setEditing(true); }} className="flex w-full items-center gap-2 p-3 hover:bg-secondary"><Pencil className="h-4 w-4" /> Editar</button>
                <button onClick={onDelete} className="flex w-full items-center gap-2 p-3 text-destructive hover:bg-secondary"><Trash2 className="h-4 w-4" /> Apagar</button>
              </div>
            )}
          </div>
        )}
      </header>

      {post.repost_author_username && (
        <p className="px-4 pb-2 text-xs text-muted-foreground">
          Repostou a publicação de{" "}
          <Link to="/perfil/$username" params={{ username: post.repost_author_username }} className="font-semibold text-primary hover:underline">
            @{post.repost_author_username}
          </Link>
        </p>
      )}

      <PostMedia post={post.repost_source ?? post} />

      <div className="flex items-center gap-5 px-4 pt-3">
        <button onClick={onLike} aria-label="Curtir" className="flex items-center gap-1.5 text-sm">
          <Star className={`h-6 w-6 transition-transform ${liked ? "star-on scale-110" : "text-foreground"}`} />
          <span className="font-medium">{likeCount.toLocaleString("pt-BR")}</span>
        </button>
        <button onClick={() => setShowComments(!showComments)} aria-label="Comentar" className="flex items-center gap-1.5 text-sm">
          <MessageCircle className="h-6 w-6" />
          <span className="font-medium">{(comments?.length ?? post.comment_count).toLocaleString("pt-BR")}</span>
        </button>
        <button onClick={() => setShowRepost(!showRepost)} aria-label="Repostar" className="flex items-center gap-1.5 text-sm">
          <Repeat2 className="h-6 w-6" />
        </button>
        <button onClick={share} aria-label="Compartilhar" className="flex items-center gap-1.5 text-sm">
          <Send className="h-6 w-6" />
          {shared && <span className="text-xs text-primary">Link copiado!</span>}
        </button>
      </div>

      {editing ? (
        <form onSubmit={onSave} className="space-y-2 px-4 pt-3">
          <input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={120} className="w-full rounded-xl bg-secondary px-3 py-2 text-sm outline-none" />
          <textarea value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={1000} className="w-full rounded-xl bg-secondary px-3 py-2 text-sm outline-none" />
          <div className="flex gap-2">
            <button className="flex-1 rounded-xl bg-primary py-2 text-sm font-semibold text-primary-foreground">Salvar</button>
            <button type="button" onClick={() => setEditing(false)} className="flex-1 rounded-xl bg-secondary py-2 text-sm">Cancelar</button>
          </div>
        </form>
      ) : (
        <div className="px-4 pt-3">
          <h3 className="font-display text-base font-semibold">{postTextParts(post.title)}</h3>
          {post.caption && <CaptionWithHashtags text={post.caption} />}
          {post.repost_source && (
            <div className="mt-2 border-l-2 border-primary/40 pl-3">
              <p className="text-sm font-semibold">{postTextParts(post.repost_source.title)}</p>
              {post.repost_source.caption && <CaptionWithHashtags text={post.repost_source.caption} />}
            </div>
          )}
        </div>
      )}

      {showRepost && (
        <form onSubmit={onRepost} className="space-y-2 px-4 pt-3">
          <p className="text-xs text-muted-foreground">
            A publicação original será marcada permanentemente como{" "}
            <span className="font-semibold text-primary">@{post.repost_source?.username ?? post.username}</span>.
          </p>
          <input value={repostTitle} onChange={(e) => setRepostTitle(e.target.value)} placeholder="Título do repost" required maxLength={120} className="w-full rounded-xl bg-secondary px-3 py-2 text-sm outline-none" />
          {repostError && <p className="text-xs text-destructive">{repostError}</p>}
          <div className="flex gap-2">
            <button disabled={reposting} className="flex-1 rounded-xl bg-primary py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              {reposting ? "Repostando…" : "Repostar"}
            </button>
            <button type="button" onClick={() => setShowRepost(false)} className="flex-1 rounded-xl bg-secondary py-2 text-sm">Cancelar</button>
          </div>
        </form>
      )}

      {post.has_specs !== false ? (
        <section className="m-4 rounded-2xl border border-border bg-secondary/60 p-3">
          <p className="mb-2 font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Ficha técnica</p>
          <div className="grid grid-cols-2 gap-3">
            {specs.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex gap-2">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
                  <p className="text-xs font-medium leading-tight">{value}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : (
        <div className="pb-4" />
      )}

      {showComments && (
        <div className="space-y-2 px-4 pb-4">
          {!comments ? (
            <p className="text-xs text-muted-foreground">Carregando comentários…</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-muted-foreground">Seja o primeiro a comentar.</p>
          ) : (
            <CommentThread
              comments={comments}
              onReply={(c) => {
                setReplyTo(c.id);
                setText(`@${c.username} `);
                inputRef.current?.focus();
              }}
              render={(c) =>
                editC === c.id ? (
                  <form key={c.id} onSubmit={saveComment} className="flex gap-2">
                    <input
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      maxLength={500}
                      autoFocus
                                            className="flex-1 rounded-full border border-input bg-background px-3 py-1 text-sm outline-none focus:border-primary"
                    />
                    <button className="text-xs font-semibold text-primary">Salvar</button>
                    <button type="button" onClick={() => setEditC(null)} className="text-xs text-muted-foreground">
                      Cancelar
                    </button>
                  </form>
                ) : (
                  <div key={c.id} className="flex items-start gap-2 text-sm">
                    <p className="flex-1">
                      <span className="font-semibold">@{c.username}</span> {c.text}
                    </p>
                    {profile && c.user_id === profile.id && (
                      <span className="flex shrink-0 gap-2 text-xs text-muted-foreground">
                        <button onClick={() => { setEditC(c.id); setEditText(c.text); }}>Editar</button>
                        <button onClick={() => removeComment(c.id)} className="text-destructive">Apagar</button>
                      </span>
                    )}
                  </div>
                )
              }
            />
          )}
          <form onSubmit={onComment} className="flex gap-2 pt-1">
            <input
              ref={inputRef}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (!e.target.value) setReplyTo(null);
              }}
              placeholder={replyTo ? "Sua resposta…" : "Adicione um comentário…"}
              className="flex-1 rounded-full border border-input bg-background px-4 py-2 text-sm outline-none focus:border-primary"
            />
            <button disabled={sending} className="rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60">
              Enviar
            </button>
          </form>
        </div>
      )}
    </article>
  );
}


