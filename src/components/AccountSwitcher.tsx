import { useState } from "react";
import { Check, X, Loader2 } from "lucide-react";
import { useAccount } from "@/lib/account-context";
import { Avatar } from "./Avatar";

export function AccountSwitcher() {
  const { current, accounts, switchTo, switcherOpen, setSwitcherOpen } = useAccount();
  const [switching, setSwitching] = useState<string | null>(null);
  if (!switcherOpen) return null;
  const mine = accounts.filter((a) => a.kind);

  const choose = (u: string) => {
    if (u === current.username) return setSwitcherOpen(false);
    setSwitching(u);
    setTimeout(() => { switchTo(u); setSwitching(null); setSwitcherOpen(false); }, 700);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-background/70 backdrop-blur-sm" onClick={() => setSwitcherOpen(false)} />
      <div role="dialog" aria-label="Trocar de Conta" className="glass-card relative m-3 w-full max-w-sm rounded-3xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Trocar de Conta</h2>
          <button onClick={() => setSwitcherOpen(false)} aria-label="Fechar"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-2">
          {mine.map((a) => (
            <button key={a.username} onClick={() => choose(a.username)}
              className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left transition ${a.username === current.username ? "bg-primary/15 ring-1 ring-primary/50" : "hover:bg-secondary"}`}>
              <Avatar name={a.name} username={a.username} />
              <div className="flex-1">
                <p className="text-sm font-semibold">{a.kind}</p>
                <p className="text-xs text-muted-foreground">@{a.username}</p>
              </div>
              {switching === a.username ? <Loader2 className="h-5 w-5 animate-spin text-primary" />
                : a.username === current.username && <Check className="h-5 w-5 text-primary" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
