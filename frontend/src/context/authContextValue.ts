import { createContext } from "react";
import type { Permission, PublicUser, Session } from "../types/auth";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export type LoginOutcome = { ok: true } | { ok: false; error: string };

export interface AuthCtx {
   status: AuthStatus;
   user: PublicUser | null;
   session: Session | null;
   login: (email: string, password: string) => Promise<LoginOutcome>;
   logout: () => void;
   revalidate: () => Promise<void>;
   hasPermission: (permission: Permission) => boolean;
}

export const AuthContext = createContext<AuthCtx | null>(null);
