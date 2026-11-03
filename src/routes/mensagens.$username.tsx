import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Send } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { useAuth } from "@/lib/auth-context";
import { getChat, sendMessage } from "@/lib/messages.functions";

export const Route = createFileRoute("/mensagens/$username")({
  head: () => ({
    meta: [
      { title: "Conversa — Astro Rede" },
      { name: "description", content: "Conversa particular entre astrônomos no Astro Rede." },
      { property: "og:title", content: "Conversa — Astro Rede" },
      { property: "og:description", content: "Conversa particular entre astrônomos no Astro Rede." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Chat,
});

function Chat() {
  const { username } = Route.useParams();
  const { session } = useAuth();
  const qc = useQueryClient();
  const key = ["chat", username];
  const { data, isLoading } = useQuery({ queryKey: key, queryFn: () => getChat({ data: { username } }), enabled: !!session, refetchInterval: 5000 });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView(); }, [data?.messages.length]);

  if (isLoading || data === undefined) return <p className="py-16 text-center text-sm text-muted-foreground">Carregando…</p>;
  if (!data) return <p className="py-16 text-center text-sm text-muted-foreground">Astrônomo não encontrado.</p>;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || sending) return;
    setSending(true); setErr(null);
    try {
      await sendMessage({ data: { recipientId: data.other.id, text: t } });
      setText("");
      await qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ["chat-contacts"] });
    } catch (e) { setErr(e instanceof Error ? e.message : "Não foi possível enviar."); }
    finally { setSending(false); }
  };

  return (
    <main className="flex min-h-[calc(100vh-8rem)] flex-col px-4 pt-3">
      <div className="mb-3 flex items-center gap-3">
        <Link to="/mensagens" aria-label="Voltar"><ArrowLeft className="h-5 w-5" /></Link>
        <Link to="/perfil/$username" params={{ username }} className="flex items-center gap-3">
          <Avatar name={data.other.display_name} avatarPath={data.other.avatar_path} size="sm" />
          <div><p className="text-sm font-semibold">{data.other.display_name}</p><p className="text-xs text-muted-foreground">@{data.other.username}</p></div>
        </Link>
      </div>
      <div className="flex-1 space-y-2 pb-4">
        {data.messages.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma mensagem ainda. Diga olá! 🌌</p>}
        {data.messages.map((m) => (
          <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
            <p className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${m.mine ? "bg-primary text-primary-foreground" : "glass-card"}`}>{m.text}</p>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {data.canSend ? (
        <form onSubmit={send} className="glass-card sticky bottom-20 flex items-center gap-2 rounded-full px-4 py-2">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Escreva uma mensagem…"
            aria-label="Mensagem" className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
          <button type="submit" disabled={sending || !text.trim()} aria-label="Enviar" className="text-primary disabled:opacity-40"><Send className="h-5 w-5" /></button>
        </form>
      ) : (
        <p className="sticky bottom-20 rounded-2xl bg-secondary/60 p-3 text-center text-xs text-muted-foreground">Observe este astrônomo para enviar mensagens.</p>
      )}
      {err && <p className="mt-2 text-center text-xs text-destructive">{err}</p>}
    </main>
  );
}
