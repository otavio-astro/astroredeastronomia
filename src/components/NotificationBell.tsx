import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Bell, MessageCircle, Reply, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Notif = { id: string; type: string; message: string; read: boolean; created_at: string; post_id: string | null; actor_id: string | null };

export function NotificationBell({ profileId }: { profileId: string }) {
  const [items, setItems] = useState<Notif[]>([]);
  const [open, setOpen] = useState(false);
  const nav = useNavigate();

  const load = async () => {
    const { data } = await supabase
      .from("notifications")
      .select("id,type,message,read,created_at,post_id,actor_id")
      .eq("user_id", profileId)
      .eq("read", false)
      .order("created_at", { ascending: false })
      .limit(50);
    setItems(data ?? []);
  };

  useEffect(() => {
    void load();
    const ch = supabase
      .channel(`notif-${profileId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${profileId}` }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(ch); };
  }, [profileId]);

  const unread = items.some((n) => !n.read);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next && unread) {
      setItems((l) => l.map((n) => ({ ...n, read: true })));
      await supabase.from("notifications").update({ read: true }).eq("user_id", profileId).eq("read", false);
    }
    if (!next) setItems((l) => l.filter((n) => !n.read));
  };

  const go = async (n: Notif) => {
    setOpen(false);
    setItems((l) => l.filter((x) => x.id !== n.id));
    if (n.type === "direct_message" && n.actor_id) {
      const { data } = await supabase.from("profiles").select("username").eq("id", n.actor_id).maybeSingle();
      if (data) nav({ to: "/mensagens/$username", params: { username: data.username } });
    } else if (n.post_id) {
      nav({ to: "/flashes", search: { post: n.post_id } });
    }
  };

  return (
    <div className="relative">
      <button onClick={toggle} aria-label="Notificações" className="relative">
        <Bell className="h-6 w-6" />
        {unread && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-background" />}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={toggle} />
          <div className="glass-card absolute right-0 z-50 mt-3 max-h-96 w-80 max-w-[90vw] overflow-y-auto rounded-2xl p-2">
            <div className="px-2 py-1"><span className="font-display font-bold">Notificações</span></div>
            {items.length === 0 ? (
              <p className="p-4 text-center text-sm text-muted-foreground">Nenhuma notificação nova.</p>
            ) : items.map((n) => {
              const Icon = n.type === "reply" ? Reply : n.type === "direct_message" ? Send : MessageCircle;
              return (
                <button key={n.id} onClick={() => void go(n)}
                  className="flex w-full items-start gap-3 rounded-xl p-2 text-left text-sm hover:bg-secondary">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span className="flex-1">{n.message}<span className="block text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString("pt-BR")}</span></span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
