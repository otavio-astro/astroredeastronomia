import { createFileRoute, notFound } from "@tanstack/react-router";
import { MapPin, Telescope, Camera, Compass, Aperture } from "lucide-react";
import { getUser, posts } from "@/lib/astro-data";
import { Avatar } from "@/components/Avatar";

const icons = { "Telescópio": Telescope, "Lente": Aperture, "Câmera": Camera, "Montagem": Compass };

export const Route = createFileRoute("/perfil/$username")({
  loader: ({ params }) => {
    const user = getUser(params.username);
    if (!user) throw notFound();
    return { user };
  },
  head: ({ loaderData }) => {
    const t = loaderData ? `${loaderData.user.name} — Astrogram` : "Perfil — Astrogram";
    const d = loaderData?.user.bio ?? "Perfil de astrofotógrafo no Astrogram.";
    return { meta: [{ title: t }, { name: "description", content: d }, { property: "og:title", content: t }, { property: "og:description", content: d }] };
  },
  component: Profile,
});

function Profile() {
  const { user } = Route.useLoaderData();
  const userPosts = posts.filter((p) => p.username === user.username);

  return (
    <main className="px-4 pt-6">
      <section className="flex flex-col items-center text-center">
        <Avatar name={user.name} size="lg" />
        <h1 className="mt-4 font-display text-2xl font-bold">{user.name}</h1>
        <p className="text-sm text-muted-foreground">@{user.username}</p>
        <p className="mt-3 max-w-sm text-sm">{user.bio}</p>
        <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><MapPin className="h-3.5 w-3.5" />{user.location}</p>
        <div className="mt-5 flex gap-8">
          <Stat n={userPosts.length} l="Capturas" />
          <Stat n={user.gear.length} l="Equipamentos" />
          <Stat n={userPosts.reduce((s, p) => s + p.likes, 0)} l="Estrelas" />
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-semibold">Minha Garagem de Equipamentos</h2>
        <div className="grid gap-3">
          {user.gear.map((g) => {
            const Icon = icons[g.type];
            return (
              <div key={g.name} className="glass-card flex items-center gap-4 rounded-2xl p-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15 text-primary"><Icon className="h-5 w-5" /></div>
                <div className="flex-1">
                  <p className="text-sm font-semibold">{g.name}</p>
                  <p className="text-xs text-muted-foreground">{g.detail}</p>
                </div>
                <span className="rounded-full border border-border px-2.5 py-1 text-[10px] uppercase tracking-wider text-accent">{g.type}</span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-3 font-display text-lg font-semibold">Capturas</h2>
        {userPosts.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma captura ainda.</p> : (
          <div className="grid grid-cols-3 gap-1 overflow-hidden rounded-2xl">
            {userPosts.map((p) => <img key={p.id} src={p.image} alt={p.title} loading="lazy" width={1024} height={1024} className="aspect-square w-full object-cover" />)}
          </div>
        )}
      </section>
    </main>
  );
}

function Stat({ n, l }: { n: number; l: string }) {
  return <div><p className="font-display text-lg font-bold">{n.toLocaleString("pt-BR")}</p><p className="text-xs text-muted-foreground">{l}</p></div>;
}
