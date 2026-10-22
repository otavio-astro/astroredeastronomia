import { createContext, useContext, useState, type ReactNode } from "react";
import { users, type User } from "./astro-data";

type Ctx = { current: User; accounts: User[]; switchTo: (u: string) => void };
const AccountContext = createContext<Ctx | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [username, setUsername] = useState(users[0]!.username);
  const current = users.find((u) => u.username === username) ?? users[0]!;
  return (
    <AccountContext.Provider value={{ current, accounts: users, switchTo: setUsername }}>
      {children}
    </AccountContext.Provider>
  );
}

export function useAccount() {
  const c = useContext(AccountContext);
  if (!c) throw new Error("useAccount outside provider");
  return c;
}
