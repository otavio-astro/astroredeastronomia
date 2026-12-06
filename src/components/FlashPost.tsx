import { VerifiedBadge } from "@/components/VerifiedBadge";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Star, MessageCircle, Send, Volume2, VolumeX, Pause, Play, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Avatar } from "./Avatar";
import { PrivateImage } from "./PrivateImage";
import { isVideoPath, postMedia, type FeedPost } from "@/lib/astro";
import { useAuth } from "@/lib/auth-context";
import { CommentThread } from "@/components/CommentThread";
import { addComment, getComments, toggleLike, editComment, deleteComment } from "@/lib/feed.functions";

export function FlashPost({ post }: { post: FeedPost }) {
  const root = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [liked, setLiked] = useState(post.liked_by_me);
  const [count, setCount] = useState(post.like_count);
  const [liking, setLiking] = useState(false);
  const [text, setText] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const { profile } = useAuth();
  const client = useQueryClient();
  const media = postMedia(post);
  const video = isVideoPath(media[index] ?? "");
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? false), { threshold: 0.6 });
    if (root.current) observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { setLiked(post.liked_by_me); setCount(post.like_count); }, [post.liked_by_me, post.like_count]);
  const { data: comments, isError } = useQuery({ queryKey: ["comments", post.id], queryFn: () => getComments({ data: { postId: post.id } }), enabled: open && !!profile });
  const like = async () => {
    if (liking) return;
    setLiking(true);
    try {
      await toggleLike({ data: { postId: post.id, like: !liked } });
      setCount(count + (liked ? -1 : 1)); setLiked(!liked);
      await client.invalidateQueries({ queryKey: ["feed"] });
    } catch { toast.error("Não foi possível dar a estrela."); }
    finally { setLiking(false); }
  };
  const share = async () => {
    try {
      const url = `${window.location.origin}/flashes?post=${encodeURIComponent(post.id)}`;
      if (navigator.share) await navigator.share({ title: post.title, url });
      else { await navigator.clipboard.writeText(url); toast.success("Link copiado!"); }
    } catch { /* Share sheet cancellation is not an error. */ }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      if (editId) await editComment({ data: { id: editId, text: text.trim() } });
      else await addComment({ data: { postId: post.id, text: text.trim(), parentId: replyTo } });
      setText(""); setEditId(null); setReplyTo(null);
      await client.invalidateQueries({ queryKey: ["comments", post.id] });
      await client.invalidateQueries({ queryKey: ["feed"] });
    } catch { toast.error("Não foi possível salvar o comentário."); }
    finally { setSending(false); }
  };
  const remove = async (id: string) => {
    if (!confirm("Apagar este comentário?")) return;
    try {
      await deleteComment({ data: { id } });
      await client.invalidateQueries({ queryKey: ["comments", post.id] });
      await client.invalidateQueries({ queryKey: ["feed"] });
    } catch { toast.error("Não foi possível apagar o comentário."); }
  };
  return (
    <article ref={root} data-post-id={post.id} aria-label={post.title} className="relative h-full w-full snap-start snap-always overflow-hidden bg-background">
      <div className="flex h-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]" onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {media.map((path, i) => <div key={path} className="h-full w-full shrink-0 snap-center">
          {visible && <PrivateImage bucket="posts" path={path} alt={`${post.title} (${i + 1}/${media.length})`} active={visible && !paused && !open && i === index} muted={muted} className="h-full w-full object-contain" />}
        </div>)}
      </div>
      <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
        <span className="rounded-md bg-background/80 px-2 py-1 text-xs font-semibold">Flashes{media.length > 1 ? ` · ${index + 1}/${media.length}` : ""}</span>
        {video && <div className="flex gap-2">
          <Button variant="secondary" size="icon" aria-label={paused ? "Reproduzir vídeo" : "Pausar vídeo"} title={paused ? "Reproduzir" : "Pausar"} onClick={() => setPaused(!paused)}>{paused ? <Play /> : <Pause />}</Button>
          <Button variant="secondary" size="icon" aria-label={muted ? "Ativar som" : "Silenciar"} title={muted ? "Ativar som" : "Silenciar"} onClick={() => setMuted(!muted)}>{muted ? <VolumeX /> : <Volume2 />}</Button>
        </div>}
      </div>
      <div className="absolute bottom-5 right-3 flex flex-col items-center gap-5">
        <div className="flex flex-col items-center gap-1"><Button variant="secondary" size="icon" aria-label="Dar estrela" aria-pressed={liked} title="Dar estrela" disabled={liking} onClick={like}><Star className={liked ? "star-on" : ""} /></Button><span className="rounded bg-background/80 px-1 text-xs">{count}</span></div>
        <div className="flex flex-col items-center gap-1"><Button variant="secondary" size="icon" aria-label="Comentários" title="Comentários" onClick={() => setOpen(true)}><MessageCircle /></Button><span className="rounded bg-background/80 px-1 text-xs">{comments?.length ?? post.comment_count}</span></div>
        <Button variant="secondary" size="icon" aria-label="Compartilhar" title="Compartilhar" onClick={share}><Send /></Button>
      </div>
      <div className="absolute bottom-4 left-3 right-16 rounded-md bg-background/85 p-3">
        <Link to="/perfil/$username" params={{ username: post.username }} className="flex min-w-0 items-center gap-2">
          <Avatar name={post.author_name} avatarPath={post.author_avatar_path} size="sm" />
          <div className="min-w-0"><p className="truncate text-sm font-semibold">{post.author_name}</p><p className="truncate text-xs text-muted-foreground">@{post.username} <VerifiedBadge username={post.username} /></p></div>
        </Link>
        <h2 className="mt-2 break-words text-sm font-semibold">{post.title}</h2>
        {media.length > 1 && <div className="mt-2 flex justify-center gap-1.5">{media.map((path, i) => <span key={path} className={`h-1.5 w-1.5 rounded-full ${i === index ? "bg-primary" : "bg-muted-foreground"}`} />)}</div>}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[80dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-lg">
          <DialogTitle>Comentários</DialogTitle><DialogDescription className="break-words">{post.title}</DialogDescription>
          <div className="space-y-3">
            {isError ? <p>Não foi possível carregar os comentários.</p> : !comments ? <p>Carregando…</p> : comments.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum comentário ainda.</p> : <CommentThread comments={comments} onReply={(c) => { setEditId(null); setReplyTo(c.id); setText(`@${c.username} `); document.getElementById(`flash-comment-${post.id}`)?.focus(); }} render={(c) => <div className="flex items-start gap-2">
              <p className="min-w-0 flex-1 break-words text-sm"><span className="font-semibold">@{c.username}</span> {c.text}</p>
              {c.user_id === profile?.id && <div className="flex shrink-0"><Button variant="ghost" size="icon" aria-label="Editar comentário" onClick={() => { setEditId(c.id); setText(c.text); }}><Pencil /></Button><Button variant="ghost" size="icon" aria-label="Apagar comentário" onClick={() => remove(c.id)}><Trash2 /></Button></div>}
            </div>} />}
          </div>
          <form onSubmit={submit} className="flex flex-wrap gap-2">
            <input id={`flash-comment-${post.id}`} aria-label="Comentário" placeholder={replyTo ? "Sua resposta…" : "Seu comentário…"} maxLength={500} required value={text} onChange={(e) => { setText(e.target.value); if (!e.target.value) setReplyTo(null); }} className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm" />
            <Button type="submit" disabled={sending || !text.trim()}>{editId ? "Salvar" : "Enviar"}</Button>
            {editId && <Button type="button" variant="ghost" onClick={() => { setEditId(null); setText(""); }}>Cancelar</Button>}
          </form>
        </DialogContent>
      </Dialog>
    </article>
  );
}
