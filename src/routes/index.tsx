import { createFileRoute } from "@tanstack/react-router";
import { posts } from "@/lib/astro-data";
import { PostCard } from "@/components/PostCard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Astrogram — Feed de astrofotografia" },
      { name: "description", content: "Veja fotos do espaço de astrônomos e astrofotógrafos, com ficha técnica de cada captura." },
      { property: "og:title", content: "Astrogram — Feed de astrofotografia" },
      { property: "og:description", content: "A rede social para astrônomos e astrofotógrafos." },
    ],
  }),
  component: Feed,
});

function Feed() {
  return (
    <main className="space-y-6 px-3 pt-4">
      {posts.map((p) => <PostCard key={p.id} post={p} />)}
    </main>
  );
}
