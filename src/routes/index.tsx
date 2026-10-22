import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { posts } from "@/lib/astro-data";
import { PostCard } from "@/components/PostCard";
import { useAccount } from "@/lib/account-context";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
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
  const { following } = useAccount();
  const list = tab === "explorar" ? posts : posts.filter((p) => following().includes(p.username));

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
        {list.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            Nenhum astrônomo em órbita ainda. Abra um perfil e toque em "Observar Astrônomo".
          </p>
        ) : list.map((p) => <PostCard key={p.id} post={p} />)}
      </div>
    </main>
  );
}
