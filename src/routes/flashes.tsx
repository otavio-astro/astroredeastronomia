import { useEffect, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { zodValidator } from "@tanstack/zod-adapter";
import { FlashPost } from "@/components/FlashPost";
import { Button } from "@/components/ui/button";
import { getFeedAuthed } from "@/lib/feed.functions";
import { useAuth } from "@/lib/auth-context";
import { recommendPosts } from "@/lib/recommend";

export const Route = createFileRoute("/flashes")({
  validateSearch: zodValidator(z.object({ post: z.string().optional() })),
  head: () => ({ meta: [
    { title: "Flashes — Astro Rede" },
    { name: "description", content: "Fotos e vídeos de astronomia em um feed vertical da Astro Rede." },
    { property: "og:title", content: "Flashes — Astro Rede" },
    { property: "og:description", content: "Veja as capturas da comunidade e dê estrelas às suas favoritas." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Flashes,
});

function Flashes() {
  const { session, profile } = useAuth();
  const { post: selected } = Route.useSearch();
  const root = useRef<HTMLElement>(null);
  const { data, isError, refetch } = useQuery({ queryKey: ["feed"], queryFn: () => getFeedAuthed(), enabled: !!session && !!profile });
  const posts = recommendPosts(data ?? []);
  useEffect(() => {
    if (!selected || !data) return;
    const target = Array.from(root.current?.querySelectorAll<HTMLElement>("[data-post-id]") ?? []).find((el) => el.dataset["postId"] === selected);
    target?.scrollIntoView({ block: "start" });
  }, [selected, data]);
  return <main ref={root} aria-label="Flashes" className="h-[calc(100dvh-128px)] min-h-64 snap-y snap-mandatory overflow-y-auto overscroll-y-contain [scrollbar-width:none]">
    {isError ? <div className="flex h-full flex-col items-center justify-center gap-4"><p>Não foi possível carregar as publicações.</p><Button onClick={() => refetch()}>Tentar novamente</Button></div> : !data ? <p className="p-8 text-center text-muted-foreground">Carregando o céu…</p> : posts.length === 0 ? <p className="p-8 text-center text-muted-foreground">Nenhuma publicação ainda.</p> : posts.map((post) => <FlashPost key={`${profile?.id}-${post.id}`} post={post} />)}
  </main>;
}
