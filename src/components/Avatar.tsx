import { initials } from "@/lib/astro-data";
import { useAccount } from "@/lib/account-context";

export function Avatar({ name, username, size = "md" }: { name: string; username?: string; size?: "sm" | "md" | "lg" }) {
  const { avatarOf } = useAccount();
  const photo = username ? avatarOf(username) : undefined;
  const s = size === "lg" ? "h-24 w-24 text-3xl" : size === "sm" ? "h-8 w-8 text-xs" : "h-11 w-11 text-sm";
  return (
    <div className={`avatar-ring shrink-0 rounded-full p-[2px] ${s}`}>
      {photo ? (
        <img src={photo} alt={name} className="h-full w-full rounded-full bg-card object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center rounded-full bg-card font-display font-semibold text-foreground">
          {initials(name)}
        </div>
      )}
    </div>
  );
}
