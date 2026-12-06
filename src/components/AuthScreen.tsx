import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

type Mode = "login" | "signup";

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const input =
    "w-full rounded-full border border-input bg-background px-4 py-2.5 text-sm outline-none focus:border-primary";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pass });
        if (error) throw error;
      } else {
        const clean = username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, "");
        if (!name.trim() || clean.length < 3) {
          setError("Preencha seu nome e um nome de usuário (mín. 3 letras).");
          setLoading(false);
          return;
        }
        const { data: free } = await supabase.rpc("username_available", { candidate: clean });
        if (free === false) {
          setError("Nome de usuário já utilizado. Tente outro.");
          setLoading(false);
          return;
        }
        const { error } = await supabase.auth.signUp({
          email,
          password: pass,
          options: { data: { username: clean, display_name: name.trim() } },
        });
        if (error) throw error;
        setNotice("Conta criada! Verifique seu e-mail para confirmar o cadastro e depois entre.");
        setMode("login");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado. Tente novamente.");
    } finally {
      setLoading(false);
    }
  };

  const oauth = async (provider: "google" | "lovable") => {
    setError("");
    const { error } = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (error) setError(error.message);
  };

  return (
    <div className="starfield flex min-h-screen items-center justify-center px-4">
      <div className="glass-card w-full max-w-sm space-y-5 rounded-3xl p-6">
        <div className="text-center">
          <h1 className="font-display text-3xl font-bold">
            Astro<span className="text-gradient">Rede</span>
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Entre para observar o céu com a comunidade</p>
        </div>

        <div className="grid grid-cols-2 rounded-full bg-secondary p-1 text-sm font-semibold">
          {(
            [
              ["login", "Entrar"],
              ["signup", "Criar conta"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setMode(k);
                setError("");
                setNotice("");
              }}
              className={`rounded-full py-2 transition ${mode === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
            >
              {l}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="space-y-3">
          {mode === "signup" && (
            <>
              <input className={input} placeholder="Seu nome (ex: Otávio Gonçalves)" value={name} onChange={(e) => setName(e.target.value)} />
              <input className={input} placeholder="Nome de usuário (ex: seu.nome)" value={username} onChange={(e) => setUsername(e.target.value)} />
            </>
          )}
          <input className={input} type="email" required placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input
            className={input}
            type="password"
            required
            minLength={6}
            placeholder="Senha (mín. 6 caracteres)"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
          />
          {error && <p className="text-xs text-destructive">{error}</p>}
          {notice && <p className="text-xs text-accent">{notice}</p>}
          <button disabled={loading} className="w-full rounded-full bg-primary py-2.5 font-semibold text-primary-foreground disabled:opacity-60">
            {loading ? "Aguarde…" : mode === "login" ? "Entrar" : "Criar conta"}
          </button>
        </form>

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="h-px flex-1 bg-border" /> ou <span className="h-px flex-1 bg-border" />
        </div>
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => oauth("google")}
            className="w-full rounded-full border border-border bg-secondary py-2.5 text-sm font-semibold hover:bg-secondary/70"
          >
            Continuar com Google
          </button>
          <button
            type="button"
            onClick={() => oauth("lovable")}
            className="w-full rounded-full border border-border bg-secondary py-2.5 text-sm font-semibold hover:bg-secondary/70"
          >
            Continuar com Lovable
          </button>
        </div>
      </div>
    </div>
  );
}
