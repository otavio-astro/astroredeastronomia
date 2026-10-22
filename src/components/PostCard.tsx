import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Star, MessageCircle, Send, Telescope, Camera, Compass, Timer } from "lucide-react";
import { getUser, type Post } from "@/lib/astro-data";
import { useAccount } from "@/lib/account-context";
import { Avatar } from "./Avatar";

export function PostCard({ post }: { post: Post }) {
  const { current } = useAccount();
  const author = getUser(post.username)!;
  const [liked, setLiked] = useState(false);
  const [comments, setComments] = useState(post.comments);
  const [showComments, setShowComments] = useState(false);
  const [text, setText] = useState("");
  const [shared, setShared] = useState(false);

  const share = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) await navigator.share({ title: post.title, url });
      else await navigator.clipboard.writeText(url);
      setShared(true);
      setTimeout(() => setShared(false), 1800);
    } catch {}
  };

  const specs = [
    { icon: Telescope, label: "Telescópio", value: post.specs.telescope },
    { icon: Camera, label: "Câmera", value: post.specs.camera },
    { icon: Compass, label: "Montagem", value: post.specs.mount },
    { icon: Timer, label: "Exposição", value: post.specs.exposure },
  ];

  return (
    <article className="glass-card overflow-hidden rounded-3xl">
      <header className="flex items-center gap-3 p-4">
        <Link to="/perfil/$username" params={{ username: author.username }} className="flex items-center gap-3">
          <Avatar name={author.name} />
          <div>
            <p className="font-display text-sm font-semibold">{author.name}</p>
            <p className="text-xs text-muted-foreground">@{author.username} · {post.date}</p>
          </div>
        </Link>
      </header>

      <img src={post.image} alt={post.title} width={1024} height={1024} loading="lazy" className="aspect-square w-full object-cover" />

      <div className="flex items-center gap-5 px-4 pt-3">
        <button onClick={() => setLiked(!liked)} aria-label="Curtir" className="flex items-center gap-1.5 text-sm">
          <Star className={`h-6 w-6 transition-transform ${liked ? "star-on scale-110" : "text-foreground"}`} />
          <span className="font-medium">{(post.likes + (liked ? 1 : 0)).toLocaleString("pt-BR")}</span>
        </button>
        <button onClick={() => setShowComments(!showComments)} aria-label="Comentar" className="flex items-center gap-1.5 text-sm">
          <MessageCircle className="h-6 w-6" />
          <span className="font-medium">{comments.length}</span>
        </button>
        <button onClick={share} aria-label="Compartilhar" className="flex items-center gap-1.5 text-sm">
          <Send className="h-6 w-6" />
          {shared && <span className="text-xs text-primary">Link copiado!</span>}
        </button>
      </div>

      <div className="px-4 pt-3">
        <h3 className="font-display text-base font-semibold">{post.title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{post.caption}</p>
      </div>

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

      {showComments && (
        <div className="space-y-2 px-4 pb-4">
          {comments.length === 0 && <p className="text-xs text-muted-foreground">Seja o primeiro a comentar.</p>}
          {comments.map((c, i) => (
            <p key={i} className="text-sm"><span className="font-semibold">@{c.username}</span> {c.text}</p>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!text.trim()) return;
              setComments([...comments, { username: current.username, text }]);
              setText("");
            }}
            className="flex gap-2 pt-1"
          >
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Adicione um comentário…"
              className="flex-1 rounded-full border border-input bg-background px-4 py-2 text-sm outline-none focus:border-primary" />
            <button className="rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">Enviar</button>
          </form>
        </div>
      )}
    </article>
  );
}
