import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Moon, Sun, User } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Avatar } from "@/components/Avatar";
import { MyAccounts } from "@/components/MyAccounts";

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
  const [theme, setTheme] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const saved = localStorage.getItem("astro-theme");
    const isLight = saved === "light" || !document.documentElement.classList.contains("dark");
    setTheme(isLight ? "light" : "dark");
  }, []);

  const toggleTheme = (next: "dark" | "light") => {
    setTheme(next);
    localStorage.setItem("astro-theme", next);
    if (next === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const onSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    nav({ to: "/", replace: true });
  };

  return (
    <main className="px-4 pt-6 pb-24">
      <h1 className="font-display text-2xl font-bold">Configurações</h1>

      <h2 className="mt-6 mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-primary">Aparência</h2>
      <div className="glass-card grid grid-cols-2 gap-2 rounded-2xl p-2">
        <button
          type="button"
          onClick={() => toggleTheme("dark")}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
            theme === "dark" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary/60"
          }`}
        >
          <Moon className="h-4 w-4" />
          <span>Modo Escuro</span>
        </button>
        <button
          type="button"
          onClick={() => toggleTheme("light")}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
            theme === "light" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-secondary/60"
          }`}
        >
          <Sun className="h-4 w-4" />
          <span>Modo Iluminado</span>
        </button>
      </div>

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
      <MyAccounts />
    </main>
  );
}
