import { useState } from "react";
import { useAccount } from "@/lib/account-context";
import { Avatar } from "./Avatar";

export function LoginScreen() {
  const { accounts, login } = useAccount();
  const [user, setUser] = useState(accounts[0]!.username);
  const [pass, setPass] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pass.length < 4) return setError("A senha precisa ter pelo menos 4 caracteres.");
    setError("");
    setLoading(true);
    setTimeout(() => login(user), 600);
  };

  return (
    <div className="starfield flex min-h-screen items-center justify-center px-4">
      <form onSubmit={submit} className="glass-card w-full max-w-sm space-y-5 rounded-3xl p-6">
        <div className="text-center">
          <h1 className="font-display text-3xl font-bold">Astro<span className="text-gradient">Rede</span></h1>
          <p className="mt-1 text-sm text-muted-foreground">Entre para observar o céu com a comunidade</p>
        </div>
        <div className="space-y-2">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Escolha sua conta</p>
          {accounts.map((a) => (
            <button type="button" key={a.username} onClick={() => setUser(a.username)}
              className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-left transition ${user === a.username ? "bg-primary/15 ring-1 ring-primary/50" : "hover:bg-secondary"}`}>
              <Avatar name={a.name} username={a.username} size="sm" />
              <div><p className="text-sm font-semibold">{a.name}</p><p className="text-xs text-muted-foreground">@{a.username}</p></div>
            </button>
          ))}
        </div>
        <div>
          <label className="text-xs uppercase tracking-wider text-muted-foreground">Senha</label>
          <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Qualquer senha (teste)"
            className="mt-1 w-full rounded-full border border-input bg-background px-4 py-2.5 text-sm outline-none focus:border-primary" />
          {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
        </div>
        <button disabled={loading} className="w-full rounded-full bg-primary py-2.5 font-semibold text-primary-foreground disabled:opacity-60">
          {loading ? "Entrando…" : "Entrar"}
        </button>
        <p className="text-center text-[11px] text-muted-foreground">Modo de teste: os dados ficam salvos só neste navegador.</p>
      </form>
    </div>
  );
}
