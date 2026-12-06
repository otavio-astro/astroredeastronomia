import { VerifiedBadge } from "@/components/VerifiedBadge";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, X } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { searchProfiles } from "@/lib/feed.functions";

export const Route = createFileRoute("/buscar")({
  validateSearch: (search: Record<string, unknown>): { q?: string } =>
    typeof search["q"] === "string" && search["q"].length > 0 ? { q: search["q"] } : {},
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Buscar astrônomos — Astro Rede" },
      { name: "description", content: "Encontre astrônomos e astrofotógrafos pelo nome de usuário no Astro Rede." },
      { property: "og:title", content: "Buscar astrônomos — Astro Rede" },
      { property: "og:description", content: "Encontre astrônomos e astrofotógrafos pelo nome de usuário no Astro Rede." },
    ],
  }),
  component: Buscar,
});

function Buscar() {
  const { q } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [input, setInput] = useState(q ?? "");

  const { data: results, isFetching } = useQuery({
    queryKey: ["profile-search", q],
    queryFn: () => searchProfiles({ data: { q: q ?? "" } }),
    enabled: (q ?? "").trim().length > 0,
  });

  return (
    <main className="px-4 pt-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void navigate({ search: { q: input.trim() } });
        }}
        role="search"
      >
        <div className="glass-card flex items-center gap-3 rounded-full px-4 py-3">
          <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Buscar por @usuário…"
            aria-label="Buscar astrônomos por nome de usuário"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            maxLength={50}
          />
          {input && (
            <button type="button" onClick={() => { setInput(""); void navigate({ search: { q: "" } }); }} aria-label="Limpar busca">
              <X className="h-5 w-5 text-muted-foreground" />
            </button>
          )}
        </div>
      </form>

      {(q ?? "").trim() === "" ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Digite um nome de usuário para encontrar astrônomos.</p>
      ) : isFetching && !results ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Procurando no céu…</p>
      ) : (results ?? []).length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Nenhum astrônomo encontrado para "{q}".</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {(results ?? []).map((p) => (
            <li key={p.username}>
              <Link
                to="/perfil/$username"
                params={{ username: p.username }}
                className="glass-card flex items-center gap-4 rounded-2xl p-3 transition hover:bg-secondary/40"
              >
                <Avatar name={p.username} avatarPath={p.avatar_path} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-muted-foreground">@{p.username} <VerifiedBadge username={p.username} /></p>
                  {p.bio && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{p.bio}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
