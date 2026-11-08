import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { hasPermission as roleHasPermission } from "../auth/permissions";
import {
   SESSION_KEY,
   login as loginService,
   logout as logoutService,
   validateSession,
} from "../services/authService";
import type { AuthenticatedSession, Permission, PublicUser, Session } from "../types/auth";
import { AuthContext, type AuthCtx, type AuthStatus, type LoginOutcome } from "./authContextValue";

export function AuthProvider({ children }: { children: ReactNode }) {
   const [status, setStatus] = useState<AuthStatus>("loading");
   const [user, setUser] = useState<PublicUser | null>(null);
   const [session, setSession] = useState<Session | null>(null);
   const mounted = useRef(true);
   const queryClient = useQueryClient();

   const applySession = useCallback((result: AuthenticatedSession | null) => {
      if (result) {
         setUser(result.user);
         setSession(result.payload);
         setStatus("authenticated");
         return;
      }
      setUser(null);
      setSession(null);
      setStatus("unauthenticated");
   }, []);

   const revalidate = useCallback(async () => {
      const result = await validateSession();
      if (!mounted.current) return;
      applySession(result);
   }, [applySession]);

   useEffect(() => {
      mounted.current = true;
      void revalidate();

      const onStorage = (event: StorageEvent) => {
         if (event.key === null || event.key === "chicago-crime-bi.users.v1" || event.key === SESSION_KEY) {
            void revalidate();
         }
      };
      const onVisibility = () => {
         if (document.visibilityState === "visible") {
            void revalidate();
         }
      };

      window.addEventListener("storage", onStorage);
      document.addEventListener("visibilitychange", onVisibility);

      return () => {
         mounted.current = false;
         window.removeEventListener("storage", onStorage);
         document.removeEventListener("visibilitychange", onVisibility);
      };
   }, [revalidate]);

   const login = useCallback(async (email: string, password: string): Promise<LoginOutcome> => {
      const result = await loginService(email, password);
      if (!result.ok) {
         return { ok: false, error: result.error };
      }
      applySession(result.session);
      return { ok: true };
   }, [applySession]);

   const logout = useCallback(() => {
      logoutService();
      applySession(null);
      queryClient.clear();
   }, [applySession, queryClient]);

   const value = useMemo<AuthCtx>(
      () => ({
         status,
         user,
         session,
         login,
         logout,
         revalidate,
         hasPermission: (permission: Permission) =>
            user ? roleHasPermission(user.role, permission) : false,
      }),
      [status, user, session, login, logout, revalidate]
   );

   return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
