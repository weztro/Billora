import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  runTransaction,
} from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import {
  ActivityLog,
  BusinessCategory,
  CartItem,
  Category,
  Customer,
  Expense,
  InventoryTransaction,
  PaymentBreakdown,
  PrintTemplate,
  Product,
  Purchase,
  Sale,
  Shop,
  Supplier,
  UserProfile,
} from "@/types";
import { DEFAULT_PRINT_TEMPLATES } from "@/constants/default-templates";
import { DEFAULT_SUBSCRIPTION_PLANS } from "@/constants/business-categories";
import { SubscriptionPlan } from "@/types";

// Generic shop-scoped fetch with limit
export async function fetchShopCollection<T>(
  collectionName: string,
  shopId: string,
  maxItems = 200
): Promise<T[]> {
  const q = query(
    collection(db, collectionName),
    where("shopId", "==", shopId),
    limit(maxItems)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as T));
}

// Products
export async function getProducts(shopId: string): Promise<Product[]> {
  const items = await fetchShopCollection<Product>("products", shopId, 500);
  return items.filter((p) => !p.isArchived).sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveProduct(shopId: string, data: Partial<Product>, id?: string): Promise<string> {
  const now = new Date().toISOString();
  if (id) {
    await updateDoc(doc(db, "products", id), { ...data, updatedAt: now });
    return id;
  }
  const ref = await addDoc(collection(db, "products"), {
    ...data,
    shopId,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  });
  await updateDoc(ref, { id: ref.id });
  return ref.id;
}

export async function archiveProduct(id: string) {
  await updateDoc(doc(db, "products", id), {
    isArchived: true,
    updatedAt: new Date().toISOString(),
  });
}

// Categories
export async function getCategories(shopId: string): Promise<Category[]> {
  return fetchShopCollection<Category>("categories", shopId, 100);
}

export async function saveCategory(shopId: string, data: Partial<Category>, id?: string) {
  const now = new Date().toISOString();
  if (id) {
    await updateDoc(doc(db, "categories", id), data);
    return id;
  }
  const ref = await addDoc(collection(db, "categories"), {
    ...data,
    shopId,
    createdAt: now,
  });
  await updateDoc(ref, { id: ref.id });
  return ref.id;
}

export async function deleteCategory(id: string) {
  await deleteDoc(doc(db, "categories", id));
}

// Customers
export async function getCustomers(shopId: string): Promise<Customer[]> {
  const items = await fetchShopCollection<Customer>("customers", shopId, 500);
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveCustomer(shopId: string, data: Partial<Customer>, id?: string): Promise<string> {
  const now = new Date().toISOString();
  if (id) {
    await updateDoc(doc(db, "customers", id), { ...data, updatedAt: now });
    return id;
  }
  const ref = await addDoc(collection(db, "customers"), {
    ...data,
    shopId,
    totalPurchases: 0,
    totalSpent: 0,
    outstandingBalance: data.outstandingBalance ?? 0,
    createdAt: now,
    updatedAt: now,
  });
  await updateDoc(ref, { id: ref.id });
  return ref.id;
}

// Suppliers
export async function getSuppliers(shopId: string): Promise<Supplier[]> {
  const items = await fetchShopCollection<Supplier>("suppliers", shopId, 300);
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveSupplier(shopId: string, data: Partial<Supplier>, id?: string): Promise<string> {
  const now = new Date().toISOString();
  if (id) {
    await updateDoc(doc(db, "suppliers", id), { ...data, updatedAt: now });
    return id;
  }
  const ref = await addDoc(collection(db, "suppliers"), {
    ...data,
    shopId,
    totalPurchased: 0,
    totalPaid: 0,
    outstandingPayable: data.outstandingPayable ?? 0,
    createdAt: now,
    updatedAt: now,
  });
  await updateDoc(ref, { id: ref.id });
  return ref.id;
}

// Sales
export async function getSales(shopId: string, maxItems = 200): Promise<Sale[]> {
  const items = await fetchShopCollection<Sale>("sales", shopId, maxItems);
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function adjustStockTransaction(params: {
  shopId: string;
  productId: string;
  quantityChange: number;
  type: InventoryTransaction["type"];
  reason: string;
  userUid: string;
  userName: string;
}) {
  await runTransaction(db, async (tx) => {
    const pRef = doc(db, "products", params.productId);
    const pSnap = await tx.get(pRef);
    if (!pSnap.exists()) throw new Error("Product not found");
    const pData = pSnap.data() as Product;
    const prev = Number(pData.stock ?? 0);
    const next = Math.max(0, prev + params.quantityChange);
    const now = new Date().toISOString();

    tx.update(pRef, { stock: next, updatedAt: now });

    const invRef = doc(collection(db, "inventoryTransactions"));
    tx.set(invRef, {
      id: invRef.id,
      shopId: params.shopId,
      productId: params.productId,
      productName: pData.name,
      type: params.type,
      quantityChange: params.quantityChange,
      previousStock: prev,
      newStock: next,
      reason: params.reason,
      createdByUid: params.userUid,
      createdByName: params.userName,
      createdAt: now,
    });
  });
}

// Transaction-safe client-side sale creation (used if server Admin SDK has no service account)
export async function createSaleTransaction(params: {
  shopId: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  customerGst?: string;
  cashierUid: string;
  cashierName: string;
  items: CartItem[];
  invoiceDiscountPercent: number;
  invoiceDiscountAmount: number;
  paymentMethod: "cash" | "upi" | "card" | "split";
  paymentBreakdown: PaymentBreakdown;
  amountTendered: number;
  changeGiven: number;
  status?: "completed" | "held";
  notes?: string;
}): Promise<Sale> {
  return runTransaction(db, async (tx) => {
    const shopRef = doc(db, "shops", params.shopId);
    const shopSnap = await tx.get(shopRef);
    if (!shopSnap.exists()) throw new Error("Shop not found");

    const shopData = shopSnap.data() as Shop;
    const billingConfig = shopData.billingConfig;
    const nextNum =
      (billingConfig.currentInvoiceNumber ?? billingConfig.invoiceStartNumber ?? 1000) + 1;
    const invoiceNumber =
      params.status === "held"
        ? `HOLD-${Date.now().toString().slice(-6)}`
        : `${billingConfig.invoicePrefix || "INV-"}${nextNum}`;

    const now = new Date().toISOString();
    let subtotal = 0;
    let itemDiscountTotal = 0;
    let taxTotal = 0;

    const productSnaps = await Promise.all(
      params.items.map((item) => tx.get(doc(db, "products", item.productId)))
    );

    const customerRef = params.customerId ? doc(db, "customers", params.customerId) : null;
    const customerSnap = customerRef && params.status !== "held" ? await tx.get(customerRef) : null;

    for (let i = 0; i < params.items.length; i++) {
      const item = params.items[i];
      const pSnap = productSnaps[i];
      if (!pSnap.exists()) throw new Error(`Product ${item.name} not found`);
      const pData = pSnap.data() as Product;

      if (params.status !== "held") {
        const prevStock = Number(pData.stock ?? 0);
        const newStock = Math.max(0, prevStock - item.quantity);
        tx.update(pSnap.ref, { stock: newStock, updatedAt: now });

        const invRef = doc(collection(db, "inventoryTransactions"));
        tx.set(invRef, {
          id: invRef.id,
          shopId: params.shopId,
          productId: item.productId,
          productName: item.name,
          type: "sale",
          quantityChange: -item.quantity,
          previousStock: prevStock,
          newStock,
          referenceId: invoiceNumber,
          reason: `POS Sale ${invoiceNumber}`,
          createdByUid: params.cashierUid,
          createdByName: params.cashierName,
          createdAt: now,
        });
      }

      subtotal += item.unitPrice * item.quantity;
      itemDiscountTotal += item.discountAmount;
      taxTotal += item.taxAmount;
    }

    const rawTotal =
      subtotal -
      itemDiscountTotal -
      params.invoiceDiscountAmount +
      (billingConfig.taxInclusive ? 0 : taxTotal);

    const grandTotal = billingConfig.roundOffEnabled
      ? Math.round(rawTotal)
      : Math.round(rawTotal * 100) / 100;
    const roundOff = Math.round((grandTotal - rawTotal) * 100) / 100;

    const saleRef = doc(collection(db, "sales"));
    const saleDoc: Sale = {
      id: saleRef.id,
      shopId: params.shopId,
      invoiceNumber,
      ...(params.customerId ? { customerId: params.customerId } : {}),
      customerName: params.customerName || "Walk-in Customer",
      customerPhone: params.customerPhone || "",
      customerGst: params.customerGst || "",
      cashierUid: params.cashierUid,
      cashierName: params.cashierName,
      items: params.items,
      subtotal: Math.round(subtotal * 100) / 100,
      itemDiscountTotal: Math.round(itemDiscountTotal * 100) / 100,
      invoiceDiscountPercent: params.invoiceDiscountPercent,
      invoiceDiscountAmount: Math.round(params.invoiceDiscountAmount * 100) / 100,
      taxTotal: Math.round(taxTotal * 100) / 100,
      roundOff,
      grandTotal,
      paymentMethod: params.paymentMethod,
      paymentBreakdown: params.paymentBreakdown,
      amountTendered: params.amountTendered,
      changeGiven: params.changeGiven,
      status: params.status || "completed",
      notes: params.notes || "",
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

    if (params.status !== "held") {
      tx.update(shopRef, {
        "billingConfig.currentInvoiceNumber": nextNum,
        updatedAt: now,
      });

      if (customerRef && customerSnap?.exists()) {
        const cData = customerSnap.data() as Customer;
        tx.update(customerRef, {
          totalPurchases: (cData.totalPurchases || 0) + 1,
          totalSpent: Math.round(((cData.totalSpent || 0) + grandTotal) * 100) / 100,
          updatedAt: now,
        });
      }
    }

    return saleDoc;
  });
}

// Purchases
export async function getPurchases(shopId: string): Promise<Purchase[]> {
  const items = await fetchShopCollection<Purchase>("purchases", shopId, 200);
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createPurchaseTransaction(
  shopId: string,
  purchase: Omit<Purchase, "id" | "createdAt">,
  userName: string
): Promise<string> {
  return runTransaction(db, async (tx) => {
    const now = new Date().toISOString();
    const pRef = doc(collection(db, "purchases"));

    // Read all product documents before performing any writes
    const prodSnaps = await Promise.all(
      purchase.items.map((item) => tx.get(doc(db, "products", item.productId)))
    );

    for (let i = 0; i < purchase.items.length; i++) {
      const item = purchase.items[i];
      const prodSnap = prodSnaps[i];
      if (prodSnap.exists()) {
        const prod = prodSnap.data() as Product;
        const prev = Number(prod.stock ?? 0);
        const next = prev + item.quantity;
        tx.update(prodSnap.ref, {
          stock: next,
          purchasePrice: item.unitCost,
          ...(item.batchNumber ? { batchNumber: item.batchNumber } : {}),
          ...(item.expiryDate ? { expiryDate: item.expiryDate } : {}),
          updatedAt: now,
        });

        const invRef = doc(collection(db, "inventoryTransactions"));
        tx.set(invRef, {
          id: invRef.id,
          shopId,
          productId: item.productId,
          productName: item.productName,
          type: "purchase",
          quantityChange: item.quantity,
          previousStock: prev,
          newStock: next,
          referenceId: purchase.purchaseNumber,
          reason: `Purchase ${purchase.purchaseNumber}`,
          createdByUid: purchase.createdByUid,
          createdByName: userName,
          createdAt: now,
        });
      }
    }

    tx.set(pRef, {
      ...purchase,
      id: pRef.id,
      createdAt: now,
    });

    return pRef.id;
  });
}

// Expenses
export async function getExpenses(shopId: string): Promise<Expense[]> {
  const items = await fetchShopCollection<Expense>("expenses", shopId, 200);
  return items.sort((a, b) => b.date.localeCompare(a.date));
}

export async function saveExpense(shopId: string, data: Partial<Expense>, id?: string) {
  const now = new Date().toISOString();
  if (id) {
    await updateDoc(doc(db, "expenses", id), data);
    return id;
  }
  const ref = await addDoc(collection(db, "expenses"), {
    ...data,
    shopId,
    createdAt: now,
  });
  await updateDoc(ref, { id: ref.id });
  return ref.id;
}

// Inventory Transactions
export async function getInventoryTransactions(shopId: string): Promise<InventoryTransaction[]> {
  const items = await fetchShopCollection<InventoryTransaction>("inventoryTransactions", shopId, 250);
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// Print Templates
export async function getPrintTemplates(shopId: string): Promise<PrintTemplate[]> {
  const shopTemplates = await fetchShopCollection<PrintTemplate>("printTemplates", shopId, 50);
  if (shopTemplates.length > 0) return shopTemplates;
  return DEFAULT_PRINT_TEMPLATES.map((t) => ({ ...t, shopId }));
}

export async function savePrintTemplate(template: PrintTemplate): Promise<string> {
  const now = new Date().toISOString();
  const id = template.id || `tpl-${Date.now()}`;
  await setDoc(doc(db, "printTemplates", id), {
    ...template,
    id,
    updatedAt: now,
  });
  return id;
}

export async function deletePrintTemplate(id: string) {
  await deleteDoc(doc(db, "printTemplates", id));
}

// Shop Settings Update
export async function updateShopSettings(shopId: string, data: Partial<Shop>) {
  await updateDoc(doc(db, "shops", shopId), {
    ...data,
    updatedAt: new Date().toISOString(),
  });
}

// Admin Queries
export async function getAllShops(): Promise<Shop[]> {
  const snap = await getDocs(query(collection(db, "shops"), limit(200)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as Shop));
}

export async function getAllUsers(): Promise<UserProfile[]> {
  const snap = await getDocs(query(collection(db, "users"), limit(300)));
  return snap.docs.map((d) => ({ ...d.data() } as UserProfile));
}

export async function getBusinessCategories(): Promise<BusinessCategory[]> {
  const snap = await getDocs(collection(db, "businessCategories"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as BusinessCategory));
}

export async function getActivityLogs(maxItems = 100): Promise<ActivityLog[]> {
  const snap = await getDocs(
    query(collection(db, "activityLogs"), orderBy("createdAt", "desc"), limit(maxItems))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() } as ActivityLog));
}

export async function getShopUsers(shopId: string): Promise<UserProfile[]> {
  const snap = await getDocs(query(collection(db, "users"), where("shopId", "==", shopId)));
  return snap.docs.map((d) => d.data() as UserProfile);
}

// Seed sample demo products for quick evaluation
export async function seedDemoShopData(shopId: string, categorySlug: string) {
  const now = new Date().toISOString();
  const sampleProducts: Record<string, Partial<Product>[]> = {
    grocery: [
      { name: "Basmati Rice Premium 5kg", sku: "GRO-001", barcode: "8901001000011", categoryName: "Staples", purchasePrice: 410, sellingPrice: 495, mrp: 550, taxRate: 5, stock: 45, minStock: 10, unit: "pack", weight: "5kg" },
      { name: "Cold Pressed Mustard Oil 1L", sku: "GRO-002", barcode: "8901001000028", categoryName: "Oils", purchasePrice: 145, sellingPrice: 175, mrp: 195, taxRate: 5, stock: 60, minStock: 15, unit: "L", weight: "1L" },
      { name: "Organic Toor Dal 1kg", sku: "GRO-003", barcode: "8901001000035", categoryName: "Pulses", purchasePrice: 130, sellingPrice: 160, mrp: 180, taxRate: 5, stock: 32, minStock: 10, unit: "kg", weight: "1kg" },
      { name: "Farm Fresh Milk 500ml", sku: "GRO-004", barcode: "8901001000042", categoryName: "Dairy", purchasePrice: 24, sellingPrice: 28, mrp: 28, taxRate: 0, stock: 80, minStock: 20, unit: "pack", weight: "500ml" },
    ],
    textile: [
      { name: "Classic Cotton Formal Shirt", sku: "TEX-001", barcode: "8902001000011", categoryName: "Menswear", purchasePrice: 550, sellingPrice: 999, mrp: 1299, taxRate: 12, stock: 24, minStock: 5, unit: "pcs", brand: "Raymond", size: "L", color: "Navy Blue" },
      { name: "Silk Festive Kurta Set", sku: "TEX-002", barcode: "8902001000028", categoryName: "Ethnic", purchasePrice: 1100, sellingPrice: 1899, mrp: 2499, taxRate: 12, stock: 12, minStock: 4, unit: "pcs", brand: "FabIndia", size: "M", color: "Maroon" },
      { name: "Slim Fit Stretch Denim", sku: "TEX-003", barcode: "8902001000035", categoryName: "Bottomwear", purchasePrice: 720, sellingPrice: 1399, mrp: 1799, taxRate: 12, stock: 18, minStock: 5, unit: "pcs", brand: "Levi's", size: "32", color: "Indigo" },
    ],
    medical: [
      { name: "Paracetamol 650mg Strip (15s)", sku: "MED-001", barcode: "8903001000011", categoryName: "Analgesics", purchasePrice: 20, sellingPrice: 32, mrp: 34, taxRate: 12, stock: 120, minStock: 25, unit: "strip", batchNumber: "B2026-A1", expiryDate: "2028-06-30", manufacturer: "GSK" },
      { name: "Vitamin C + Zinc Chewable", sku: "MED-002", barcode: "8903001000028", categoryName: "Supplements", purchasePrice: 55, sellingPrice: 85, mrp: 95, taxRate: 12, stock: 45, minStock: 10, unit: "strip", batchNumber: "VC-882", expiryDate: "2027-11-15", manufacturer: "Abbott" },
      { name: "Digital Thermometer", sku: "MED-003", barcode: "8903001000035", categoryName: "Devices", purchasePrice: 140, sellingPrice: 249, mrp: 299, taxRate: 18, stock: 15, minStock: 5, unit: "pcs", batchNumber: "DT-104", expiryDate: "2030-01-01", manufacturer: "Omron" },
    ],
  };

  const list = sampleProducts[categorySlug] || sampleProducts.grocery;
  for (const item of list) {
    const ref = await addDoc(collection(db, "products"), {
      ...item,
      shopId,
      categoryId: "default",
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    });
    await updateDoc(ref, { id: ref.id });
  }
}

export async function getSubscriptionPlans(): Promise<SubscriptionPlan[]> {
  try {
    const snap = await getDocs(collection(db, "plans"));
    if (snap.empty) return DEFAULT_SUBSCRIPTION_PLANS;
    const map = new Map<string, SubscriptionPlan>();
    DEFAULT_SUBSCRIPTION_PLANS.forEach((p) => map.set(p.id, p));
    snap.docs.forEach((d) => {
      const data = d.data() as SubscriptionPlan;
      map.set(d.id, { ...map.get(d.id), ...data });
    });
    return Array.from(map.values());
  } catch {
    return DEFAULT_SUBSCRIPTION_PLANS;
  }
}

export async function saveSubscriptionPlan(plan: SubscriptionPlan): Promise<void> {
  await setDoc(doc(db, "plans", plan.id), plan, { merge: true });
}

export async function getShopById(shopId: string): Promise<Shop | null> {
  const snap = await getDoc(doc(db, "shops", shopId));
  return snap.exists() ? ({ id: snap.id, ...snap.data() } as Shop) : null;
}
