import { useState, useMemo } from "react";
import { recommendPosts } from "@/lib/recommend";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { PostCard } from "@/components/PostCard";
import { useAuth } from "@/lib/auth-context";
import { getFeedAuthed, getFollowingIds } from "@/lib/feed.functions";
import { extractHashtags } from "@/lib/astro";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Astro Rede — Feed de astrofotografia" },
      { name: "description", content: "Veja fotos do espaço de astrônomos e astrofotógrafos, com ficha técnica de cada captura." },
      { property: "og:title", content: "Astro Rede — Feed de astrofotografia" },
      { property: "og:description", content: "A rede social para astrônomos e astrofotógrafos." },
    ],
  }),
  component: Feed,
});

// Remove acentos e deixa em minúsculas para comparar "Plêiades" com "#pleiades"
function normalizeText(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function Feed() {
  const [tab, setTab] = useState<"explorar" | "orbita" | "pesquisar">("explorar");
  const [query, setQuery] = useState("");
  const { session } = useAuth();

  const { data: posts } = useQuery({
    queryKey: ["feed"],
    queryFn: () => getFeedAuthed(),
    enabled: !!session,
  });
  const { data: followingIds } = useQuery({
    queryKey: ["following"],
    queryFn: () => getFollowingIds(),
    enabled: !!session,
  });

  // Extrai as hashtags mais populares dos posts carregados para sugerir na busca
  const topHashtags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of posts ?? []) {
      for (const tag of extractHashtags(p.caption)) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag]) => tag);
  }, [posts]);

  const list = useMemo(() => {
    const all = posts ?? [];
    if (tab === "explorar") return recommendPosts(all);
    if (tab === "orbita") {
      return all.filter((p) => p.user_id && (followingIds ?? []).includes(p.user_id));
    }

    // Aba "Pesquisar"
    const clean = normalizeText(query.trim().replace(/^#+/, ""));
    if (!clean) return [];

    return all.filter((p) => {
      const searchable = normalizeText(
        `${p.title} ${p.caption} ${p.telescope} ${p.camera}`
      );
      return searchable.includes(clean);
    });
  }, [tab, posts, followingIds, query]);

  return (
    <main className="px-3 pt-4">
      <div className="glass-card mb-5 grid grid-cols-3 rounded-full p-1 text-sm font-semibold">
        {([
          ["explorar", "Explorar"],
          ["orbita", "Em Órbita"],
          ["pesquisar", "Pesquisar"],
        ] as const).map(([k, l]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`rounded-full py-2 transition ${tab === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            {l}
          </button>
        ))}
      </div>

      {tab === "pesquisar" && (
        <div className="mb-5 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por objeto ou #hashtag (ex: Plêiades, M45, Lua)…"
              autoFocus
              className="w-full rounded-full border border-input bg-background py-2.5 pl-10 pr-9 text-sm outline-none focus:border-primary"
            />
            {query && (
              <button
                type="button"
                aria-label="Limpar busca"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {topHashtags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Em alta:</span>
              {topHashtags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setQuery(`#${tag}`)}
                  className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/15"
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="space-y-6">
        {!posts ? (
          <p className="py-16 text-center text-sm text-muted-foreground">Carregando o céu…</p>
        ) : tab === "pesquisar" && !query.trim() ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            Digite um astro, equipamento ou toque em uma #hashtag acima.
          </p>
        ) : list.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            {tab === "orbita"
              ? 'Nenhum astrônomo em órbita ainda. Abra um perfil e toque em "Observar Astrônomo".'
              : `Nenhuma publicação encontrada para "${query}".`}
          </p>
        ) : (
          list.map((p) => <PostCard key={p.id} post={p} />)
        )}
      </div>
    </main>
  );
                }
