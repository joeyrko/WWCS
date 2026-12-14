import crypto from "crypto";
import { cookies } from "next/headers";
import { getSession } from "@/lib/get-session";

export const ADMIN_PIN_COOKIE = "wwc_admin_pin";
export const ADMIN_PIN_MAX_AGE_SECONDS = 60 * 60; // 1 hour

// The shared PIN, used by any admin who doesn't have a PIN of their own.
// Falls back to a fixed default so the gate works out of the box for this
// demo/scaffold without extra setup — set ADMIN_PIN in the environment to
// override it for a real deployment instead of relying on the source default.
export function getAdminPin(): string {
  return process.env.ADMIN_PIN ?? "062714";
}

function sign(userId: string, expiresAt: number): string {
  const secret = process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is not set.");
  return crypto.createHmac("sha256", secret).update(`admin-pin:${userId}:${expiresAt}`).digest("hex");
}

// The cookie value is signed and tied to one user, so it can't be typed in by
// hand to skip the PIN, or carried over to a different admin's session.
export function createAdminPinToken(userId: string): string {
  const expiresAt = Date.now() + ADMIN_PIN_MAX_AGE_SECONDS * 1000;
  return `${expiresAt}.${sign(userId, expiresAt)}`;
}

export async function isAdminPinVerified(userId: string): Promise<boolean> {
  const cookieStore = await cookies();
  const [expires, signature] = cookieStore.get(ADMIN_PIN_COOKIE)?.value.split(".") ?? [];
  if (!expires || !signature) return false;

  const expiresAt = Number(expires);
  if (!(expiresAt > Date.now())) return false;

  const expected = Buffer.from(sign(userId, expiresAt));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

// Shared by every /api/admin/* route — being an admin account alone isn't
// enough, the PIN-verified cookie (set by /api/admin/verify-pin, same gate
// the /admin page itself sits behind) is required too.
export async function requireAdmin(): Promise<boolean> {
  const session = await getSession();
  if (!session?.user?.isAdmin) return false;
  return isAdminPinVerified(session.user.id);
}
