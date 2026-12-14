import crypto from "crypto";
import { cookies } from "next/headers";
import { getSession } from "@/lib/get-session";
import { findUserById } from "@/lib/data/users";

export const ADMIN_PIN_COOKIE = "wwc_admin_pin";
export const OWNER_PIN_COOKIE = "wwc_owner_pin";
export const ADMIN_PIN_MAX_AGE_SECONDS = 60 * 60; // 1 hour

// The one account allowed into Site Controls, Users and Orders.
export const OWNER_EMAIL = "admin@wwc.tv";

// The shared PIN, used by any admin who doesn't have a PIN of their own.
// Falls back to a fixed default so the gate works out of the box for this
// demo/scaffold without extra setup — set ADMIN_PIN in the environment to
// override it for a real deployment instead of relying on the source default.
export function getAdminPin(): string {
  return process.env.ADMIN_PIN ?? "062714";
}

type PinCookie = typeof ADMIN_PIN_COOKIE | typeof OWNER_PIN_COOKIE;

function sign(cookieName: PinCookie, userId: string, expiresAt: number): string {
  const secret = process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is not set.");
  return crypto
    .createHmac("sha256", secret)
    .update(`${cookieName}:${userId}:${expiresAt}`)
    .digest("hex");
}

// The cookie value is signed and tied to one user and one of the two PINs, so
// it can't be typed in by hand, carried over to a different admin's session,
// or copied from the first PIN's cookie to pass the second.
export function createPinToken(cookieName: PinCookie, userId: string): string {
  const expiresAt = Date.now() + ADMIN_PIN_MAX_AGE_SECONDS * 1000;
  return `${expiresAt}.${sign(cookieName, userId, expiresAt)}`;
}

export async function isPinVerified(cookieName: PinCookie, userId: string): Promise<boolean> {
  const cookieStore = await cookies();
  const [expires, signature] = cookieStore.get(cookieName)?.value.split(".") ?? [];
  if (!expires || !signature) return false;

  const expiresAt = Number(expires);
  if (!(expiresAt > Date.now())) return false;

  const expected = Buffer.from(sign(cookieName, userId, expiresAt));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

// Looks the account up rather than trusting the email in the session token.
export async function isOwner(userId: string): Promise<boolean> {
  const user = await findUserById(userId);
  return !!user?.isAdmin && user.email === OWNER_EMAIL;
}

// Shared by every /api/admin/* route — being an admin account alone isn't
// enough, the PIN-verified cookie (set by /api/admin/verify-pin, same gate
// the /admin page itself sits behind) is required too.
export async function requireAdmin(): Promise<boolean> {
  const session = await getSession();
  if (!session?.user?.isAdmin) return false;
  return isPinVerified(ADMIN_PIN_COOKIE, session.user.id);
}

// For the Site Controls and Users routes: everything requireAdmin asks for,
// plus being the owner account and having entered the second PIN.
export async function requireOwner(): Promise<boolean> {
  if (!(await requireAdmin())) return false;
  const session = await getSession();
  if (!session || !(await isOwner(session.user.id))) return false;
  return isPinVerified(OWNER_PIN_COOKIE, session.user.id);
}
