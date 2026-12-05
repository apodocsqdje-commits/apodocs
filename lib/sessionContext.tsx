"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { UserRole } from "@prisma/client";

export interface PublicSessionSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  mustChangePassword: boolean;
}

const SessionContext = createContext<PublicSessionSummary | null>(null);

export function SessionUserProvider({
  user,
  children,
}: {
  user: PublicSessionSummary | null;
  children: ReactNode;
}) {
  return <SessionContext.Provider value={user}>{children}</SessionContext.Provider>;
}

export function useSessionUser(): PublicSessionSummary | null {
  return useContext(SessionContext);
}
