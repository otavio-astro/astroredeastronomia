import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";
import { isVideoPath, mediaUrl } from "@/lib/astro";

export function PrivateImage({ bucket, path, ...props }: Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> & { bucket: "posts" | "avatars"; path: string }) {
  const { session } = useAuth();
  const [src, setSrc] = useState<string>();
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
  if (isVideoPath(path)) {
    return <video src={src} className={props.className} muted loop playsInline autoPlay controls={false} aria-label={props.alt} />;
  }
  return <img {...props} src={src} />;
}