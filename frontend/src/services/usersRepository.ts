import { createSalt, hashPassword, normalizeEmail } from "../auth/password";
import type {
   PublicUser,
   Role,
   UpdateUserInput,
   UserInput,
   UserRecord,
   UserStatus,
} from "../types/auth";

const SEED_URL = "/users.json";
const LOCAL_KEY = "chicago-crime-bi.users.v1";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

let seedPromise: Promise<UserRecord[]> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
   return typeof value === "object" && value !== null;
}

function isRole(value: unknown): value is Role {
   return value === "citizen" || value === "analyst" || value === "admin";
}

function isStatus(value: unknown): value is UserStatus {
   return value === "active" || value === "inactive";
}

function parseUser(value: unknown, source: UserRecord["source"]): UserRecord | null {
   if (!isRecord(value)) return null;
   if (
      typeof value.id !== "string" ||
      typeof value.name !== "string" ||
      typeof value.email !== "string" ||
      typeof value.passwordHash !== "string" ||
      typeof value.passwordSalt !== "string" ||
      !isRole(value.role) ||
      !isStatus(value.status) ||
      typeof value.createdAt !== "string" ||
      typeof value.updatedAt !== "string"
   ) {
      return null;
   }

   return {
      id: value.id,
      name: value.name,
      email: value.email,
      passwordHash: value.passwordHash,
      passwordSalt: value.passwordSalt,
      role: value.role,
      status: value.status,
      createdAt: value.createdAt,
      updatedAt: value.updatedAt,
      source,
   };
}

async function loadSeed(): Promise<UserRecord[]> {
   if (!seedPromise) {
      seedPromise = (async () => {
         const response = await fetch(SEED_URL, { cache: "no-store" });
         if (!response.ok) {
            throw new Error("No se pudo cargar la lista de usuarios semilla.");
         }
         const data: unknown = await response.json();
         if (!Array.isArray(data)) {
            throw new Error("La semilla de usuarios no tiene un formato válido.");
         }
         const users = data.map((item) => parseUser(item, "seed"));
         if (users.some((user) => user === null)) {
            throw new Error("La semilla de usuarios contiene registros inválidos.");
         }
         return users as UserRecord[];
      })().catch((error: unknown) => {
         seedPromise = null;
         throw error;
      });
   }
   return seedPromise;
}

function readLocalUsers(): UserRecord[] {
   try {
      const raw = localStorage.getItem(LOCAL_KEY);
      if (!raw) return [];
      const data: unknown = JSON.parse(raw);
      if (!Array.isArray(data)) {
         throw new Error("Datos locales inválidos.");
      }
      return data
         .map((item) => parseUser(item, "local"))
         .filter((user): user is UserRecord => user !== null);
   } catch {
      try {
         localStorage.removeItem(LOCAL_KEY);
      } catch {
         return [];
      }
      return [];
   }
}

function writeLocalUsers(users: UserRecord[]) {
   try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(users));
   } catch {
      throw new Error("No se pudieron guardar los usuarios en el navegador.");
   }
}

function toPublicUser(user: UserRecord): PublicUser {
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

function validateName(name: string): string {
   const value = name.trim();
   if (!value) throw new Error("El nombre es obligatorio.");
   return value;
}

function validateEmail(email: string): string {
   const value = normalizeEmail(email);
   if (!EMAIL_PATTERN.test(value)) throw new Error("El correo no es válido.");
   return value;
}

function validatePassword(password: string) {
   if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
   }
}

function assertEmailAvailable(users: UserRecord[], email: string, excludedId?: string) {
   const duplicate = users.some(
      (user) => user.id !== excludedId && normalizeEmail(user.email) === email
   );
   if (duplicate) throw new Error("Ya existe un usuario con ese correo.");
}

function assertAdminRemains(
   users: UserRecord[],
   target: UserRecord,
   nextRole: Role,
   nextStatus: UserStatus
) {
   const wasActiveAdmin = target.role === "admin" && target.status === "active";
   const remainsActiveAdmin = nextRole === "admin" && nextStatus === "active";
   if (!wasActiveAdmin || remainsActiveAdmin) return;

   const otherActiveAdmins = users.filter(
      (user) => user.id !== target.id && user.role === "admin" && user.status === "active"
   );
   if (otherActiveAdmins.length === 0) {
      throw new Error("Debe quedar al menos un administrador activo.");
   }
}

export async function listUsers(): Promise<PublicUser[]> {
   const seed = await loadSeed();
   const users = [...seed, ...readLocalUsers()];
   return users
      .map(toPublicUser)
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export async function findById(id: string): Promise<PublicUser | null> {
   const users = await listUsers();
   return users.find((user) => user.id === id) ?? null;
}

export async function findByEmail(email: string): Promise<UserRecord | null> {
   const normalized = normalizeEmail(email);
   const seed = await loadSeed();
   const users = [...seed, ...readLocalUsers()];
   return users.find((user) => normalizeEmail(user.email) === normalized) ?? null;
}

export async function createUser(input: UserInput): Promise<PublicUser> {
   const name = validateName(input.name);
   const email = validateEmail(input.email);
   validatePassword(input.password);
   if (!isRole(input.role)) throw new Error("El rol no es válido.");

   const seed = await loadSeed();
   const local = readLocalUsers();
   assertEmailAvailable([...seed, ...local], email);

   const salt = createSalt();
   const now = new Date().toISOString();
   const user: UserRecord = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash: await hashPassword(input.password, salt),
      passwordSalt: salt,
      role: input.role,
      status: "active",
      createdAt: now,
      updatedAt: now,
      source: "local",
   };

   writeLocalUsers([...local, user]);
   return toPublicUser(user);
}

export async function updateUser(id: string, input: UpdateUserInput): Promise<PublicUser> {
   const name = validateName(input.name);
   const email = validateEmail(input.email);
   if (!isRole(input.role)) throw new Error("El rol no es válido.");

   const seed = await loadSeed();
   const local = readLocalUsers();
   const allUsers = [...seed, ...local];
   const target = allUsers.find((user) => user.id === id);
   if (!target) throw new Error("El usuario no existe.");
   if (target.source === "seed") {
      throw new Error("Los usuarios semilla son de solo lectura.");
   }

   assertEmailAvailable(allUsers, email, id);
   assertAdminRemains(allUsers, target, input.role, target.status);

   const updated: UserRecord = {
      ...target,
      name,
      email,
      role: input.role,
      updatedAt: new Date().toISOString(),
   };

   if (input.password) {
      validatePassword(input.password);
      updated.passwordSalt = createSalt();
      updated.passwordHash = await hashPassword(input.password, updated.passwordSalt);
   }

   writeLocalUsers(local.map((user) => (user.id === id ? updated : user)));
   return toPublicUser(updated);
}

export async function setStatus(id: string, status: UserStatus): Promise<PublicUser> {
   if (!isStatus(status)) throw new Error("El estado no es válido.");

   const seed = await loadSeed();
   const local = readLocalUsers();
   const allUsers = [...seed, ...local];
   const target = allUsers.find((user) => user.id === id);
   if (!target) throw new Error("El usuario no existe.");
   if (target.source === "seed") {
      throw new Error("Los usuarios semilla son de solo lectura.");
   }

   assertAdminRemains(allUsers, target, target.role, status);

   const updated: UserRecord = {
      ...target,
      status,
      updatedAt: new Date().toISOString(),
   };

   writeLocalUsers(local.map((user) => (user.id === id ? updated : user)));
   return toPublicUser(updated);
}

export async function resetUsers(): Promise<PublicUser[]> {
   try {
      localStorage.removeItem(LOCAL_KEY);
   } catch {
      throw new Error("No se pudieron restablecer los usuarios locales.");
   }
   return listUsers();
}
