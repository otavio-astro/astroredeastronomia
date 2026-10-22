import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ImagePlus } from "lucide-react";
import { useAccount } from "@/lib/account-context";

export const Route = createFileRoute("/novo-post")({
  head: () => ({
    meta: [
      { title: "Nova postagem — Astro Rede" },
      { name: "description", content: "Publique sua astrofotografia com a ficha técnica completa." },
      { property: "og:title", content: "Nova postagem — Astro Rede" },
      { property: "og:description", content: "Compartilhe sua foto do céu na Astro Rede." },
    ],
  }),
  component: NewPost,
});

function resize(file: File): Promise<string> {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const max = 1080, s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = img.width * s; c.height = img.height * s;
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL("image/jpeg", 0.8));
    };
    img.src = URL.createObjectURL(file);
  });
}

function NewPost() {
  const { addPost } = useAccount();
  const nav = useNavigate();
  const [image, setImage] = useState("");
  const [f, setF] = useState({ title: "", caption: "", telescope: "", camera: "", mount: "", exposure: "" });
  const [error, setError] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!image || !f.title.trim()) return setError("Adicione uma foto e um título.");
    try {
      addPost({ image, title: f.title, caption: f.caption,
        specs: { telescope: f.telescope || "—", camera: f.camera || "—", mount: f.mount || "—", exposure: f.exposure || "—" } });
      nav({ to: "/" });
    } catch { setError("Não foi possível salvar. Tente uma imagem menor."); }
  };

  const input = "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary";
  return (
    <main className="px-3 pt-4">
      <form onSubmit={submit} className="glass-card space-y-4 rounded-3xl p-4">
        <h1 className="font-display text-lg font-bold">Nova postagem</h1>
        <label className="flex aspect-square cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-border bg-secondary/50">
          {image ? <img src={image} alt="Prévia" className="h-full w-full object-cover" /> :
            <span className="flex flex-col items-center gap-2 text-sm text-muted-foreground"><ImagePlus className="h-8 w-8" />Escolher foto do céu</span>}
          <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setImage(await resize(file)); }} />
        </label>
        <input className={input} placeholder="Título (ex: Nebulosa de Órion)" value={f.title} onChange={set("title")} />
        <textarea className={input} rows={2} placeholder="Legenda" value={f.caption} onChange={set("caption")} />
        <p className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Ficha técnica</p>
        <div className="grid grid-cols-2 gap-2">
          <input className={input} placeholder="Telescópio" value={f.telescope} onChange={set("telescope")} />
          <input className={input} placeholder="Câmera" value={f.camera} onChange={set("camera")} />
          <input className={input} placeholder="Montagem" value={f.mount} onChange={set("mount")} />
          <input className={input} placeholder="Tempo de exposição" value={f.exposure} onChange={set("exposure")} />
        </div>
        {error && <p className="text-xs text-destructive">{error}</p>}
        <button className="w-full rounded-full bg-primary py-2.5 font-semibold text-primary-foreground">Publicar</button>
      </form>
    </main>
  );
}
