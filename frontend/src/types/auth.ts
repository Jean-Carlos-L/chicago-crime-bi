export type Role = "citizen" | "analyst" | "admin";

export type UserStatus = "active" | "inactive";

export type UserSource = "seed" | "local";

export type Permission =
   | "dashboard.view"
   | "filters.basic"
   | "indicators.view"
   | "analytics.temporal"
   | "analytics.geographic"
   | "methodology.view"
   | "forecast.view"
   | "rates.view"
   | "arrests.view"
   | "export.results"
   | "users.manage"
   | "system.status"
   | "system.settings";

export interface UserRecord {
   id: string;
   name: string;
   email: string;
   passwordHash: string;
   passwordSalt: string;
   role: Role;
   status: UserStatus;
   createdAt: string;
   updatedAt: string;
   source: UserSource;
}

export type PublicUser = Omit<UserRecord, "passwordHash" | "passwordSalt">;

export interface UserInput {
   name: string;
   email: string;
   password: string;
   role: Role;
}

export interface UpdateUserInput {
   name: string;
   email: string;
   password?: string;
   role: Role;
}

export interface Session {
   sub: string;
   role: Role;
   iat: number;
   exp: number;
   sid: string;
   v: number;
}

export interface AuthenticatedSession {
   token: string;
   payload: Session;
   user: PublicUser;
}
