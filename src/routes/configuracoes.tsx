import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, User } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Avatar } from "@/components/Avatar";

export const Route = createFileRoute("/configuracoes")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Configurações — Astro Rede" },
      { name: "description", content: "Gerencie sua conta no Astro Rede." },
      { property: "og:title", content: "Configurações — Astro Rede" },
      { property: "og:description", content: "Gerencie sua conta." },
    ],
  }),
  component: Settings,
});

function Settings() {
  const { profile, session, signOut } = useAuth();
  const nav = useNavigate();
  const queryClient = useQueryClient();

  const onSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    nav({ to: "/", replace: true });
  };

  return (
    <main className="px-4 pt-6">
      <h1 className="font-display text-2xl font-bold">Configurações</h1>

      <h2 className="mt-6 mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-primary">Conta conectada</h2>
      <div className="glass-card divide-y divide-border overflow-hidden rounded-2xl">
        <div className="flex items-center gap-3 p-4">
          <Avatar name={profile?.display_name ?? "?"} avatarPath={profile?.avatar_path ?? null} />
          <div className="flex-1">
            <p className="text-sm font-semibold">{profile?.display_name ?? "Carregando…"}</p>
            <p className="text-xs text-muted-foreground">@{profile?.username ?? "…"}</p>
            <p className="text-xs text-muted-foreground">{session?.user.email}</p>
          </div>
          <span className="flex items-center gap-1 text-xs font-medium text-primary"><User className="h-4 w-4" /> Ativa</span>
        </div>
        <button onClick={onSignOut} className="flex w-full items-center gap-3 p-4 text-left text-sm hover:bg-secondary/60">
          <LogOut className="h-5 w-5" /> Sair e entrar com outra conta
        </button>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Para usar outra conta (ex: uma Conta Pessoal e uma Conta de Astrofotografia), saia e entre com o outro e-mail.
      </p>
    </main>
  );
}
