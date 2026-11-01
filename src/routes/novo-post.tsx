import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { createPost } from "@/lib/feed.functions";

export const Route = createFileRoute("/novo-post")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { title: "Nova postagem — Astro Rede" },
      { name: "description", content: "Publique sua astrofotografia com a ficha técnica completa." },
      { property: "og:title", content: "Nova postagem — Astro Rede" },
      { property: "og:description", content: "Compartilhe sua foto do céu na Astro Rede." },
    ],
  }),
  component: NewPost,
});

function resizeToJpeg(file: File): Promise<Blob> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const max = 1080, s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? res(b) : rej(new Error("Falha ao processar imagem"))), "image/jpeg", 0.8);
    };
    img.onerror = () => rej(new Error("Imagem inválida"));
    img.src = URL.createObjectURL(file);
  });
}

function NewPost() {
  const { session } = useAuth();
  const nav = useNavigate();
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [f, setF] = useState({ title: "", caption: "", telescope: "", camera: "", mount: "", exposure: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !f.title.trim() || !session) return setError("Adicione uma foto e um título.");
    setBusy(true);
    setError("");
    try {
      const blob = await resizeToJpeg(file);
      const path = `${session.user.id}/${crypto.randomUUID()}.jpg`;
      const { error: upErr } = await supabase.storage.from("posts").upload(path, blob, { contentType: "image/jpeg" });
      if (upErr) throw upErr;
      await createPost({
        data: {
          imagePath: path,
          title: f.title.trim(),
          caption: f.caption,
          telescope: f.telescope || "—",
          camera: f.camera || "—",
          mount: f.mount || "—",
          exposure: f.exposure || "—",
        },
      });
      await queryClient.invalidateQueries({ queryKey: ["feed"] });
      nav({ to: "/" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível publicar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  };

  const input = "w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary";
  return (
    <main className="px-3 pt-4">
      <form onSubmit={submit} className="glass-card space-y-4 rounded-3xl p-4">
        <h1 className="font-display text-lg font-bold">Nova postagem</h1>
        <label className="flex aspect-square cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-dashed border-border bg-secondary/50">
          {preview ? <img src={preview} alt="Prévia" className="h-full w-full object-cover" /> :
            <span className="flex flex-col items-center gap-2 text-sm text-muted-foreground"><ImagePlus className="h-8 w-8" />Escolher foto do céu</span>}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => {
            const fl = e.target.files?.[0];
            if (fl) { setFile(fl); setPreview(URL.createObjectURL(fl)); }
          }} />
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
        <button disabled={busy} className="w-full rounded-full bg-primary py-2.5 font-semibold text-primary-foreground disabled:opacity-60">
          {busy ? "Publicando…" : "Publicar"}
        </button>
      </form>
    </main>
  );
}
