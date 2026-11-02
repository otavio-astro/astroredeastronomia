import { useState } from "react";
import { recommendPosts } from "@/lib/recommend";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PostCard } from "@/components/PostCard";
import { useAuth } from "@/lib/auth-context";
import { getFeedAuthed, getFollowingIds } from "@/lib/feed.functions";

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

function Feed() {
  const [tab, setTab] = useState<"explorar" | "orbita">("explorar");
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

  const list = tab === "explorar" ? recommendPosts(posts ?? []) : (posts ?? []).filter((p) => p.user_id && (followingIds ?? []).includes(p.user_id));

  return (
    <main className="px-3 pt-4">
      <div className="glass-card mb-5 grid grid-cols-2 rounded-full p-1 text-sm font-semibold">
        {([["explorar", "Explorar"], ["orbita", "Em Órbita"]] as const).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`rounded-full py-2 transition ${tab === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            {l}
          </button>
        ))}
      </div>
      <div className="space-y-6">
        {!posts ? (
          <p className="py-16 text-center text-sm text-muted-foreground">Carregando o céu…</p>
        ) : list.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            Nenhum astrônomo em órbita ainda. Abra um perfil e toque em "Observar Astrônomo".
          </p>
        ) : list.map((p) => <PostCard key={p.id} post={p} />)}
      </div>
    </main>
  );
}
