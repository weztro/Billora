import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase/admin";
import { verifyServerAuth } from "@/lib/auth/server-auth";
import { CartItem, PaymentBreakdown } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const session = await verifyServerAuth(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const {
      shopId,
      customerId,
      customerName,
      customerPhone,
      customerGst,
      items,
      invoiceDiscountPercent,
      invoiceDiscountAmount,
      paymentMethod,
      paymentBreakdown,
      amountTendered,
      changeGiven,
      notes,
      cashierName,
    } = body as {
      shopId: string;
      customerId?: string;
      customerName: string;
      customerPhone?: string;
      customerGst?: string;
      items: CartItem[];
      invoiceDiscountPercent: number;
      invoiceDiscountAmount: number;
      paymentMethod: "cash" | "upi" | "card" | "split";
      paymentBreakdown: PaymentBreakdown;
      amountTendered: number;
      changeGiven: number;
      notes?: string;
      cashierName: string;
    };

    if (!shopId || !items?.length) {
      return NextResponse.json({ error: "Invalid sale payload" }, { status: 400 });
    }

    // Tenant isolation check
    if (session.role !== "super_admin") {
      const userSnap = await adminDb.collection("users").doc(session.uid).get();
      const userShopId = userSnap.data()?.shopId;
      if (userShopId !== shopId) {
        return NextResponse.json({ error: "Forbidden: Shop mismatch" }, { status: 403 });
      }
    }

    const result = await adminDb.runTransaction(async (tx) => {
      const shopRef = adminDb.collection("shops").doc(shopId);
      const shopSnap = await tx.get(shopRef);
      if (!shopSnap.exists) {
        throw new Error("Shop not found");
      }

      const shopData = shopSnap.data()!;
      const billingConfig = shopData.billingConfig || {};
      const nextNum = (billingConfig.currentInvoiceNumber ?? billingConfig.invoiceStartNumber ?? 1000) + 1;
      const prefix = billingConfig.invoicePrefix || "INV-";
      const invoiceNumber = `${prefix}${nextNum}`;

      // Verify and deduct stock for each item
      const productSnaps = await Promise.all(
        items.map((item) => tx.get(adminDb.collection("products").doc(item.productId)))
      );

      let subtotal = 0;
      let itemDiscountTotal = 0;
      let taxTotal = 0;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const pSnap = productSnaps[i];
        if (!pSnap.exists) {
          throw new Error(`Product ${item.name} not found`);
        }
        const pData = pSnap.data()!;
        if (pData.shopId !== shopId) {
          throw new Error("Cross-tenant product access denied");
        }
        const currentStock = Number(pData.stock ?? 0);
        const newStock = Math.max(0, currentStock - item.quantity);

        tx.update(pSnap.ref, {
          stock: newStock,
          updatedAt: new Date().toISOString(),
        });

        const invTxRef = adminDb.collection("inventoryTransactions").doc();
        tx.set(invTxRef, {
          id: invTxRef.id,
          shopId,
          productId: item.productId,
          productName: item.name,
          type: "sale",
          quantityChange: -item.quantity,
          previousStock: currentStock,
          newStock,
          referenceId: invoiceNumber,
          reason: `POS Sale ${invoiceNumber}`,
          createdByUid: session.uid,
          createdByName: cashierName || session.email,
          createdAt: new Date().toISOString(),
        });

        subtotal += item.unitPrice * item.quantity;
        itemDiscountTotal += item.discountAmount;
        taxTotal += item.taxAmount;
      }

      const rawTotal = subtotal - itemDiscountTotal - invoiceDiscountAmount + (billingConfig.taxInclusive ? 0 : taxTotal);
      const grandTotal = billingConfig.roundOffEnabled ? Math.round(rawTotal) : Math.round(rawTotal * 100) / 100;
      const roundOff = Math.round((grandTotal - rawTotal) * 100) / 100;

      const saleRef = adminDb.collection("sales").doc();
      const now = new Date().toISOString();

      const saleDoc = {
        id: saleRef.id,
        shopId,
        invoiceNumber,
        customerId: customerId || null,
        customerName: customerName || "Walk-in Customer",
        customerPhone: customerPhone || "",
        customerGst: customerGst || "",
        cashierUid: session.uid,
        cashierName: cashierName || session.email,
        items,
        subtotal: Math.round(subtotal * 100) / 100,
        itemDiscountTotal: Math.round(itemDiscountTotal * 100) / 100,
        invoiceDiscountPercent,
        invoiceDiscountAmount: Math.round(invoiceDiscountAmount * 100) / 100,
        taxTotal: Math.round(taxTotal * 100) / 100,
        roundOff,
        grandTotal,
        paymentMethod,
        paymentBreakdown,
        amountTendered,
        changeGiven,
        status: "completed",
        notes: notes || "",
        shopSnapshot: {
          name: shopData.name,
          address: shopData.address || "",
          phone: shopData.phone || "",
          gstNumber: shopData.gstNumber || "",
          logoUrl: shopData.logoUrl || "",
        },
        createdAt: now,
      };

      tx.set(saleRef, saleDoc);
      tx.update(shopRef, {
        "billingConfig.currentInvoiceNumber": nextNum,
        updatedAt: now,
      });

      if (customerId) {
        const custRef = adminDb.collection("customers").doc(customerId);
        const custSnap = await tx.get(custRef);
        if (custSnap.exists) {
          const cData = custSnap.data()!;
          tx.update(custRef, {
            totalPurchases: (cData.totalPurchases || 0) + 1,
            totalSpent: Math.round(((cData.totalSpent || 0) + grandTotal) * 100) / 100,
            updatedAt: now,
          });
        }
      }

      return saleDoc;
    });

    return NextResponse.json({ sale: result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Sale creation failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
