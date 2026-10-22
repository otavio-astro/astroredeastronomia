import { createContext, useContext, useState, type ReactNode } from "react";
import { users, initialFollows, type User } from "./astro-data";

type Ctx = {
  current: User;
  accounts: User[];
  switchTo: (u: string) => void;
  following: (u?: string) => string[];
  isObserving: (target: string) => boolean;
  toggleObserve: (target: string) => void;
  followerCount: (u: string) => number;
  switcherOpen: boolean;
  setSwitcherOpen: (o: boolean) => void;
};
const AccountContext = createContext<Ctx | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [username, setUsername] = useState(users[0]!.username);
  const [follows, setFollows] = useState(initialFollows);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const current = users.find((u) => u.username === username) ?? users[0]!;

  const following = (u = username) => follows[u] ?? [];
  const isObserving = (t: string) => following().includes(t);
  const toggleObserve = (t: string) =>
    setFollows((f) => {
      const list = f[username] ?? [];
      return { ...f, [username]: list.includes(t) ? list.filter((x) => x !== t) : [...list, t] };
    });
  const followerCount = (u: string) =>
    (users.find((x) => x.username === u)?.baseFollowers ?? 0) +
    Object.values(follows).filter((l) => l.includes(u)).length;

  return (
    <AccountContext.Provider
      value={{ current, accounts: users, switchTo: setUsername, following, isObserving, toggleObserve, followerCount, switcherOpen, setSwitcherOpen }}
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
