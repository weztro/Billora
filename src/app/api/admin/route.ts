import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { verifyServerAuth } from "@/lib/auth/server-auth";
import { SUPER_ADMIN_EMAIL } from "@/constants/business-categories";

export async function POST(req: NextRequest) {
  try {
    const session = await verifyServerAuth(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isSuper =
      session.role === "super_admin" ||
      session.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

    if (!isSuper) {
      return NextResponse.json({ error: "Forbidden: Super Admin access required" }, { status: 403 });
    }

    const body = await req.json();
    const { action, payload } = body;

    if (action === "toggle_shop_status") {
      const { shopId, status } = payload;
      await adminDb.collection("shops").doc(shopId).update({
        status,
        updatedAt: new Date().toISOString(),
      });
      await adminDb.collection("activityLogs").add({
        actorUid: session.uid,
        actorEmail: session.email,
        actorRole: "super_admin",
        action: `shop.status.${status}`,
        targetType: "shop",
        targetId: shopId,
        details: `Updated shop ${shopId} status to ${status}`,
        createdAt: new Date().toISOString(),
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "assign_plan") {
      const { shopId, planId, expiresAt } = payload;
      await adminDb.collection("shops").doc(shopId).update({
        subscriptionPlan: planId,
        subscriptionStatus: "active",
        subscriptionExpiresAt: expiresAt,
        updatedAt: new Date().toISOString(),
      });
      await adminDb.collection("activityLogs").add({
        actorUid: session.uid,
        actorEmail: session.email,
        actorRole: "super_admin",
        action: "shop.plan.assigned",
        targetType: "shop",
        targetId: shopId,
        details: `Assigned ${planId} plan to shop ${shopId}`,
        createdAt: new Date().toISOString(),
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "update_user_role") {
      const { uid, role, shopId, isActive } = payload;
      await adminAuth.setCustomUserClaims(uid, { role, shopId: shopId || null });
      await adminDb.collection("users").doc(uid).update({
        role,
        ...(shopId !== undefined ? { shopId } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        updatedAt: new Date().toISOString(),
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Admin operation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
