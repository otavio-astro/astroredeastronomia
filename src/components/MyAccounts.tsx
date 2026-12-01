import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Avatar } from "./Avatar";
import { listMyAccounts, createAccount, switchAccount, deleteAccount } from "@/lib/accounts.functions";

export function MyAccounts() {
  const { refreshProfile } = useAuth();
  const qc = useQueryClient();
  const { data, refetch } = useQuery({ queryKey: ["my-accounts"], queryFn: () => listMyAccounts() });
  const [adding, setAdding] = useState(false);
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const afterChange = async () => {
    qc.clear();
    await refreshProfile();
    await refetch();
  };
  const onSwitch = async (id: string) => {
    setBusy(true); setErr(null);
    try { await switchAccount({ data: { profileId: id } }); await afterChange(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const { session } = useAuth();
  const onDelete = async (id: string, u: string) => {
    if (!confirm(`Apagar a conta @${u}? Posts, Garagem, comentários e mensagens dela serão apagados para sempre.`)) return;
    setBusy(true); setErr(null);
    try { await deleteAccount({ data: { profileId: id } }); await refetch(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  const onCreate = async (ev: React.FormEvent) => {
    ev.preventDefault(); setBusy(true); setErr(null);
    try {
      const { id } = await createAccount({ data: { username: username.trim().toLowerCase().replace(/^@/, ""), displayName: name } });
      await switchAccount({ data: { profileId: id } });
      setAdding(false); setUsername(""); setName("");
      await afterChange();
    } catch (e) {
      const m = (e as Error).message;
      setErr(m.startsWith("[") ? "Use 3 a 30 letras minúsculas, números, _ ou . no @usuário." : m);
    }
    setBusy(false);
  };

  const accounts = data?.accounts ?? [];
  return (
    <>
      <h2 className="mt-6 mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-primary">Minhas contas ({accounts.length}/3)</h2>
      <div className="glass-card divide-y divide-border overflow-hidden rounded-2xl">
        {accounts.map((a) => (
          <div key={a.id} className="flex items-center">
          <button disabled={busy || a.id === data?.activeId} onClick={() => onSwitch(a.id)} className="flex min-w-0 flex-1 items-center gap-3 p-4 text-left hover:bg-secondary/60 disabled:cursor-default">
            <Avatar name={a.display_name} avatarPath={a.avatar_path} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{a.display_name}</p>
              <p className="truncate text-xs text-muted-foreground">@{a.username}</p>
            </div>
            {a.id === data?.activeId ? <span className="flex items-center gap-1 text-xs font-medium text-primary"><Check className="h-4 w-4" /> Ativa</span> : <span className="text-xs text-muted-foreground">Trocar</span>}
          </button>
          {a.id !== data?.activeId && a.id !== session?.user.id && (
            <button disabled={busy} onClick={() => onDelete(a.id, a.username)} aria-label={`Apagar conta @${a.username}`} className="p-4 text-destructive hover:bg-secondary/60"><Trash2 className="h-4 w-4" /></button>
          )}
          </div>
        ))}
        {accounts.length < 3 && !adding && (
          <button onClick={() => setAdding(true)} className="flex w-full items-center gap-3 p-4 text-left text-sm hover:bg-secondary/60"><Plus className="h-5 w-5" /> Criar outra conta</button>
        )}
        {adding && (
          <form onSubmit={onCreate} className="space-y-2 p-4">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome" required maxLength={80} className="w-full rounded-xl bg-secondary px-3 py-2 text-sm outline-none" />
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="@usuário" required className="w-full rounded-xl bg-secondary px-3 py-2 text-sm outline-none" />
            <div className="flex gap-2">
              <button disabled={busy} className="flex-1 rounded-xl bg-primary py-2 text-sm font-semibold text-primary-foreground">Criar</button>
              <button type="button" onClick={() => setAdding(false)} className="flex-1 rounded-xl bg-secondary py-2 text-sm">Cancelar</button>
            </div>
          </form>
        )}
      </div>
      {err && <p className="mt-2 text-xs text-destructive">{err}</p>}
      <p className="mt-3 text-xs text-muted-foreground">Opcional: até 3 contas no mesmo e-mail. Cada conta tem posts, Garagem e mensagens separados.</p>
    </>
  );
}
