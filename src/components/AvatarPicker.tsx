import { useState } from "react";
import { Camera, Image as ImageIcon, Trash2, X, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { updateProfile } from "@/lib/feed.functions";

function toSquareJpeg(file: File): Promise<Blob> {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height), out = 320;
      const c = document.createElement("canvas");
      c.width = c.height = out;
      c.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, out, out);
      c.toBlob((b) => (b ? res(b) : rej(new Error("Falha ao processar imagem"))), "image/jpeg", 0.85);
    };
    img.onerror = () => rej(new Error("Imagem inválida"));
    img.src = URL.createObjectURL(file);
  });
}

export function AvatarPicker({ onClose }: { onClose: () => void }) {
  const { session, profile, refreshProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (path: string | null) => {
    if (!profile) return;
    setBusy(true);
    setError("");
    try {
      await updateProfile({
        data: {
          display_name: profile.display_name,
          bio: profile.bio,
          location: profile.location,
          kind: profile.kind,
          avatar_path: path,
        },
      });
      await refreshProfile();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  };

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !session || !profile) return;
    setBusy(true);
    setError("");
    try {
      const blob = await toSquareJpeg(f);
      const path = `${profile!.id}/avatar.jpg`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, blob, { upsert: true, contentType: "image/jpeg" });
      if (upErr) throw upErr;
      await save(path);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível enviar a foto.");
      setBusy(false);
    }
  };

  const row = "flex w-full cursor-pointer items-center gap-3 rounded-2xl p-3 text-sm hover:bg-secondary";
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-background/70 backdrop-blur-sm" onClick={onClose} />
      <div className="glass-card relative w-full max-w-sm space-y-1 rounded-t-3xl p-4 sm:rounded-3xl">
        <div className="mb-2 flex items-center justify-between">
          <p className="font-display font-semibold">Foto de perfil</p>
          <button onClick={onClose} aria-label="Fechar"><X className="h-5 w-5" /></button>
        </div>
        {busy && <p className="flex items-center gap-2 p-3 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Enviando…</p>}
        {error && <p className="p-3 text-xs text-destructive">{error}</p>}
        <label className={row}><ImageIcon className="h-5 w-5 text-accent" /> Escolher da galeria
          <input type="file" accept="image/*" className="hidden" disabled={busy} onChange={pick} /></label>
        <label className={row}><Camera className="h-5 w-5 text-accent" /> Tirar foto com a câmera
          <input type="file" accept="image/*" capture="user" className="hidden" disabled={busy} onChange={pick} /></label>
        <button onClick={() => save(null)} disabled={busy} className={`${row} text-destructive`}><Trash2 className="h-5 w-5" /> Remover foto</button>
      </div>
    </div>
  );
}
