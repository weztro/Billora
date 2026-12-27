import { NextRequest } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { SUPER_ADMIN_EMAIL } from "@/constants/business-categories";
import { UserRole } from "@/types";

export interface VerifiedSession {
  uid: string;
  email: string;
  role: UserRole;
  shopId?: string;
}

export async function verifyServerAuth(req: NextRequest): Promise<VerifiedSession | null> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token) return null;

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email || "";
    const role = (decoded.role as UserRole) || (email.toLowerCase() === SUPER_ADMIN_EMAIL ? "super_admin" : "shop_owner");
    const shopId = decoded.shopId as string | undefined;

    return {
      uid: decoded.uid,
      email,
      role,
      shopId,
    };
  } catch {
    return null;
  }
}

export async function ensureSuperAdminClaim(uid: string, email: string) {
  if (email.toLowerCase() !== SUPER_ADMIN_EMAIL.toLowerCase()) {
    return false;
  }
  await adminAuth.setCustomUserClaims(uid, { role: "super_admin" });
  await adminDb.collection("users").doc(uid).set(
    {
      uid,
      email,
      role: "super_admin",
      isActive: true,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
  return true;
}
