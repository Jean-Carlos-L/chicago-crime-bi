const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer): string {
   return Array.from(new Uint8Array(buffer))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
}

export function normalizeEmail(email: string): string {
   return email.trim().toLowerCase();
}

export function createSalt(): string {
   const bytes = crypto.getRandomValues(new Uint8Array(16));
   return Array.from(bytes)
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
}

export async function hashPassword(password: string, salt: string): Promise<string> {
   const data = encoder.encode(`${salt}:${password}`);
   const digest = await crypto.subtle.digest("SHA-256", data);
   return toHex(digest);
}
