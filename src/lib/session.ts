import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

const cookieName = "studio_demo_session";

function signature(userId: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not configured.");
  return createHmac("sha256", secret).update(userId).digest("hex");
}

export async function getCurrentUser() {
  const raw = (await cookies()).get(cookieName)?.value;
  const [userId, suppliedSignature] = raw?.split(".") ?? [];
  if (userId && suppliedSignature) {
    const expected = signature(userId);
    const supplied = Buffer.from(suppliedSignature, "hex");
    const expectedBytes = Buffer.from(expected, "hex");
    if (supplied.length === expectedBytes.length && timingSafeEqual(supplied, expectedBytes)) {
      const user = await db.user.findUnique({ where: { id: userId } });
      if (user) return user;
    }
  }
  return null;
}

export async function setCurrentUser(userId: string) {
  const jar = await cookies();
  jar.set(cookieName, `${userId}.${signature(userId)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
}

export async function clearCurrentUser() {
  (await cookies()).delete(cookieName);
}

export async function getMembership(workspaceId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  const membership = await db.workspaceMembership.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: user.id } },
  });
  return membership ? { user, membership } : null;
}
