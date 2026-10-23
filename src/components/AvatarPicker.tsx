import { useState } from "react";
import { Camera, Image as ImageIcon, Link2, Trash2, X } from "lucide-react";
import { useAccount } from "@/lib/account-context";

function toSquare(file: File): Promise<string> {
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height), out = 320;
      const c = document.createElement("canvas");
      c.width = c.height = out;
      c.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, out, out);
      res(c.toDataURL("image/jpeg", 0.85));
    };
    img.src = URL.createObjectURL(file);
  });
}

export function AvatarPicker({ onClose }: { onClose: () => void }) {
  const { setAvatar } = useAccount();
  const [url, setUrl] = useState("");
  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) { setAvatar(await toSquare(f)); onClose(); }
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
        <label className={row}><ImageIcon className="h-5 w-5 text-accent" /> Escolher da galeria
          <input type="file" accept="image/*" className="hidden" onChange={pick} /></label>
        <label className={row}><Camera className="h-5 w-5 text-accent" /> Tirar foto com a câmera
          <input type="file" accept="image/*" capture="user" className="hidden" onChange={pick} /></label>
        <form className="flex items-center gap-2 p-3" onSubmit={(e) => { e.preventDefault(); if (url.trim()) { setAvatar(url.trim()); onClose(); } }}>
          <Link2 className="h-5 w-5 shrink-0 text-accent" />
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Colar link de uma imagem"
            className="min-w-0 flex-1 rounded-full border border-input bg-background px-3 py-1.5 text-sm outline-none focus:border-primary" />
          <button className="rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground">Usar</button>
        </form>
        <button onClick={() => { setAvatar(null); onClose(); }} className={`${row} text-destructive`}><Trash2 className="h-5 w-5" /> Remover foto</button>
      </div>
    </div>
  );
}
