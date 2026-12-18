import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Hash } from "lucide-react";
import { getPostsByTag } from "@/lib/feed.functions";
import { PostCard } from "@/components/PostCard";

export const Route = createFileRoute("/tag/$tag")({
  component: TagFeedPage,
});

function TagFeedPage() {
  const { tag } = Route.useParams();
  const { data: posts, isLoading } = useQuery({
    queryKey: ["tag", tag],
    queryFn: () => getPostsByTag({ data: { tag } }),
  });

  return (
    <main className="space-y-4 px-3 pb-24 pt-4">
      <header className="glass-card flex items-center gap-3 rounded-3xl p-4">
        <Link to="/" aria-label="Voltar ao feed" className="rounded-full p-2 hover:bg-secondary">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          <Hash className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-lg font-bold">#{tag}</h1>
          <p className="text-xs text-muted-foreground">
            {isLoading
              ? "Buscando publicações…"
              : `${posts?.length ?? 0} ${posts?.length === 1 ? "publicação" : "publicações"}`}
          </p>
        </div>
      </header>

      {isLoading ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Carregando céu estrelado…</p>
      ) : !posts || posts.length === 0 ? (
        <div className="glass-card rounded-3xl p-8 text-center">
          <p className="text-sm text-muted-foreground">Nenhuma publicação encontrada com #{tag}.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </main>
  );
}
