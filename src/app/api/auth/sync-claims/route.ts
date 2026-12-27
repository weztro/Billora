import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { SUPER_ADMIN_EMAIL } from "@/constants/business-categories";

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = authHeader.slice(7);
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || "").toLowerCase();

    if (email === SUPER_ADMIN_EMAIL.toLowerCase()) {
      await adminAuth.setCustomUserClaims(decoded.uid, {
        role: "super_admin",
      });
      await adminDb.collection("users").doc(decoded.uid).set(
        {
          uid: decoded.uid,
          email: decoded.email,
          role: "super_admin",
          isActive: true,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      return NextResponse.json({ role: "super_admin", synced: true });
    }

    const userSnap = await adminDb.collection("users").doc(decoded.uid).get();
    if (userSnap.exists) {
      const userData = userSnap.data();
      await adminAuth.setCustomUserClaims(decoded.uid, {
        role: userData?.role || "shop_owner",
        shopId: userData?.shopId || null,
      });
      return NextResponse.json({
        role: userData?.role || "shop_owner",
        shopId: userData?.shopId || null,
        synced: true,
      });
    }

    return NextResponse.json({ synced: false });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to sync claims";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
