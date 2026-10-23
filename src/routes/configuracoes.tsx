import { createFileRoute } from "@tanstack/react-router";
import { Check, Plus, Repeat } from "lucide-react";
import { useAccount } from "@/lib/account-context";
import { Avatar } from "@/components/Avatar";

export const Route = createFileRoute("/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações — Astro Rede" },
      { name: "description", content: "Alterne entre suas contas conectadas no Astro Rede." },
      { property: "og:title", content: "Configurações — Astro Rede" },
      { property: "og:description", content: "Gerencie e alterne entre contas." },
    ],
  }),
  component: Settings,
});

function Settings() {
  const { current, accounts, switchTo, setSwitcherOpen } = useAccount();
  return (
    <main className="px-4 pt-6">
      <h1 className="font-display text-2xl font-bold">Configurações</h1>
      <button onClick={() => setSwitcherOpen(true)} className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3 text-sm font-semibold text-primary-foreground">
        <Repeat className="h-4 w-4" /> Trocar de Conta
      </button>
      <h2 className="mt-6 mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-primary">Contas conectadas</h2>
      <div className="glass-card divide-y divide-border overflow-hidden rounded-2xl">
        {accounts.map((a) => (
          <button key={a.username} onClick={() => switchTo(a.username)} className="flex w-full items-center gap-3 p-4 text-left hover:bg-secondary/60">
            <Avatar name={a.name} username={a.username} />
            <div className="flex-1">
              <p className="text-sm font-semibold">{a.name}</p>
              <p className="text-xs text-muted-foreground">@{a.username}</p>
            </div>
            {a.username === current.username
              ? <span className="flex items-center gap-1 text-xs font-medium text-primary"><Check className="h-4 w-4" /> Ativa</span>
              : <span className="text-xs text-muted-foreground">Alternar</span>}
          </button>
        ))}
        <div className="flex items-center gap-3 p-4 text-sm text-muted-foreground"><Plus className="h-5 w-5" /> Adicionar conta (em breve)</div>
      </div>
    </main>
  );
}
