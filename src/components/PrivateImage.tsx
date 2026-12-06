import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { isAudioPath, isVideoPath, mediaUrl } from "@/lib/astro";

export function PrivateImage({ bucket, path, active = true, muted = true, zoomable = false, controls = false, ...props }: Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> & { bucket: "posts" | "avatars"; path: string; active?: boolean; muted?: boolean; zoomable?: boolean; controls?: boolean }) {
  const { session } = useAuth();
  const [src, setSrc] = useState<string>();
  const [full, setFull] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (active && !controls) void video.current?.play().catch(() => {});
    else video.current?.pause();
  }, [active, src]);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | undefined;
    setSrc(undefined);
    if (session) {
      void (async () => {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token || controller.signal.aborted) return;
        const response = await fetch(mediaUrl(bucket, path), {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) return;
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })().catch(() => {});
    }
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [bucket, path, session?.user.id]);
  if (isAudioPath(path)) return <audio src={src} controls className={props.className} aria-label={props.alt} />;
  if (isVideoPath(path)) {
    return <video ref={video} src={src} className={props.className} muted={controls ? false : muted} loop={!controls} playsInline autoPlay={active && !controls} controls={controls} aria-label={props.alt} />;
  }
  if (!zoomable) return <img {...props} src={src} />;
  return (
    <>
      <img {...props} src={src} onClick={() => src && setFull(true)} className={`${props.className ?? ""} cursor-zoom-in`} />
      {full && src && (
        <div role="dialog" aria-label="Imagem em tela cheia" className="fixed inset-0 z-[100] flex items-center justify-center bg-background/95" onClick={() => setFull(false)}>
          <button aria-label="Fechar" className="absolute right-4 top-4 rounded-full bg-secondary px-3 py-1 text-lg">✕</button>
          <img src={src} alt={props.alt} className="max-h-full max-w-full object-contain" />
        </div>
      )}
    </>
  );
}
