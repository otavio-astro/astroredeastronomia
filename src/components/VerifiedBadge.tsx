import { BadgeCheck } from "lucide-react";

export const OFFICIAL_USERNAME = "astro_rede_oficial";

export function VerifiedBadge({ username, className = "h-3.5 w-3.5" }: { username: string; className?: string }) {
  if (username.toLowerCase() !== OFFICIAL_USERNAME) return null;
  return <BadgeCheck aria-label="Perfil verificado" className={`inline-block shrink-0 align-[-2px] text-primary ${className}`} />;
}
