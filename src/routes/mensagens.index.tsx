import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Avatar } from "@/components/Avatar";
import { useAuth } from "@/lib/auth-context";
import { getChatContacts } from "@/lib/messages.functions";

export const Route = createFileRoute("/mensagens/")({
  head: () => ({
    meta: [
      { title: "Mensagens — Astro Rede" },
      { name: "description", content: "Converse em particular com os astrônomos que você observa no Astro Rede." },
      { property: "og:title", content: "Mensagens — Astro Rede" },
      { property: "og:description", content: "Converse em particular com os astrônomos que você observa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Mensagens,
});

function Mensagens() {
  const { session } = useAuth();
  const { data } = useQuery({ queryKey: ["chat-contacts"], queryFn: () => getChatContacts(), enabled: !!session });
  return (
    <main className="px-4 pt-4">
      <h1 className="mb-4 font-display text-xl font-bold">Mensagens</h1>
      {!data ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Carregando conversas…</p>
      ) : data.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">Observe um astrônomo para poder conversar com ele.</p>
      ) : (
        <ul className="space-y-2">
          {data.map((c) => (
            <li key={c.id}>
              <Link to="/mensagens/$username" params={{ username: c.username }}
                className="glass-card flex items-center gap-4 rounded-2xl p-3 transition hover:bg-secondary/40">
                <Avatar name={c.display_name} avatarPath={c.avatar_path} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{c.display_name}</p>
                  <p className="truncate text-xs text-muted-foreground">{c.last_text ?? `@${c.username} · iniciar conversa`}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
