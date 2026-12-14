import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { getSession } from "@/lib/get-session";
import {
  ADMIN_PIN_MAX_AGE_SECONDS,
  OWNER_PIN_COOKIE,
  createPinToken,
  getAdminPin,
  isOwner,
  requireAdmin,
} from "@/lib/admin-pin";
import { createOwnerPinHash, getAdminPinHash, getOwnerPinHash } from "@/lib/data/users";

// The second PIN, in front of Site Controls, Users and Orders. The first time
// the owner submits one it becomes their PIN; after that it has to match.
export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !(await requireAdmin()) || !(await isOwner(session.user.id))) {
    return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const pin = typeof body?.pin === "string" ? body.pin : "";
  if (!/^\d{6}$/.test(pin)) {
    return NextResponse.json({ error: "PIN must be 6 digits." }, { status: 400 });
  }

  const hash = await getOwnerPinHash(session.user.id);
  if (hash) {
    if (!(await bcrypt.compare(pin, hash))) {
      return NextResponse.json({ error: "Incorrect PIN." }, { status: 401 });
    }
  } else {
    const firstPinHash = await getAdminPinHash(session.user.id);
    const sameAsFirst = firstPinHash
      ? await bcrypt.compare(pin, firstPinHash)
      : pin === getAdminPin();
    if (sameAsFirst) {
      return NextResponse.json(
        { error: "Choose a PIN that's different from your first one." },
        { status: 400 }
      );
    }
    await createOwnerPinHash(session.user.id, pin);
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(OWNER_PIN_COOKIE, createPinToken(OWNER_PIN_COOKIE, session.user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: ADMIN_PIN_MAX_AGE_SECONDS,
    path: "/",
  });
  return response;
}
