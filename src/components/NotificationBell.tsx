import { useEffect, useState } from "react";
import { Bell, Star, MessageCircle, Moon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Notif = { id: string; type: string; message: string; read: boolean; created_at: string };

export function NotificationBell({ profileId }: { profileId: string }) {
  const [items, setItems] = useState<Notif[]>([]);
  const [open, setOpen] = useState(false);

  const load = async () => {
    const { data } = await supabase
      .from("notifications")
      .select("id,type,message,read,created_at")
      .eq("user_id", profileId)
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

  const unread = items.filter((n) => !n.read).length;

  const markAll = async () => {
    setItems((l) => l.map((n) => ({ ...n, read: true })));
    await supabase.from("notifications").update({ read: true }).eq("user_id", profileId).eq("read", false);
  };
  const markOne = async (id: string) => {
    setItems((l) => l.map((n) => (n.id === id ? { ...n, read: true } : n)));
    await supabase.from("notifications").update({ read: true }).eq("id", id);
  };

  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-label="Notificações" className="relative">
        <Bell className="h-6 w-6" />
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="glass-card absolute right-0 z-50 mt-3 max-h-96 w-80 max-w-[90vw] overflow-y-auto rounded-2xl p-2">
            <div className="flex items-center justify-between px-2 py-1">
              <span className="font-display font-bold">Notificações</span>
              {unread > 0 && <button onClick={markAll} className="text-xs text-primary">Marcar todas como lidas</button>}
            </div>
            {items.length === 0 ? (
              <p className="p-4 text-center text-sm text-muted-foreground">Nenhuma notificação ainda.</p>
            ) : items.map((n) => {
              const Icon = n.type === "like" ? Star : n.type === "comment" ? MessageCircle : Moon;
              return (
                <button key={n.id} onClick={() => markOne(n.id)}
                  className={`flex w-full items-start gap-3 rounded-xl p-2 text-left text-sm hover:bg-secondary ${n.read ? "text-muted-foreground" : ""}`}>
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span className="flex-1">{n.message}<span className="block text-xs text-muted-foreground">{new Date(n.created_at).toLocaleString("pt-BR")}</span></span>
                  {!n.read && <span className="mt-1.5 h-2 w-2 rounded-full bg-primary" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
