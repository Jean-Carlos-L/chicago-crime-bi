import { hashPassword, normalizeEmail } from "../auth/password";
import type { AuthenticatedSession, Role, Session, UserRecord } from "../types/auth";
import { findByEmail, findById } from "./usersRepository";

export const SESSION_KEY = "chicago-crime-bi.session";
export const SESSION_DURATION_MS = 60 * 60 * 1000;

const TOKEN_SECRET = "chicago-crime-bi-demo-token-v1";
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export type LoginResult =
   | { ok: true; session: AuthenticatedSession }
   | { ok: false; error: string };

function bytesToBase64Url(bytes: Uint8Array): string {
   let binary = "";
   for (const byte of bytes) {
      binary += String.fromCharCode(byte);
   }
   return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(value: string): Uint8Array {
   const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
   const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
   const binary = atob(padded);
   return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function stringToBase64Url(value: string): string {
   return bytesToBase64Url(encoder.encode(value));
}

function base64UrlToString(value: string): string {
   return decoder.decode(base64UrlToBytes(value));
}

async function signPayload(payloadPart: string): Promise<string> {
   const digest = await crypto.subtle.digest(
      "SHA-256",
      encoder.encode(`${payloadPart}:${TOKEN_SECRET}`)
   );
   return bytesToBase64Url(new Uint8Array(digest));
}

function isRole(value: unknown): value is Role {
   return value === "citizen" || value === "analyst" || value === "admin";
}

function isSession(value: unknown): value is Session {
   if (typeof value !== "object" || value === null) return false;
   const session = value as Record<string, unknown>;
   return (
      typeof session.sub === "string" &&
      isRole(session.role) &&
      typeof session.iat === "number" &&
      typeof session.exp === "number" &&
      typeof session.sid === "string" &&
      session.v === 1
   );
}

function toPublicUser(user: UserRecord) {
   return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      source: user.source,
   };
}

function createPayload(user: UserRecord): Session {
   const now = Date.now();
   return {
      sub: user.id,
      role: user.role,
      iat: now,
      exp: now + SESSION_DURATION_MS,
      sid: crypto.randomUUID(),
      v: 1,
   };
}

async function createToken(payload: Session): Promise<string> {
   const payloadPart = stringToBase64Url(JSON.stringify(payload));
   const signature = await signPayload(payloadPart);
   return `${payloadPart}.${signature}`;
}

async function parseToken(token: string): Promise<Session | null> {
   const [payloadPart, signature] = token.split(".");
   if (!payloadPart || !signature) return null;

   const expectedSignature = await signPayload(payloadPart);
   if (signature !== expectedSignature) return null;

   let payload: unknown;
   try {
      payload = JSON.parse(base64UrlToString(payloadPart));
   } catch {
      return null;
   }

   if (!isSession(payload)) return null;
   if (payload.exp <= Date.now()) return null;
   return payload;
}

function readStoredToken(): string | null {
   try {
      return sessionStorage.getItem(SESSION_KEY);
   } catch {
      return null;
   }
}

function storeToken(token: string) {
   try {
      sessionStorage.setItem(SESSION_KEY, token);
   } catch {
      throw new Error("No se pudo guardar la sesión en el navegador.");
   }
}

export async function login(email: string, password: string): Promise<LoginResult> {
   try {
      const user = await findByEmail(normalizeEmail(email));
      if (!user) {
         return { ok: false, error: "Correo o contraseña incorrectos." };
      }
      if (user.status !== "active") {
         return { ok: false, error: "La cuenta está inactiva." };
      }

      const passwordHash = await hashPassword(password, user.passwordSalt);
      if (passwordHash !== user.passwordHash) {
         return { ok: false, error: "Correo o contraseña incorrectos." };
      }

      const payload = createPayload(user);
      const token = await createToken(payload);
      storeToken(token);

      return {
         ok: true,
         session: {
            token,
            payload,
            user: toPublicUser(user),
         },
      };
   } catch {
      return { ok: false, error: "No se pudo validar el acceso. Inténtalo de nuevo." };
   }
}

export async function validateSession(): Promise<AuthenticatedSession | null> {
   const token = readStoredToken();
   if (!token) return null;

   const payload = await parseToken(token);
   if (!payload) {
      logout();
      return null;
   }

   try {
      const user = await findById(payload.sub);
      if (!user || user.status !== "active") {
         logout();
         return null;
      }
      return {
         token,
         payload: { ...payload, role: user.role },
         user,
      };
   } catch {
      return null;
   }
}

export function logout() {
   try {
      sessionStorage.removeItem(SESSION_KEY);
   } catch {
      return;
   }
}
