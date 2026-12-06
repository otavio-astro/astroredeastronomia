import { VerifiedBadge } from "@/components/VerifiedBadge";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MapPin, Eye, Telescope, Camera, Compass, Aperture, Filter, Cog, ImagePlus, Plus, Trash2, Pencil, X, MessageCircle } from "lucide-react";
import { PrivateImage } from "@/components/PrivateImage";
import { Avatar } from "@/components/Avatar";
import { AvatarPicker } from "@/components/AvatarPicker";
import { useAuth } from "@/lib/auth-context";
import { addGear, deleteGear, getFeedAuthed, getProfileByUsername, getProfileExtras, toggleFollow, updateProfile } from "@/lib/feed.functions";

const icons: Record<string, typeof Telescope> = { "Telescópio": Telescope, "Lente": Aperture, "Câmera": Camera, "Montagem": Compass, "Filtro": Filter, "Motorização": Cog };
const gearTypes = ["Telescópio", "Lente", "Câmera", "Montagem", "Filtro", "Motorização"] as const;

export const Route = createFileRoute("/perfil/$username")({
  head: ({ params }) => {
    const t = `@${params.username} — Astro Rede`;
    return { meta: [{ property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { title: t }, { name: "description", content: "Perfil de astrofotógrafo no Astro Rede." }, { property: "og:title", content: t }, { property: "og:description", content: "Perfil de astrofotógrafo no Astro Rede." }] };
  },
  component: Profile,
});

function Profile() {
  const { username } = Route.useParams();
  const { session, profile: me, refreshProfile } = useAuth();
  const queryClient = useQueryClient();
  const [picker, setPicker] = useState(false);
  const [editing, setEditing] = useState(false);
  const [addingGear, setAddingGear] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["profile", username],
    queryFn: () => getProfileByUsername({ data: { username } }),
    enabled: !!session,
  });
  const { data: extras } = useQuery({
    queryKey: ["profile-extras", data?.profile.id],
    queryFn: () => {
      if (!data) throw new Error("Perfil não encontrado.");
      return getProfileExtras({ data: { profileId: data.profile.id } });
    },
    enabled: !!data && !!session,
  });
  const { data: feed } = useQuery({ queryKey: ["feed"], queryFn: () => getFeedAuthed(), enabled: !!session });

  if (isLoading) return <main className="px-4 pt-6"><p className="py-16 text-center text-sm text-muted-foreground">Carregando perfil…</p></main>;
  if (!data) return <main className="px-4 pt-6"><p className="py-16 text-center text-sm text-muted-foreground">Perfil não encontrado.</p></main>;

  const { profile, gear, followers, following, postCount } = data;
  const isMe = me?.id === profile.id;
  const observing = extras?.isFollowing ?? false;
  const userPosts = (feed ?? []).filter((p) => p.user_id === profile.id);

  const onObserve = async () => {
    await toggleFollow({ data: { profileId: profile.id, follow: !observing } });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["profile", username] }),
      queryClient.invalidateQueries({ queryKey: ["profile-extras", profile.id] }),
      queryClient.invalidateQueries({ queryKey: ["following"] }),
    ]);
  };

  return (
    <main className="px-4 pt-6">
      <section>
        <div className="flex items-center gap-5">
          {isMe ? (
            <button onClick={() => setPicker(true)} aria-label="Alterar foto de perfil" className="relative">
              <Avatar name={profile.display_name} avatarPath={profile.avatar_path} size="lg" />
              <span className="absolute bottom-0 right-0 rounded-full bg-primary p-1.5 text-primary-foreground"><ImagePlus className="h-4 w-4" /></span>
            </button>
          ) : <Avatar name={profile.display_name} avatarPath={profile.avatar_path} size="lg" />}
          {picker && <AvatarPicker onClose={() => setPicker(false)} />}
          <div className="flex flex-1 justify-around text-center">
            <Stat n={postCount} l="Capturas" />
            <Stat n={followers} l="Observadores" />
            <Stat n={following} l="Observando" />
          </div>
        </div>
        <h1 className="mt-4 font-display text-2xl font-bold">{profile.display_name}</h1>
        <p className="text-sm text-muted-foreground">@{profile.username} <VerifiedBadge username={profile.username} />{profile.kind ? ` · ${profile.kind}` : ""}</p>
        {profile.bio && <p className="mt-3 text-sm">{profile.bio}</p>}
        {isMe && me?.location && <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{me?.location}</p>}
        {isMe ? (
          <button onClick={() => setEditing(true)}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-primary/60 py-2.5 text-sm font-semibold text-primary transition">
            <Pencil className="h-4 w-4" /> Editar perfil
          </button>
        ) : (
          <div className="mt-4 flex gap-2">
            <button onClick={onObserve}
              className={`flex flex-1 items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold transition ${observing ? "border border-primary/60 text-primary" : "bg-primary text-primary-foreground"}`}>
              <Eye className="h-4 w-4" />
              {observing ? "Observando ✓" : "Observar Astrônomo"}
            </button>
            {observing && (
              <Link to="/mensagens/$username" params={{ username: profile.username }}
                className="flex flex-1 items-center justify-center gap-2 rounded-full border border-primary/60 py-2.5 text-sm font-semibold text-primary">
                <MessageCircle className="h-4 w-4" /> Mensagem
              </Link>
            )}
          </div>
        )}
      </section>

      {editing && me && (
        <EditProfileForm
          initial={{ display_name: me.display_name, bio: me.bio, location: me.location, kind: me.kind }}
          onClose={() => setEditing(false)}
          onSaved={async () => { await refreshProfile(); await queryClient.invalidateQueries({ queryKey: ["profile", username] }); setEditing(false); }}
        />
      )}

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Minha Garagem de Equipamentos</h2>
          {isMe && (
            <button onClick={() => setAddingGear(true)} aria-label="Adicionar equipamento" className="rounded-full bg-primary/15 p-2 text-primary"><Plus className="h-4 w-4" /></button>
          )}
        </div>
        {addingGear && (
          <GearForm
            onClose={() => setAddingGear(false)}
            onSaved={async () => { await queryClient.invalidateQueries({ queryKey: ["profile", username] }); setAddingGear(false); }}
          />
        )}
        <div className="grid gap-3">
          {gear.length === 0 && <p className="text-sm text-muted-foreground">Nenhum equipamento cadastrado ainda.</p>}
          {gear.map((g) => {
            const Icon = icons[g.type] ?? Telescope;
            return (
              <div key={g.id} className="glass-card flex items-center gap-4 rounded-2xl p-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary"><Icon className="h-5 w-5" /></div>
                <div className="flex-1">
                  <p className="text-sm font-semibold">{g.name}</p>
                  <p className="text-xs text-muted-foreground">{g.detail}</p>
                </div>
                <span className="rounded-full border border-border px-2.5 py-1 text-[10px] uppercase tracking-wider text-accent">{g.type}</span>
                {isMe && (
                  <button
                    aria-label="Remover equipamento"
                    onClick={async () => { await deleteGear({ data: { id: g.id } }); await queryClient.invalidateQueries({ queryKey: ["profile", username] }); }}
                    className="text-muted-foreground hover:text-destructive"
                  ><Trash2 className="h-4 w-4" /></button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-semibold">Capturas</h2>
        {userPosts.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma captura ainda.</p> : (
          <div className="grid grid-cols-3 gap-1 overflow-hidden rounded-2xl">
            {userPosts.map((p) => <PrivateImage key={p.id} bucket="posts" path={p.image_path} alt={p.title} loading="lazy" width={1024} height={1024} className="aspect-square w-full object-cover" />)}
          </div>
        )}
      </section>
    </main>
  );
}

function EditProfileForm({ initial, onClose, onSaved }: {
  initial: { display_name: string; bio: string; location: string; kind: string | null };
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [f, setF] = useState({ ...initial, kind: initial.kind ?? "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.display_name.trim()) return setError("O nome é obrigatório.");
    setBusy(true);
    setError("");
    try {
      await updateProfile({ data: { display_name: f.display_name.trim(), bio: f.bio, location: f.location, kind: f.kind.trim() || null } });
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="glass-card mt-4 space-y-3 rounded-3xl p-4">
      <div className="flex items-center justify-between">
        <p className="font-display font-semibold">Editar perfil</p>
        <button type="button" onClick={onClose} aria-label="Fechar"><X className="h-5 w-5" /></button>
      </div>
      <input className={input} placeholder="Nome" value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} />
      <textarea className={input} rows={2} placeholder="Bio" value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} />
      <input className={input} placeholder="Localização (ex: Serra da Mantiqueira, BR)" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} />
      <input className={input} placeholder="Tipo de conta (ex: Conta de Astrofotografia)" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} />
      {error && <p className="text-xs text-destructive">{error}</p>}
      <button disabled={busy} className="w-full rounded-full bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">
        {busy ? "Salvando…" : "Salvar"}
      </button>
    </form>
  );
}

function GearForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => Promise<void> }) {
  const [f, setF] = useState<{ type: (typeof gearTypes)[number]; name: string; detail: string }>({ type: "Telescópio", name: "", detail: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim()) return setError("Informe o nome do equipamento.");
    setBusy(true);
    setError("");
    try {
      await addGear({ data: { type: f.type, name: f.name.trim(), detail: f.detail.trim() } });
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="glass-card mb-3 space-y-3 rounded-3xl p-4">
      <div className="flex items-center justify-between">
        <p className="font-display font-semibold">Novo equipamento</p>
        <button type="button" onClick={onClose} aria-label="Fechar"><X className="h-5 w-5" /></button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {gearTypes.map((t) => (
          <button type="button" key={t} onClick={() => setF({ ...f, type: t })}
            className={`rounded-full py-2 text-xs font-semibold transition ${f.type === t ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
            {t}
          </button>
        ))}
      </div>
      <input className={input} placeholder="Nome (ex: Sky-Watcher Esprit 100ED)" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <input className={input} placeholder="Detalhe (ex: Refrator APO · f/5.5)" value={f.detail} onChange={(e) => setF({ ...f, detail: e.target.value })} />
      {error && <p className="text-xs text-destructive">{error}</p>}
      <button disabled={busy} className="w-full rounded-full bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-60">
        {busy ? "Salvando…" : "Adicionar à garagem"}
      </button>
    </form>
  );
}

function Stat({ n, l }: { n: number; l: string }) {
  return <div><p className="font-display text-lg font-bold">{n.toLocaleString("pt-BR")}</p><p className="text-xs text-muted-foreground">{l}</p></div>;
}
