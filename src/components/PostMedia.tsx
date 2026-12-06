import { useState } from "react";
import { PrivateImage } from "./PrivateImage";
import { postMedia, type FeedPost } from "@/lib/astro";

// Swipeable gallery (up to 5 photos/short videos) using native scroll-snap.
export function PostMedia({ post }: { post: Pick<FeedPost, "image_path" | "media_paths" | "title"> }) {
  const items = postMedia(post);
  const [index, setIndex] = useState(0);
  return (
    <div className="relative">
      <div
        className="flex aspect-square w-full snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {items.map((path, i) => (
          <div key={path} className="h-full w-full shrink-0 snap-center">
            <PrivateImage bucket="posts" path={path} alt={`${post.title} (${i + 1}/${items.length})`} width={1024} height={1024} loading="lazy" zoomable className="h-full w-full object-cover" />
          </div>
        ))}
      </div>
      {items.length > 1 && (
        <>
          <span className="absolute right-3 top-3 rounded-full bg-background/70 px-2 py-0.5 text-xs font-medium">
            {index + 1}/{items.length}
          </span>
          <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1.5">
            {items.map((p, i) => (
              <span key={p} className={`h-1.5 w-1.5 rounded-full ${i === index ? "bg-primary" : "bg-foreground/40"}`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
