import { VerifiedBadge } from "@/components/VerifiedBadge";
import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Send, ImagePlus, Mic, Square, Smile, Pencil, Trash2, X } from "lucide-react";
import { PrivateImage } from "@/components/PrivateImage";
import { supabase } from "@/integrations/supabase/client";
import { Avatar } from "@/components/Avatar";
import { useAuth } from "@/lib/auth-context";
import { getChat, sendMessage, editMessage, deleteMessage, type ChatMessage } from "@/lib/messages.functions";
import { MAX_DM_PHOTOS, MAX_DM_VIDEO_SECONDS, validVideoDuration } from "@/lib/media-limits";

const STICKERS = ["🌌", "🔭", "🪐", "🌠", "🌕", "🚀", "👽", "☄️", "🌟", "🌗", "📡", "🛰️", "🌍", "😍"];
const MAX_FILE = 10 * 1024 * 1024;

const videoDuration = (f: File) => new Promise<number>((res) => { const v = document.createElement("video"); const url = URL.createObjectURL(f); v.preload = "metadata"; v.onloadedmetadata = () => { URL.revokeObjectURL(url); res(v.duration); }; v.onerror = () => { URL.revokeObjectURL(url); res(NaN); }; v.src = url; });

export const Route = createFileRoute("/mensagens/$username")({
  head: () => ({
    meta: [
      { title: "Conversa — Astro Rede" },
      { name: "description", content: "Conversa particular entre astrônomos no Astro Rede." },
      { property: "og:title", content: "Conversa — Astro Rede" },
      { property: "og:description", content: "Conversa particular entre astrônomos no Astro Rede." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Chat,
});

function Chat() {
  const { username } = Route.useParams();
  const { session, profile } = useAuth();
  const [stickers, setStickers] = useState(false);
  const [rec, setRec] = useState<MediaRecorder | null>(null);
  const qc = useQueryClient();
  const key = ["chat", username];
  const { data, isLoading } = useQuery({ queryKey: key, queryFn: () => getChat({ data: { username } }), enabled: !!session, refetchInterval: 5000 });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [selectedMsg, setSelectedMsg] = useState<ChatMessage | null>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView(); }, [data?.messages.length]);

  if (isLoading || data === undefined) return <p className="py-16 text-center text-sm text-muted-foreground">Carregando…</p>;
  if (!data) return <p className="py-16 text-center text-sm text-muted-foreground">Astrônomo não encontrado.</p>;

  const startPress = (m: ChatMessage) => {
    if (!m.mine || editId === m.id) return;
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = setTimeout(() => {
      setSelectedMsg(m);
      if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(40);
    }, 1500);
  };

  const cancelPress = () => {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };

  const post = async (payload: { text: string; mediaPath?: string; mediaKind?: "image" | "audio" | "sticker" | "video" }) => {
    setSending(true); setErr(null);
    try {
      await sendMessage({ data: { recipientId: data.other.id, ...payload } });
      await qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ["chat-contacts"] });
    } catch (e) { setErr(e instanceof Error ? e.message : "Não foi possível enviar."); }
    finally { setSending(false); }
  };

  const upload = async (blob: Blob, ext: string, kind: "image" | "audio" | "video") => {
    if (!profile) return;
    if (blob.size > MAX_FILE) return setErr("Arquivo grande demais (máximo 10 MB).");
    const path = `${profile.id}/dm/${crypto.randomUUID()}.${ext}`;
    setSending(true);
    const { error } = await supabase.storage.from("posts").upload(path, blob, blob.type ? { contentType: blob.type } : {});
    setSending(false);
    if (error) return setErr("Não foi possível enviar o arquivo.");
    await post({ text: "", mediaPath: path, mediaKind: kind });
  };

  const pickFiles = async (list: FileList | null) => {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    const videos = files.filter((f) => f.type.startsWith("video/"));
    const images = files.filter((f) => f.type.startsWith("image/"));
    if ((videos.length && images.length) || videos.length > 1) return setErr("Envie um vídeo por vez, ou até 5 fotos juntas.");
    if (images.length > MAX_DM_PHOTOS) return setErr("Você pode enviar no máximo 5 fotos juntas.");
    const video = videos[0];
    if (video) {
      if (!validVideoDuration(await videoDuration(video), MAX_DM_VIDEO_SECONDS)) return setErr("O vídeo precisa ter no máximo 30 segundos.");
      const ext = video.type.includes("webm") ? "webm" : video.type.includes("quicktime") ? "mov" : "mp4";
      return upload(video, ext, "video");
    }
    for (const f of images) {
      const ext = f.type === "image/gif" ? "gif" : f.type === "image/png" ? "png" : f.type === "image/webp" ? "webp" : "jpg";
      await upload(f, ext, "image");
    }
  };

  const saveEdit = async (id: string) => {
    const t = editText.trim();
    if (!t) return;
    try { await editMessage({ data: { id, text: t } }); setEditId(null); await qc.invalidateQueries({ queryKey: key }); }
    catch (e) { setErr(e instanceof Error ? e.message : "Não foi possível editar."); }
  };

  const remove = async (id: string) => {
    if (!confirm("Apagar esta mensagem?")) return;
    try {
      await deleteMessage({ data: { id } });
      setSelectedMsg(null);
      await qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ["chat-contacts"] });
    }
    catch (e) { setErr(e instanceof Error ? e.message : "Não foi possível apagar."); }
  };

  const toggleRec = async () => {
    if (rec) { rec.stop(); setRec(null); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      r.ondataavailable = (ev) => chunks.push(ev.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const type = r.mimeType || "audio/webm";
        void upload(new Blob(chunks, { type }), type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "weba", "audio");
      };
      r.start(); setRec(r);
    } catch { setErr("Permita o uso do microfone para gravar áudio."); }
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || sending) return;
    setSending(true); setErr(null);
    try {
      await sendMessage({ data: { recipientId: data.other.id, text: t } });
      setText("");
      await qc.invalidateQueries({ queryKey: key });
      void qc.invalidateQueries({ queryKey: ["chat-contacts"] });
    } catch (e) { setErr(e instanceof Error ? e.message : "Não foi possível enviar."); }
    finally { setSending(false); }
  };
    return (
    <main className="flex min-h-[calc(100vh-8rem)] flex-col px-4 pt-3">
      {selectedMsg ? (
       <div className="fixed left-4 right-4 top-16 z-50 flex items-center justify-between rounded-2xl border border-border bg-secondary px-3 py-2.5 shadow-lg">
         
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setSelectedMsg(null)} aria-label="Cancelar seleção" className="p-1 hover:text-primary">
              <X className="h-5 w-5" />
            </button>
            <span className="text-sm font-semibold">1 selecionada</span>
          </div>
          <div className="flex items-center gap-2">
            {!selectedMsg.media_kind && (
              <button
                type="button"
                aria-label="Editar mensagem"
                onClick={() => { setEditId(selectedMsg.id); setEditText(selectedMsg.text); setSelectedMsg(null); }}
                className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium hover:bg-background/50 hover:text-primary"
              >
                <Pencil className="h-4 w-4" />
                <span>Editar</span>
              </button>
            )}
            <button
              type="button"
              aria-label="Apagar mensagem"
              onClick={() => void remove(selectedMsg.id)}
              className="flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" />
              <span>Apagar</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="mb-3 flex items-center gap-3">
          <Link to="/mensagens" aria-label="Voltar"><ArrowLeft className="h-5 w-5" /></Link>
          <Link to="/perfil/$username" params={{ username }} className="flex items-center gap-3">
            <Avatar name={data.other.display_name} avatarPath={data.other.avatar_path} size="sm" />
            <div><p className="text-sm font-semibold">{data.other.display_name}</p><p className="text-xs text-muted-foreground">@{data.other.username} <VerifiedBadge username={data.other.username} /></p></div>
          </Link>
        </div>
      )}
      <div className="flex-1 space-y-2 pb-4" onClick={(e) => { if (e.target === e.currentTarget && selectedMsg) setSelectedMsg(null); }}>
        {data.messages.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma mensagem ainda. Diga olá! 🌌</p>}
        {data.messages.map((m) => {
          const isSelected = selectedMsg?.id === m.id;
          return (
            <div
              key={m.id}
              onPointerDown={() => startPress(m)}
              onPointerUp={cancelPress}
              onPointerLeave={cancelPress}
              onPointerCancel={cancelPress}
              onContextMenu={(e) => { if (m.mine) e.preventDefault(); }}
              onClick={() => { if (selectedMsg && m.mine) setSelectedMsg(isSelected ? null : m); }}
              className={`group flex select-none items-center gap-1 rounded-2xl px-1 py-0.5 transition-colors ${m.mine ? "justify-end" : "justify-start"} ${isSelected ? "bg-primary/20 ring-1 ring-primary/40" : ""}`}
            >
              {editId === m.id ? (
                <form onSubmit={(e) => { e.preventDefault(); void saveEdit(m.id); }} className="flex max-w-[80%] flex-1 items-center gap-2">
                  <input autoFocus value={editText} onChange={(e) => setEditText(e.target.value)} maxLength={1000} aria-label="Editar mensagem" className="w-full rounded-xl bg-secondary px-3 py-2 text-sm outline-none" />
                  <button type="submit" className="text-xs font-semibold text-primary">Salvar</button>
                  <button type="button" onClick={() => setEditId(null)} className="text-xs text-muted-foreground">Cancelar</button>
                </form>
              ) : m.media_kind === "sticker" ? (
                <span className="text-6xl" aria-label="Figurinha">{m.text}</span>
              ) : (
                <div className={`max-w-[80%] space-y-1 rounded-2xl px-3 py-2 text-sm ${m.mine ? "cursor-pointer bg-primary text-primary-foreground" : "glass-card"}`}>
                  {m.media_path && <PrivateImage bucket="posts" path={m.media_path} alt={m.media_kind === "audio" ? "Áudio" : m.media_kind === "video" ? "Vídeo" : "Foto"} zoomable={m.media_kind === "image"} controls={m.media_kind === "video"} className={m.media_kind === "audio" ? "w-60 max-w-full" : "max-h-72 rounded-xl"} />}
                  {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                </div>
              )}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      {data.canSend ? (
        <div className="sticky bottom-20">
          {stickers && (
            <div className="glass-card mb-2 grid grid-cols-6 gap-2 rounded-2xl p-3">
              {STICKERS.map((st) => <button key={st} type="button" className="text-3xl" onClick={() => { setStickers(false); void post({ text: st, mediaKind: "sticker" }); }}>{st}</button>)}
            </div>
          )}
          <form onSubmit={send} className="glass-card flex items-center gap-2 rounded-full px-4 py-2">
            <label aria-label="Enviar fotos, GIF ou vídeo" className="cursor-pointer text-muted-foreground hover:text-primary">
              <ImagePlus className="h-5 w-5" />
              <input type="file" accept="image/*,video/*" multiple className="hidden" onChange={(e) => { void pickFiles(e.target.files); e.target.value = ""; }} />
            </label>
            <button type="button" aria-label="Figurinhas" onClick={() => setStickers(!stickers)} className="text-muted-foreground hover:text-primary"><Smile className="h-5 w-5" /></button>
            <button type="button" aria-label={rec ? "Parar gravação" : "Gravar áudio"} onClick={toggleRec} className={rec ? "animate-pulse text-destructive" : "text-muted-foreground hover:text-primary"}>{rec ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}</button>
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Escreva uma mensagem…" aria-label="Mensagem" className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
            <button type="submit" disabled={sending || !text.trim()} aria-label="Enviar" className="text-primary disabled:opacity-40"><Send className="h-5 w-5" /></button>
          </form>
        </div>
      ) : (
        <p className="sticky bottom-20 rounded-2xl bg-secondary/60 p-3 text-center text-xs text-muted-foreground">Observe este astrônomo para enviar mensagens.</p>
      )}
      {err && <p className="mt-2 text-center text-xs text-destructive">{err}</p>}
    </main>
  );
              }
                                                                                                                                        
