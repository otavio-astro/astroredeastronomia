import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, Home, User, Settings, X, Sparkles, PlusSquare, LogOut, Search, MessageCircle } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Avatar } from "./Avatar";
import { AuthScreen } from "./AuthScreen";
import { NotificationBell } from "./NotificationBell";
import { FlashesIcon } from "./FlashesIcon";

export function AppShell({ children }: { children: ReactNode }) {
  const { ready, session, profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  if (!ready) return <div className="starfield min-h-screen" />;
  if (!session) return <AuthScreen />;

  const username = profile?.username ?? "…";

  return (
    <div className="starfield min-h-screen">
      <div className="mx-auto max-w-xl pb-24">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/70 px-4 py-3 backdrop-blur-xl">
          <button onClick={() => setOpen(true)} aria-label="Abrir menu"><Menu className="h-6 w-6" /></button>
          <Link to="/" className="font-display text-xl font-bold tracking-tight">
            Astro<span className="text-gradient">Rede</span>
          </Link>
          <div className="flex items-center gap-4">
          {profile && <NotificationBell key={profile.id} profileId={profile.id} />}
          <Link to="/perfil/$username" params={{ username }}>
            <Avatar name={profile?.display_name ?? "?"} avatarPath={profile?.avatar_path ?? null} size="sm" />
          </Link>
          </div>
        </header>
        {children}
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-xl justify-around py-3">
          <Link to="/" activeOptions={{ exact: true }} className="nav-link"><Home className="h-6 w-6" /></Link>
          <Link to="/buscar" className="nav-link" aria-label="Buscar astrônomos"><Search className="h-6 w-6" /></Link>
          <Link to="/flashes" className="nav-link" aria-label="Flashes" title="Flashes"><FlashesIcon className="h-6 w-6" /></Link>
          <Link to="/perfil/$username" params={{ username }} className="nav-link"><User className="h-6 w-6" /></Link>
          <Link to="/novo-post" className="nav-link" aria-label="Nova postagem"><PlusSquare className="h-6 w-6" /></Link>
          <Link to="/mensagens" className="nav-link" aria-label="Mensagens"><MessageCircle className="h-6 w-6" /></Link>
          <Link to="/configuracoes" className="nav-link"><Settings className="h-6 w-6" /></Link>
        </div>
      </nav>

      {open && (
        <div className="fixed inset-0 z-40 flex">
          <div className="absolute inset-0 bg-background/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="glass-card relative flex h-full w-80 max-w-[85%] flex-col gap-6 rounded-r-3xl p-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-lg font-bold">Minha conta</span>
              <button onClick={() => setOpen(false)} aria-label="Fechar"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-secondary/60 p-3">
              <Avatar name={profile?.display_name ?? "?"} avatarPath={profile?.avatar_path ?? null} />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{profile?.display_name ?? "Carregando…"}</p>
                <p className="truncate text-xs text-muted-foreground">@{username}</p>
              </div>
            </div>
            <div className="mt-auto space-y-1 border-t border-border pt-4 text-sm">
              <Link to="/configuracoes" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl p-2 hover:bg-secondary"><Settings className="h-4 w-4" /> Configurações</Link>
              <button onClick={() => { setOpen(false); void signOut(); }} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-secondary"><LogOut className="h-4 w-4" /> Sair</button>
              <p className="flex items-center gap-3 p-2 text-muted-foreground"><Sparkles className="h-4 w-4" /> Céu limpo hoje à noite!</p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
