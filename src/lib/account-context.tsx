import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { users, initialFollows, posts as seedPosts, type User, type Post } from "./astro-data";

type Comment = { username: string; text: string };
type Ctx = {
  ready: boolean;
  loggedIn: boolean;
  login: (username: string) => void;
  logout: () => void;
  current: User;
  accounts: User[];
  switchTo: (u: string) => void;
  following: (u?: string) => string[];
  isObserving: (target: string) => boolean;
  toggleObserve: (target: string) => void;
  followerCount: (u: string) => number;
  allPosts: Post[];
  addPost: (p: Omit<Post, "id" | "username" | "likes" | "comments" | "date">) => void;
  isLiked: (postId: string) => boolean;
  toggleLike: (postId: string) => void;
  likeCount: (post: Post) => number;
  commentsFor: (post: Post) => Comment[];
  addComment: (postId: string, text: string) => void;
  resetData: () => void;
  avatarOf: (u: string) => string | undefined;
  setAvatar: (url: string | null) => void;
  switcherOpen: boolean;
  setSwitcherOpen: (o: boolean) => void;
};
const AccountContext = createContext<Ctx | null>(null);

const KEY = "astro-rede-db-v1";
type DB = {
  session: string | null;
  follows: Record<string, string[]>;
  likes: Record<string, string[]>; // username -> postIds
  comments: Record<string, Comment[]>; // postId -> extra comments
  userPosts: Post[];
  avatars?: Record<string, string>;
};
const emptyDB = (): DB => ({ session: null, follows: initialFollows, likes: {}, comments: {}, userPosts: [] });

export function AccountProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DB>(emptyDB);
  const [ready, setReady] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setDb({ ...emptyDB(), ...JSON.parse(raw) });
    } catch {}
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(db));
  }, [db, ready]);

  const username = db.session ?? users[0]!.username;
  const current = users.find((u) => u.username === username) ?? users[0]!;
  const update = (fn: (d: DB) => DB) => setDb((d) => fn(d));

  const following = (u = username) => db.follows[u] ?? [];
  const isObserving = (t: string) => following().includes(t);
  const toggleObserve = (t: string) =>
    update((d) => {
      const list = d.follows[username] ?? [];
      return { ...d, follows: { ...d.follows, [username]: list.includes(t) ? list.filter((x) => x !== t) : [...list, t] } };
    });
  const followerCount = (u: string) =>
    (users.find((x) => x.username === u)?.baseFollowers ?? 0) +
    Object.values(db.follows).filter((l) => l.includes(u)).length;

  const allPosts = [...db.userPosts, ...seedPosts];
  const isLiked = (id: string) => (db.likes[username] ?? []).includes(id);
  const toggleLike = (id: string) =>
    update((d) => {
      const l = d.likes[username] ?? [];
      return { ...d, likes: { ...d.likes, [username]: l.includes(id) ? l.filter((x) => x !== id) : [...l, id] } };
    });
  const likeCount = (p: Post) => p.likes + Object.values(db.likes).filter((l) => l.includes(p.id)).length;
  const commentsFor = (p: Post) => [...p.comments, ...(db.comments[p.id] ?? [])];
  const addComment = (id: string, text: string) =>
    update((d) => ({ ...d, comments: { ...d.comments, [id]: [...(d.comments[id] ?? []), { username, text }] } }));
  const addPost: Ctx["addPost"] = (p) =>
    update((d) => ({
      ...d,
      userPosts: [{ ...p, id: `u-${Date.now()}`, username, likes: 0, comments: [], date: "agora" }, ...d.userPosts],
    }));

  return (
    <AccountContext.Provider
      value={{
        ready, loggedIn: !!db.session,
        login: (u) => update((d) => ({ ...d, session: u })),
        logout: () => update((d) => ({ ...d, session: null })),
        current, accounts: users,
        switchTo: (u) => update((d) => ({ ...d, session: u })),
        following, isObserving, toggleObserve, followerCount,
        allPosts, addPost, isLiked, toggleLike, likeCount, commentsFor, addComment,
        avatarOf: (u) => db.avatars?.[u],
        setAvatar: (url) => update((d) => { const a = { ...(d.avatars ?? {}) }; if (url) a[username] = url; else delete a[username]; return { ...d, avatars: a }; }),
        resetData: () => setDb({ ...emptyDB(), session: db.session }),
        switcherOpen, setSwitcherOpen,
      }}
    >
      {children}
    </AccountContext.Provider>
  );
}

export function useAccount() {
  const c = useContext(AccountContext);
  if (!c) throw new Error("useAccount outside provider");
  return c;
}
