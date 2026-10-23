import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, Home, User, Settings, X, Check, Sparkles, Repeat, PlusSquare, LogOut } from "lucide-react";
import { useAccount } from "@/lib/account-context";
import { Avatar } from "./Avatar";
import { AccountSwitcher } from "./AccountSwitcher";
import { LoginScreen } from "./LoginScreen";

export function AppShell({ children }: { children: ReactNode }) {
  const { current, accounts, switchTo, setSwitcherOpen, ready, loggedIn, logout } = useAccount();
  const [open, setOpen] = useState(false);
  if (!ready) return <div className="starfield min-h-screen" />;
  if (!loggedIn) return <LoginScreen />;

  return (
    <div className="starfield min-h-screen">
      <div className="mx-auto max-w-xl pb-24">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/70 px-4 py-3 backdrop-blur-xl">
          <button onClick={() => setOpen(true)} aria-label="Abrir menu"><Menu className="h-6 w-6" /></button>
          <Link to="/" className="font-display text-xl font-bold tracking-tight">
            Astro<span className="text-gradient">Rede</span>
          </Link>
          <Link to="/perfil/$username" params={{ username: current.username }}><Avatar name={current.name} username={current.username} size="sm" /></Link>
        </header>
        {children}
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-xl justify-around py-3">
          <Link to="/" activeOptions={{ exact: true }} className="nav-link"><Home className="h-6 w-6" /></Link>
          <Link to="/perfil/$username" params={{ username: current.username }} className="nav-link"><User className="h-6 w-6" /></Link>
          <Link to="/novo-post" className="nav-link" aria-label="Nova postagem"><PlusSquare className="h-6 w-6" /></Link>
          <Link to="/configuracoes" className="nav-link"><Settings className="h-6 w-6" /></Link>
        </div>
      </nav>

      <AccountSwitcher />
      {open && (
        <div className="fixed inset-0 z-40 flex">
          <div className="absolute inset-0 bg-background/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <aside className="glass-card relative flex h-full w-80 max-w-[85%] flex-col gap-6 rounded-r-3xl p-5">
            <div className="flex items-center justify-between">
              <span className="font-display text-lg font-bold">Contas</span>
              <button onClick={() => setOpen(false)} aria-label="Fechar"><X className="h-5 w-5" /></button>
            </div>
            <div className="space-y-2">
              {accounts.map((a) => (
                <button key={a.username} onClick={() => { switchTo(a.username); setOpen(false); }}
                  className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition ${a.username === current.username ? "bg-primary/15 ring-1 ring-primary/50" : "hover:bg-secondary"}`}>
                  <Avatar name={a.name} username={a.username} />
                  <div className="flex-1">
                    <p className="text-sm font-semibold">{a.name}</p>
                    <p className="text-xs text-muted-foreground">@{a.username}</p>
                  </div>
                  {a.username === current.username && <Check className="h-5 w-5 text-primary" />}
                </button>
              ))}
            </div>
            <div className="mt-auto space-y-1 border-t border-border pt-4 text-sm">
              <button onClick={() => { setOpen(false); logout(); }} className="flex w-full items-center gap-2 rounded-xl p-2 text-left hover:bg-secondary"><LogOut className="h-4 w-4" /> Sair</button>
              <button onClick={() => { setOpen(false); setSwitcherOpen(true); }} className="flex w-full items-center gap-3 rounded-xl p-2 hover:bg-secondary"><Repeat className="h-4 w-4" /> Trocar de Conta</button>
              <Link to="/configuracoes" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl p-2 hover:bg-secondary"><Settings className="h-4 w-4" /> Configurações</Link>
              <p className="flex items-center gap-3 p-2 text-muted-foreground"><Sparkles className="h-4 w-4" /> Céu limpo hoje à noite!</p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
