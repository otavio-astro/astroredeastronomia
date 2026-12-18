import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { createPost } from "@/lib/feed.functions";
import { extractHashtags } from "@/lib/astro";
import { MAX_VIDEO_BYTES, validVideoDuration } from "@/lib/media-limits";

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
      const ctx = c.getContext("2d");
      if (!ctx) return rej(new Error("Falha ao processar imagem"));
      ctx.drawImage(img, 0, 0, c.width, c.height);
      c.toBlob((b) => (b ? res(b) : rej(new Error("Falha ao processar imagem"))), "image/jpeg", 0.8);
    };
    img.onerror = () => rej(new Error("Imagem inválida"));
    img.src = URL.createObjectURL(file);
  });
}

const MAX_ITEMS = 5;

function videoDuration(file: File): Promise<number> {
  return new Promise((res, rej) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    const url = URL.createObjectURL(file);
    v.onloadedmetadata = () => { URL.revokeObjectURL(url); res(v.duration); };
    v.onerror = () => { URL.revokeObjectURL(url); rej(new Error("Vídeo inválido")); };
    v.src = url;
  });
}

type Item = { file: File; preview: string; video: boolean };

function NewPost() {
  const { session, profile } = useAuth();
  const nav = useNavigate();
  const queryClient = useQueryClient();
  const [items, setItems] = useState<Item[]>([]);
  const [f, setF] = useState({ title: "", caption: "", telescope: "", camera: "", mount: "", exposure: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [withSpecs, setWithSpecs] = useState(true);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const detectedTags = extractHashtags(f.caption);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0 || !f.title.trim() || !session || !profile) return setError("Adicione pelo menos uma foto ou vídeo e um título.");
    setBusy(true);
    setError("");
    try {
      const paths: string[] = [];
      for (const it of items) {
        let blob: Blob = it.file, ext = "jpg", type = "image/jpeg";
        if (it.video) {
          type = it.file.type || "video/mp4";
          ext = type.includes("webm") ? "webm" : type.includes("quicktime") ? "mov" : "mp4";
        } else blob = await resizeToJpeg(it.file);
        const path = `${profile.id}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("posts").upload(path, blob, { contentType: type });
        if (upErr) throw upErr;
        paths.push(path);
      }
      const imagePath = paths[0];
      if (!imagePath) throw new Error("Adicione uma foto ou vídeo.");
      await createPost({
        data: {
          imagePath,
          mediaPaths: paths,
          title: f.title.trim(),
          caption: f.caption,
          telescope: withSpecs ? f.telescope || "—" : "—",
          camera: withSpecs ? f.camera || "—" : "—",
          mount: withSpecs ? f.mount || "—" : "—",
          exposure: withSpecs ? f.exposure || "—" : "—",
          hasSpecs: withSpecs,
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
        {items.length > 0 && (
          <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto">
            {items.map((it, i) => (
              <div key={it.preview} className="relative aspect-square w-4/5 shrink-0 snap-center overflow-hidden rounded-2xl">
                {it.video ? <video src={it.preview} muted loop autoPlay playsInline className="h-full w-full object-cover" /> :
                  <img src={it.preview} alt={`Prévia ${i + 1}`} className="h-full w-full object-cover" />}
                <button type="button" aria-label="Remover" onClick={() => setItems(items.filter((_, j) => j !== i))}
                  className="absolute right-2 top-2 rounded-full bg-background/80 p-1"><X className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        )}
        {items.length < MAX_ITEMS && (
          <label className="flex cursor-pointer items-center justify-center rounded-2xl border border-dashed border-border bg-secondary/50 py-8">
            <span className="flex flex-col items-center gap-2 text-center text-sm text-muted-foreground">
              <ImagePlus className="h-8 w-8" />
              {items.length === 0 ? "Escolher fotos ou vídeos do céu" : "Adicionar mais"}
              <span className="text-xs">Até 5 itens · vídeos de até 1 minuto · 10 MB</span>
            </span>
            <input type="file" accept="image/*,video/*" multiple className="hidden" onChange={async (e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              setError("");
              const next = [...items];
              for (const fl of files) {
                if (next.length >= MAX_ITEMS) { setError("Máximo de 5 fotos ou vídeos por postagem."); break; }
                const video = fl.type.startsWith("video/");
                if (video) {
                  const d = await videoDuration(fl).catch(() => Infinity);
                  if (!validVideoDuration(d)) { setError("O vídeo precisa ter no máximo 1 minuto."); continue; }
                  if (fl.size > MAX_VIDEO_BYTES) { setError("O vídeo é grande demais (máximo 10 MB)."); continue; }
                } else if (!fl.type.startsWith("image/")) continue;
                next.push({ file: fl, preview: URL.createObjectURL(fl), video });
              }
              setItems(next);
            }} />
          </label>
        )}
        <input className={input} placeholder="Título (ex: Nebulosa de Órion)" value={f.title} onChange={set("title")} />
        <div className="space-y-1.5">
          <textarea
            className={input}
            rows={2}
            placeholder="Legenda (use #hashtags como #pleiades #m45 #astrofotografia)"
            value={f.caption}
            onChange={set("caption")}
          />
          {detectedTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {detectedTags.map((tag) => (
                <span key={tag} className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-medium text-primary">
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>
        <button type="button" role="switch" aria-checked={withSpecs} onClick={() => setWithSpecs(!withSpecs)}
          className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${withSpecs ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>
          <span className={`h-3 w-3 rounded-full ${withSpecs ? "bg-primary" : "bg-muted"}`} /> Com ficha técnica
        </button>
        {withSpecs && <><p className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Ficha técnica</p>
        <div className="grid grid-cols-2 gap-2">
          <input className={input} placeholder="Telescópio" value={f.telescope} onChange={set("telescope")} />
          <input className={input} placeholder="Câmera" value={f.camera} onChange={set("camera")} />
          <input className={input} placeholder="Montagem" value={f.mount} onChange={set("mount")} />
          <input className={input} placeholder="Tempo de exposição" value={f.exposure} onChange={set("exposure")} />
        </div></>}
        {error && <p className="text-xs text-destructive">{error}</p>}
        <button disabled={busy} className="w-full rounded-full bg-primary py-2.5 font-semibold text-primary-foreground disabled:opacity-60">
          {busy ? "Publicando…" : "Publicar"}
        </button>
      </form>
    </main>
  );
                     }
                    
