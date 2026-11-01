import { PrivateImage } from "./PrivateImage";
import { initials } from "@/lib/astro";

export function Avatar({ name, avatarPath, size = "md" }: { name: string; avatarPath?: string | null; size?: "sm" | "md" | "lg" }) {
  const s = size === "lg" ? "h-24 w-24 text-3xl" : size === "sm" ? "h-8 w-8 text-xs" : "h-11 w-11 text-sm";
  return (
    <div className={`avatar-ring shrink-0 rounded-full p-[2px] ${s}`}>
      {avatarPath ? (
        <PrivateImage bucket="avatars" path={avatarPath} alt={name} className="h-full w-full rounded-full bg-card object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-full bg-card font-display font-semibold text-foreground">
          {initials(name)}
        </div>
      )}
    </div>
  );
}
